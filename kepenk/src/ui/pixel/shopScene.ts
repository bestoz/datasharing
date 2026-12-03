// Prosedürel pixel art dükkan sahnesi (240x135)
import { drawText, fitText, textWidth, drawStyled, fitStyled, styledWidth } from './font';
import { DECOR_MAP } from '../../game/data/decor';
import type { Weather } from '../../game/types';
import { bikeRider, cumba, lookOf, mix, roofTop, tramLine, wallStripes, windowDeco, type CityLook, type StreetState } from './cityLook';

export const SW = 240;
export const SH = 135;

export interface SceneModel {
  lineId: string;
  tier: number;
  name: string;
  style: string;
  sign: string;
  addons: string[];
  depts: string[];
  staff: number;
  ownerHere: boolean;
  ownerFemale?: boolean;
  traffic: number; // 0..1 müşteri yoğunluğu
  weather: Weather;
  closed: boolean;
  closedReason: string;
  windowsBroken: boolean;
  flooded: boolean;
  broken: boolean;
  decorCond: number;
  cat: boolean;
  leftTrade: string;
  rightTrade: string;
  campaign: boolean;
  online: boolean;
  signFont?: string;
  signFg?: string;
  signBg?: string;
  queue?: number;
  vans?: number;
  delivery?: boolean;
  brandColor?: string;
  seed: number;
  city?: string;
  tod?: number; // görsel saat (0-24)
  ownerSpot?: number; // 0 tezgah, 1 dükkanın başı, 2-3 ofis
  openH?: number;
  closeH?: number;
  night?: boolean; // içeride hesaplanır
  /** kepenkte sprey boya: karalama kat sayısı ya da sanatsal kepenk resmi */
  graffiti?: { kind: 'tag' | 'mural'; n: number; seed: number };
  /** takvime göre vitrin süsü */
  fest?: Fest;
}
export type Fest = 'ramazan' | 'bayram' | 'yilbasi' | 'milli';

export interface Walker {
  x: number;
  dir: 1 | -1;
  speed: number;
  shirt: string;
  pants: string;
  hair: string;
  skin: string;
  enter: boolean;
  phase: number;
  bag: boolean;
}

export interface SceneState extends StreetState {
  coins: { x: number; y: number; life: number }[];
  courier: { x: number; dir: 1 | -1; stop: number; state: number } | null;
  walkers: Walker[];
  drops: { x: number; y: number }[];
  car: { x: number; color: string; dir: 1 | -1 } | null;
  lastSpawn: number;
}

export const newSceneState = (): SceneState => ({ coins: [], courier: null, walkers: [], drops: [], car: null, lastSpawn: 0 });

const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const SHIRTS = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#f39c12', '#16a085', '#d35400', '#7f8c8d', '#2c3e50', '#e84393', '#fdcb6e'];
const PANTS = ['#2c3e50', '#34495e', '#1e272e', '#576574', '#6d4c41', '#2d3436'];
const HAIRS = ['#2d1b0e', '#4a2c17', '#1b1b1b', '#7b4a2b', '#c9a35c', '#9e9e9e', '#d7d7d7'];

let rs = 1;
const srand = (seed: number) => (rs = seed >>> 0 || 1);
const r = () => {
  rs ^= rs << 13;
  rs ^= rs >>> 17;
  rs ^= rs << 5;
  return ((rs >>> 0) % 10000) / 10000;
};
const rp = <T,>(a: T[]) => a[Math.floor(r() * a.length)];

function rect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function px(c: CanvasRenderingContext2D, x: number, y: number, col: string) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), 1, 1);
}
function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const rr = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const gg = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const bb = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return `#${((rr << 16) | (gg << 8) | bb).toString(16).padStart(6, '0')}`;
}

export function person(c: CanvasRenderingContext2D, x: number, yb: number, w: Pick<Walker, 'shirt' | 'pants' | 'hair' | 'skin' | 'bag'>, frame: number, half = false) {
  const X = Math.round(x);
  const top = yb - 11;
  rect(c, X + 1, top, 3, 1, w.hair);
  rect(c, X + 1, top + 1, 3, 2, w.skin);
  px(c, X + 1, top + 1, w.hair);
  rect(c, X, top + 3, 5, 4, w.shirt);
  rect(c, X, top + 6, 1, 1, w.skin);
  rect(c, X + 4, top + 6, 1, 1, w.skin);
  if (half) return;
  if (frame % 2 === 0) {
    rect(c, X + 1, top + 7, 1, 4, w.pants);
    rect(c, X + 3, top + 7, 1, 4, w.pants);
  } else {
    rect(c, X + 1, top + 7, 1, 3, w.pants);
    rect(c, X + 2, top + 7, 1, 1, w.pants);
    rect(c, X + 3, top + 7, 1, 4, w.pants);
    px(c, X + 1, top + 10, w.pants);
    px(c, X, top + 10, w.pants);
  }
  if (w.bag) rect(c, X + 5, top + 6, 2, 3, '#f5f0e6');
}

const SKY: Record<Weather, [string, string]> = {
  gunesli: ['#5fb4ea', '#b9e2f7'],
  bulutlu: ['#8aa2b5', '#c6d3dc'],
  yagmur: ['#5d6d7c', '#8e9ba6'],
  saganak: ['#454f5a', '#6c7680'],
  kar: ['#a9b7c3', '#e3e9ee'],
  sicak: ['#f0a25a', '#fbe1a8'],
  firtina: ['#3a434c', '#5f6870'],
};

const LINE_ACCENT: Record<string, string> = {
  bakkal: '#e74c3c',
  manav: '#27ae60',
  cigkofte: '#c0392b',
  kahve: '#8d5524',
  kuafor: '#2980b9',
  firin: '#d68910',
  doner: '#a04000',
  kasap: '#922b21',
  kuruyemis: '#b9770e',
  telefon: '#5b6bd6',
  cicekci: '#e84393',
  lokanta: '#ca6f1e',
  waffle: '#d4a017',
  balikci: '#2a6bb0',
  kirtasiye: '#3498db',
  baklava: '#b9770e',
  pide: '#c0392b',
  oto: '#16a085',
  butik: '#8e44ad',
  petshop: '#e67e22',
  nalbur: '#7f8c8d',
  kuru: '#2c3e50',
  ayakkabi: '#6d4c41',
  emlak: '#1f6f8b',
};
export const lineColor = (id: string) => LINE_ACCENT[id] ?? '#e0a526';

const NIGHT_SKY: [string, string] = ['#141a33', '#2b3157'];
const DUSK_SKY: [string, string] = ['#d9774f', '#f5c189'];
const blend = (p: [string, string], q: [string, string], f: number): [string, string] => [mix(p[0], q[0], f), mix(p[1], q[1], f)];

export interface Visual {
  night: boolean;
  shut: number; // 0 açık, 1 kepenk tamamen kapalı
  sky: [string, string];
  sun: { x: number; y: number } | null;
  dark: number; // 0 gündüz, 1 gece
  hour?: number;
}

/** Görsel saate göre gökyüzü, karanlık ve kepenk durumu */
export function visual(m: SceneModel): Visual {
  if (m.tod === undefined) return { night: m.closed, shut: m.closed ? 1 : 0, sky: m.closed ? NIGHT_SKY : SKY[m.weather], sun: m.closed ? null : { x: 205, y: 16 }, dark: m.closed ? 1 : 0 };
  const h = m.tod;
  const day = SKY[m.weather];
  const dusk = m.weather === 'gunesli' || m.weather === 'sicak' ? DUSK_SKY : blend(DUSK_SKY, day, 0.55);
  let sk: [string, string];
  if (h < 5 || h >= 21) sk = NIGHT_SKY;
  else if (h < 6) sk = blend(NIGHT_SKY, dusk, h - 5);
  else if (h < 7.5) sk = blend(dusk, day, (h - 6) / 1.5);
  else if (h < 17.5) sk = day;
  else if (h < 19.5) sk = blend(day, dusk, (h - 17.5) / 2);
  else sk = blend(dusk, NIGHT_SKY, (h - 19.5) / 1.5);
  const dark = h < 5 || h >= 21 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : h >= 18.5 ? (h - 18.5) / 2.5 : 0;
  const o = m.openH ?? 8;
  const c = m.closeH ?? 22;
  let shut = 1;
  if (c - o >= 24) shut = 0;
  else {
    const since = (h - o + 24) % 24;
    const len = c - o;
    if (since < 0.4) shut = 1 - since / 0.4;
    else if (since < len) shut = 0;
    else if (since < len + 0.4) shut = (since - len) / 0.4;
  }
  if (m.closed) shut = 1;
  const k = (h - 6.5) / 12.5;
  const sun = k >= 0 && k <= 1 ? { x: 14 + k * 212, y: 40 - Math.sin(k * Math.PI) * 30 } : null;
  return { night: h < 5.5 || h >= 20, shut, sky: sk, sun, dark, hour: h };
}

function sky(c: CanvasRenderingContext2D, m: SceneModel, t: number, look: CityLook, V: Visual) {
  const night = V.night;
  const [a, b] = V.sky;
  skyBody(c, m, t, night, a, b, V.sun);
  look.back(c, { sky: b, night, weather: m.weather, t });
}

function skyBody(c: CanvasRenderingContext2D, m: SceneModel, t: number, night: boolean, a: string, b: string, sun: { x: number; y: number } | null) {
  for (let y = 0; y < 100; y++) {
    const f = y / 100;
    rect(c, 0, y, SW, 1, f < 0.5 ? a : b);
    if (y % 2 === 0 && f > 0.4 && f < 0.6) rect(c, 0, y, SW, 1, b);
  }
  if (night) {
    srand(m.seed + 7);
    for (let i = 0; i < 30; i++) px(c, r() * SW, r() * 50, r() > 0.5 ? '#ffffff' : '#9fb0d0');
    rect(c, 200, 10, 6, 6, '#f6f1d1');
    rect(c, 202, 10, 4, 4, '#141a33');
    return;
  }
  if ((m.weather === 'gunesli' || m.weather === 'sicak') && sun) {
    const sx = Math.round(sun.x), sy = Math.round(sun.y);
    rect(c, sx - 4, sy - 6, 8, 12, '#ffe066');
    rect(c, sx - 6, sy - 4, 12, 8, '#ffe066');
    rect(c, sx - 5, sy - 5, 10, 10, '#ffe066');
    if (Math.floor(t / 500) % 2) {
      px(c, sx - 9, sy, '#fff3b0');
      px(c, sx + 8, sy, '#fff3b0');
      px(c, sx, sy - 9, '#fff3b0');
    }
  }
  if (m.weather !== 'gunesli' && m.weather !== 'sicak') {
    const cloud = m.weather === 'bulutlu' || m.weather === 'kar' ? '#eef2f5' : '#9aa5ae';
    const cloud2 = m.weather === 'bulutlu' || m.weather === 'kar' ? '#d6dee4' : '#7d8890';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 73 + t / 120) % (SW + 60)) - 40;
      const cy = 8 + i * 7;
      rect(c, cx, cy + 3, 30, 6, cloud2);
      rect(c, cx + 4, cy, 18, 6, cloud);
      rect(c, cx + 2, cy + 3, 26, 4, cloud);
    }
  }
  if (m.weather === 'firtina' && Math.floor(t / 100) % 37 === 0) rect(c, 0, 0, SW, 100, 'rgba(255,255,255,0.35)');
}

function neighborBuilding(c: CanvasRenderingContext2D, x: number, w: number, trade: string, seed: number, m: SceneModel, look: CityLook) {
  srand(seed);
  const wall = rp(look.walls);
  const top = look.top[0] + Math.floor(r() * look.top[1]);
  const win = look.window ?? '#3d566e';
  rect(c, x, top, w, 100 - top, wall);
  wallStripes(c, look, x, top, w, 58);
  rect(c, x, top, w, 2, shade(wall, 0.8));
  roofTop(c, look, x, top, w, seed, !!m.night);
  const bay = look.cumba && r() > 0.35;
  // pencereler
  for (let y = top + 6; y < 54; y += 13) {
    for (let wx = x + 4 + (look.shutters ? 2 : 0); wx < x + w - 8; wx += look.shutters ? 14 : 12) {
      rect(c, wx, y, 7, 8, m.night && r() > 0.5 ? '#f4d27a' : win);
      rect(c, wx, y + 8, 7, 1, shade(wall, 0.7));
      if (!m.night) rect(c, wx + 1, y + 1, 2, 2, '#6f8fae');
      windowDeco(c, look, wx, y, 7, 8, wall);
    }
  }
  if (bay) cumba(c, x, top, w, wall, win, !!m.night, seed);
  // vitrin
  const sw = w - 6;
  const sx = x + 3;
  rect(c, sx, 60, sw, 10, '#2d3436');
  const label = fitText(trade, sw - 4);
  drawText(c, label, sx + (sw - textWidth(label)) / 2, 62, '#f5f0e6');
  rect(c, sx, 72, sw, 28, m.night ? '#555c66' : '#5b7a91');
  if (m.night) for (let y = 72; y < 100; y += 2) rect(c, sx, y, sw, 1, '#6f7782');
  else {
    rect(c, sx + 2, 74, sw - 4, 2, '#7fa1b8');
    rect(c, sx + sw - 8, 76, 6, 24, '#3b4a57');
  }
  if (m.weather === 'kar') rect(c, x, top - 1, w, 2, '#ffffff');
}

function signBoard(c: CanvasRenderingContext2D, m: SceneModel, x: number, y: number, w: number, t: number) {
  const pal = DECOR_MAP[m.style]?.palette ?? DECOR_MAP.klasik.palette;
  const name = m.name;
  const h = 10;
  const font = m.signFont || 'normal';
  const { t: label, f } = fitStyled(name, w - 6, font);
  const lx = x + Math.floor((w - styledWidth(label, f)) / 2);
  const bg = m.signBg || '';
  const fg = m.signFg || '';
  switch (m.sign) {
    case 'kutu':
      rect(c, x, y, w, h, '#f8f8f0');
      rect(c, x + 1, y + 1, w - 2, h - 2, bg || pal.sign);
      drawStyled(c, label, lx, y + 3, fg || pal.signText, f);
      if (m.night) rect(c, x - 1, y - 1, w + 2, h + 2, 'rgba(255,240,180,0.18)');
      break;
    case 'led': {
      rect(c, x, y, w, h, '#111111');
      const hello = m.fest === 'bayram' ? 'İYİ BAYRAMLAR' : m.fest === 'ramazan' ? 'HAYIRLI RAMAZANLAR' : m.fest === 'yilbasi' ? 'MUTLU YILLAR' : 'HOŞ GELDİNİZ';
      const msg = `${name.toLocaleUpperCase('tr-TR')}  *  ${m.campaign ? 'KAMPANYA!' : hello}  *  `;
      const full = textWidth(msg) + 4;
      const off = Math.floor(t / 70) % full;
      c.save();
      c.beginPath();
      c.rect(x + 1, y + 1, w - 2, h - 2);
      c.clip();
      drawText(c, msg + msg, x + 2 - off, y + 3, fg || (Math.floor(t / 400) % 2 ? '#ff4d4d' : '#ffb84d'));
      c.restore();
      break;
    }
    case 'kutuharf':
      rect(c, x, y, w, h, bg || shade(pal.wall, 0.92));
      drawStyled(c, label, lx + 1, y + 4, 'rgba(0,0,0,0.35)', f);
      drawStyled(c, label, lx, y + 3, fg || m.brandColor || (pal.sign === '#ffffff' ? '#2c3e50' : pal.sign), f);
      break;
    case 'neon': {
      rect(c, x, y, w, h, bg || '#15121c');
      const flick = m.decorCond < 40 && Math.floor(t / 130) % 9 === 0;
      const col = fg || '#ff5ec4';
      if (!flick) {
        c.globalAlpha = 0.35;
        drawStyled(c, label, lx - 1, y + 3, col, f);
        drawStyled(c, label, lx + 1, y + 3, col, f);
        c.globalAlpha = 1;
      }
      drawStyled(c, label, lx, y + 3, flick ? shade(col, 0.4) : '#ffffff', f);
      if (!flick) {
        c.globalAlpha = 0.6;
        drawStyled(c, label, lx, y + 3, col, f);
        c.globalAlpha = 1;
      }
      break;
    }
    case 'ahsap':
      rect(c, x, y, w, h, bg || '#7a4f2a');
      for (let i = 0; i < w; i += 7) rect(c, x + i, y + 2 + (i % 3), 4, 1, 'rgba(0,0,0,0.15)');
      rect(c, x, y, w, 1, 'rgba(255,255,255,0.15)');
      drawStyled(c, label, lx, y + 3, fg || '#f5e6c8', f);
      break;
    default:
      rect(c, x, y, w, h, bg || pal.sign);
      rect(c, x, y + h - 1, w, 1, 'rgba(0,0,0,0.25)');
      drawStyled(c, label, lx, y + 3, fg || pal.signText, f);
  }
}

function awning(c: CanvasRenderingContext2D, m: SceneModel, x: number, y: number, w: number) {
  const pal = DECOR_MAP[m.style]?.palette ?? DECOR_MAP.klasik.palette;
  for (let i = 0; i < w; i++) {
    const stripe = Math.floor(i / 5) % 2 === 0 ? pal.awning : pal.awning2;
    rect(c, x + i, y, 1, 6, stripe);
    if (i % 5 === 2) px(c, x + i, y + 6, stripe);
  }
  rect(c, x, y, w, 1, shade(pal.awning, 0.7));
  if (m.weather === 'kar') rect(c, x, y - 1, w, 2, '#ffffff');
}

// ----- özel gün süsleri -----
/** iki nokta arasında sarkan ip boyunca her step pikselde bir öğe */
function garland(c: CanvasRenderingContext2D, x1: number, x2: number, y: number, sag: number, step: number, line: string | null, item: (x: number, y: number, i: number) => void) {
  const w = x2 - x1;
  const yAt = (x: number) => y + Math.round(sag * (1 - Math.pow((2 * (x - x1)) / w - 1, 2)));
  if (line) for (let x = x1; x <= x2; x++) px(c, x, yAt(x), line);
  let i = 0;
  for (let x = x1 + Math.floor(step / 2); x < x2; x += step) item(x, yAt(x) + 1, i++);
}

const TR_RED = '#e30a17';
/** küçük Türk bayrağı (w>=9): hilal ve yıldız */
function trFlag(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  rect(c, x, y, w, h, TR_RED);
  const cy = y + Math.floor(h / 2);
  const cx = x + Math.max(2, Math.floor(w * 0.25));
  rect(c, cx + 1, cy - 2, 2, 1, '#ffffff');
  rect(c, cx, cy - 1, 1, 3, '#ffffff');
  rect(c, cx + 1, cy + 2, 2, 1, '#ffffff');
  const sx = cx + 4;
  px(c, sx, cy, '#ffffff');
  px(c, sx + 1, cy, '#ffffff');
  px(c, sx, cy - 1, '#ffffff');
  px(c, sx, cy + 1, '#ffffff');
}

/** ışıksız süsler: bayraklar, flamalar, çam ağacı, hilal (karanlıkta kararır) */
function festDecor(c: CanvasRenderingContext2D, m: SceneModel, x0: number, bw: number, win: Box, t: number) {
  const f = m.fest;
  if (!f) return;
  const top = m.tier < 2 ? 22 : 30;
  if (f === 'milli') {
    // cepheye asılmış büyük bayrak ve tente altında küçük bayrak dizisi
    const fw = m.tier === 2 ? 26 : 20;
    const fx = x0 + Math.floor(bw / 2) - Math.floor(fw / 2);
    rect(c, fx - 1, top - 1, fw + 2, 1, '#5d4037');
    const wave = Math.floor(t / 500) % 2;
    trFlag(c, fx, top, fw, 13);
    if (wave) rect(c, fx + fw - 1, top + 13, 1, 1, TR_RED);
    else rect(c, fx, top + 13, 1, 1, TR_RED);
    garland(c, x0 + 2, x0 + bw - 2, 78, 2, 11, '#ecf0f1', (x, y) => {
      rect(c, x - 2, y, 5, 4, TR_RED);
      px(c, x - 1, y + 1, '#ffffff');
      px(c, x - 1, y + 2, '#ffffff');
      px(c, x + 1, y + 1, '#ffffff');
    });
  } else if (f === 'bayram') {
    // rengarenk üçgen flamalar
    const cols = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#e67e22', '#9b59b6'];
    garland(c, x0 + 1, x0 + bw - 1, 78, 3, 6, '#ecf0f1', (x, y, i) => {
      const col = cols[i % cols.length];
      rect(c, x - 2, y, 5, 1, col);
      rect(c, x - 1, y + 1, 3, 1, col);
      px(c, x, y + 2, col);
    });
  } else if (f === 'ramazan' && !m.closed) {
    // vitrinin köşesinde ipe asılı hilal fener
    const hx = win.x + 4;
    rect(c, hx + 2, win.y, 1, 3, '#bdc3c7');
    const gold = '#f7c948';
    rect(c, hx + 1, win.y + 3, 3, 1, gold);
    rect(c, hx, win.y + 4, 1, 3, gold);
    rect(c, hx + 1, win.y + 7, 3, 1, gold);
    px(c, hx + 4, win.y + 4, gold);
    px(c, hx + 4, win.y + 6, gold);
  } else if (f === 'yilbasi' && !m.closed) {
    // vitrinde küçük çam ağacı
    const tx = win.x + win.w - 9;
    const by = win.y + win.h - 1;
    rect(c, tx + 3, by - 1, 2, 2, '#6d4c41');
    for (let i = 0; i < 4; i++) rect(c, tx + 3 - i, by - 3 - (3 - i) * 2, 2 + i * 2, 2, '#1e8449');
    for (let i = 0; i < 3; i++) px(c, tx + 2 + ((i * 3 + Math.floor(t / 600)) % 4), by - 9 + i * 2, ['#e74c3c', '#f1c40f', '#3498db'][i]);
    px(c, tx + 3, by - 12, '#f1c40f');
    px(c, tx + 4, by - 12, '#f1c40f');
  }
}

/** ışıklı süsler: ampul dizileri. Karartmadan sonra çizilir, gece parlar. */
function festLights(c: CanvasRenderingContext2D, m: SceneModel, x0: number, bw: number, t: number, dark: number) {
  const f = m.fest;
  if (f !== 'ramazan' && f !== 'yilbasi') return;
  const cols = f === 'ramazan' ? ['#ffe08a', '#ffd166', '#fff3c4'] : ['#ff4d4d', '#4dd2ff', '#ffe14d', '#5dff8a'];
  const phase = Math.floor(t / (f === 'ramazan' ? 700 : 350));
  const wire = dark > 0.3 ? '#3a3a3a' : '#5d6d7e';
  // tabelanın üstünde, iki ucundan sarkan ampul dizisi
  garland(c, x0 + 1, x0 + bw - 1, 55, 2, 5, wire, (x, y, i) => {
    const on = f === 'ramazan' ? (i + phase) % 5 !== 0 : (i + phase) % 2 === 0;
    const col = cols[i % cols.length];
    if (dark > 0.2 && on) {
      c.fillStyle = `rgba(255,230,160,${(0.22 * dark).toFixed(3)})`;
      c.fillRect(x - 2, y - 1, 6, 4);
    }
    rect(c, x, y, 2, 2, on ? col : shade(col, 0.55));
  });
}

// ----- iç mekanlar -----
type Box = { x: number; y: number; w: number; h: number };

function shelves(c: CanvasRenderingContext2D, b: Box, colors: string[], seed: number, rows = 3) {
  srand(seed);
  const rowH = Math.floor((b.h - 6) / rows);
  for (let i = 0; i < rows; i++) {
    const y = b.y + 2 + i * rowH;
    rect(c, b.x + 1, y + rowH - 1, b.w - 2, 1, '#8b6b4a');
    for (let xx = b.x + 2; xx < b.x + b.w - 3; xx += 3) {
      const ph = 2 + Math.floor(r() * (rowH - 3));
      rect(c, xx, y + rowH - 1 - ph, 2, ph, rp(colors));
    }
  }
}

function interior(c: CanvasRenderingContext2D, m: SceneModel, b: Box, t: number) {
  const pal = DECOR_MAP[m.style]?.palette ?? DECOR_MAP.klasik.palette;
  rect(c, b.x, b.y, b.w, b.h, shade(pal.wall, 0.75));
  rect(c, b.x, b.y + b.h - 4, b.w, 4, pal.floor);
  const seed = m.seed;
  const counterH = 6;
  switch (m.lineId) {
    case 'bakkal': {
      const shelfW = Math.floor(b.w * 0.62);
      shelves(c, { x: b.x + 2, y: b.y, w: shelfW, h: b.h - 4 }, ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#e67e22', '#9b59b6', '#ecf0f1'], seed, m.tier >= 1 ? 4 : 3);
      // buzdolabı
      const fx = b.x + shelfW + 4;
      rect(c, fx, b.y + 2, Math.min(12, b.w - shelfW - 6), b.h - 8, '#dfe6e9');
      rect(c, fx + 1, b.y + 3, Math.min(10, b.w - shelfW - 8), b.h - 11, m.broken ? '#4a4a4a' : '#9bd3f0');
      for (let y = b.y + 5; y < b.y + b.h - 9; y += 4) for (let xx = fx + 2; xx < fx + 10; xx += 2) px(c, xx, y, rp(['#e74c3c', '#f39c12', '#2ecc71', '#ecf0f1']));
      if (m.depts.includes('meyve')) rect(c, b.x + 4, b.y + b.h - 8, 10, 3, '#27ae60');
      break;
    }
    case 'manav':
      shelves(c, b, ['#27ae60', '#2ecc71', '#e74c3c', '#f39c12', '#f1c40f', '#8e44ad'], seed, 3);
      break;
    case 'cigkofte':
      rect(c, b.x + 4, b.y + 3, 18, 10, '#2d3436');
      drawText(c, 'MENÜ', b.x + 5, b.y + 5, '#f1c40f');
      rect(c, b.x + 26, b.y + b.h - counterH - 4, b.w - 30, 3, '#c0392b');
      for (let xx = b.x + 27; xx < b.x + b.w - 5; xx += 3) px(c, xx, b.y + b.h - counterH - 5, '#58d68d');
      break;
    case 'kahve': {
      if (m.tier === 0) {
        for (let i = 0; i < 3; i++) {
          const tx = b.x + 4 + i * Math.floor((b.w - 10) / 3);
          rect(c, tx, b.y + b.h - 10, 10, 1, '#6d4c41');
          rect(c, tx + 4, b.y + b.h - 9, 2, 5, '#5d4037');
          px(c, tx + 2, b.y + b.h - 11, '#d35400');
          px(c, tx + 7, b.y + b.h - 11, '#d35400');
          rect(c, tx + 3, b.y + b.h - 11, 3, 1, '#2e7d32');
        }
        rect(c, b.x + 3, b.y + 3, 12, 8, '#f5f0e6');
        rect(c, b.x + 4, b.y + 4, 10, 6, '#2e7d32');
      } else {
        rect(c, b.x + 3, b.y + b.h - counterH - 4, b.w - 6, counterH, '#4e342e');
        rect(c, b.x + 6, b.y + b.h - counterH - 11, 8, 7, '#b0bec5');
        rect(c, b.x + 7, b.y + b.h - counterH - 10, 6, 2, '#37474f');
        if (Math.floor(t / 300) % 2) px(c, b.x + 9, b.y + b.h - counterH - 13, '#ffffff');
        for (let i = 0; i < 3; i++) rect(c, b.x + 20 + i * 14, b.y + 3, 10, 6, ['#6d4c41', '#a1887f', '#d7ccc8'][i]);
        rect(c, b.x + b.w - 10, b.y + b.h - 18, 6, 10, '#2e7d32');
        rect(c, b.x + b.w - 9, b.y + b.h - 8, 4, 4, '#8d6e63');
      }
      break;
    }
    case 'kuafor': {
      const chairs = Math.min(3, 1 + m.tier);
      for (let i = 0; i < chairs; i++) {
        const cx = b.x + 6 + i * Math.floor((b.w - 12) / chairs);
        rect(c, cx, b.y + 3, 12, 12, '#cfd8dc');
        rect(c, cx + 1, b.y + 4, 10, 10, '#90a4ae');
        rect(c, cx + 2, b.y + b.h - 12, 8, 3, '#1b1b1b');
        rect(c, cx + 3, b.y + b.h - 15, 6, 3, '#1b1b1b');
        rect(c, cx + 5, b.y + b.h - 9, 2, 5, '#9e9e9e');
      }
      break;
    }
    case 'firin': {
      rect(c, b.x + b.w - 22, b.y + 3, 18, 14, '#6d4c41');
      rect(c, b.x + b.w - 19, b.y + 8, 12, 7, Math.floor(t / 200) % 2 ? '#e67e22' : '#f39c12');
      rect(c, b.x + b.w - 18, b.y + 10, 10, 4, '#c0392b');
      shelves(c, { x: b.x + 2, y: b.y, w: b.w - 28, h: b.h - 4 }, ['#d4a056', '#c68642', '#e0b070', '#a0522d', '#f5deb3'], seed, 3);
      break;
    }
    case 'doner': {
      rect(c, b.x + 6, b.y + 3, 10, b.h - 14, Math.floor(t / 150) % 2 ? '#d35400' : '#e67e22');
      const sx = b.x + 9;
      const rot = Math.floor(t / 180) % 2;
      for (let y = b.y + 4; y < b.y + b.h - 12; y++) {
        const wdt = 3 + Math.floor(((y - b.y) / (b.h - 14)) * 3);
        rect(c, sx - Math.floor(wdt / 2) + 1, y, wdt, 1, (y + rot) % 2 ? '#8d4a1f' : '#a0582a');
      }
      rect(c, sx + 1, b.y + 2, 1, b.h - 12, '#bdc3c7');
      rect(c, b.x + 22, b.y + b.h - counterH - 4, b.w - 26, counterH, '#ecf0f1');
      break;
    }
    case 'kasap': {
      rect(c, b.x, b.y, b.w, b.h - 4, '#ecf0f1');
      for (let y = b.y; y < b.y + b.h - 4; y += 4) rect(c, b.x, y, b.w, 1, '#d5dbdb');
      rect(c, b.x + 2, b.y + 3, b.w - 4, 1, '#7f8c8d');
      for (let i = 0; i < 4; i++) {
        const hx = b.x + 6 + i * 9;
        if (hx > b.x + b.w - 8) break;
        rect(c, hx + 1, b.y + 4, 1, 2, '#7f8c8d');
        rect(c, hx, b.y + 6, 4, 8, '#a93226');
        rect(c, hx + 1, b.y + 7, 2, 4, '#e6b0aa');
      }
      rect(c, b.x + 2, b.y + b.h - counterH - 4, b.w - 4, counterH, m.broken ? '#566573' : '#aed6f1');
      for (let xx = b.x + 4; xx < b.x + b.w - 4; xx += 4) rect(c, xx, b.y + b.h - counterH - 2, 3, 2, '#c0392b');
      break;
    }
    case 'kuruyemis':
      for (let i = 0; i < 6; i++) {
        const bx = b.x + 2 + (i % 3) * Math.floor((b.w - 4) / 3);
        const by = b.y + 3 + Math.floor(i / 3) * Math.floor((b.h - 8) / 2);
        const bw = Math.floor((b.w - 4) / 3) - 2;
        rect(c, bx, by + 4, bw, 6, '#8d6e63');
        rect(c, bx + 1, by + 2, bw - 2, 3, ['#c49a6c', '#7b4a2b', '#e5c07b', '#a0522d', '#6b8e23', '#d4a017'][i]);
      }
      break;
    case 'telefon':
      rect(c, b.x + 2, b.y + 2, b.w - 4, b.h - counterH - 8, '#dfe6e9');
      srand(seed);
      for (let y = b.y + 4; y < b.y + b.h - counterH - 9; y += 7)
        for (let xx = b.x + 4; xx < b.x + b.w - 6; xx += 5) {
          rect(c, xx, y, 3, 5, rp(['#2d3436', '#e84393', '#0984e3', '#00b894', '#fdcb6e']));
          px(c, xx + 1, y + 1, '#81ecec');
        }
      rect(c, b.x + 4, b.y + b.h - counterH - 4, b.w - 8, counterH, '#ffffff');
      break;
    case 'cicekci':
      srand(seed);
      for (let i = 0; i < Math.floor(b.w / 6); i++) {
        const fx = b.x + 3 + i * 6;
        rect(c, fx + 1, b.y + b.h - 13, 1, 6, '#2e7d32');
        rect(c, fx, b.y + b.h - 15, 3, 3, rp(['#e84393', '#fd79a8', '#fdcb6e', '#ffffff', '#d63031', '#a29bfe']));
        rect(c, fx - 1, b.y + b.h - 8, 5, 4, '#6d4c41');
      }
      break;
    case 'kirtasiye':
      shelves(c, { x: b.x + 2, y: b.y, w: b.w - 22, h: b.h - 4 }, ['#3498db', '#e74c3c', '#f1c40f', '#2ecc71', '#9b59b6', '#ecf0f1'], seed, 3);
      rect(c, b.x + b.w - 18, b.y + b.h - 14, 14, 10, '#bdc3c7');
      rect(c, b.x + b.w - 17, b.y + b.h - 15, 12, 2, '#7f8c8d');
      if (Math.floor(t / 400) % 2) rect(c, b.x + b.w - 16, b.y + b.h - 11, 10, 1, '#a5f3fc');
      break;
    case 'baklava': {
      rect(c, b.x + 2, b.y + b.h - counterH - 8, b.w - 4, counterH + 4, '#aed6f1');
      for (let i = 0; i < Math.floor((b.w - 8) / 12); i++) {
        const tx = b.x + 4 + i * 12;
        rect(c, tx, b.y + b.h - counterH - 6, 10, 4, '#d68910');
        for (let k = 0; k < 4; k++) px(c, tx + 1 + k * 2, b.y + b.h - counterH - 5, k % 2 ? '#58a65c' : '#f6d365');
      }
      for (let i = 0; i < 3; i++) rect(c, b.x + 6 + i * 16, b.y + 3, 12, 6, ['#f5cba7', '#fad7a0', '#f9e79f'][i]);
      break;
    }
    case 'pide': {
      rect(c, b.x + b.w - 24, b.y + 3, 20, 14, '#6d4c41');
      rect(c, b.x + b.w - 21, b.y + 8, 14, 7, Math.floor(t / 200) % 2 ? '#e67e22' : '#f39c12');
      rect(c, b.x + 4, b.y + b.h - counterH - 4, b.w - 32, counterH, '#d5dbdb');
      for (let i = 0; i < 3; i++) {
        const px0 = b.x + 7 + i * 13;
        if (px0 > b.x + b.w - 40) break;
        rect(c, px0, b.y + b.h - counterH - 6, 11, 3, '#e0b070');
        rect(c, px0 + 2, b.y + b.h - counterH - 6, 7, 1, '#c0392b');
      }
      break;
    }
    case 'oto': {
      rect(c, b.x, b.y, b.w, b.h - 4, '#566573');
      for (let y = b.y; y < b.y + b.h - 4; y += 3) rect(c, b.x, y, b.w, 1, '#5d6d7e');
      const cx = b.x + Math.floor(b.w / 2) - 14;
      rect(c, cx, b.y + b.h - 11, 28, 6, '#c0392b');
      rect(c, cx + 6, b.y + b.h - 15, 15, 4, '#a93226');
      rect(c, cx + 8, b.y + b.h - 14, 11, 2, '#a5d8ff');
      rect(c, cx + 3, b.y + b.h - 6, 4, 2, '#1b1b1b');
      rect(c, cx + 21, b.y + b.h - 6, 4, 2, '#1b1b1b');
      for (let i = 0; i < 6; i++) if ((Math.floor(t / 120) + i) % 3 === 0) px(c, cx + 4 + i * 4, b.y + b.h - 17 - (i % 2), '#ecf0f1');
      break;
    }
    case 'butik': {
      rect(c, b.x + 3, b.y + 4, b.w - 6, 1, '#95a5a6');
      srand(seed);
      for (let xx = b.x + 5; xx < b.x + b.w - 6; xx += 5) {
        rect(c, xx + 1, b.y + 4, 1, 2, '#7f8c8d');
        rect(c, xx, b.y + 6, 4, 7, rp(['#e84393', '#2d3436', '#0984e3', '#fdcb6e', '#ffffff', '#6c5ce7']));
      }
      rect(c, b.x + b.w - 12, b.y + b.h - 14, 6, 10, '#dfe6e9');
      rect(c, b.x + b.w - 11, b.y + b.h - 16, 4, 2, '#dfe6e9');
      break;
    }
    case 'petshop': {
      shelves(c, { x: b.x + 2, y: b.y, w: b.w - 24, h: b.h - 4 }, ['#e67e22', '#27ae60', '#3498db', '#f1c40f', '#ecf0f1'], seed, 3);
      const ax = b.x + b.w - 20;
      rect(c, ax, b.y + 4, 16, 10, '#3498db');
      rect(c, ax, b.y + 13, 16, 1, '#f1c40f');
      const fx = ax + 2 + (Math.floor(t / 150) % 12);
      rect(c, fx, b.y + 7, 2, 1, '#f39c12');
      px(c, ax + 6, b.y + 10 - (Math.floor(t / 300) % 4), '#d6eaf8');
      break;
    }
    case 'nalbur':
      shelves(c, b, ['#7f8c8d', '#95a5a6', '#bdc3c7', '#e74c3c', '#f1c40f', '#2c3e50'], seed, 4);
      for (let i = 0; i < 3; i++) rect(c, b.x + 4 + i * 6, b.y + b.h - 9, 5, 5, ['#ecf0f1', '#3498db', '#e67e22'][i]);
      break;
    case 'ayakkabi': {
      for (let row = 0; row < 2; row++) {
        const y = b.y + 3 + row * 6;
        rect(c, b.x + 3, y + 4, b.w - 26, 1, '#8d6e63');
        srand(seed + row);
        for (let xx = b.x + 4; xx < b.x + b.w - 26; xx += 6) {
          const col = rp(['#3e2723', '#5d4037', '#1b1b1b', '#8d6e63', '#a1887f', '#c0392b']);
          rect(c, xx, y + 2, 4, 2, col);
          px(c, xx, y + 1, col);
        }
      }
      const wx = b.x + b.w - 21;
      rect(c, wx, b.y + b.h - 9, 17, 5, '#6d4c41');
      rect(c, wx + 3, b.y + b.h - 14, 8, 5, '#2c3e50');
      rect(c, wx + 9, b.y + b.h - 16, 2, 3, '#2c3e50');
      if (Math.floor(t / 200) % 2) px(c, wx + 5, b.y + b.h - 9, '#ecf0f1');
      rect(c, b.x + 3, b.y + b.h - 10, 15, 6, '#f1c40f');
      for (let i = 0; i < 3; i++) rect(c, b.x + 5 + i * 4, b.y + b.h - 8, 2, 3, '#7f8c8d');
      break;
    }
    case 'emlak': {
      srand(seed);
      const cols = Math.max(1, Math.floor((b.w - 26) / 9));
      for (let i = 0; i < cols; i++) {
        for (let row = 0; row < 2; row++) {
          const x = b.x + 3 + i * 9;
          const y = b.y + 2 + row * 8;
          rect(c, x, y, 7, 7, '#fdfefe');
          rect(c, x + 1, y + 1, 5, 3, rp(['#85c1e9', '#a9dfbf', '#f9e79f', '#f5b7b1']));
          rect(c, x + 1, y + 5, 5, 1, '#c0392b');
        }
      }
      const dx = b.x + b.w - 21;
      rect(c, dx, b.y + b.h - 9, 17, 2, '#8d6e63');
      rect(c, dx + 2, b.y + b.h - 7, 1, 3, '#6d4c41');
      rect(c, dx + 14, b.y + b.h - 7, 1, 3, '#6d4c41');
      rect(c, dx + 5, b.y + b.h - 15, 8, 6, '#2c3e50');
      rect(c, dx + 6, b.y + b.h - 14, 6, 4, Math.floor(t / 900) % 2 ? '#5dade2' : '#48c9b0');
      break;
    }
    case 'kuru': {
      rect(c, b.x + 3, b.y + 3, b.w - 22, 1, '#95a5a6');
      srand(seed);
      for (let xx = b.x + 5; xx < b.x + b.w - 22; xx += 4) {
        rect(c, xx + 1, b.y + 3, 1, 2, '#7f8c8d');
        rect(c, xx, b.y + 5, 3, 10, 'rgba(236,240,241,0.8)');
        rect(c, xx, b.y + 7, 3, 5, rp(['#2c3e50', '#34495e', '#7f8c8d', '#ffffff', '#8e44ad']));
      }
      const mx = b.x + b.w - 18;
      rect(c, mx, b.y + b.h - 16, 14, 12, '#dfe6e9');
      rect(c, mx + 3, b.y + b.h - 13, 8, 6, '#7fb3d5');
      if (Math.floor(t / 250) % 2) rect(c, mx + 5, b.y + b.h - 11, 4, 2, '#ecf0f1');
      break;
    }
    case 'waffle':
      rect(c, b.x + 4, b.y + b.h - counterH - 4, b.w - 8, counterH, '#f5cba7');
      for (let i = 0; i < 4; i++) {
        const wx = b.x + 7 + i * 12;
        if (wx > b.x + b.w - 12) break;
        rect(c, wx, b.y + b.h - counterH - 8, 9, 4, '#d4a017');
        rect(c, wx + 1, b.y + b.h - counterH - 9, 7, 1, ['#6e2c00', '#e84393', '#58d68d', '#f5f5f5'][i]);
      }
      break;
    case 'balikci':
      rect(c, b.x + 2, b.y + b.h - counterH - 6, b.w - 4, counterH + 2, '#ecf0f1');
      for (let i = 0; i < Math.floor((b.w - 8) / 8); i++) {
        const fx = b.x + 4 + i * 8;
        rect(c, fx, b.y + b.h - counterH - 5, 6, 2, i % 2 ? '#85929e' : '#5d6d7e');
        px(c, fx + 6, b.y + b.h - counterH - 5, '#5d6d7e');
        px(c, fx + 1, b.y + b.h - counterH - 5, '#1b1b1b');
      }
      rect(c, b.x + 3, b.y + 3, b.w - 6, 6, '#2e86c1');
      break;
    case 'lokanta': {
      rect(c, b.x + 2, b.y + b.h - counterH - 4, b.w - 4, counterH, '#b2bec3');
      for (let i = 0; i < 4; i++) {
        const px0 = b.x + 5 + i * Math.floor((b.w - 10) / 4);
        rect(c, px0, b.y + b.h - counterH - 8, 8, 4, '#dfe6e9');
        rect(c, px0 + 1, b.y + b.h - counterH - 8, 6, 1, ['#d35400', '#f1c40f', '#27ae60', '#c0392b'][i]);
        if ((Math.floor(t / 250) + i) % 3 === 0) px(c, px0 + 3, b.y + b.h - counterH - 11, '#ffffff');
        if ((Math.floor(t / 250) + i) % 3 === 1) px(c, px0 + 4, b.y + b.h - counterH - 12, '#ecf0f1');
      }
      break;
    }
  }
}

function staffInside(c: CanvasRenderingContext2D, m: SceneModel, b: Box, t: number) {
  srand(m.seed + 99);
  const spot = m.ownerHere ? m.ownerSpot ?? 0 : 0;
  const atCounter = m.ownerHere && spot === 0;
  const n = Math.min(4, m.staff) + (atCounter ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const isOwner = atCounter && i === 0;
    const x = b.x + 8 + ((i * 17 + Math.floor(Math.sin(t / 900 + i) * 2)) % Math.max(10, b.w - 16));
    const w = { shirt: isOwner ? '#e0a526' : m.lineId === 'kasap' || m.lineId === 'lokanta' || m.lineId === 'firin' ? '#ffffff' : '#34495e', pants: '#2c3e50', hair: rp(HAIRS), skin: rp(SKINS), bag: false };
    person(c, x, b.y + b.h - 4, w, 0, true);
    if (isOwner && m.ownerFemale) {
      rect(c, x, b.y + b.h - 15, 1, 4, w.hair);
      rect(c, x + 4, b.y + b.h - 15, 1, 4, w.hair);
    }
    if (isOwner && Math.floor(t / 700) % 4 === 0) drawText(c, '!', x + 1, b.y + b.h - 22, '#ffe066');
  }
  if (!m.ownerHere || spot === 0) return;
  srand(m.seed + 7);
  const hair = rp(HAIRS);
  const skin = rp(SKINS);
  if (spot === 1) {
    // dükkanın başında: kapının yanında ayakta, yelekli, ekibe göz kulak
    const x = b.x + b.w - 10 + Math.round(Math.sin(t / 1400) * 3);
    const w = { shirt: '#e0a526', pants: '#2c3e50', hair, skin, bag: false };
    person(c, x, b.y + b.h, w, Math.floor(t / 400) % 8 === 0 ? 1 : 0);
    rect(c, x, b.y + b.h - 9, 1, 4, '#5d4037');
    rect(c, x + 4, b.y + b.h - 9, 1, 4, '#5d4037');
    if (m.ownerFemale) {
      rect(c, x, b.y + b.h - 15, 1, 4, hair);
      rect(c, x + 4, b.y + b.h - 15, 1, 4, hair);
    }
    return;
  }
  // yönetim: arka köşede masa ve dizüstü, takım elbiseli patron
  const dx = b.x + b.w - 20;
  const dy = b.y + b.h - 4;
  rect(c, dx - 1, b.y + 2, 19, b.h - 6, 'rgba(255,255,255,0.08)');
  rect(c, dx - 1, b.y + 2, 1, b.h - 6, 'rgba(255,255,255,0.25)');
  const w = { shirt: '#2c3e50', pants: '#1e272e', hair, skin, bag: false };
  person(c, dx + 9, dy, w, 0, true);
  px(c, dx + 11, dy - 9, '#ecf0f1');
  if (m.ownerFemale) {
    rect(c, dx + 9, dy - 11, 1, 4, hair);
    rect(c, dx + 13, dy - 11, 1, 4, hair);
  }
  rect(c, dx, dy - 5, 17, 2, '#6d4c41');
  rect(c, dx + 2, dy - 3, 1, 3, '#4e342e');
  rect(c, dx + 14, dy - 3, 1, 3, '#4e342e');
  rect(c, dx + 3, dy - 9, 6, 4, '#bdc3c7');
  rect(c, dx + 4, dy - 8, 4, 2, Math.floor(t / 1200) % 2 ? '#5dade2' : '#48c9b0');
}

function glass(c: CanvasRenderingContext2D, m: SceneModel, b: Box) {
  c.fillStyle = 'rgba(180,220,255,0.12)';
  c.fillRect(b.x, b.y, b.w, b.h);
  for (let i = 0; i < b.h; i++) {
    const x = b.x + 6 + i;
    if (x < b.x + b.w - 1) px(c, x, b.y + i, 'rgba(255,255,255,0.18)');
    if (x + 3 < b.x + b.w - 1) px(c, x + 3, b.y + i, 'rgba(255,255,255,0.10)');
  }
  if (m.windowsBroken) {
    const cx = b.x + Math.floor(b.w * 0.4), cy = b.y + Math.floor(b.h * 0.45);
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [2, 1], [-2, -1]];
    for (const [dx, dy] of dirs) for (let k = 0; k < 12; k++) px(c, cx + dx * k, cy + dy * k, '#ffffff');
    rect(c, cx - 3, cy - 2, 7, 5, '#c9a35c');
    drawText(c, 'X', cx - 1, cy - 2, '#5d4037');
  }
}

function partialShutter(c: CanvasRenderingContext2D, b: Box, k: number) {
  const h = Math.round(b.h * k);
  if (h <= 0) return;
  rect(c, b.x, b.y, b.w, h, '#8a9199');
  for (let y = b.y; y < b.y + h; y += 2) rect(c, b.x, y, b.w, 1, '#a3aab1');
  rect(c, b.x, b.y + h - 1, b.w, 1, '#5d646b');
}

function shutter(c: CanvasRenderingContext2D, b: Box, label: string, art?: SceneModel['graffiti'], part = 0) {
  rect(c, b.x, b.y, b.w, b.h, '#8a9199');
  for (let y = b.y; y < b.y + b.h; y += 2) rect(c, b.x, y, b.w, 1, '#a3aab1');
  if (art?.kind === 'mural') muralArt(c, b, art.seed, part, !!label);
  if (label) {
    const l = fitText(label, b.w - 6);
    rect(c, b.x + 2, b.y + Math.floor(b.h / 2) - 4, b.w - 4, 9, '#f5f0e6');
    drawText(c, l, b.x + Math.floor((b.w - textWidth(l)) / 2), b.y + Math.floor(b.h / 2) - 2, '#c0392b');
  }
  if (art?.kind === 'tag') sprayTags(c, b, part ? 1 : art.n, art.seed + part, !!label);
}

// ---------- grafiti ----------
/** sahnenin genel rastgelesini bozmadan, dükkana sabit grafiti için yerel rastgele */
function gRand(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SPRAY = ['#ff4fa3', '#2ee6a6', '#ffd23f', '#a66cff', '#ff4d4d', '#45b3ff', '#f8f8f8'];
const TAG_WORDS = ['KAOS', 'REİS', 'NEO', 'ZEY', 'KRAL', 'ASİ', 'GECE', 'TUFAN'];

/** Sprey boya yazılar: koyu kontur, parlak dolgu, akıntı damlaları ve karalama çizgileri */
function sprayTags(c: CanvasRenderingContext2D, b: Box, n: number, seed: number, label: boolean) {
  const rr = gRand(seed);
  const pickc = () => SPRAY[Math.floor(rr() * SPRAY.length)];
  for (let k = 0; k < n; k++) {
    const col = pickc();
    let word = TAG_WORDS[Math.floor(rr() * TAG_WORDS.length)];
    while (textWidth(word) > b.w - 3 && word.length > 1) word = word.slice(0, -1);
    const w = textWidth(word);
    const x = b.x + 1 + Math.floor(rr() * Math.max(1, b.w - w - 2));
    // ortada kapalı yazısı varsa üst ve alt şeride yaz
    const y = label ? (k % 2 === 0 ? b.y + 1 : b.y + b.h - 6) : b.y + 1 + Math.floor(rr() * Math.max(1, b.h - 7));
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) drawText(c, word, x + dx, y + dy, '#1d1b26');
    drawText(c, word, x, y, col);
    // akıntılar
    for (let d = 0; d < 3; d++) {
      const len = 1 + Math.floor(rr() * 4);
      const dx = x + Math.floor(rr() * w);
      const top = y + 5;
      const room = b.y + b.h - top;
      if (room > 0) rect(c, dx, top, 1, Math.min(len, room), col);
    }
    // altını çizen karalama ya da ok
    const col2 = pickc();
    const ly = Math.min(b.y + b.h - 1, y + 7);
    if (ly < b.y + b.h && (!label || k % 2 === 1 || b.h < 14)) {
      let yy = ly;
      for (let xx = x; xx < Math.min(b.x + b.w - 1, x + w + 3); xx++) {
        if (rr() < 0.3) yy = clampY(yy + (rr() < 0.5 ? -1 : 1), b.y, b.y + b.h - 1);
        px(c, xx, yy, col2);
      }
    }
  }
  // birkaç sprey zerresi
  for (let i = 0; i < 6 + n * 4; i++) px(c, b.x + Math.floor(rr() * b.w), b.y + Math.floor(rr() * b.h), pickc());
}
const clampY = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v));

/** Sanatçının yaptığı renkli kepenk resmi: gün batımı, çiçekler ya da geometrik desen */
function muralArt(c: CanvasRenderingContext2D, b: Box, seed: number, part: number, label: boolean) {
  // pencere ve kapı aynı resmin parçaları: tema ortak, ayrıntı parçaya göre
  const theme = Math.floor(gRand(seed)() * 3);
  const rr = gRand(seed + part * 101);
  if (theme === 0) {
    const sky = ['#ff6b6b', '#ff8e5e', '#ffb35c', '#ffd56b'];
    const half = Math.floor(b.h * 0.6);
    for (let y = 0; y < half; y++) rect(c, b.x, b.y + y, b.w, 1, sky[Math.floor((y / half) * sky.length)]);
    const sx = b.x + 4 + Math.floor(rr() * Math.max(1, b.w - 14));
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 10) px(c, sx + dx + 3, b.y + half - 1 + dy, '#fff3b0');
    for (let y = half; y < b.h; y++) rect(c, b.x, b.y + y, b.w, 1, y % 3 === 0 ? '#3d8bd9' : '#2a5fa8');
    for (let x = b.x; x < b.x + b.w; x += 4) px(c, x + ((x >> 2) % 2), b.y + half + 1 + ((x >> 3) % 3), '#cfe8ff');
  } else if (theme === 1) {
    rect(c, b.x, b.y, b.w, b.h, '#1fb5a8');
    for (let y = b.y; y < b.y + b.h; y += 3) rect(c, b.x, y, b.w, 1, '#22c1b3');
    const petals = ['#ff5d8f', '#ffd23f', '#ffffff', '#a66cff', '#ff8a3d'];
    const count = Math.max(2, Math.floor(b.w / 9));
    for (let i = 0; i < count; i++) {
      const fx = b.x + 3 + Math.floor((i + rr() * 0.6) * (b.w - 6) / count);
      // ortada KAPALI yazısı varsa çiçekler üst bantta açsın
      const fy = label ? b.y + 2 + Math.floor(rr() * Math.max(1, b.h / 2 - 8)) : b.y + 4 + Math.floor(rr() * Math.max(1, b.h - 8));
      const pc = petals[Math.floor(rr() * petals.length)];
      rect(c, fx, fy + 3, 1, b.y + b.h - fy - 3, '#167a4f');
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) px(c, fx + dx, fy + dy, pc);
      px(c, fx, fy, '#ffe066');
    }
  } else {
    const cols = ['#ff4fa3', '#ffd23f', '#2ee6a6', '#45b3ff', '#a66cff'];
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) px(c, b.x + x, b.y + y, cols[Math.floor((b.x + x + y * 1.3 + seed) / 6) % cols.length]);
    for (let y = b.y; y < b.y + b.h; y += 2) rect(c, b.x, y, b.w, 1, 'rgba(0,0,0,0.12)');
  }
  // kepenk lamelleri resmin üstünde de belli olsun
  for (let y = b.y + 1; y < b.y + b.h; y += 2) rect(c, b.x, y, b.w, 1, 'rgba(0,0,0,0.10)');
}

/** Kepenk açıkken yazılar yan duvarlarda kalır */
function wallTags(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, g: NonNullable<SceneModel['graffiti']>) {
  const rr = gRand(g.seed + 7);
  if (g.kind === 'mural') {
    const cols = ['#ff4fa3', '#ffd23f', '#2ee6a6', '#45b3ff', '#a66cff'];
    for (let yy = 0; yy < h; yy++) rect(c, x, y + yy, w, 1, cols[Math.floor((yy + g.seed) / 3) % cols.length]);
    return;
  }
  for (let k = 0; k < Math.min(3, g.n) * 6; k++) {
    const col = SPRAY[Math.floor(rr() * SPRAY.length)];
    let xx = x + Math.floor(rr() * w);
    let yy = y + 2 + Math.floor(rr() * (h - 4));
    for (let i = 0; i < 3 + Math.floor(rr() * 3); i++) {
      px(c, xx, yy, col);
      xx = Math.max(x, Math.min(x + w - 1, xx + (rr() < 0.5 ? -1 : 1)));
      yy = Math.max(y, Math.min(y + h - 1, yy + (rr() < 0.6 ? 1 : -1)));
    }
  }
}

export function drawScene(c: CanvasRenderingContext2D, m: SceneModel, st: SceneState, t: number, dt: number) {
  c.imageSmoothingEnabled = false;
  const look = lookOf(m.city);
  const V = visual(m);
  const fmtH = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;
  m = { ...m, night: V.night, closed: V.shut >= 1, closedReason: m.closed ? m.closedReason : V.shut >= 1 ? `AÇILIŞ ${fmtH(m.openH ?? 8)}` : '' };
  sky(c, m, t, look, V);
  const bw = [104, 128, 154][m.tier] ?? 104;
  const x0 = Math.floor((SW - bw) / 2);
  const pal = DECOR_MAP[m.style]?.palette ?? DECOR_MAP.klasik.palette;

  // komşular
  neighborBuilding(c, 0, x0 - 2, m.leftTrade, m.seed + 1, m, look);
  neighborBuilding(c, x0 + bw + 2, SW - x0 - bw - 2, m.rightTrade, m.seed + 2, m, look);

  // ana bina
  srand(m.seed);
  if (m.tier < 2) {
    const wall = shade(pal.wall, 0.95);
    const top = look.mainTop[m.tier] ?? 14;
    rect(c, x0, top, bw, 60 - top, look.main);
    wallStripes(c, look, x0, top, bw, 58);
    rect(c, x0, top, bw, 2, shade(look.main, 0.85));
    roofTop(c, look, x0, top, bw, m.seed, !!m.night);
    for (let y = top + 6; y < 54; y += 13) {
      for (let wx = x0 + 6 + (look.shutters ? 2 : 0); wx < x0 + bw - 10; wx += 14) {
        const lit = !!m.night && r() > 0.4;
        rect(c, wx, y, 8, 9, lit ? '#f4d27a' : look.window ?? '#3d566e');
        rect(c, wx - 1, y + 9, 10, 1, shade(look.main, 0.78));
        if (!lit) rect(c, wx + 1, y + 1, 2, 3, '#6f8fae');
        windowDeco(c, look, wx, y, 8, 9, look.main);
        if (r() > 0.75) rect(c, wx, y + 6, 8, 3, rp(['#e17055', '#74b9ff', '#55efc4', '#ffeaa7']));
      }
    }
    if (m.weather === 'kar') rect(c, x0, top - 1, bw, 2, '#ffffff');
    rect(c, x0, 58, bw, 42, wall);
  } else {
    const top = 22;
    const clad = m.brandColor ?? pal.trim;
    rect(c, x0, top, bw, 78, shade(pal.wall, 0.95));
    rect(c, x0, top, bw, 4, clad);
    for (let wx = x0 + 4; wx < x0 + bw - 4; wx += 12) rect(c, wx, top + 8, 10, 26, m.night ? '#f4d27a' : '#4f6d86');
    rect(c, x0, top + 36, bw, 2, clad);
    if (m.weather === 'kar') rect(c, x0, top - 1, bw, 2, '#ffffff');
  }
  // eklentiler: klima, kamera, alarm, egzoz
  if (m.addons.includes('klima')) {
    rect(c, x0 + bw - 16, 46, 12, 7, '#ecf0f1');
    for (let i = 0; i < 3; i++) rect(c, x0 + bw - 15, 47 + i * 2, 10, 1, '#b2bec3');
  }
  if (m.addons.includes('eksoz')) {
    rect(c, x0 + 6, m.tier === 2 ? 10 : 4, 3, 14, '#95a5a6');
    if (Math.floor(t / 300) % 3) px(c, x0 + 7, (m.tier === 2 ? 8 : 2) - (Math.floor(t / 300) % 3), '#dfe6e9');
  }

  // tabela, tente
  signBoard(c, m, x0 + 3, 59, bw - 6, t);
  if (m.addons.includes('kamera')) {
    rect(c, x0 + 1, 70, 3, 2, '#2d3436');
    px(c, x0 + 3, 71, Math.floor(t / 600) % 2 ? '#e74c3c' : '#2d3436');
  }
  if (m.addons.includes('alarm')) rect(c, x0 + bw - 4, 70, 3, 3, Math.floor(t / 500) % 2 ? '#e74c3c' : '#922b21');
  if (m.addons.includes('kepenk')) rect(c, x0 + 4, 70, bw - 8, 2, '#636e72');
  awning(c, m, x0 + 2, 72, bw - 4);

  // vitrin & kapı
  const door: Box = { x: x0 + bw - 22, y: 80, w: 15, h: 20 };
  const win: Box = { x: x0 + 5, y: 80, w: bw - 32, h: 20 };
  rect(c, win.x - 1, win.y - 1, win.w + 2, win.h + 2, pal.trim);
  rect(c, door.x - 1, door.y - 1, door.w + 2, door.h + 1, pal.trim);
  if (m.closed) {
    shutter(c, win, m.closedReason || 'KAPALI', m.graffiti);
    shutter(c, door, '', m.graffiti, 1);
  } else {
    if (m.graffiti) {
      wallTags(c, x0, 80, 4, 20, m.graffiti);
      wallTags(c, door.x + door.w + 1, 80, x0 + bw - door.x - door.w - 1, 20, { ...m.graffiti, seed: m.graffiti.seed + 3 });
    }
    interior(c, m, win, t);
    staffInside(c, m, win, t);
    glass(c, m, win);
    rect(c, door.x, door.y, door.w, door.h, shade(pal.wall, 0.6));
    rect(c, door.x + 1, door.y + 1, door.w - 2, door.h - 2, '#7fa8c4');
    rect(c, door.x + door.w - 4, door.y + 10, 1, 2, '#f1c40f');
    drawText(c, 'AÇIK', door.x + 1, door.y + 3, '#27ae60');
    if (m.cat) {
      rect(c, win.x + 3, win.y + win.h - 7, 5, 3, '#e67e22');
      rect(c, win.x + 3, win.y + win.h - 9, 3, 2, '#e67e22');
      px(c, win.x + 3, win.y + win.h - 10, '#e67e22');
      px(c, win.x + 5, win.y + win.h - 10, '#e67e22');
      rect(c, win.x + 8, win.y + win.h - 6, 2, 1, '#e67e22');
    }
    if (m.campaign) {
      rect(c, win.x + win.w - 26, win.y + 2, 24, 7, '#f1c40f');
      drawText(c, '%İND', win.x + win.w - 24, win.y + 3, '#c0392b');
    }
    if (m.broken) {
      rect(c, win.x + 2, win.y + 2, 23, 7, '#ffffff');
      drawText(c, 'ARIZA', win.x + 3, win.y + 3, '#c0392b');
      if (Math.floor(t / 250) % 2) px(c, win.x + win.w - 6, win.y - 3, '#bdc3c7');
    }
    if (m.addons.includes('tekel') && m.lineId === 'bakkal') {
      rect(c, door.x - 1, door.y - 7, 21, 6, '#1e3799');
      drawText(c, 'TEKEL', door.x, door.y - 7 + 1, '#ffffff');
    }
  }
  festDecor(c, m, x0, bw, win, t);
  if (V.shut > 0 && V.shut < 1) {
    partialShutter(c, win, V.shut);
    partialShutter(c, door, V.shut);
  }
  // kirlilik
  if (m.decorCond < 50) {
    srand(m.seed + 3);
    const spots = Math.floor((50 - m.decorCond) / 2);
    for (let i = 0; i < spots; i++) px(c, x0 + r() * bw, 58 + r() * 40, 'rgba(60,40,20,0.45)');
  }

  // kaldırım & yol
  const pave = m.weather === 'kar' ? '#e8eef2' : look.pave ?? '#b8b2a7';
  const paveL = m.weather === 'kar' ? '#d5dde3' : look.paveLine ?? '#a39d92';
  rect(c, 0, 100, SW, 12, pave);
  for (let xx = 0; xx < SW; xx += 8) rect(c, xx, 100, 1, 12, paveL);
  rect(c, 0, 106, SW, 1, paveL);
  rect(c, 0, 112, SW, 2, '#7f8c8d');
  rect(c, 0, 114, SW, 21, m.weather === 'yagmur' || m.weather === 'saganak' ? '#3b4148' : '#4a5057');
  for (let xx = (Math.floor(t / 40) % 16) - 16; xx < SW; xx += 16) rect(c, xx, 124, 8, 1, '#d6d6d6');

  tramLine(c, look, st, t, dt, !!m.night);
  bikeRider(c, look, st, t, dt);
  look.front?.(c, { sky: V.sky[1], night: !!m.night, weather: m.weather, t }, !!m.night);

  // dış eklentiler
  if (m.lineId === 'kuafor') {
    rect(c, x0 + 2, 82, 3, 14, '#ffffff');
    for (let i = 0; i < 14; i++) if ((i + Math.floor(t / 120)) % 4 < 2) px(c, x0 + 3, 82 + i, '#c0392b');
    for (let i = 0; i < 14; i++) if ((i + Math.floor(t / 120) + 2) % 4 < 1) px(c, x0 + 2, 82 + i, '#2980b9');
  }
  if (m.lineId === 'manav' && !m.closed) {
    for (let i = 0; i < 4; i++) {
      const bx = x0 + 6 + i * 13;
      rect(c, bx, 102, 11, 6, '#a0522d');
      srand(m.seed + i);
      for (let k = 0; k < 9; k++) px(c, bx + 1 + (k % 5) * 2, 101 + Math.floor(k / 5), ['#e74c3c', '#27ae60', '#f39c12', '#f1c40f'][i]);
    }
  }
  if (m.lineId === 'cicekci' && !m.closed) {
    for (let i = 0; i < 5; i++) {
      const bx = x0 + 6 + i * 9;
      rect(c, bx, 104, 6, 5, '#7f8c8d');
      rect(c, bx + 2, 100, 1, 4, '#2e7d32');
      rect(c, bx + 1, 98, 3, 3, ['#e84393', '#fdcb6e', '#d63031', '#ffffff', '#a29bfe'][i]);
    }
  }
  if (m.addons.includes('oturma') && !m.closed) {
    for (let i = 0; i < 2; i++) {
      const tx = (i === 0 ? x0 - 18 : x0 + bw + 4);
      if (tx < 0 || tx > SW - 14) continue;
      rect(c, tx + 2, 92, 12, 2, pal.awning);
      rect(c, tx + 7, 94, 1, 8, '#7f8c8d');
      rect(c, tx + 3, 104, 9, 1, '#6d4c41');
      rect(c, tx + 7, 105, 1, 4, '#6d4c41');
    }
  }
  if (m.online && !m.closed) {
    const mx = x0 + bw - 4;
    rect(c, mx, 106, 9, 2, '#d63031');
    rect(c, mx + 1, 102, 5, 4, '#e17055');
    rect(c, mx, 108, 2, 2, '#2d3436');
    rect(c, mx + 7, 108, 2, 2, '#2d3436');
  }
  if (m.addons.includes('jenerator')) rect(c, x0 - 10 > 0 ? x0 - 10 : x0 + bw + 2, 104, 8, 6, '#f1c40f');

  // araba
  if (!st.car && Math.random() < 0.004 * (1 + m.traffic)) st.car = { x: Math.random() < 0.5 ? -30 : SW + 30, color: rp(SHIRTS), dir: Math.random() < 0.5 ? 1 : -1 };
  if (st.car) {
    st.car.x += st.car.dir * dt * 0.06;
    const cy = st.car.dir === 1 ? 126 : 116;
    rect(c, st.car.x, cy, 24, 6, st.car.color);
    rect(c, st.car.x + 5, cy - 4, 13, 4, shade(st.car.color, 0.85));
    rect(c, st.car.x + 7, cy - 3, 9, 2, '#a5d8ff');
    rect(c, st.car.x + 3, cy + 5, 4, 3, '#1b1b1b');
    rect(c, st.car.x + 17, cy + 5, 4, 3, '#1b1b1b');
    if (st.car.x < -40 || st.car.x > SW + 40) st.car = null;
  }

  // yayalar
  const spawnEvery = m.closed || m.night ? 2400 : (2600 - 2100 * m.traffic) / (1 + m.tier * 0.35);
  if (t - st.lastSpawn > spawnEvery && st.walkers.length < 14) {
    st.lastSpawn = t;
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    st.walkers.push({
      x: dir === 1 ? -8 : SW + 8,
      dir,
      speed: 0.012 + Math.random() * 0.012,
      shirt: rp(SHIRTS),
      pants: rp(PANTS),
      hair: rp(HAIRS),
      skin: rp(SKINS),
      enter: !m.closed && Math.random() < 0.25 + m.traffic * 0.5,
      phase: Math.random() * 1000,
      bag: false,
    });
    if (!m.closed && Math.random() < m.traffic * 0.8) {
      st.walkers.push({ x: door.x + 4, dir: Math.random() < 0.5 ? 1 : -1, speed: 0.015, shirt: rp(SHIRTS), pants: rp(PANTS), hair: rp(HAIRS), skin: rp(SKINS), enter: false, phase: 0, bag: true });
    }
  }
  const doorX = door.x + 4;
  st.walkers = st.walkers.filter((w) => {
    const before = w.x;
    w.x += w.dir * w.speed * dt;
    if (w.enter && Math.abs(w.x - doorX) < 1.5) return false;
    if (w.bag && Math.abs(before - doorX) < 0.5 && st.coins.length < 6) st.coins.push({ x: doorX + 2, y: 92, life: 1 });
    return w.x > -12 && w.x < SW + 12;
  });
  // kapı önünde kuyruk
  if (!m.closed && m.queue) {
    for (let i = 0; i < Math.min(6, m.queue); i++) {
      srand(m.seed + 50 + i);
      const qx = door.x + door.w + 3 + i * 6;
      if (qx > SW - 6) break;
      const w = { shirt: rp(SHIRTS), pants: rp(PANTS), hair: rp(HAIRS), skin: rp(SKINS), bag: false };
      person(c, qx, 109 - (Math.floor((t + i * 300) / 900) % 2), w, 0);
    }
  }
  for (const w of st.walkers.sort((a, b) => a.speed - b.speed)) {
    const frame = Math.floor((t + w.phase) / 180);
    person(c, w.x, 109, w, frame);
  }
  // kasaya giren para
  st.coins = st.coins.filter((k) => {
    k.y -= dt * 0.02;
    k.life -= dt * 0.0012;
    if (k.life <= 0) return false;
    c.globalAlpha = Math.max(0, k.life);
    drawText(c, '+₺'.replace('₺', 'TL'), k.x - 3, k.y, '#ffd54a');
    c.globalAlpha = 1;
    return true;
  });
  // paket servis kuryesi
  if (m.online && !m.closed) {
    if (!st.courier && Math.random() < 0.006 * (1 + m.traffic)) st.courier = { x: -20, dir: 1, stop: x0 + bw - 10, state: 0 };
    const cr = st.courier;
    if (cr) {
      if (cr.state === 0) {
        cr.x += dt * 0.05;
        if (cr.x >= cr.stop) cr.state = 1;
      } else if (cr.state < 40) cr.state += dt * 0.02;
      else cr.x += dt * 0.06;
      const cy = 118;
      rect(c, cr.x, cy, 10, 3, '#d63031');
      rect(c, cr.x + 1, cy - 5, 5, 5, '#e17055');
      rect(c, cr.x + 6, cy - 6, 2, 3, '#2d3436');
      rect(c, cr.x, cy + 3, 3, 3, '#1b1b1b');
      rect(c, cr.x + 7, cy + 3, 3, 3, '#1b1b1b');
      if (cr.x > SW + 20) st.courier = null;
    }
  }
  // toptan dağıtım minibüsü & tedarik kamyonu
  if (m.vans && !m.closed) {
    const vx = Math.max(2, x0 - 34);
    rect(c, vx, 115, 30, 10, m.brandColor ?? '#ecf0f1');
    rect(c, vx + 22, 112, 8, 6, m.brandColor ?? '#ecf0f1');
    rect(c, vx + 23, 113, 6, 3, '#a5d8ff');
    rect(c, vx + 2, 117, 18, 4, '#ffffff');
    drawText(c, 'DAĞITIM', vx + 3, 117, '#2c3e50');
    rect(c, vx + 3, 124, 5, 3, '#1b1b1b');
    rect(c, vx + 21, 124, 5, 3, '#1b1b1b');
  }
  if (m.delivery && !m.closed) {
    const tx = Math.min(SW - 36, x0 + bw + 2);
    rect(c, tx, 113, 34, 12, '#7f8c8d');
    rect(c, tx + 26, 116, 8, 9, '#c0392b');
    rect(c, tx + 28, 117, 4, 3, '#a5d8ff');
    rect(c, tx + 3, 125, 5, 3, '#1b1b1b');
    rect(c, tx + 24, 125, 5, 3, '#1b1b1b');
    if (Math.floor(t / 400) % 2) rect(c, tx + 10, 107, 6, 5, '#b5793e');
  }

  // su baskını
  if (m.flooded) {
    c.fillStyle = 'rgba(70,120,170,0.55)';
    c.fillRect(0, 96, SW, 39);
    for (let xx = 0; xx < SW; xx += 6) px(c, xx + (Math.floor(t / 200) % 6), 96, '#cfe6ff');
  }

  // akşam/gece karartması, vitrin ışığı ve sokak lambaları
  if (V.dark > 0) {
    c.fillStyle = `rgba(8,12,38,${(0.36 * V.dark).toFixed(3)})`;
    c.fillRect(0, 0, SW, SH);
    if (!m.closed) {
      c.fillStyle = `rgba(255,214,140,${(0.24 * V.dark).toFixed(3)})`;
      c.fillRect(win.x, win.y, win.w, win.h);
      c.fillRect(door.x, door.y, door.w, door.h);
      c.fillStyle = `rgba(255,214,140,${(0.1 * V.dark).toFixed(3)})`;
      c.fillRect(win.x - 4, 100, door.x + door.w - win.x + 8, 12);
    }
  }
  festLights(c, m, x0, bw, t, V.dark);
  for (const lx of [x0 - 9, x0 + bw + 8]) {
    if (lx < 6 || lx > SW - 6) continue;
    rect(c, lx, 76, 1, 36, '#3d434a');
    rect(c, lx - 3, 76, 4, 1, '#3d434a');
    const lit = V.dark > 0.35;
    rect(c, lx - 5, 77, 4, 2, lit ? '#ffe9a8' : '#59616a');
    if (lit) {
      c.fillStyle = `rgba(255,228,160,${(0.13 * V.dark).toFixed(3)})`;
      for (let i = 0; i < 31; i++) c.fillRect(lx - 4 - Math.floor(i / 3), 79 + i, 2 + Math.floor((i * 2) / 3), 1);
    }
  }

  // yağış
  if (m.weather === 'yagmur' || m.weather === 'saganak' || m.weather === 'firtina' || m.weather === 'kar') {
    const target = m.weather === 'saganak' || m.weather === 'firtina' ? 110 : m.weather === 'kar' ? 70 : 60;
    while (st.drops.length < target) st.drops.push({ x: Math.random() * SW, y: Math.random() * SH });
    for (const d of st.drops) {
      if (m.weather === 'kar') {
        d.y += dt * 0.012;
        d.x += Math.sin((t + d.y * 30) / 600) * 0.15;
        px(c, d.x, d.y, '#ffffff');
      } else {
        d.y += dt * 0.12;
        d.x += m.weather === 'firtina' ? dt * 0.05 : dt * 0.01;
        rect(c, d.x, d.y, 1, 3, 'rgba(200,220,240,0.7)');
      }
      if (d.y > SH) {
        d.y = -4;
        d.x = Math.random() * SW;
      }
      if (d.x > SW) d.x = 0;
    }
  } else st.drops.length = 0;
  if (m.weather === 'sicak' && !m.night) {
    for (let xx = 0; xx < SW; xx += 3) if ((xx + Math.floor(t / 90)) % 9 === 0) px(c, xx, 112 + Math.sin((t + xx * 40) / 300) * 2, 'rgba(255,240,200,0.6)');
  }
  if (V.hour !== undefined) clockLabel(c, V.hour);
}

function clockLabel(c: CanvasRenderingContext2D, hour: number) {
  const hh = Math.floor(hour) % 24;
  const mm = Math.floor((hour - Math.floor(hour)) * 6) * 10;
  const label = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  c.fillStyle = 'rgba(10,14,20,0.6)';
  c.fillRect(SW - 28, 2, 26, 9);
  drawText(c, label, SW - 26, 4, '#f5f0e6');
}

export function drawStaticPreview(c: CanvasRenderingContext2D, m: SceneModel) {
  const st = newSceneState();
  st.lastSpawn = -1e9;
  drawScene(c, m, st, 3000, 16);
}
