"""Original music and the game's own sound effects for a promo video: sound.py sound.json out.wav"""
import json, sys, wave
import numpy as np

j = json.load(open(sys.argv[1])); SR = 44100; D = j["length"]; PLAY = j["play"]; n = int(SR * D); mix = np.zeros(n); rng = np.random.default_rng(j["tune"])

def add(t, s, v=1.0):
    i = int(t * SR)
    if 0 <= i < n: s = s[: n - i]; mix[i : i + len(s)] += s * v

def tone(f, d, kind="tri", dec=6):
    t = np.arange(int(SR * d)) / SR; p = f * t
    w = 2 * np.abs(2 * (p % 1) - 1) - 1 if kind == "tri" else np.sign(np.sin(2 * np.pi * p)) * 0.6
    return w * np.exp(-dec * t) * np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.01)

def noise(d, k, dec): x = rng.normal(0, 1, int(SR * d)); return np.convolve(x, np.ones(k) / k, "same") * np.exp(-dec * np.arange(len(x)) / SR)
def kick(): t = np.arange(int(SR * 0.22)) / SR; return np.sin(2 * np.pi * (48 * t + 102 * (1 - np.exp(-28 * t)) / 28)) * np.exp(-14 * t)
def hat(d): return np.diff(noise(d, 1, 70), prepend=0) * 0.5
def snare(): t = np.arange(int(SR * 0.16)) / SR; return noise(0.16, 1, 24)[: len(t)] * 0.5 + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-24 * t)
hz = lambda k: 440 * 2 ** ((k - 69) / 12)

# A new tune each time: speed, key, chords and melody come from the tune number.
b = 60 / rng.integers(118, 146); key = int(rng.integers(-4, 5))
prog = [[(45, [69, 72, 76]), (41, [65, 69, 72]), (48, [67, 72, 76]), (43, [67, 71, 74])], [(48, [67, 72, 76]), (43, [67, 71, 74]), (45, [69, 72, 76]), (41, [65, 69, 72])], [(41, [65, 69, 72]), (43, [67, 71, 74]), (45, [69, 72, 76]), (48, [67, 72, 76])], [(45, [69, 72, 76]), (43, [67, 71, 74]), (41, [65, 69, 72]), (43, [67, 71, 74])]][int(rng.integers(4))]
mel = rng.integers(0, 3, 16); up = rng.random(16) < 0.25; beat = 0
while beat * b < D - 1.6:
    t = beat * b; root, ch = prog[(beat // 4) % 4]; on = t <= PLAY
    if on: add(t, kick(), 0.55); add(t + b / 2, hat(0.05), 0.16); add(t, hat(0.03), 0.07)
    if on and beat % 2: add(t, snare(), 0.2)
    for h in range(2): add(t + h * b / 2, tone(hz(root + key + 12 * h), b * 0.48, "tri", 5), 0.22)
    for q in range(4): k = (beat * 4 + q) % 16; add(t + q * b / 4, tone(hz(ch[mel[k]] + key + 12 * up[k]), 0.2, "sq", 14), 0.055)
    beat += 1
for k in prog[0][1] + [prog[0][0] + 12]: add(beat * b, tone(hz(k + key), 1.5, "tri", 2.4), 0.14)

for T, f, d, kind, vol, to in j["sounds"]:
    at = T - j["from"]
    if at > PLAY: continue
    t = np.arange(int(SR * d)) / SR; ph = 2 * np.pi * np.cumsum(f * (to / f) ** (t / d)) / SR; s = np.sin(ph)
    w = {"triangle": 2 / np.pi * np.arcsin(s), "sine": s, "square": np.sign(s) * 0.7, "sawtooth": 2 * ((ph / 2 / np.pi) % 1) - 1}[kind]
    add(at, w * np.exp(-6 * t / d) * np.minimum(1, (d - t) / 0.005), min(0.5, vol * 5))
    if kind == "sawtooth": add(at, noise(0.5, 9, 9), 0.7)
x = noise(0.4, 5, 0); add(PLAY - 0.05, x * np.sin(np.pi * np.arange(len(x)) / len(x)) ** 2, 0.18)
mix = np.tanh(mix * 1.25); mix *= 0.82 / np.abs(mix).max(); k = int(0.3 * SR); mix[-k:] *= np.linspace(1, 0, k)
with wave.open(sys.argv[2], "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())
