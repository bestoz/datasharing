// Sesler: tarayıcıda üretilir, dosya gerekmez. Ayarlardan açılıp kapanır.
// Tarayıcılar sesi ancak ilk dokunuştan sonra çalmaya izin verir.

type Prefs = { fx: boolean; ambience: boolean };
const KEY = 'kepenk-sound';

let prefs: Prefs = { fx: true, ambience: true };
try {
  const raw = localStorage.getItem(KEY);
  if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
} catch {
  /* depolama yok */
}

const listeners = new Set<() => void>();
export const soundPrefs = () => prefs;
export function setSoundPrefs(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* depolama yok */
  }
  if (!prefs.ambience) stopAmbience();
  else startAmbienceNow();
  listeners.forEach((f) => f());
}
export const onSoundPrefs = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
function ac() {
  if (!ctx) {
    const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext) as typeof AudioContext | undefined;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

// ilk dokunuşta sesi aç
if (typeof window !== 'undefined') {
  const unlock = () => {
    const c = ac();
    if (c) void c.resume().then(startAmbienceNow);
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

const last: Record<string, number> = {};
function allow(kind: string, gapMs: number) {
  const now = performance.now();
  if (now - (last[kind] ?? -1e9) < gapMs) return false;
  last[kind] = now;
  return true;
}

function tone(freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(master);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.05);
}

function noiseBuffer(c: AudioContext, seconds: number, brown = false) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      lastOut = (lastOut + 0.02 * w) / 1.02;
      d[i] = lastOut * 3.5;
    } else d[i] = w;
  }
  return buf;
}

/** Kasa: ay kârla kapanınca yumuşak bir çınlama (her müşteride çalmaz) */
export function playCoin() {
  if (!prefs.fx || !allow('coin', 4000)) return;
  tone(659, 0, 0.35, 0.022);
  tone(988, 0.09, 0.5, 0.018);
}

/** Kepenk: tırtıklı metal sesi */
export function playShutter(up: boolean) {
  if (!prefs.fx || !allow('shutter', 1500)) return;
  const c = ac();
  if (!c || !master) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.9);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3;
  bp.frequency.setValueAtTime(up ? 500 : 1100, c.currentTime);
  bp.frequency.linearRampToValueAtTime(up ? 1100 : 450, c.currentTime + 0.85);
  const g = c.createGain();
  // tırtık: hızlı açılıp kapanan ses
  const lfo = c.createOscillator();
  lfo.type = 'square';
  lfo.frequency.value = 28;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  g.gain.setValueAtTime(0.035, c.currentTime);
  g.gain.linearRampToValueAtTime(0.0, c.currentTime + 0.9);
  src.connect(bp).connect(g).connect(master);
  src.start();
  lfo.start();
  src.stop(c.currentTime + 0.9);
  lfo.stop(c.currentTime + 0.9);
}

/** Olay penceresi: yumuşak zil */
export function playDing() {
  if (!prefs.fx || !allow('ding', 800)) return;
  tone(660, 0, 0.55, 0.026);
  tone(990, 0.02, 0.45, 0.012);
}

/** Seçim: kısa tık */
export function playClick() {
  if (!prefs.fx || !allow('click', 120)) return;
  tone(440, 0, 0.04, 0.015);
}

/** Rozet: neşeli dört nota */
export function playBadge() {
  if (!prefs.fx || !allow('badge', 1500)) return;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, 0.045, 'triangle'));
}

// ---------- sokak uğultusu ----------
// Alçak bir uğultu, arada geçen bir araba, gündüz kuş sesi. Gece daha sessiz.
let amb: { src: AudioBufferSourceNode; gain: GainNode; timer: number } | null = null;
let wantAmb = false;
let ambDark = 0;

function carPass(c: AudioContext, out: AudioNode) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 2.6, true);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.9;
  const t = c.currentTime;
  bp.frequency.setValueAtTime(260, t);
  bp.frequency.linearRampToValueAtTime(520, t + 1.2);
  bp.frequency.linearRampToValueAtTime(300, t + 2.5);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5, t + 1.2);
  g.gain.linearRampToValueAtTime(0.0001, t + 2.5);
  src.connect(bp).connect(g).connect(out);
  src.start();
  src.stop(t + 2.6);
}

function bird(c: AudioContext, out: AudioNode) {
  const t = c.currentTime;
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    const s = t + i * 0.16;
    const f = 2600 + Math.random() * 900;
    o.frequency.setValueAtTime(f, s);
    o.frequency.exponentialRampToValueAtTime(f * 1.35, s + 0.07);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.05, s + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.1);
    o.connect(g).connect(out);
    o.start(s);
    o.stop(s + 0.12);
  }
}

function startAmbienceNow() {
  if (amb || !wantAmb || !prefs.ambience) return;
  const c = ctx;
  if (!c || !master || c.state !== 'running') return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 4, true);
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 650;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(level(), c.currentTime + 2);
  src.connect(lp).connect(gain).connect(master);
  src.start();
  // ara sıra sokak sesleri
  let next = performance.now() + 5000 + Math.random() * 6000;
  const timer = window.setInterval(() => {
    if (!amb || !ctx || ctx.state !== 'running' || document.hidden) return;
    if (performance.now() < next) return;
    next = performance.now() + 7000 + Math.random() * 12000;
    if (ambDark < 0.5 && Math.random() < 0.45) bird(ctx, amb.gain);
    else if (Math.random() < (ambDark < 0.5 ? 0.9 : 0.4)) carPass(ctx, amb.gain);
  }, 1000);
  amb = { src, gain, timer };
}

const level = () => 0.06 * (1 - ambDark * 0.55);

/** Oyun ekranındayken açık tut. İlk dokunuştan önce istenirse dokununca başlar. */
export function setAmbience(on: boolean) {
  wantAmb = on;
  if (on) startAmbienceNow();
  else stopAmbience();
}

/** Sahnenin karanlığına göre uğultuyu kıs (0 gündüz, 1 gece) */
export function ambienceDark(d: number) {
  if (Math.abs(d - ambDark) < 0.05) return;
  ambDark = d;
  if (amb && ctx) amb.gain.gain.setTargetAtTime(level(), ctx.currentTime, 1.5);
}

export function stopAmbience() {
  if (!amb || !ctx) return;
  const a = amb;
  amb = null;
  clearInterval(a.timer);
  a.gain.gain.cancelScheduledValues(ctx.currentTime);
  a.gain.gain.setValueAtTime(a.gain.gain.value, ctx.currentTime);
  a.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
  a.src.stop(ctx.currentTime + 0.7);
}

// sekme arkaya geçince sustur, dönünce devam
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume().then(startAmbienceNow);
  });
}
