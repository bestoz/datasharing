import { useEffect, useMemo, useRef, useState } from 'react';
import { CITIES, getCity, TURKEY_OUTLINE } from '../../game/data/cities';
import type { City, GameState, Neighborhood } from '../../game/types';
import { lineColor } from './shopScene';
import { getLine } from '../../game/data/lines';

export type MapMode = 'pp' | 'crime' | 'rent' | 'traffic' | 'competition';

const MODE_COLORS: Record<MapMode, string[]> = {
  pp: ['#7a5a3c', '#8f7c4e', '#6f8a52', '#4f8a72', '#3d7d96'],
  crime: ['#3f8a5a', '#7a9a48', '#b39a3a', '#b8653a', '#a83a3a'],
  rent: ['#5d6a4a', '#7c7a46', '#9a8040', '#b07a36', '#c4602e'],
  traffic: ['#4f5c6a', '#5f6f72', '#7a8668', '#a3935a', '#c99a45'],
  competition: ['#3f7a6a', '#5f8a5a', '#9a8a4a', '#b3723c', '#b04a3c'],
};

function inPoly(x: number, y: number, pts: [number, number][]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}

const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function nbLevel(nb: Neighborhood, mode: MapMode, city: City) {
  if (mode === 'pp') return nb.pp;
  if (mode === 'crime') return nb.crime;
  if (mode === 'traffic') return nb.traffic;
  if (mode === 'competition') return nb.competition;
  const rents = city.neighborhoods.map((n) => n.rent);
  const min = Math.min(...rents);
  const max = Math.max(...rents);
  return 1 + Math.round(((nb.rent - min) / Math.max(1, max - min)) * 4);
}

const MW = 200;
const MH = 120;

export function CityMap({ cityId, g, selected, onSelect, mode = 'pp', lineId }: { cityId: string; g?: GameState | null; selected?: string | null; onSelect?: (nbId: string) => void; mode?: MapMode; lineId?: string }) {
  const city = getCity(cityId);
  const ref = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ nb: Neighborhood; x: number; y: number } | null>(null);
  const [blink, setBlink] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setBlink((b) => b + 1), 500);
    return () => clearInterval(id);
  }, []);

  const base = useMemo(() => {
    // her piksel için en yakın semt (Voronoi) ve su
    const owner = new Int16Array(MW * MH);
    let seed = 0;
    for (const ch of cityId) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    for (let y = 0; y < MH; y++)
      for (let x = 0; x < MW; x++) {
        const px = (x / MW) * 100;
        const py = (y / MH) * 100;
        if (city.water.some((w) => inPoly(px, py, w.points))) {
          owner[y * MW + x] = -1;
          continue;
        }
        let best = 0;
        let bd = 1e9;
        const jx = (hash(x >> 2, y >> 2, seed) - 0.5) * 7;
        const jy = (hash(y >> 2, x >> 2, seed + 1) - 0.5) * 7;
        city.neighborhoods.forEach((n, i) => {
          const d = (n.x - px - jx) ** 2 + ((n.y - py - jy) * 0.9) ** 2;
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        owner[y * MW + x] = bd > 900 ? -2 : best;
      }
    return { owner, seed };
  }, [cityId, city]);

  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext('2d');
    if (!c) return;
    const { owner, seed } = base;
    const img = c.createImageData(MW, MH);
    const cols = MODE_COLORS[mode];
    const hexToRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const levelRgb = city.neighborhoods.map((n) => hexToRgb(cols[nbLevel(n, mode, city) - 1]));
    for (let y = 0; y < MH; y++)
      for (let x = 0; x < MW; x++) {
        const i = y * MW + x;
        const o = owner[i];
        let rgb: number[];
        if (o === -1) {
          const wave = hash(x, y, seed + 9) > 0.93 && (x + blink) % 7 === 0;
          rgb = wave ? [120, 170, 210] : [46, 96, 140];
        } else if (o === -2) {
          rgb = hash(x, y, seed + 3) > 0.85 ? [70, 98, 62] : [84, 110, 70];
        } else {
          rgb = levelRgb[o];
          const sel = selected && city.neighborhoods[o].id === selected;
          const border = (x > 0 && owner[i - 1] !== o) || (y > 0 && owner[i - MW] !== o) || (x < MW - 1 && owner[i + 1] !== o) || (y < MH - 1 && owner[i + MW] !== o);
          if (border) rgb = sel && blink % 2 ? [255, 214, 90] : rgb.map((v) => v * 0.6);
          else if (hash(x, y, seed + 5) > 0.82) rgb = rgb.map((v) => v * 0.82);
          else if (sel) rgb = rgb.map((v) => Math.min(255, v * 1.18));
        }
        img.data[i * 4] = rgb[0];
        img.data[i * 4 + 1] = rgb[1];
        img.data[i * 4 + 2] = rgb[2];
        img.data[i * 4 + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    // yollar
    c.fillStyle = 'rgba(225,215,190,0.55)';
    const pts = city.neighborhoods.map((n) => [(n.x / 100) * MW, (n.y / 100) * MH]);
    pts.forEach((p, i) => {
      const near = pts.map((q, j) => ({ j, d: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 })).filter((o) => o.j !== i).sort((a, b) => a.d - b.d).slice(0, 2);
      for (const nn of near) {
        const q = pts[nn.j];
        const steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
        for (let k = 0; k <= steps; k++) {
          const xx = Math.round(p[0] + ((q[0] - p[0]) * k) / steps);
          const yy = Math.round(p[1] + ((q[1] - p[1]) * k) / steps);
          if (owner[yy * MW + xx] !== -1) c.fillRect(xx, yy, 1, 1);
        }
      }
    });
    // rakipler & dükkanlar
    if (g) {
      for (const comp of g.competitors.filter((x) => x.cityId === cityId && (!lineId || x.lineId === lineId))) {
        const nb = city.neighborhoods.find((n) => n.id === comp.nbId);
        if (!nb) continue;
        let h = 0;
        for (const ch of comp.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const x = (nb.x / 100) * MW + ((h % 13) - 6);
        const y = (nb.y / 100) * MH + (((h >> 4) % 9) - 4);
        c.fillStyle = comp.isChain ? '#d9534f' : '#9aa3ad';
        c.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
      const byNb: Record<string, number> = {};
      for (const sh of g.shops.filter((x) => x.cityId === cityId)) {
        const nb = city.neighborhoods.find((n) => n.id === sh.nbId);
        if (!nb) continue;
        const k = byNb[nb.id] ?? 0;
        byNb[nb.id] = k + 1;
        const x = Math.round((nb.x / 100) * MW - 3 + k * 7);
        const y = Math.round((nb.y / 100) * MH - 7);
        c.fillStyle = '#ffffff';
        c.fillRect(x - 1, y - 1, 7, 8);
        c.fillStyle = lineColor(sh.lineId);
        c.fillRect(x, y + 2, 5, 4);
        c.fillRect(x + 1, y + 1, 3, 1);
        c.fillRect(x + 2, y, 1, 1);
        c.fillStyle = '#1b1b1b';
        c.fillRect(x + 2, y + 4, 1, 2);
      }
    }
  }, [base, mode, selected, blink, g, cityId, city, lineId]);

  const pick = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * MW);
    const y = Math.floor(((e.clientY - r.top) / r.height) * MH);
    const o = base.owner[Math.max(0, Math.min(MH - 1, y)) * MW + Math.max(0, Math.min(MW - 1, x))];
    return { nb: o >= 0 ? city.neighborhoods[o] : null, px: ((e.clientX - r.left) / r.width) * 100, py: ((e.clientY - r.top) / r.height) * 100 };
  };

  return (
    <div className="map-wrap">
      <canvas
        ref={ref}
        width={MW}
        height={MH}
        onMouseMove={(e) => {
          const p = pick(e);
          setHover(p.nb ? { nb: p.nb, x: p.px, y: p.py } : null);
        }}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const p = pick(e);
          if (p.nb) onSelect?.(p.nb.id);
        }}
      />
      {city.neighborhoods.map((n) => (
        <div key={n.id} className={`map-label ${selected === n.id ? 'on' : ''} ${n.x < 12 ? 'al' : n.x > 88 ? 'ar' : ''}`} style={{ left: `${n.x}%`, top: `${n.y}%` }}>
          {n.name}
        </div>
      ))}
      {hover && (
        <div className="map-tip" style={{ left: `${hover.x}%`, top: `${hover.y}%` }}>
          <b>{hover.nb.name}</b> <span className="muted">({hover.nb.district})</span>
          <div className="muted small">{hover.nb.note}</div>
          {g && (
            <div className="small">
              Dükkanların: {g.shops.filter((s) => s.nbId === hover.nb.id).map((s) => s.name).join(', ') || '—'}
              <br />
              Rakipler: {g.competitors.filter((c) => c.nbId === hover.nb.id && (!lineId || c.lineId === lineId)).length}
              {lineId ? ` ${getLine(lineId).short.toLowerCase()}` : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// -------------------- Türkiye haritası --------------------
const TW = 240;
const TH = 104;
const LON0 = 25.6;
const LON1 = 45.0;
const LAT0 = 35.7;
const LAT1 = 42.2;
const proj = (lon: number, lat: number) => [((lon - LON0) / (LON1 - LON0)) * TW, ((LAT1 - lat) / (LAT1 - LAT0)) * TH];

export function TurkeyMap({ g, selected, onSelect, counts }: { g?: GameState | null; selected?: string | null; onSelect?: (cityId: string) => void; counts?: Record<string, number> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const poly = useMemo(() => TURKEY_OUTLINE.map(([lon, lat]) => proj(lon, lat) as [number, number]), []);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(TW, TH);
    for (let y = 0; y < TH; y++)
      for (let x = 0; x < TW; x++) {
        const land = inPoly(x + 0.5, y + 0.5, poly);
        const i = (y * TW + x) * 4;
        const h = hash(x, y, 42);
        const rgb = land ? (h > 0.9 ? [104, 128, 78] : y < 30 && h > 0.6 ? [96, 124, 80] : [118, 138, 86]) : h > 0.97 ? [80, 130, 175] : [44, 88, 132];
        img.data[i] = rgb[0];
        img.data[i + 1] = rgb[1];
        img.data[i + 2] = rgb[2];
        img.data[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    for (const city of CITIES) {
      const [x, y] = proj(city.lon, city.lat);
      const mine = (counts?.[city.id] ?? 0) > 0;
      c.fillStyle = city.id === selected ? '#ffd65a' : mine ? '#ffffff' : '#2b2b2b';
      c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
      c.fillStyle = mine ? '#c0392b' : '#d8d2c4';
      c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    }
  }, [poly, selected, counts]);
  const click = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * TW;
    const y = ((e.clientY - r.top) / r.height) * TH;
    let best: string | null = null;
    let bd = 1e9;
    for (const city of CITIES) {
      const [cx, cy] = proj(city.lon, city.lat);
      const d = (cx - x) ** 2 + (cy - y) ** 2;
      if (d < bd) {
        bd = d;
        best = city.id;
      }
    }
    if (best && bd < 400) onSelect?.(best);
  };
  return (
    <div className="map-wrap">
      <canvas ref={ref} width={TW} height={TH} onClick={click} />
      {CITIES.map((city) => {
        const [x, y] = proj(city.lon, city.lat);
        const n = counts?.[city.id] ?? 0;
        return (
          <div key={city.id} className={`map-label city ${selected === city.id ? 'on' : ''}`} style={{ left: `${(x / TW) * 100}%`, top: `${(y / TH) * 100}%` }} onClick={() => onSelect?.(city.id)}>
            {city.name}
            {n > 0 && <span className="cnt">{n}</span>}
          </div>
        );
      })}
      {g && null}
    </div>
  );
}
