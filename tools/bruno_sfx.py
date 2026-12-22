#!/usr/bin/env python3
"""Erzeugt die weichen Geräusche für Bruno (assets/sfx/bruno/*.mp3).

Kalimba- und Holzklänge in G-Dur, passend zur Musik „Children's March Theme“: weicher Anschlag,
keine Rechteck-Töne, nichts über 4 kHz. Lautstärken stehen in js/games/kit.js (Sfx.SETS).
Aufruf: python3 tools/bruno_sfx.py   (braucht numpy, scipy und ffmpeg)
"""
import os, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sfx', 'bruno')
G4, A4, B4, D5, E5, G5, A5, B5, D6 = 392.0, 440.0, 493.9, 587.3, 659.3, 784.0, 880.0, 987.8, 1174.7
rng = np.random.default_rng(7)


def t(dur): return np.arange(int(SR * dur)) / SR


def soft(x, attack=0.006, release=0.03):
    """Weich ein- und ausblenden, damit nichts knackt."""
    n, m = int(SR * attack), int(SR * release)
    x = x.copy()
    x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    x[-m:] *= np.linspace(1, 0, m) ** 2
    return x


def low(x, hz): return sosfilt(butter(2, hz, 'low', fs=SR, output='sos'), x)


def kalimba(f, dur=0.5, decay=9.0):
    s = t(dur)
    x = np.sin(2 * np.pi * f * s) * np.exp(-decay * s)
    x += 0.16 * np.sin(2 * np.pi * 2 * f * s) * np.exp(-decay * 1.8 * s)
    x += 0.05 * np.sin(2 * np.pi * 5.4 * f * s) * np.exp(-60 * s)  # kurzes Zupfen
    return soft(x)


def glide(f0, f1, dur, decay):
    s = t(dur)
    f = f0 * (f1 / f0) ** (s / dur)
    return soft(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-decay * s), 0.012)


def seq(notes, gap, dur=0.6, decay=7.0):
    x = np.zeros(int(SR * (gap * (len(notes) - 1) + dur)) + len(notes))
    for i, n in enumerate(notes):
        for f in (n if isinstance(n, tuple) else (n,)):
            k = kalimba(f, dur, decay)
            a = int(SR * gap * i)
            x[a:a + len(k)] += k
    return x


def air(dur, hz, decay):
    s = t(dur)
    return soft(low(rng.standard_normal(len(s)), hz) * np.exp(-decay * s), 0.015)


SOUNDS = {
    'jump': lambda: glide(250, 400, 0.13, 14) + 0.25 * air(0.13, 900, 18),      # leises „fupp“
    'coin': lambda: kalimba(G5, 0.45, 10),                                      # Tonhöhe wandert im Spiel
    'bump': lambda: glide(190, 130, 0.14, 24),                                  # Holzklopfen
    'stomp': lambda: glide(240, 110, 0.2, 16) + 0.3 * air(0.2, 700, 20),        # weiches „plumps“
    'hurt': lambda: seq([B4, G4], 0.13, 0.45, 9),                               # „oh-oh“, nicht erschreckend
    'up': lambda: seq([G5, B5, D6], 0.09, 0.5, 8),
    'good': lambda: seq([D5, G5], 0.11, 0.55, 7),
    'fanfare': lambda: seq([G4, B4, D5, (G4, B4, G5)], 0.15, 1.0, 4.5),
    'win': lambda: seq([(D5, B4), (E5, G4), (G5, D5, B4)], 0.17, 1.1, 4),
    'over': lambda: seq([D5, B4, A4, G4], 0.22, 0.8, 5),
}

os.makedirs(OUT, exist_ok=True)
for name, make in SOUNDS.items():
    x = low(make(), 4000)
    x = soft(x / np.max(np.abs(x)) * 0.7, 0.002)
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        wavfile.write(w.name, SR, (x * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', '96k', '-map_metadata', '-1',
                        os.path.join(OUT, name + '.mp3')], check=True)
    print(name, round(len(x) / SR, 2), 's')
