/* Resumen de SOLO LECTURA para el Panel de Tovel (panel.tovelsoftware.com).
   No cambia nada: solo consulta. Pide la clave del panel en la cabecera X-Panel-Clave;
   aquí solo vive su huella SHA-256 (server/panel-tovel.json, o la variable PANEL_TOVEL_HASH).
   Sin huella configurada, la ruta responde 403 siempre.
   Contrato: { ok, sistema, version, fecha, avisos, cifras[], listas[] }. */
import crypto from "node:crypto";
import fs from "node:fs";
import { Router } from "express";
import { knex, J } from "../db.js";
import { APP_VERSION } from "../metrics.js";
import { activeAlerts } from "../alerts.js";
import { h, nowISO } from "../util.js";

const HUELLA = (() => {
  const env = String(process.env.PANEL_TOVEL_HASH || "").trim().toLowerCase();
  if (/^[a-f0-9]{64}$/.test(env)) return env;
  try {
    const v = String(JSON.parse(fs.readFileSync(new URL("../panel-tovel.json", import.meta.url), "utf8")).sha256 || "").toLowerCase();
    return /^[a-f0-9]{64}$/.test(v) ? v : "";
  } catch { return ""; }
})();

function permitido(req) {
  const clave = String(req.headers["x-panel-clave"] || "");
  if (!HUELLA || clave.length < 32 || clave.length > 200) return false;
  const dada = crypto.createHash("sha256").update(clave).digest();
  return crypto.timingSafeEqual(dada, Buffer.from(HUELLA, "hex"));
}

/* Los códigos de licencia (FIT-XXXX-XXXX) sirven para activar: nunca salen completos. */
const txt = (v, n = 150) => String(v ?? "").replace(/\s+/g, " ").replace(/\b([A-Z]{2,5})-[A-Z0-9]{4}-[A-Z0-9]{4}\b/g, "$1-····-····").trim().slice(0, n);
const usd = (v) => "$" + (+v || 0).toFixed(2).replace(".", ",");
const p2 = (n) => String(n).padStart(2, "0");
const dia = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? "" : `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`; };
const hora = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? "" : `${dia(iso)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
/** Cada consulta va protegida: si una tabla aún no existe, esa cifra simplemente no sale. */
const seguro = async (fn, def) => { try { return await fn(); } catch { return def; } };
const cuenta = (q) => seguro(async () => +Object.values((await q.count({ n: "*" }).first()) || { n: 0 })[0] || 0, null);

export const panelRouter = Router();
panelRouter.get("/", h(async (req, res) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!permitido(req)) return res.status(403).json({ ok: false });

  const ahora = nowISO();
  const en7 = new Date(Date.now() + 7 * 864e5).toISOString();
  const hace7 = new Date(Date.now() - 7 * 864e5).toISOString();
  const hace24 = new Date(Date.now() - 864e5).toISOString();
  const d0 = new Date();
  const mes = new Date(d0.getFullYear(), d0.getMonth(), 1).toISOString();

  const licencias = await seguro(() => knex("licenses").select("id", "code", "months", "coach_id", "expires_at", "revoked", "charges"), []);
  const nombres = Object.fromEntries((await seguro(() => knex("users").where({ role: "coach" }).select("id", "name"), [])).map((u) => [u.id, u.name]));
  const viva = (l) => l.coach_id && !l.revoked && (!l.expires_at || l.expires_at > ahora);
  const activas = licencias.filter(viva);
  const porVencer = activas.filter((l) => l.expires_at && l.expires_at <= en7);
  // Entrenadores cuyo acceso venció y no tienen otra licencia vigente
  const conVigente = new Set(activas.map((l) => l.coach_id));
  const vencidas = licencias.filter((l) => l.coach_id && !l.revoked && l.expires_at && l.expires_at <= ahora && !conVigente.has(l.coach_id));
  const sinUsar = licencias.filter((l) => !l.coach_id && !l.revoked).length;
  let cobrado = 0, cobros = 0;
  for (const l of licencias) for (const c of J(l.charges, [])) if (c && c.at >= mes) { cobrado += +c.amount || 0; cobros++; }

  const entrenadores = await cuenta(knex("users").where({ role: "coach" }));
  const asesorados = await cuenta(knex("clients").where({ active: true }));
  const pendientes = await seguro(() => knex("subscriptions").where({ status: "pending" }).orderBy("created_at", "desc").limit(8).select("coach_id", "months", "amount", "created_at"), []);
  const nPend = await cuenta(knex("subscriptions").where({ status: "pending" }));
  const err24 = await cuenta(knex("error_log").where("at", ">=", hace24));
  const err7 = await cuenta(knex("error_log").where("at", ">=", hace7));
  const errSrv7 = await cuenta(knex("error_log").where("at", ">=", hace7).where({ source: "server" }));
  const alertas = (() => { try { return activeAlerts(); } catch { return []; } })();

  // Las cuatro primeras son las que el panel muestra en la tarjeta del sistema.
  const sinAcceso = new Set(vencidas.map((l) => l.coach_id)).size;
  const cifras = [
    { t: "Licencias activas", v: String(activas.length), s: `${entrenadores ?? "—"} entrenador(es) registrados`, tono: "" },
    { t: "Pagos por aprobar", v: String(nPend ?? 0), s: "solicitudes de entrenadores", tono: nPend ? "aviso" : "" },
  ];
  if (err7 !== null) cifras.push({ t: "Errores (24 h)", v: String(err24 ?? 0), s: `${err7} en 7 días · ${errSrv7 ?? 0} del servidor`, tono: err24 ? "mal" : err7 ? "aviso" : "ok" });
  cifras.push(
    { t: "Cobrado este mes", v: usd(cobrado), s: `${cobros} cobro(s) registrados`, tono: "" },
    { t: "Por vencer (7 días)", v: String(porVencer.length), s: "renovar pronto", tono: porVencer.length ? "aviso" : "" },
    { t: "Vencidas sin renovar", v: String(sinAcceso), s: "entrenadores sin acceso", tono: sinAcceso ? "mal" : "" },
    { t: "Asesorados activos", v: String(asesorados ?? "—"), s: `${sinUsar} código(s) de licencia sin usar`, tono: "" },
    { t: "Alertas del sistema", v: String(alertas.length), s: alertas.length ? txt(alertas[0].title, 60) : "todo normal", tono: alertas.some((a) => a.level === "critical") ? "mal" : alertas.length ? "aviso" : "ok" },
  );

  const listas = [];
  listas.push({ titulo: "Licencias que vencen pronto o ya vencieron", vacio: "Nada pendiente: todas las licencias están al día.",
    filas: [...vencidas, ...porVencer].sort((a, b) => (a.expires_at < b.expires_at ? -1 : 1)).slice(0, 10).map((l) => ({
      a: txt(nombres[l.coach_id] || l.code, 80), b: l.expires_at <= ahora ? "Vencida" : "Por vencer", c: "vence " + dia(l.expires_at), tono: l.expires_at <= ahora ? "mal" : "aviso" })) });
  listas.push({ titulo: "Pagos por aprobar", vacio: "Sin solicitudes pendientes.",
    filas: pendientes.map((s) => ({ a: txt(nombres[s.coach_id] || "Entrenador", 80), b: `${usd(s.amount)} · ${s.months} mes(es)`, c: hora(s.created_at), tono: "aviso" })) });
  if (err7 !== null) {
    const grupos = await seguro(() => knex("error_log").where("at", ">=", hace7).select("fingerprint").max({ message: "message" }).max({ source: "source" }).max({ last: "at" }).count({ n: "*" })
      .groupBy("fingerprint").orderBy("last", "desc").limit(8), []);
    listas.push({ titulo: "Errores de los últimos 7 días", vacio: "Sin errores registrados.",
      filas: grupos.map((g) => ({ a: txt(g.message), b: `${g.source === "server" ? "Servidor" : "App"} · ${+g.n} vez(es)`, c: hora(g.last), tono: g.source === "server" ? "mal" : "aviso" })) });
  }
  if (alertas.length) listas.push({ titulo: "Alertas activas", vacio: "", filas: alertas.slice(0, 8).map((a) => ({ a: txt(a.title, 100), b: txt(a.detail, 140), c: a.since ? hora(a.since) : "", tono: a.level === "critical" ? "mal" : "aviso" })) });
  const actividad = await seguro(() => knex("activity").orderBy("at", "desc").limit(8).select("at", "kind", "text"), []);
  listas.push({ titulo: "Actividad reciente", vacio: "Sin actividad todavía.", filas: actividad.map((x) => ({ a: txt(x.text), b: txt(x.kind, 20), c: hora(x.at), tono: "" })) });

  res.json({ ok: true, sistema: "vytrafit", version: APP_VERSION, fecha: new Date().toISOString(),
    avisos: porVencer.length + sinAcceso + (nPend || 0) + alertas.length, cifras, listas });
}));
