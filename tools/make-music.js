/* Original looping soundtrack for Blocky Trails. Run: node tools/make-music.js */
const fs = require('fs');
const path = require('path');
const SR = 22050, BPM = 136, BEAT = 60 / BPM, BARS = 8, BEATS = BARS * 4;
const DUR = BEATS * BEAT, N = Math.round(DUR * SR);
const TAU = Math.PI * 2;
let seed = 0x51f15e;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function noise() { return rnd() * 2 - 1; }
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
const mix = new Float32Array(N);
function addBuf(startSec, buf, gain) {
  gain = gain == null ? 1 : gain;
  let start = Math.round(startSec * SR);
  const len = buf.length;
  for (let n = 0; n < len; n++) {
    let i = start + n;
    if (i >= N) i %= N; else if (i < 0) { i %= N; if (i < 0) i += N; }
    mix[i] += buf[n] * gain;
  }
}

/* ---------- drum voices ---------- */
function kick(vel) {
  const len = Math.round(0.42 * SR), b = new Float32Array(len);
  let ph = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const f = 46 + 96 * Math.exp(-t * 32);
    ph += TAU * f / SR;
    const env = Math.exp(-t * 8.2) * (1 - Math.exp(-t * 600));
    const body = Math.sin(ph) * 0.82 + Math.tanh(Math.sin(ph) * 1.8) * 0.22;
    const click = noise() * Math.exp(-t * 260) * 0.22;
    const tail = t > 0.34 ? Math.max(0, 1 - (t - 0.34) / 0.08) : 1;
    b[n] = (body + click) * env * vel * tail;
  }
  return b;
}
function tom(freq, vel) {
  const len = Math.round(0.28 * SR), b = new Float32Array(len);
  let ph = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const f = freq * (0.62 + 0.38 * Math.exp(-t * 20));
    ph += TAU * f / SR;
    const env = Math.exp(-t * 11) * (1 - Math.exp(-t * 420));
    const click = noise() * Math.exp(-t * 190) * 0.16;
    b[n] = (Math.sin(ph) * 0.9 + Math.sin(ph * 2.03) * 0.15 + click) * env * vel;
  }
  return b;
}
function snare(vel, ghost) {
  const len = Math.round((ghost ? 0.14 : 0.32) * SR), b = new Float32Array(len);
  let hp = 0, prev = 0, ph = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const nz = noise();
    hp = 0.82 * (hp + nz - prev); prev = nz;
    ph += TAU * 188 / SR;
    const env = Math.exp(-t * (ghost ? 44 : 18)) * (1 - Math.exp(-t * 900));
    const tone = Math.sin(ph) * 0.38 + Math.sin(ph * 1.5) * 0.16;
    const burst = Math.exp(-t * 90) * 0.45;
    const tail = t > len / SR - 0.03 ? Math.max(0, (len / SR - t) / 0.03) : 1;
    b[n] = (tone * Math.exp(-t * 30) + hp * (0.55 + burst)) * env * vel * tail;
  }
  return b;
}
function hat(vel, open) {
  const dur = open ? 0.26 : 0.075, len = Math.round(dur * SR), b = new Float32Array(len);
  let hp = 0, prev = 0, p2 = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const nz = noise();
    hp = 0.90 * (hp + nz - prev); prev = nz;
    p2 += TAU * 8120 / SR;
    const metal = Math.sin(p2) * 0.10;
    const env = Math.exp(-t * (open ? 13 : 75)) * (1 - Math.exp(-t * 1800));
    const tail = t > dur - 0.012 ? Math.max(0, (dur - t) / 0.012) : 1;
    b[n] = (hp * 0.8 + metal) * env * vel * tail;
  }
  return b;
}
function shaker(vel) {
  const len = Math.round(0.07 * SR), b = new Float32Array(len);
  let hp = 0, prev = 0, lp = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const nz = noise();
    hp = 0.72 * (hp + nz - prev); prev = nz;
    lp += (hp - lp) * 0.5;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * 62);
    b[n] = lp * env * vel;
  }
  return b;
}
function crash(vel) {
  const dur = 1.6, len = Math.round(dur * SR), b = new Float32Array(len);
  let hp = 0, hp2 = 0, prev = 0, lp = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const nz = noise();
    hp = 0.94 * (hp + nz - prev); prev = nz;
    hp2 = 0.7 * (hp2 + hp);
    lp += (hp2 - lp) * 0.35;
    const env = Math.exp(-t * 3.2) * (1 - Math.exp(-t * 300));
    const tail = t > dur - 0.15 ? Math.max(0, (dur - t) / 0.15) : 1;
    b[n] = lp * env * vel * tail;
  }
  return b;
}
function riser(dur, vel) {
  const len = Math.round(dur * SR), b = new Float32Array(len);
  let hp = 0, prev = 0, lp = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR, u = t / dur;
    const nz = noise();
    hp = 0.86 * (hp + nz - prev); prev = nz;
    const fc = 260 + 5200 * u * u;
    const a = clamp(1 - Math.exp(-TAU * fc / SR), 0.02, 0.98);
    lp += (hp - lp) * a;
    const env = Math.pow(u, 2.1) * (u > 0.96 ? (1 - u) / 0.04 : 1);
    b[n] = lp * env * vel;
  }
  return b;
}

/* ---------- pitched voices ---------- */
function bassNote(midi, durSec, vel) {
  const f0 = mtof(midi), rel = 0.06, len = Math.round((durSec + rel) * SR), b = new Float32Array(len);
  let p1 = 0, p2 = 0, p3 = 0, lp = 0, lp2 = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    p1 += TAU * f0 / SR; p2 += TAU * f0 * 1.004 / SR; p3 += TAU * f0 * 0.5 / SR;
    const saw = 2 * ((p1 / TAU) % 1) - 1;
    const sq = ((p2 / TAU) % 1) < 0.5 ? 1 : -1;
    const sub = Math.sin(p3);
    const raw = saw * 0.58 + sq * 0.24 + sub * 0.34;
    const fc = 190 + 900 * Math.exp(-t * 9);
    const a = clamp(1 - Math.exp(-TAU * fc / SR), 0.01, 0.95);
    lp += (raw - lp) * a; lp2 += (lp - lp2) * a;
    let env = (1 - Math.exp(-t * 420)) * (0.62 + 0.38 * Math.exp(-t * 7));
    if (t > durSec) env *= Math.max(0, 1 - (t - durSec) / rel);
    b[n] = Math.tanh(lp2 * 1.5) * env * vel;
  }
  return b;
}
function powerChord(root, durSec, full, vel) {
  const freqs = [mtof(root), mtof(root + 7), mtof(root + 12)];
  const rel = full ? 0.14 : 0.035, len = Math.round((durSec + rel) * SR), b = new Float32Array(len);
  const ph = new Float32Array(6);
  const det = [0.9965, 1.0035];
  const tau = full ? 0.42 : 0.055;
  const fcBase = full ? 2400 : 780;
  let lp = 0, lp2 = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    let s = 0;
    for (let k = 0; k < freqs.length; k++) {
      for (let d = 0; d < 2; d++) {
        const idx = k * 2 + d;
        ph[idx] += TAU * freqs[k] * det[d] / SR;
        if (ph[idx] > TAU) ph[idx] -= TAU;
        s += 2 * (ph[idx] / TAU) - 1;
      }
    }
    const fc = fcBase * (0.62 + 0.38 * Math.exp(-t * (full ? 9 : 28)));
    const a = clamp(1 - Math.exp(-TAU * fc / SR), 0.01, 0.98);
    lp += (s - lp) * a; lp2 += (lp - lp2) * a;
    const drive = full ? 2.4 : 1.4;
    let env = (1 - Math.exp(-t * 650)) * (0.55 + 0.45 * Math.exp(-t / tau));
    if (t > durSec) env *= Math.max(0, 1 - (t - durSec) / rel);
    b[n] = Math.tanh(lp2 * drive) * env * vel * 0.24;
  }
  return b;
}
function ksPluck(midi, durSec, bright, vel) {
  const freq = mtof(midi);
  const L = Math.max(2, Math.round(SR / freq - 0.5));
  const line = new Float32Array(L);
  let lp = 0, mean = 0;
  for (let i = 0; i < L; i++) { lp += ((rnd() * 2 - 1) - lp) * (0.32 + 0.55 * bright); line[i] = lp; mean += lp; }
  mean /= L;
  for (let i = 0; i < L; i++) line[i] -= mean;
  const decay = 0.9945 + 0.0018 * bright;
  const len = Math.round(durSec * SR), b = new Float32Array(len);
  let idx = 0;
  for (let n = 0; n < len; n++) {
    const cur = line[idx];
    const nxt = line[(idx + 1) % L];
    b[n] = cur * (1 - Math.exp(-n / SR * 900));
    line[idx] = (cur * 0.5 + nxt * 0.5) * decay;
    idx = (idx + 1) % L;
  }
  const fade = Math.min(len, Math.round(0.04 * SR));
  for (let i = 0; i < fade; i++) b[len - 1 - i] *= i / fade;
  return b;
}
function padChord(notes, durSec, vel) {
  const rel = 0.35, len = Math.round((durSec + rel) * SR), b = new Float32Array(len);
  const freqs = notes.map(mtof);
  const ph = new Float32Array(freqs.length * 2);
  let lp = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    let s = 0;
    for (let k = 0; k < freqs.length; k++) {
      const vib = 1 + 0.0025 * Math.sin(TAU * 0.31 * t + k);
      ph[k * 2] = (ph[k * 2] + TAU * freqs[k] * vib / SR) % TAU;
      ph[k * 2 + 1] = (ph[k * 2 + 1] + TAU * freqs[k] * 1.004 * vib / SR) % TAU;
      const w1 = 2 * (ph[k * 2] / TAU) - 1;
      const pq = ph[k * 2 + 1] / TAU;
      const tri = 2 * Math.abs(2 * pq - 1) - 1;
      s += tri * 0.5 + w1 * 0.3;
    }
    const a = clamp(1 - Math.exp(-TAU * 900 / SR), 0.01, 0.9);
    lp += (s - lp) * a;
    let env = Math.min(1, t / 0.22);
    if (t > durSec) env *= Math.max(0, 1 - (t - durSec) / rel);
    b[n] = lp * env * vel / freqs.length;
  }
  return b;
}
function leadNote(midi, durSec, vel) {
  const rel = 0.09, len = Math.round((durSec + rel) * SR), b = new Float32Array(len);
  const base = mtof(midi);
  let ph = 0, lp = 0, lp2 = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SR;
    const vibDepth = 0.0055 * clamp((t - 0.08) / 0.18, 0, 1);
    const f = base * (1 + vibDepth * Math.sin(TAU * 5.4 * t));
    ph += TAU * f / SR;
    const p = ph / TAU % 1;
    const pulse = p < 0.34 ? 1 : -1;
    const tri = 2 * Math.abs(2 * p - 1) - 1;
    const pulseAC = pulse + 0.32;
    const raw = pulseAC * 0.52 + tri * 0.42;
    const a = clamp(1 - Math.exp(-TAU * 3400 / SR), 0.01, 0.98);
    lp += (raw - lp) * a; lp2 += (lp - lp2) * a;
    let env = (1 - Math.exp(-t * 500)) * (0.72 + 0.28 * Math.exp(-t * 14));
    if (t > durSec) env *= Math.max(0, 1 - (t - durSec) / rel);
    b[n] = Math.tanh(lp2 * 1.6) * env * vel;
  }
  return b;
}

/* ---------- arrangement ---------- */
const CH = {
  Am: { root: 45, power: 45, arp: [57, 60, 64, 69], pad: [57, 60, 64, 69] },
  F:  { root: 41, power: 41, arp: [53, 57, 60, 65], pad: [53, 57, 60] },
  C:  { root: 36, power: 48, arp: [60, 64, 67, 72], pad: [60, 64, 67] },
  G:  { root: 43, power: 43, arp: [55, 59, 62, 67], pad: [55, 59, 62] }
};
const BARS_CH = ['Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'Am'];
const BASS_OFF = [
  [0, 0, 7, 0, 12, 0, 7, 10],
  [0, 0, 7, 0, 12, 0, 7, 0],
  [0, 0, 7, 0, 12, 0, 7, 4],
  [0, 0, 7, 0, 12, 0, 7, 0],
  [0, 0, 7, 0, 12, 0, 7, 10],
  [0, 0, 7, 0, 12, 0, 7, 0],
  [0, 0, 7, 0, 12, 0, 7, 3],
  [0, 0, 7, 0, 0, 0, 7, 0]
];
const LEAD = [
  [[69, 0, .5], [72, .5, .5], [76, 1, 1], [74, 2, .5], [72, 2.5, .5], [69, 3, .75]],
  [[72, .25, .5], [74, .75, .5], [76, 1.25, .75], [79, 2, .5], [76, 2.5, .5], [74, 3, .75]],
  [[69, 0, .5], [72, .5, .5], [77, 1, 1], [76, 2, .5], [72, 2.5, .5], [69, 3, .75]],
  [[67, 0, .5], [69, .5, .5], [72, 1, .75], [74, 1.75, .5], [72, 2.35, .55], [69, 2.95, .55], [67, 3.5, .35]],
  [[76, 0, .5], [79, .5, .5], [76, 1, 1], [74, 2, .5], [76, 2.5, .5], [72, 3, .75]],
  [[74, 0, .5], [76, .5, .5], [79, 1, 1], [76, 2, .5], [74, 2.5, .5], [72, 3, .75]],
  [[74, 0, .5], [79, .5, .5], [71, 1, 1], [74, 2, .5], [76, 2.5, .5], [74, 3, .75]],
  [[74, 0, .5], [71, .5, .5], [67, 1, .75], [72, 1.85, .45], [76, 2.35, .5], [74, 2.9, .5], [72, 3.45, .45]]
];

for (let b = 0; b < BARS; b++) {
  const t0 = b * 4 * BEAT;
  const name = BARS_CH[b], ch = CH[name];
  const isFill = (b === 3 || b === 7);
  /* drums */
  addBuf(t0 + 0 * BEAT / 4, kick(1.0));
  if (b !== 7) addBuf(t0 + 8 * BEAT / 4, kick(0.95));
  if (b % 2 === 0 && b !== 7) addBuf(t0 + 10 * BEAT / 4, kick(0.78));
  if (b % 2 === 1 && b !== 7) { addBuf(t0 + 6 * BEAT / 4, kick(0.75)); addBuf(t0 + 14 * BEAT / 4, kick(0.55)); }
  if (b === 3) { addBuf(t0 + 14 * BEAT / 4, tom(150, 0.6)); addBuf(t0 + 15 * BEAT / 4, tom(118, 0.7)); }
  /* snare */
  if (b !== 7) { addBuf(t0 + 4 * BEAT / 4, snare(0.95, false)); addBuf(t0 + 12 * BEAT / 4, snare(0.95, false)); }
  else {
    addBuf(t0 + 4 * BEAT / 4, snare(0.95, false));
    const tomPitch = [185, 170, 155, 140, 126, 112, 98, 86], tomStep = [8, 9, 10, 11, 12, 13, 14, 15];
    for (let k = 0; k < 8; k++) addBuf(t0 + tomStep[k] * BEAT / 4, tom(tomPitch[k], 0.55 + k * 0.055));
    addBuf(t0 + 13 * BEAT / 4, snare(0.45, false));
    addBuf(t0 + 15 * BEAT / 4, snare(0.7, false));
  }
  if (b !== 3 && b !== 7 && b % 2 === 0) addBuf(t0 + 15 * BEAT / 4, snare(0.26, true));
  /* hats + shaker + tambourine */
  const hv = [0.95, 0.30, 0.58, 0.30, 0.82, 0.30, 0.62, 0.30, 0.90, 0.30, 0.58, 0.30, 0.82, 0.30, 0.66, 0.34];
  for (let s = 0; s < 16; s++) {
    let v = hv[s];
    const open = (s === 6 || s === 14) && (b % 2 === 0 || b === 7);
    addBuf(t0 + s * BEAT / 4, hat(v, open), 0.17);
    addBuf(t0 + s * BEAT / 4, shaker(s % 4 === 2 ? 0.9 : (s % 2 === 0 ? 0.55 : 0.32)), 0.085);
    if (b >= 4 && (s === 2 || s === 10)) addBuf(t0 + s * BEAT / 4, hat(0.75, true), 0.075);
  }
  /* bass */
  for (let s = 0; s < 8; s++) {
    let root = ch.root;
    if (b === 7 && s >= 4) root = 45;
    const midi = root + BASS_OFF[b][s];
    const accent = (s % 2 === 0) ? 0.95 : 0.78;
    addBuf(t0 + s * BEAT / 2, bassNote(midi, BEAT * 0.39, accent * 0.34));
  }
  /* rhythm power chords */
  const rhythm = [
    { s: 0, full: true, dur: 0.68 }, { s: 1, full: false, dur: 0.18 }, { s: 2, full: false, dur: 0.20 },
    { s: 3, full: true, dur: 0.44 }, { s: 4, full: true, dur: 0.82 }, { s: 5, full: false, dur: 0.18 },
    { s: 6, full: false, dur: 0.20 }, { s: 7, full: true, dur: 0.48 }
  ];
  for (const r of rhythm) {
    let cc = ch;
    if (b === 7) cc = (r.s < 4) ? CH.G : CH.Am;
    const ts = t0 + r.s * BEAT / 2;
    const accent = r.full ? (r.s === 0 || r.s === 4 ? 0.95 : 0.8) : (r.s % 2 === 0 ? 0.7 : 0.58);
    const strum = powerChord(cc.power, r.full ? r.dur * BEAT : r.dur * BEAT, r.full, accent);
    addBuf(ts, strum, r.full ? 0.95 : 0.85);
  }
  /* arpeggio KS with wrapped echoes */
  const arpIdx = [0, 1, 2, 3, 1, 2, 3, 2, 0, 1, 2, 3, 1, 2, 3, 1];
  for (let s = 0; s < 16; s++) {
    if ((b % 2 === 1) && (s === 6 || s === 14)) continue;
    let ac = ch;
    if (b === 7) ac = s < 8 ? CH.G : CH.Am;
    const midi = ac.arp[arpIdx[s]];
    const acc = s % 4 === 0 ? 0.95 : s % 4 === 2 ? 0.62 : 0.38;
    const ts = t0 + s * BEAT / 4;
    const br = 0.55 + (s % 4 === 0 ? 0.25 : 0);
    const pl = ksPluck(midi, 0.42, br, acc);
    const g = 0.115;
    addBuf(ts, pl, g);
    addBuf(ts + 0.75 * BEAT, pl, g * 0.34);
    addBuf(ts + 1.5 * BEAT, pl, g * 0.14);
    addBuf(ts + 2.25 * BEAT, pl, g * 0.055);
  }
  /* pad */
  if (b === 7) {
    addBuf(t0, padChord(CH.G.pad, 2 * BEAT, 0.21), 0.42);
    addBuf(t0 + 2 * BEAT, padChord(CH.Am.pad, 2 * BEAT, 0.23), 0.42);
  } else {
    addBuf(t0, padChord(ch.pad, 4 * BEAT, 0.22), 0.42);
  }
  /* lead */
  for (const [midi, beatOff, dBeats] of LEAD[b]) {
    const vel = (beatOff === 0 ? 0.95 : 0.82);
    const ts = t0 + beatOff * BEAT;
    const note = leadNote(midi, dBeats * BEAT * 0.86, vel);
    addBuf(ts, note, 0.145);
    addBuf(ts + 0.75 * BEAT, note, 0.145 * 0.25);
    addBuf(ts + 1.5 * BEAT, note, 0.145 * 0.10);
  }
}

/* crashes, riser */
addBuf(0, crash(0.95), 0.22);
addBuf(16 * BEAT, crash(0.9), 0.20);
addBuf(31 * BEAT, riser(BEAT, 0.55), 0.26);
/* pickup crash on bar 7 start quietly */
addBuf(24 * BEAT, crash(0.5), 0.10);

/* ---------- master ---------- */
let peak = 0, sumSq = 0;
for (let i = 0; i < N; i++) {
  // gentle highpass to remove DC / rumble (circular to keep loop seamless)
  const cur = mix[i];
  const a = Math.abs(cur); if (a > peak) peak = a;
}
const pre = 0.88 / Math.max(0.0001, peak);
for (let i = 0; i < N; i++) {
  const v = Math.tanh(mix[i] * pre * 1.15) / Math.tanh(1.15); // soft saturation, preserves loop
  mix[i] = clamp(v * 0.92, -1, 1);
  sumSq += mix[i] * mix[i];
}
let peak2 = 0; for (let i = 0; i < N; i++) { const a = Math.abs(mix[i]); if (a > peak2) peak2 = a; }
const rms = Math.sqrt(sumSq / N);
const seam = Math.abs(mix[0] - mix[N - 1]);

const dataLen = N * 2;
const out = Buffer.alloc(44 + dataLen);
out.write('RIFF', 0); out.writeUInt32LE(36 + dataLen, 4); out.write('WAVE', 8);
out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
out.write('data', 36); out.writeUInt32LE(dataLen, 40);
for (let i = 0; i < N; i++) out.writeInt16LE(Math.round(clamp(mix[i], -1, 1) * 32767), 44 + i * 2);
const outDir = path.join(__dirname, '..', 'assets', 'audio');
fs.mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, 'music.wav');
fs.writeFileSync(file, out);
console.log(JSON.stringify({ file, sr: SR, seconds: +(N / SR).toFixed(3), frames: N, bytes: out.length, peak: +peak.toFixed(3), normalizedPeak: +peak2.toFixed(3), rms: +rms.toFixed(3), seamDiff: +seam.toFixed(4) }));
