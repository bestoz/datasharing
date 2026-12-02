// Şehirlere özgü arka plan silüetleri, bina dokusu ve sokak detayları (240x135 sahne)
import type { Weather } from '../../game/types';

const W = 240;

type C = CanvasRenderingContext2D;

function rect(c: C, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function px(c: C, x: number, y: number, col: string) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), 1, 1);
}
function hex(h: string) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a: string, b: string, f: number) {
  const A = hex(a);
  const B = hex(b);
  const o = A.map((v, i) => Math.round(v + (B[i] - v) * f));
  return `#${((o[0] << 16) | (o[1] << 8) | o[2]).toString(16).padStart(6, '0')}`;
}
let seed = 1;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

/** Sahnenin ışık durumu: uzak silüetler gökyüzünün rengine karışır */
export interface Light {
  sky: string; // ufuk rengi
  night: boolean;
  weather: Weather;
  t: number;
}
/** Uzaklığa göre pusla karıştır: k=0 kendi rengi, k=1 gökyüzü */
function haze(L: Light, col: string, k: number) {
  const base = L.night ? mix(col, '#10152b', 0.72) : col;
  return mix(base, L.sky, L.night ? k * 0.45 : k * 0.82);
}

// ---------- yapı taşları ----------
function dome(c: C, cx: number, by: number, r: number, col: string) {
  for (let dy = 0; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    rect(c, cx - w, by - dy, w * 2 + 1, 1, col);
  }
}
function minaret(c: C, x: number, by: number, h: number, col: string, L: Light) {
  rect(c, x, by - h, 3, h, col);
  const s1 = by - Math.round(h * 0.62);
  rect(c, x - 1, s1, 5, 2, col);
  rect(c, x, by - h - 2, 3, 2, col);
  rect(c, x + 1, by - h - 7, 1, 5, col);
  if (L.night) {
    px(c, x - 1, s1, '#ffd36b');
    px(c, x + 3, s1, '#ffd36b');
  }
}
function mosque(c: C, cx: number, by: number, col: string, L: Light, four = false, mh = 30) {
  rect(c, cx - 15, by - 8, 31, 8, col);
  dome(c, cx - 10, by - 8, 4, col);
  dome(c, cx + 10, by - 8, 4, col);
  rect(c, cx - 9, by - 12, 19, 4, col);
  dome(c, cx, by - 12, 8, col);
  rect(c, cx, by - 23, 1, 3, col);
  minaret(c, cx - 20, by, mh, col, L);
  minaret(c, cx + 18, by, mh, col, L);
  if (four) {
    minaret(c, cx - 26, by, mh - 6, col, L);
    minaret(c, cx + 24, by, mh - 6, col, L);
  }
}
/** Yumuşak tepeler: taban çizgisinden yukarı sinüs profili */
function hills(c: C, base: number, amp: number, f: number, ph: number, col: string, x0 = 0, x1 = W) {
  for (let x = x0; x < x1; x++) {
    const h = amp * (0.55 + 0.3 * Math.sin(x * f + ph) + 0.15 * Math.sin(x * f * 2.7 + ph * 1.9));
    rect(c, x, base - h, 1, h + 60, col);
  }
}
/** Sivri dağ silsilesi */
function ridge(c: C, base: number, peaks: [number, number][], col: string, snow?: string, snowDepth = 5) {
  for (let x = 0; x < W; x++) {
    let top = base;
    for (const [px0, py] of peaks) {
      const slope = 0.62;
      top = Math.min(top, py + Math.abs(x - px0) * slope + ((x * 7) % 3 === 0 ? 1 : 0));
    }
    rect(c, x, top, 1, base - top + 60, col);
    if (snow) {
      for (const [px0, py] of peaks) {
        const d = Math.abs(x - px0);
        if (top <= py + snowDepth && d < snowDepth * 1.6) rect(c, x, top, 1, Math.max(1, py + snowDepth - top - ((x * 5) % 2)), snow);
      }
    }
  }
}
/** Uzak apartman blokları */
function blocks(c: C, base: number, minH: number, maxH: number, col: string, s: number, lit: boolean) {
  seed = s;
  let x = -4;
  while (x < W) {
    const w = 8 + Math.floor(rnd() * 14);
    const h = minH + Math.floor(rnd() * (maxH - minH));
    rect(c, x, base - h, w, h + 60, col);
    if (lit) for (let k = 0; k < 4; k++) if (rnd() > 0.4) px(c, x + 2 + Math.floor(rnd() * (w - 4)), base - h + 3 + Math.floor(rnd() * (h - 4)), '#f2cf74');
    x += w + Math.floor(rnd() * 3);
  }
}
function sea(c: C, y: number, h: number, L: Light) {
  const col = haze(L, '#3f7fb0', 0.35);
  rect(c, 0, y, W, h, col);
  const hi = haze(L, '#9fd0f0', 0.3);
  for (let i = 0; i < 26; i++) {
    const sx = (i * 37 + Math.floor(L.t / 260) * (i % 2 ? 1 : -1)) % W;
    px(c, (sx + W) % W, y + 1 + (i % Math.max(1, h - 2)), hi);
    px(c, ((sx + 1) % W + W) % W, y + 1 + (i % Math.max(1, h - 2)), hi);
  }
}
function gulls(c: C, L: Light, n = 3) {
  if (L.night || L.weather === 'saganak' || L.weather === 'firtina') return;
  for (let i = 0; i < n; i++) {
    const x = ((L.t / (55 + i * 9) + i * 97) % (W + 30)) - 15;
    const y = 12 + i * 7 + Math.sin(L.t / 700 + i) * 3;
    const up = Math.floor(L.t / 220 + i) % 2 === 0;
    const col = '#f7f9fb';
    px(c, x, y, col);
    px(c, x - 1, y - (up ? 1 : 0), col);
    px(c, x + 1, y - (up ? 1 : 0), col);
    px(c, x - 2, y - (up ? 2 : 0), '#c9d3db');
    px(c, x + 2, y - (up ? 2 : 0), '#c9d3db');
  }
}
export function palm(c: C, x: number, by: number, h: number, night: boolean) {
  const trunk = night ? '#3b3026' : '#8a6a46';
  const leaf = night ? '#1f3b2a' : '#2f8a4a';
  const leaf2 = night ? '#18301f' : '#246b39';
  for (let i = 0; i < h; i++) rect(c, x + Math.round(Math.sin(i / 9) * 1.5), by - i, 2, 1, i % 3 === 0 ? (night ? '#2e251d' : '#6f5437') : trunk);
  const tx = x + Math.round(Math.sin(h / 9) * 1.5);
  const ty = by - h;
  const fronds: [number, number][] = [[-9, 3], [-7, -2], [-3, -4], [3, -4], [7, -2], [9, 3], [-5, 5], [5, 5]];
  for (const [dx, dy] of fronds) {
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let s = 0; s <= steps; s++) {
      const fx = tx + 1 + Math.round((dx * s) / steps);
      const fy = ty + Math.round((dy * s) / steps + (s * s) / (steps * 3));
      px(c, fx, fy, s % 2 ? leaf2 : leaf);
      px(c, fx, fy + 1, leaf2);
    }
  }
  rect(c, tx, ty, 3, 2, leaf);
}

// ---------- şehir tanımları ----------
export interface CityLook {
  walls: string[];
  main: string;
  top: [number, number]; // komşu bina tepesi: en az, aralık
  mainTop: [number, number]; // küçük ve orta dükkan bina tepesi
  roof?: string; // kiremit
  flatRoof?: boolean; // su deposu, anten
  cumba?: boolean;
  stripes?: string;
  shutters?: string;
  arch?: boolean;
  window?: string;
  pave?: string;
  paveLine?: string;
  back: (c: C, L: Light) => void;
  front?: (c: C, L: Light, closed: boolean) => void;
  tram?: boolean;
  bikes?: boolean;
}

export const CITY_LOOKS: Record<string, CityLook> = {
  istanbul: {
    walls: ['#d9a59a', '#e2c48f', '#a8c3c9', '#d8cdb8', '#c9a27e', '#b9b0c9', '#e6d3b3'],
    main: '#e1cfb5',
    top: [26, 10],
    mainTop: [20, 14],
    cumba: true,
    back: (c, L) => {
      blocks(c, 46, 6, 16, haze(L, '#6f8494', 0.55), 11, L.night);
      mosque(c, 38, 37, haze(L, '#5d7182', 0.35), L, true, 28);
      // kule: taş gövde, konik külah
      const col = haze(L, '#6a7480', 0.32);
      rect(c, 183, 16, 9, 30, col);
      rect(c, 182, 22, 11, 2, col);
      for (let i = 0; i < 6; i++) rect(c, 183 + Math.round(i * 0.8), 15 - i * 2, 9 - Math.round(i * 1.6), 2, col);
      rect(c, 187, 2, 1, 3, col);
      if (L.night) for (let i = 0; i < 4; i++) px(c, 184 + i * 2, 21, '#ffd36b');
      gulls(c, L, 4);
    },
    front: (c, L, closed) => {
      if (closed) return;
      // simitçi tezgahı
      const x = 4;
      rect(c, x, 103, 18, 5, '#b03a2e');
      rect(c, x + 1, 97, 16, 6, L.night ? '#9aa4ab' : '#e8eef1');
      rect(c, x + 1, 97, 16, 1, '#b03a2e');
      for (let i = 0; i < 4; i++) {
        rect(c, x + 2 + i * 4, 99, 3, 3, '#c07a35');
        px(c, x + 3 + i * 4, 100, '#e8eef1');
      }
      rect(c, x + 2, 108, 2, 2, '#1b1b1b');
      rect(c, x + 14, 108, 2, 2, '#1b1b1b');
    },
  },
  ankara: {
    walls: ['#cfc6b4', '#bdb5a6', '#d8d0bf', '#a9a49a', '#c4b8a0', '#d3c7ae'],
    main: '#d6cab3',
    top: [26, 10],
    mainTop: [20, 14],
    flatRoof: true,
    back: (c, L) => {
      hills(c, 46, 12, 0.02, 1.3, haze(L, '#a48d68', 0.55));
      blocks(c, 48, 4, 12, haze(L, '#7d8590', 0.5), 21, L.night);
      mosque(c, 36, 42, haze(L, '#66707b', 0.35), L, true, 32);
      // ince gövdeli seyir kulesi
      const col = haze(L, '#5f6873', 0.3);
      rect(c, 186, 14, 4, 34, col);
      rect(c, 181, 9, 14, 4, col);
      rect(c, 183, 6, 10, 3, col);
      rect(c, 185, 4, 6, 2, col);
      rect(c, 187, 0, 2, 4, col);
      if (L.night) {
        for (let i = 0; i < 6; i++) px(c, 182 + i * 2, 10, '#ffd36b');
        if (Math.floor(L.t / 600) % 2) px(c, 187, 0, '#ff5a4f');
      }
    },
  },
  izmir: {
    walls: ['#efe9df', '#e8dcc6', '#f2e6d0', '#dfe7e8', '#e9d3c0', '#f0dcc8'],
    main: '#efe4d2',
    top: [34, 8],
    mainTop: [24, 16],
    back: (c, L) => {
      hills(c, 30, 14, 0.018, 0.4, haze(L, '#6f8a78', 0.5));
      // yamaçlardaki evler
      seed = 41;
      for (let i = 0; i < 60; i++) {
        const x = Math.floor(rnd() * W);
        const y = 19 + Math.floor(rnd() * 10);
        px(c, x, y, L.night ? (rnd() > 0.5 ? '#f2cf74' : haze(L, '#e9e3d6', 0.4)) : haze(L, '#eee6d8', 0.4));
      }
      sea(c, 30, 20, L);
      // saat kulesi
      const col = haze(L, '#c9b79a', 0.3);
      rect(c, 181, 32, 13, 8, col);
      rect(c, 183, 16, 9, 16, col);
      rect(c, 182, 14, 11, 2, col);
      dome(c, 187, 13, 3, col);
      rect(c, 187, 6, 1, 4, col);
      rect(c, 186, 20, 3, 3, L.night ? '#ffe9a8' : haze(L, '#f6f1e4', 0.2));
      gulls(c, L, 3);
    },
    front: (c, L) => {
      palm(c, 3, 110, 40, L.night);
      palm(c, 233, 110, 36, L.night);
    },
  },
  bursa: {
    walls: ['#c97b5a', '#e0b46a', '#9fb59a', '#d9c3a0', '#b5835a', '#e8d8b8'],
    main: '#e2d2b4',
    top: [30, 10],
    mainTop: [22, 16],
    roof: '#a8452f',
    back: (c, L) => {
      const snow = L.weather === 'kar' ? 12 : 7;
      ridge(c, 50, [[150, 4], [110, 14], [196, 12], [60, 22]], haze(L, '#5f7a8c', 0.45), haze(L, '#f4f7fa', 0.15), snow);
      hills(c, 40, 12, 0.03, 2.1, haze(L, '#4f8a55', 0.45));
      // yeşil kubbeli cami
      const col = haze(L, '#6c7a74', 0.32);
      mosque(c, 36, 44, col, L, false, 26);
      dome(c, 36, 32, 8, haze(L, '#3f9a6e', 0.3));
      // ağaç sırası
      seed = 7;
      for (let x = 0; x < W; x += 5 + Math.floor(rnd() * 5)) dome(c, x, 40, 3 + Math.floor(rnd() * 2), haze(L, '#3d7a45', 0.4));
    },
  },
  antalya: {
    walls: ['#f4f1ea', '#efe6d6', '#f6efe4', '#e9e2d4', '#f1e8dc'],
    main: '#f2ebdf',
    top: [34, 8],
    mainTop: [24, 16],
    shutters: '#2f9cc3',
    back: (c, L) => {
      ridge(c, 34, [[20, 12], [62, 18], [104, 9], [150, 15], [196, 8], [232, 13]], haze(L, '#6c7f93', 0.45), haze(L, '#eef3f7', 0.25), 3);
      sea(c, 32, 18, L);
      // yivli minare (tuğla)
      const brick = haze(L, '#b5654a', 0.28);
      const dark = haze(L, '#8e4a35', 0.28);
      rect(c, 27, 12, 8, 34, brick);
      for (let x = 28; x < 35; x += 2) rect(c, x, 12, 1, 34, dark);
      rect(c, 25, 18, 12, 2, brick);
      rect(c, 28, 8, 6, 4, brick);
      rect(c, 30, 3, 2, 5, brick);
      dome(c, 46, 46, 7, haze(L, '#9a9a96', 0.35));
      gulls(c, L, 3);
    },
    front: (c, L) => {
      palm(c, 4, 110, 42, L.night);
      palm(c, 232, 110, 38, L.night);
    },
  },
  eskisehir: {
    walls: ['#e9c46a', '#e76f51', '#8ab17d', '#a78bfa', '#f4a261', '#6fa8dc', '#e5989b'],
    main: '#e8dcc4',
    top: [30, 10],
    mainTop: [22, 16],
    roof: '#9c3d2b',
    tram: true,
    back: (c, L) => {
      hills(c, 40, 12, 0.025, 0.7, haze(L, '#8f9a74', 0.5));
      blocks(c, 42, 8, 20, haze(L, '#7f8a96', 0.45), 33, L.night);
      // uzakta cam kuleler
      for (const [x, h] of [[24, 26], [36, 20], [196, 24]] as [number, number][]) {
        const g = haze(L, '#6f93ad', 0.35);
        rect(c, x, 42 - h, 9, h, g);
        for (let y = 44 - h; y < 40; y += 3) rect(c, x + 1, y, 7, 1, haze(L, '#a9cde3', 0.35));
      }
      seed = 13;
      for (let x = 0; x < W; x += 6 + Math.floor(rnd() * 6)) dome(c, x, 42, 3, haze(L, '#4f8a55', 0.42));
    },
  },
  gaziantep: {
    walls: ['#e6d5a8', '#dcc896', '#efe0b8', '#d4bf8c', '#e2cf9e'],
    main: '#e8d8ae',
    top: [32, 10],
    mainTop: [24, 18],
    arch: true,
    back: (c, L) => {
      hills(c, 48, 6, 0.02, 0.2, haze(L, '#b9a27a', 0.55));
      // höyük üstünde kale
      const mound = haze(L, '#a38a62', 0.42);
      for (let x = 0; x < 100; x++) {
        const h = Math.max(0, 16 - Math.pow((x - 46) / 9, 2));
        rect(c, x, 44 - h, 1, h + 10, mound);
      }
      const stone = haze(L, '#c2a676', 0.32);
      rect(c, 22, 20, 50, 10, stone);
      for (let x = 22; x < 72; x += 3) rect(c, x, 18, 2, 2, stone);
      for (const tx of [20, 42, 66]) {
        rect(c, tx, 15, 9, 15, stone);
        for (let x = tx; x < tx + 9; x += 3) rect(c, x, 13, 2, 2, stone);
        rect(c, tx + 3, 20, 2, 3, haze(L, '#6e5a3c', 0.3));
      }
      minaret(c, 196, 46, 32, haze(L, '#9a8a6c', 0.32), L);
      dome(c, 208, 44, 7, haze(L, '#9a8a6c', 0.32));
    },
  },
  trabzon: {
    walls: ['#e7dccb', '#cfd8d3', '#e3c9b0', '#d9d2c3', '#e9e1d2'],
    main: '#e4dccd',
    top: [30, 10],
    mainTop: [22, 16],
    roof: '#9c4a32',
    back: (c, L) => {
      hills(c, 30, 24, 0.014, 2.4, haze(L, '#3f7f4c', 0.45));
      hills(c, 44, 16, 0.022, 0.9, haze(L, '#2f6e3d', 0.35));
      // yamaçlara serpilmiş evler
      seed = 77;
      for (let i = 0; i < 40; i++) {
        const x = Math.floor(rnd() * W);
        const y = 18 + Math.floor(rnd() * 24);
        rect(c, x, y, 3, 2, L.night ? (rnd() > 0.4 ? '#f2cf74' : '#2a3a33') : haze(L, '#f1ece2', 0.3));
        rect(c, x, y - 1, 3, 1, haze(L, '#a44d34', 0.35));
      }
      if (!L.night) {
        c.fillStyle = 'rgba(235,240,242,0.35)';
        c.fillRect(0, 30, W, 4);
        c.fillRect(0, 36, W, 2);
      }
      gulls(c, L, 2);
    },
  },
  konya: {
    walls: ['#d9ccb0', '#cbbd9f', '#e0d4ba', '#c2b49a', '#d6c6a4'],
    main: '#ddd0b5',
    top: [34, 8],
    mainTop: [24, 18],
    flatRoof: true,
    bikes: true,
    back: (c, L) => {
      rect(c, 0, 44, W, 60, haze(L, '#b8a682', 0.55));
      blocks(c, 46, 3, 9, haze(L, '#8a8a88', 0.5), 55, L.night);
      // turkuaz külahlı türbe
      const drum = haze(L, '#c9bfa8', 0.3);
      rect(c, 26, 30, 14, 16, drum);
      rect(c, 25, 29, 16, 2, drum);
      const tq = haze(L, '#25a99b', 0.25);
      const tqd = haze(L, '#1b7f74', 0.25);
      for (let i = 0; i < 18; i++) {
        const w = Math.max(1, Math.round(14 - i * 0.75));
        const x = 33 - Math.floor(w / 2);
        rect(c, x, 28 - i, w, 1, tq);
        for (let k = x + 1; k < x + w - 1; k += 2) px(c, k, 28 - i, tqd);
      }
      rect(c, 33, 6, 1, 4, tq);
      mosque(c, 194, 46, haze(L, '#7c7f80', 0.35), L, false, 28);
    },
  },
  diyarbakir: {
    walls: ['#57565c', '#4c4b52', '#615f63', '#5a585c'],
    main: '#5f5d62',
    top: [32, 8],
    mainTop: [24, 18],
    stripes: '#d6cfbf',
    window: '#2f3e4c',
    pave: '#8d8a86',
    paveLine: '#76736f',
    back: (c, L) => {
      hills(c, 46, 6, 0.02, 1.0, haze(L, '#a08b6a', 0.55));
      // bazalt surlar
      const wall = haze(L, '#3b3a40', 0.28);
      rect(c, 0, 32, W, 30, wall);
      for (let x = 0; x < W; x += 4) rect(c, x, 30, 2, 2, wall);
      for (const tx of [10, 70, 130, 200]) {
        rect(c, tx, 24, 14, 10, wall);
        for (let x = tx; x < tx + 14; x += 4) rect(c, x, 22, 2, 2, wall);
        rect(c, tx + 6, 28, 2, 3, haze(L, '#1e1d22', 0.2));
      }
      // çizgili kare minare
      const a = haze(L, '#3f3e44', 0.25);
      const b = haze(L, '#cfc6b2', 0.3);
      for (let y = 6; y < 34; y++) rect(c, 186, y, 8, 1, Math.floor(y / 3) % 2 ? a : b);
      rect(c, 185, 5, 10, 2, a);
      rect(c, 188, 1, 4, 4, a);
    },
  },
};

export const DEFAULT_LOOK: CityLook = {
  walls: ['#c9b79c', '#b5a48a', '#d4c4a8', '#a89f91', '#bfae9a', '#cdbfae'],
  main: '#d9cbb3',
  top: [6, 16],
  mainTop: [14, 8],
  back: () => {},
};

export const lookOf = (city?: string) => (city && CITY_LOOKS[city]) || DEFAULT_LOOK;

// ---------- bina dokusu yardımcıları ----------
export function roofTop(c: C, look: CityLook, x: number, top: number, w: number, s: number, night: boolean) {
  if (look.roof) {
    for (let i = 0; i < 5; i++) rect(c, x - 1 + i, top - 1 - i, w + 2 - i * 2, 1, i % 2 ? look.roof : mix(look.roof, '#000000', 0.15));
    if (s % 3 === 0) rect(c, x + w - 9, top - 9, 3, 6, mix(look.roof, '#000000', 0.25));
  } else if (look.flatRoof) {
    const metal = night ? '#4b5259' : '#9aa3ab';
    if (s % 2 === 0) {
      rect(c, x + 5, top - 5, 8, 5, metal);
      rect(c, x + 5, top - 5, 8, 1, night ? '#5c646b' : '#b8c0c6');
    }
    // çanak anten
    const dish = night ? '#59616a' : '#d5dadf';
    rect(c, x + w - 13, top - 5, 5, 1, dish);
    rect(c, x + w - 12, top - 4, 4, 1, dish);
    rect(c, x + w - 11, top - 3, 2, 1, dish);
    rect(c, x + w - 10, top - 2, 1, 2, '#6b737a');
    if (s % 3 === 1) {
      rect(c, x + 16, top - 3, 10, 3, night ? '#1e2b3a' : '#2c4a6b');
      for (let k = 0; k < 10; k += 3) px(c, x + 16 + k, top - 3, night ? '#2e3d4f' : '#5a84ad');
    }
  }
}

export function windowDeco(c: C, look: CityLook, wx: number, y: number, ww: number, wh: number, wall: string) {
  if (look.shutters) {
    rect(c, wx - 2, y, 2, wh, look.shutters);
    rect(c, wx + ww, y, 2, wh, look.shutters);
  }
  if (look.arch) {
    px(c, wx, y, wall);
    px(c, wx + ww - 1, y, wall);
  }
}

export function wallStripes(c: C, look: CityLook, x: number, top: number, w: number, bottom: number) {
  if (!look.stripes) return;
  for (let y = top + 4; y < bottom; y += 6) rect(c, x, y, w, 1, look.stripes);
}

/** Cumba: üst katlarda dışa taşan çıkma */
export function cumba(c: C, x: number, top: number, w: number, wall: string, win: string, night: boolean, s: number) {
  if (w < 26) return;
  const cw = Math.min(w - 10, 22);
  const cx = x + Math.floor((w - cw) / 2) + ((s % 2) * 4 - 2);
  const y = top + 8;
  const col = mix(wall, '#000000', 0.08);
  rect(c, cx, y, cw, 26, col);
  rect(c, cx - 1, y + 26, cw + 2, 2, mix(wall, '#000000', 0.3));
  rect(c, cx - 1, y - 1, cw + 2, 1, mix(wall, '#ffffff', 0.25));
  for (let fy = y + 3; fy < y + 24; fy += 12)
    for (let fx = cx + 2; fx < cx + cw - 4; fx += 7) {
      rect(c, fx, fy, 5, 8, night && (fx + fy + s) % 3 === 0 ? '#f4d27a' : win);
      px(c, fx + 1, fy + 1, night ? '#3b4b5c' : '#7fa0bd');
    }
}

// ---------- sokak araçları ----------
export interface StreetState {
  tram?: { x: number; dir: 1 | -1 } | null;
  bike?: { x: number; dir: 1 | -1; shirt: string } | null;
}

export function tramLine(c: C, look: CityLook, st: StreetState, t: number, dt: number, night: boolean) {
  if (!look.tram) return;
  // raylar ve katener
  rect(c, 0, 121, W, 1, '#8b9096');
  rect(c, 0, 127, W, 1, '#8b9096');
  for (let x = 30; x < W; x += 90) {
    rect(c, x, 86, 1, 26, '#59616a');
    rect(c, x, 86, 6, 1, '#59616a');
  }
  rect(c, 0, 90, W, 1, 'rgba(40,46,52,0.55)');
  if (!st.tram && Math.random() < 0.0025) {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    st.tram = { x: dir === 1 ? -80 : W + 8, dir };
  }
  const tr = st.tram;
  if (!tr) return;
  tr.x += tr.dir * dt * 0.045;
  const x = tr.x;
  const y = 106;
  const body = '#d8342c';
  rect(c, x, y, 72, 18, body);
  rect(c, x + 2, y + 2, 68, 6, night ? '#f2d98a' : '#a8d8ef');
  for (let k = x + 8; k < x + 70; k += 12) rect(c, k, y + 2, 1, 6, body);
  rect(c, x, y + 10, 72, 2, '#f1f1f1');
  rect(c, x + 34, y + 2, 4, 14, mix(body, '#000000', 0.25));
  rect(c, x + 6, y + 18, 6, 3, '#1b1b1b');
  rect(c, x + 60, y + 18, 6, 3, '#1b1b1b');
  rect(c, x + 30, y - 6, 1, 6, '#2d3436');
  rect(c, x + 26, y - 16, 9, 1, '#2d3436');
  rect(c, x + 30, y - 16, 1, 10, '#2d3436');
  if (Math.floor(t / 300) % 7 === 0) px(c, x + 30, y - 17, '#9fe3ff');
  if (x < -100 || x > W + 100) st.tram = null;
}

export function bikeRider(c: C, look: CityLook, st: StreetState, t: number, dt: number) {
  if (!look.bikes) return;
  const bdir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  if (!st.bike && Math.random() < 0.004) st.bike = { x: bdir === 1 ? -12 : W + 12, dir: bdir, shirt: ['#2980b9', '#27ae60', '#c0392b', '#f39c12', '#8e44ad'][Math.floor(Math.random() * 5)] };
  const b = st.bike;
  if (!b) return;
  b.x += b.dir * dt * 0.03;
  const y = b.dir === 1 ? 130 : 121;
  const x = b.x;
  const wheel = '#22262a';
  for (const wx of [x, x + 9]) {
    rect(c, wx - 2, y - 1, 5, 1, wheel);
    rect(c, wx - 2, y + 1, 5, 1, wheel);
    px(c, wx - 3, y, wheel);
    px(c, wx + 3, y, wheel);
  }
  rect(c, x, y - 2, 10, 1, '#7f8c8d');
  rect(c, x + 3, y - 9, 3, 6, b.shirt);
  rect(c, x + 3, y - 12, 3, 3, '#e0ac69');
  rect(c, x + 3, y - 13, 3, 1, '#2d1b0e');
  const leg = Math.floor(t / 150) % 2;
  rect(c, x + 3 + leg, y - 3, 1, 3, '#2c3e50');
  rect(c, x + 6 - leg, y - 3, 1, 3, '#2c3e50');
  if (b.x < -20 || b.x > W + 20) st.bike = null;
}
