"""Une los cuadros de render.cjs en la animación de la biblioteca (mismo formato que build.py de ejercicios).
Uso: python3 tools/anim/pack.py <carpeta> <id> [lado=360]
Sale: <carpeta>/a/<id>.webp, <carpeta>/t/<id>.webp, <carpeta>/<id>.gif (y una tira de control <carpeta>/tira.png)."""
import glob, os, sys
from PIL import Image, ImageChops

d, nid = sys.argv[1], sys.argv[2]
side = int(sys.argv[3]) if len(sys.argv) > 3 else 360
files = sorted(glob.glob(os.path.join(d, "[0-9][0-9][0-9].png")))
frames = [Image.open(f).convert("RGB") for f in files]
# Recorte cuadrado común a todos los cuadros (lo que no es blanco), con margen
box = None
for f in frames:
    bb = ImageChops.difference(f, Image.new("RGB", f.size, "white")).point(lambda v: 255 if v > 6 else 0).getbbox()
    box = bb if box is None else (min(box[0], bb[0]), min(box[1], bb[1]), max(box[2], bb[2]), max(box[3], bb[3]))
cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
half = max(box[2] - box[0], box[3] - box[1]) / 2 * 1.08
W, H = frames[0].size
crop = (int(cx - half), int(cy - half), int(cx + half), int(cy + half))
out = []
for f in frames:
    c = Image.new("RGB", (crop[2] - crop[0], crop[3] - crop[1]), "white")
    c.paste(f, (-crop[0], -crop[1]))
    out.append(c.resize((side, side), Image.LANCZOS))
dur = [900] + [90] * (len(out) - 1)
os.makedirs(os.path.join(d, "a"), exist_ok=True); os.makedirs(os.path.join(d, "t"), exist_ok=True)
out[0].save(os.path.join(d, "a", f"{nid}.webp"), save_all=True, append_images=out[1:], duration=dur, loop=0, quality=80, method=6)
out[0].resize((180, 180), Image.LANCZOS).save(os.path.join(d, "t", f"{nid}.webp"), quality=82, method=6)
pal = [f.convert("P", palette=Image.ADAPTIVE, colors=255) for f in out]
pal[0].save(os.path.join(d, f"{nid}.gif"), save_all=True, append_images=pal[1:], duration=dur, loop=0, optimize=True)
strip = Image.new("RGB", (180 * 6, 180), "white")
for i, k in enumerate(range(0, len(out), max(1, len(out) // 6))):
    if i < 6: strip.paste(out[k].resize((180, 180), Image.LANCZOS), (i * 180, 0))
strip.save(os.path.join(d, "tira.png"))
print("listo:", len(out), "cuadros,", side, "px")
