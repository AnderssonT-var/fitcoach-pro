#!/usr/bin/env python3
"""Genera los tonos de VYTRAFIT (campanas suaves en lugar del pitido):
  descanso: fin del descanso entre series (tres notas que suben, se repite dos veces)
  aviso:    notificaciones (mensajes, pagos, recordatorios): dos notas cortas
Salen como WAV para Android (res/raw) y MP3 para la web (public/sonidos).
Uso: python3 tools/sonidos/generar.py   (necesita numpy y ffmpeg)"""
import os, subprocess, wave
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def bell(freq, dur, partials, tau, attack=0.006):
    """Nota de campana: suma de parciales con caída exponencial (los agudos se apagan antes)."""
    t = np.arange(int(SR * dur)) / SR
    env = np.minimum(1, t / attack)
    out = np.zeros_like(t)
    for ratio, amp, decay in partials:
        out += amp * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t / (tau * decay))
    return out * env


def mix(events, length):
    buf = np.zeros(int(SR * length))
    for start, sig in events:
        i = int(SR * start)
        n = min(len(sig), len(buf) - i)
        buf[i:i + n] += sig[:n]
    return buf


def save(name, buf, peak_db):
    buf = buf / np.max(np.abs(buf)) * 10 ** (peak_db / 20)
    fade = int(SR * 0.05)
    buf[-fade:] *= np.linspace(1, 0, fade)
    pcm = (buf * 32767).astype(np.int16)
    wav = os.path.join(ROOT, "mobile/android/app/src/main/res/raw", f"{name}.wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    os.makedirs(os.path.join(ROOT, "public/sonidos"), exist_ok=True)
    mp3 = os.path.join(ROOT, "public/sonidos", f"{name}.mp3")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "96k", mp3], check=True)
    print(name, f"{len(buf) / SR:.2f} s", os.path.getsize(wav), "B wav,", os.path.getsize(mp3), "B mp3")


# Campana brillante (vidrio): fundamental, octava y un poco de inarmónico
GLASS = [(1, 1.0, 1.0), (2.0, 0.32, 0.6), (3.01, 0.12, 0.4), (4.17, 0.05, 0.25)]
# Marimba: más cálida y corta
MARIMBA = [(1, 1.0, 1.0), (3.93, 0.22, 0.35), (9.8, 0.04, 0.15)]

# Fin del descanso: Mi mayor que sube (E6, G#6, B6), dos veces
notes = [1318.5, 1661.2, 1975.5]
ev = []
for rep in (0, 0.95):
    for k, f in enumerate(notes):
        ev.append((rep + k * 0.13, bell(f, 1.2, GLASS, 0.42) * (1.0 if k < 2 else 1.15)))
save("descanso", mix(ev, 2.3), -1.0)

# Aviso: Do – Sol (C6, G6), suave
save("aviso", mix([(0, bell(1046.5, 0.9, MARIMBA, 0.32)), (0.14, bell(1568.0, 0.9, MARIMBA, 0.32) * 0.9)], 1.05), -4.0)
