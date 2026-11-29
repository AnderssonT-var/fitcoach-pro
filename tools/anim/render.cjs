/* Exporta un ejercicio del personaje 3D cuadro a cuadro (PNG) para la biblioteca.
   Uso: npx vite --port 5190 (en la raíz)  y luego
        node tools/anim/render.cjs <ejercicio> <carpeta> [cuadros=20] [camJSON] [lookJSON]
   Después: python3 tools/anim/pack.py <carpeta> <id>  → a/<id>.webp (animación), t/<id>.webp (miniatura) y <id>.gif */
const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  const [name = "pendulum", out = "anim-out", n = "20", cam = "[40,14,30]", look = "[0,-0.5,-2]"] = process.argv.slice(2);
  const N = +n;
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await (await b.newContext({ viewport: { width: 720, height: 720 } })).newPage();
  p.on("pageerror", (e) => console.error("Error en la página:", e.message));
  await p.goto("http://localhost:5190/tools/anim/render.html");
  await p.waitForFunction(() => window.ch && window.ch.ready, null, { timeout: 90000 });
  // Una repetición: bajada (0 → 0.45), pausa abajo, subida (0.53 → 0.83). El primer cuadro (arriba) se mantiene más tiempo.
  const ts = Array.from({ length: N }, (_, i) => (i / N) * 0.86);
  for (const [i, t] of ts.entries()) {
    await p.evaluate(([name, t, cam, look]) => window.ch.frameAt(name, t, { cam: JSON.parse(cam), look: JSON.parse(look) }), [name, t, cam, look]);
    await p.waitForTimeout(60);
    fs.writeFileSync(`${out}/${String(i).padStart(3, "0")}.png`, await p.locator("canvas").screenshot({ omitBackground: false }));
  }
  await b.close();
  console.log(`${N} cuadros en ${out}`);
})();
