#!/usr/bin/env python3
"""Animaciones de los ejercicios propios (EXTRAS de build.py, ids 20000+) a partir de medios de Gym visual
que no vienen en el dataset. Mismo formato que la biblioteca: $MEDIA_OUT/a/<id>.webp y $MEDIA_OUT/t/<id>.webp.

Uso:
  MEDIA_OUT=/ruta/salida python3 tools/exercises/extras.py gif <id> <animacion.gif>
      GIF completo (ej. belt squat): se recorta al cuadrado del contenido y se mantiene su ritmo.
  MEDIA_OUT=/ruta/salida python3 tools/exercises/extras.py dos <id> <imagen.jpg>
      Imagen con las dos posiciones lado a lado (ej. sentadilla péndulo): se separan, se alinean por la
      máquina y se anima igual que el dataset (pausa en cada posición y fundido de 5 cuadros entre ellas).
Los medios originales no se guardan en el repositorio (© Gym visual, con licencia)."""
import os, sys
import numpy as np
from PIL import Image, ImageSequence

OUT, SIDE, THUMB = os.environ["MEDIA_OUT"], 360, 180


def bbox(img, thr=242):
    a = np.asarray(img.convert("L")) < thr
    ys, xs = np.where(a)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def clean(img, thr=244):
    """Fondo blanco puro (quita el ruido de JPEG/GIF alrededor)."""
    a = np.asarray(img.convert("RGB")).copy()
    a[(a.min(axis=2) >= thr)] = 255
    return Image.fromarray(a)


def square(frames, pad=0.06):
    """Recorte cuadrado común a todos los cuadros, centrado en el contenido, con fondo blanco."""
    frames = [clean(f) for f in frames]
    bs = [bbox(f) for f in frames]
    x0, y0, x1, y1 = min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)
    half = max(x1 - x0, y1 - y0) / 2 * (1 + pad)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    box = (int(cx - half), int(cy - half), int(cx + half), int(cy + half))
    out = []
    for f in frames:
        c = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), "white")
        c.paste(f, (-box[0], -box[1]))
        out.append(c.resize((SIDE, SIDE), Image.LANCZOS))
    return out


def save(nid, frames, durations, thumb_index=0):
    os.makedirs(os.path.join(OUT, "a"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "t"), exist_ok=True)
    frames[0].save(os.path.join(OUT, "a", f"{nid}.webp"), save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=80, method=6)
    frames[thumb_index].resize((THUMB, THUMB), Image.LANCZOS).save(os.path.join(OUT, "t", f"{nid}.webp"), quality=82, method=6)
    pal = [f.convert("P", palette=Image.ADAPTIVE, colors=255) for f in frames]
    pal[0].save(os.path.join(OUT, f"{nid}.gif"), save_all=True, append_images=pal[1:], duration=durations, loop=0, optimize=True)
    print(f"{nid}: {len(frames)} cuadros, {SIDE} px")


def from_gif(nid, path):
    src = Image.open(path)
    frames, dur = [], []
    for f in ImageSequence.Iterator(src):
        frames.append(f.convert("RGB").copy())
        dur.append(f.info.get("duration", 100) or 100)
    save(nid, square(frames), dur)


def from_two(nid, path):
    im = Image.open(path).convert("RGB")
    # Debajo de la máquina solo hay restos del recorte de la imagen: se borran
    g = np.asarray(im.convert("L")) < 235
    empty = ~g.any(axis=1)
    base = im.height
    for y in range(im.height // 2, im.height - 5):  # primera franja blanca (6 filas) debajo del dibujo
        if empty[y:y + 6].all() and g[:y].any():
            base = y; break
    im.paste((255, 255, 255), (0, min(base, im.height), im.width, im.height))
    g = np.asarray(im.convert("L")) < 235
    W = im.width
    gap = [x for x in range(W // 3, 2 * W // 3) if not g[:, x].any()]  # columna blanca entre las dos posiciones
    mid = (gap[0] + gap[-1]) // 2
    a, b = im.crop((0, 0, mid, im.height)), im.crop((mid, 0, W, im.height))
    # Alinear la segunda con la primera usando la base de la máquina (abajo, sin la persona)
    A, B = (np.asarray(x.convert("L")).astype(float) for x in (a, b))
    h, w = min(A.shape[0], B.shape[0]), min(A.shape[1], B.shape[1])
    r0, best = int(h * 0.72), None
    for dx in range(-25, 26):
        for dy in range(-10, 11):
            ya, yb = slice(r0 + max(0, dy), h - 2 + min(0, dy)), slice(r0 + max(0, -dy), h - 2 + min(0, -dy))
            xa = slice(30, w - 30)
            xb = slice(30 + dx, w - 30 + dx)
            if xb.start < 0 or xb.stop > B.shape[1]: continue
            e = np.mean(np.abs(A[ya, xa] - B[yb, xb]))
            if best is None or e < best[0]: best = (e, dx, dy)
    _, dx, dy = best
    canvas = Image.new("RGB", (w + 60, h + 30), "white")
    pa, pb = canvas.copy(), canvas.copy()
    pa.paste(a, (30, 15)); pb.paste(b, (30 - dx, 15 - dy))
    A2, B2 = square([pa, pb])
    # Ritmo del dataset: posición A (1 s), 5 fundidos, posición B (1 s), 5 fundidos de vuelta
    ks = [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1, 5 / 6, 4 / 6, 3 / 6, 2 / 6, 1 / 6]
    frames = [Image.blend(A2, B2, k) for k in ks]
    save(nid, frames, [1000, 100, 100, 100, 100, 100, 1000, 100, 100, 100, 100, 100])
    print(f"alineación: dx={dx} dy={dy} (error {best[0]:.2f})")


if __name__ == "__main__":
    kind, nid, path = sys.argv[1], sys.argv[2], sys.argv[3]
    {"gif": from_gif, "dos": from_two}[kind](nid, path)
