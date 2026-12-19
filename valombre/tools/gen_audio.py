#!/usr/bin/env python3
"""Génère toute la musique et les sons de Valombre (synthèse procédurale, libre de droits).
Usage : python3 tools/gen_audio.py  -> écrit assets/audio/*.wav
"""
import os, wave
import numpy as np

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio")
rng = np.random.default_rng(7)


def write(name, x, loop=False):
    x = np.asarray(x, dtype=np.float64)
    peak = np.max(np.abs(x)) or 1.0
    x = x / peak * 0.89
    data = (x * 32767).astype(np.int16)
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(data.tobytes())


def t_of(dur):
    return np.arange(int(dur * SR)) / SR


def env_adsr(n, a=0.01, d=0.1, s=0.7, r=0.2):
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, n); e[:na] = np.linspace(0, 1, na)
    nd = min(nd, n - na); e[na:na + nd] = np.linspace(1, s, nd)
    if nr < n:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def lp_fast(x, cutoff, passes=2):
    # filtre passe-bas par moyenne glissante (rapide)
    k = max(1, int(SR / cutoff / 2))
    ker = np.ones(k) / k
    for _ in range(passes):
        x = np.convolve(x, ker, mode="same")
    return x


def hp_fast(x, cutoff):
    return x - lp_fast(x, cutoff)


def note_f(n):  # n = numéro MIDI
    return 440.0 * 2 ** ((n - 69) / 12)


def saw(f, t):
    return 2 * ((f * t) % 1.0) - 1


def pluck(f, dur, damp=0.996):
    # Karplus-Strong (harpe / luth)
    n = int(dur * SR); p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = damp * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out


def pad(freqs, dur, bright=900):
    t = t_of(dur); x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.12, 0.0, 0.13):
            ff = f * 2 ** (det / 12)
            x += saw(ff, t + rng.uniform(0, 1))
    x = lp_fast(x, bright, 3)
    return x * env_adsr(len(t), 0.8, 0.5, 0.85, 1.2)


def flute(f, dur):
    t = t_of(dur)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t * 2, 0, 1)
    ph = np.cumsum(f * vib) / SR
    x = np.sin(2 * np.pi * ph) + 0.25 * np.sin(4 * np.pi * ph) + 0.08 * np.sin(6 * np.pi * ph)
    x += 0.03 * lp_fast(rng.normal(0, 1, len(t)), 3000)
    return x * env_adsr(len(t), 0.08, 0.1, 0.8, 0.25)


def drum(dur, f0=90, f1=45, noise=0.3, decay=6):
    t = t_of(dur)
    f = f1 + (f0 - f1) * np.exp(-t * 18)
    ph = np.cumsum(f) / SR
    x = np.sin(2 * np.pi * ph) * np.exp(-t * decay)
    x += noise * lp_fast(rng.normal(0, 1, len(t)), 2500) * np.exp(-t * 30)
    return x


def mix_into(buf, x, start, gain=1.0):
    s = int(start * SR)
    if s >= len(buf):
        return
    e = min(len(buf), s + len(x))
    buf[s:e] += x[: e - s] * gain
    # bouclage : le reste revient au début (boucle sans couture)
    rest = len(x) - (e - s)
    if rest > 0:
        buf[:rest] += x[e - s:e - s + rest] * gain


def reverb(x, wet=0.3):
    y = x.copy()
    for d, g in ((0.031, 0.5), (0.047, 0.45), (0.071, 0.4), (0.113, 0.33), (0.173, 0.25), (0.251, 0.18)):
        k = int(d * SR)
        z = np.zeros_like(x); z[k:] = x[:-k] * g
        z = np.roll(z, 0)
        y += z * wet * 2
    return y


def loop_reverb(x, wet=0.3):
    # réverbe circulaire pour boucle parfaite
    y = x.copy()
    for d, g in ((0.031, 0.5), (0.047, 0.45), (0.071, 0.4), (0.113, 0.33), (0.173, 0.25), (0.251, 0.18), (0.37, 0.12)):
        y += np.roll(x, int(d * SR)) * g * wet * 2
    return y


# ---------------------------------------------------------------- MUSIQUES
def music_explore():
    bpm = 76; beat = 60 / bpm; bars = 16; dur = bars * 4 * beat
    buf = np.zeros(int(dur * SR))
    # progression modale (ré dorien) : Dm  C  Bb  F | Dm  Am  Bb  C
    prog = [[50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [41, 53, 57, 60],
            [50, 57, 62, 65], [45, 52, 57, 60], [46, 53, 58, 62], [48, 55, 60, 64]]
    for b in range(bars):
        ch = prog[b % 8]
        mix_into(buf, pad([note_f(n) for n in ch], 4 * beat + 1.0, 700), b * 4 * beat, 0.16)
        mix_into(buf, np.sin(2 * np.pi * note_f(ch[0] - 12) * t_of(4 * beat)) * env_adsr(int(4 * beat * SR), 0.05, 0.4, 0.6, 0.6), b * 4 * beat, 0.35)
        arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12, ch[1] + 12, ch[3] + 12, ch[2] + 12]
        for i, n in enumerate(arp):
            mix_into(buf, pluck(note_f(n), 1.6), b * 4 * beat + i * beat / 2, 0.22)
    mel = [(74, 2), (72, 1), (69, 1), (70, 3), (69, 1), (65, 2), (67, 2), (69, 4),
           (74, 2), (76, 1), (77, 1), (76, 2), (72, 2), (70, 2), (69, 1), (67, 1), (69, 4)]
    tpos = 8 * 4 * beat
    for n, l in mel:
        mix_into(buf, flute(note_f(n), l * beat * 0.95), tpos, 0.22)
        tpos += l * beat
    return loop_reverb(buf, 0.35)


def music_title():
    bpm = 60; beat = 60 / bpm; bars = 8; dur = bars * 4 * beat
    buf = np.zeros(int(dur * SR))
    prog = [[50, 57, 62, 69], [46, 53, 62, 65], [43, 50, 58, 62], [45, 52, 57, 64]]
    for b in range(bars):
        ch = prog[b % 4]
        mix_into(buf, pad([note_f(n) for n in ch], 4 * beat + 1.5, 600), b * 4 * beat, 0.2)
        for i, n in enumerate([ch[0] + 12, ch[2] + 12, ch[3] + 12, ch[1] + 24]):
            mix_into(buf, pluck(note_f(n), 2.5, 0.998), b * 4 * beat + i * beat, 0.2)
    mel = [(81, 3), (79, 1), (77, 2), (76, 2), (74, 6), (72, 2), (74, 3), (76, 1), (77, 2), (81, 2), (79, 4), (76, 4)]
    tpos = 0
    for n, l in mel:
        mix_into(buf, flute(note_f(n - 12), l * beat * 0.95), tpos, 0.2)
        tpos += l * beat
    return loop_reverb(buf, 0.45)


def music_combat():
    bpm = 132; beat = 60 / bpm; bars = 8; dur = bars * 4 * beat
    buf = np.zeros(int(dur * SR))
    prog = [[50, 57, 62], [50, 57, 62], [46, 53, 58], [48, 55, 60]]
    for b in range(bars):
        ch = prog[b % 4]
        for i in range(8):
            n = ch[0] + (12 if i % 2 else 0)
            t = t_of(beat / 2)
            x = saw(note_f(n), t) * np.exp(-t * 7)
            mix_into(buf, lp_fast(x, 1800), b * 4 * beat + i * beat / 2, 0.22)
        mix_into(buf, pad([note_f(n + 12) for n in ch], 4 * beat + 0.4, 1400), b * 4 * beat, 0.12)
        for i in range(4):
            mix_into(buf, drum(0.6, 110, 50, 0.4, 7), b * 4 * beat + i * beat, 0.9 if i % 2 == 0 else 0.6)
            mix_into(buf, drum(0.2, 300, 200, 0.8, 25), b * 4 * beat + i * beat + beat / 2, 0.25)
        if b % 2 == 1:
            for k in range(4):
                mix_into(buf, drum(0.4, 160, 70, 0.3, 9), b * 4 * beat + 3 * beat + k * beat / 4, 0.4)
    return loop_reverb(buf, 0.2)


def music_boss():
    bpm = 100; beat = 60 / bpm; bars = 8; dur = bars * 4 * beat
    buf = np.zeros(int(dur * SR))
    prog = [[38, 45, 50, 53], [37, 44, 49, 52], [34, 41, 46, 50], [36, 43, 48, 51]]
    for b in range(bars):
        ch = prog[b % 4]
        mix_into(buf, pad([note_f(n + 12) for n in ch], 4 * beat + 1, 500), b * 4 * beat, 0.25)
        mix_into(buf, lp_fast(saw(note_f(ch[0]), t_of(4 * beat)), 300) * env_adsr(int(4 * beat * SR), 0.02, 0.3, 0.7, 0.3), b * 4 * beat, 0.4)
        for i in range(4):
            mix_into(buf, drum(0.9, 80, 38, 0.5, 4), b * 4 * beat + i * beat, 1.0 if i in (0, 2) else 0.5)
        for i in range(8):
            mix_into(buf, drum(0.15, 400, 300, 1.0, 35), b * 4 * beat + i * beat / 2 + beat / 4, 0.15)
        # "choeur" : formants
        t = t_of(4 * beat)
        v = sum(np.sin(2 * np.pi * note_f(n + 24) * t * (1 + 0.003 * np.sin(2 * np.pi * 4.5 * t))) for n in ch[1:])
        mix_into(buf, lp_fast(v, 900) * env_adsr(len(t), 0.6, 0.3, 0.8, 0.8), b * 4 * beat, 0.08)
    return loop_reverb(buf, 0.3)


# ---------------------------------------------------------------- AMBIANCES
def amb_forest():
    dur = 20; t = t_of(dur)
    wind = lp_fast(rng.normal(0, 1, len(t)), 400, 3) * (0.6 + 0.4 * np.sin(2 * np.pi * t / dur * 2))
    buf = wind * 0.5
    for _ in range(14):
        st = rng.uniform(0, dur - 1); f = rng.uniform(2500, 4200)
        for k in range(rng.integers(2, 5)):
            tt = t_of(0.09)
            ch = np.sin(2 * np.pi * (f + 900 * np.sin(np.pi * tt / 0.09)) * tt) * np.sin(np.pi * tt / 0.09)
            mix_into(buf, ch, st + k * 0.13, 0.25)
    return buf


def amb_night():
    dur = 12; t = t_of(dur)
    buf = lp_fast(rng.normal(0, 1, len(t)), 300, 3) * 0.3
    for _ in range(60):
        st = rng.uniform(0, dur); f = rng.uniform(4200, 5200)
        tt = t_of(0.18)
        c = np.sin(2 * np.pi * f * tt) * (np.sin(2 * np.pi * 30 * tt) > 0) * np.sin(np.pi * tt / 0.18)
        mix_into(buf, c, st, 0.12)
    return buf


def amb_fire():
    dur = 8; t = t_of(dur)
    buf = lp_fast(rng.normal(0, 1, len(t)), 700, 2) * 0.4
    for _ in range(90):
        st = rng.uniform(0, dur)
        c = hp_fast(rng.normal(0, 1, 300), 1500) * np.exp(-np.arange(300) / 40)
        mix_into(buf, c, st, rng.uniform(0.3, 1.0))
    return buf


# ---------------------------------------------------------------- BRUITAGES
def noise(d):
    return rng.normal(0, 1, int(d * SR))


def sfx_swing(heavy=False):
    d = 0.35 if heavy else 0.22; t = t_of(d)
    x = noise(d)
    cut = np.linspace(500, 3000, len(t)) if not heavy else np.linspace(300, 1400, len(t))
    y = lp_fast(x, 1500 if not heavy else 700) * np.sin(np.pi * t / d) ** 2
    return hp_fast(y, 200)


def sfx_hit(metal=False):
    d = 0.3; t = t_of(d)
    x = drum(d, 180, 60, 0.9, 14)
    if metal:
        x += sum(np.sin(2 * np.pi * f * t) * np.exp(-t * 12) for f in (1240, 1810, 2630)) * 0.35
    return x


def sfx_arrow():
    d = 0.3; t = t_of(d)
    return hp_fast(noise(d), 1500) * np.exp(-t * 8) * 0.6 + np.sin(2 * np.pi * 180 * t) * np.exp(-t * 30)


def sfx_magic():
    d = 0.6; t = t_of(d)
    f = 400 + 900 * t / d
    ph = np.cumsum(f) / SR
    x = sum(np.sin(2 * np.pi * ph * k) / k for k in (1, 2, 3, 5))
    x *= np.exp(-t * 4) * (1 + 0.5 * np.sin(2 * np.pi * 30 * t))
    return x + lp_fast(noise(d), 4000) * 0.2 * np.exp(-t * 6)


def sfx_explosion():
    d = 1.2; t = t_of(d)
    return lp_fast(noise(d), 600, 3) * np.exp(-t * 3.5) * 3 + drum(d, 70, 30, 0, 3)


def sfx_step():
    d = 0.12; t = t_of(d)
    return lp_fast(noise(d), 900) * np.exp(-t * 40)


def sfx_ui():
    d = 0.08; t = t_of(d)
    return np.sin(2 * np.pi * 880 * t) * np.exp(-t * 50) + 0.4 * np.sin(2 * np.pi * 1320 * t) * np.exp(-t * 60)


def sfx_dice():
    d = 1.0; buf = np.zeros(int(d * SR))
    tt = 0.0; gap = 0.06
    while tt < 0.8:
        c = hp_fast(noise(0.03), 2000) * np.exp(-np.arange(int(0.03 * SR)) / 80)
        mix_into(buf, c, tt, rng.uniform(0.4, 1)); tt += gap; gap *= 1.18
    return buf


def sfx_levelup():
    buf = np.zeros(int(1.4 * SR))
    for i, n in enumerate([62, 66, 69, 74, 78]):
        mix_into(buf, pluck(note_f(n + 12), 1.0, 0.997), i * 0.09, 0.6)
    return loop_reverb(buf, 0.3)


def sfx_reveal():
    buf = np.zeros(int(2.2 * SR))
    mix_into(buf, pad([note_f(n) for n in (62, 69, 74, 78)], 2.0, 2000), 0, 0.5)
    for i, n in enumerate([86, 81, 90, 93]):
        mix_into(buf, pluck(note_f(n), 1.2, 0.998), 0.2 + i * 0.15, 0.4)
    return buf


def sfx_chest():
    d = 0.6; t = t_of(d)
    creak = np.sin(2 * np.pi * (200 + 80 * np.sin(2 * np.pi * 7 * t)) * t) * np.exp(-t * 3) * 0.3
    buf = creak
    for i, n in enumerate([79, 83, 86]):
        mix_into(buf, pluck(note_f(n), 0.5, 0.996), 0.2 + i * 0.07, 0.5)
    return buf


def sfx_coin():
    d = 0.4; t = t_of(d)
    return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * 9) for f in (2093, 3136, 4186))


def sfx_hurt():
    d = 0.35; t = t_of(d)
    f = 220 - 100 * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) * 0.6 + drum(d, 140, 50, 0.6, 12)


def sfx_death():
    d = 1.5; t = t_of(d)
    f = 160 * np.exp(-t * 0.8)
    return lp_fast(saw(1, 0) + np.sin(2 * np.pi * np.cumsum(f) / SR), 800) * np.exp(-t * 1.5) + lp_fast(noise(d), 300) * np.exp(-t * 2) * 0.5


def sfx_growl():
    d = 0.8; t = t_of(d)
    f = 90 + 20 * np.sin(2 * np.pi * 9 * t)
    x = saw(1, 0) * 0 + lp_fast(saw(f, t) * (0.6 + 0.4 * rng.normal(0, 1, len(t))), 600)
    return x * np.sin(np.pi * t / d)


def sfx_heal():
    buf = np.zeros(int(1.2 * SR))
    for i, n in enumerate([72, 76, 79, 84, 88]):
        mix_into(buf, np.sin(2 * np.pi * note_f(n) * t_of(0.8)) * env_adsr(int(0.8 * SR), 0.02, 0.2, 0.4, 0.5), i * 0.07, 0.4)
    return loop_reverb(buf, 0.4)


def sfx_gate():
    d = 1.6; t = t_of(d)
    rumble = lp_fast(noise(d), 200, 3) * 2
    grind = np.sin(2 * np.pi * (60 + 10 * np.sin(2 * np.pi * 3 * t)) * t) * 0.5
    return (rumble + grind) * np.sin(np.pi * t / d)


def sfx_bell():
    d = 3.0; t = t_of(d)
    return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) * a for f, k, a in ((220, 0.9, 1), (440, 1.2, 0.6), (523, 1.6, 0.4), (660, 2, 0.35), (880, 2.6, 0.2)))


def sfx_roar():
    d = 1.6; t = t_of(d)
    f = 70 + 30 * np.sin(np.pi * t / d)
    x = lp_fast(saw(f, t) + saw(f * 1.5, t) * 0.6 + rng.normal(0, 0.8, len(t)), 700)
    return x * np.sin(np.pi * t / d) ** 0.5


if __name__ == "__main__":
    jobs = {
        "music_explore": music_explore, "music_title": music_title, "music_combat": music_combat, "music_boss": music_boss,
        "amb_forest": amb_forest, "amb_night": amb_night, "amb_fire": amb_fire,
        "swing": sfx_swing, "swing_heavy": lambda: sfx_swing(True), "hit": sfx_hit, "hit_metal": lambda: sfx_hit(True),
        "arrow": sfx_arrow, "magic": sfx_magic, "explosion": sfx_explosion, "step": sfx_step, "ui": sfx_ui,
        "dice": sfx_dice, "levelup": sfx_levelup, "reveal": sfx_reveal, "chest": sfx_chest, "coin": sfx_coin,
        "hurt": sfx_hurt, "death": sfx_death, "growl": sfx_growl, "heal": sfx_heal, "gate": sfx_gate, "bell": sfx_bell,
        "roar": sfx_roar,
    }
    for name, fn in jobs.items():
        write(name, fn())
        print("ok", name)
