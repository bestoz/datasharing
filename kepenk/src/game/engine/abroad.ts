// Yurt dışı şubeler: dövizle gelir, gurbetçi etkisi
import { getLine } from '../data/lines';
import type { GameState } from '../types';
import { addLog, clamp, fmtTL, randRange, uid, ek } from './util';

export interface AbroadCity {
  key: string;
  name: string;
  country: string;
  flag: string;
  diaspora: number;
  tourism: number;
  costUsd: number;
  baseUsd: number;
  margin: number;
  note: string;
  fit: Record<string, number>;
}

export const ABROAD: AbroadCity[] = [
  { key: 'berlin', name: 'Berlin', country: 'Almanya', flag: '🇩🇪', diaspora: 0.95, tourism: 0.4, costUsd: 1200000, baseUsd: 95000, margin: 0.22, note: 'Kreuzberg’de gurbetçiler ve Almanlar döner kuyruğunda.', fit: { doner: 1.4, bakkal: 1.3, kuafor: 1.2, firin: 1.2, kahve: 1.1, cigkofte: 1.1, lokanta: 1.1, pide: 1.3, baklava: 1.2 } },
  { key: 'londra', name: 'Londra', country: 'İngiltere', flag: '🇬🇧', diaspora: 0.5, tourism: 0.8, costUsd: 1800000, baseUsd: 140000, margin: 0.2, note: 'Türk berberleri burada efsane. Kebap kültürü güçlü.', fit: { kuafor: 1.5, doner: 1.3, kahve: 1.1, lokanta: 1.2, waffle: 1.1, baklava: 1.25, butik: 1.1 } },
  { key: 'dubai', name: 'Dubai', country: 'BAE', flag: '🇦🇪', diaspora: 0.25, tourism: 1, costUsd: 1500000, baseUsd: 130000, margin: 0.26, note: 'Lüks ve turist. Lokum, kahve ve tatlı çok satar.', fit: { kuruyemis: 1.4, kahve: 1.3, waffle: 1.3, lokanta: 1.2, cicekci: 1.1, baklava: 1.5, butik: 1.2 } },
  { key: 'amsterdam', name: 'Amsterdam', country: 'Hollanda', flag: '🇳🇱', diaspora: 0.65, tourism: 0.8, costUsd: 1200000, baseUsd: 95000, margin: 0.21, note: 'Türk marketleri ve fırınları mahallelerin vazgeçilmezi.', fit: { bakkal: 1.3, firin: 1.3, doner: 1.2, manav: 1.1 } },
  { key: 'baku', name: 'Bakü', country: 'Azerbaycan', flag: '🇦🇿', diaspora: 0.8, tourism: 0.4, costUsd: 500000, baseUsd: 45000, margin: 0.25, note: 'Kardeş ülke. Türk markalarına güven yüksek, maliyet düşük.', fit: { lokanta: 1.3, kasap: 1.2, firin: 1.2, kuafor: 1.1, telefon: 1.2 } },
  { key: 'newyork', name: 'New York', country: 'ABD', flag: '🇺🇸', diaspora: 0.2, tourism: 1, costUsd: 2600000, baseUsd: 210000, margin: 0.18, note: 'Dünyanın vitrini: başarırsan herkes duyar, batarsan çok pahalı.', fit: { kahve: 1.3, doner: 1.2, waffle: 1.2, lokanta: 1.2, kuruyemis: 1.1 } },
];
export const ABROAD_MAP = Object.fromEntries(ABROAD.map((a) => [a.key, a]));

export function abroadReq(s: GameState) {
  const ok = s.company.legalForm === 'holding' && s.company.brand.registered && s.company.brand.national >= 35 && s.shops.length >= 10;
  return { ok, req: 'Holding + marka + %35 ulusal bilinirlik + 10 dükkan' };
}

export const abroadCostTL = (s: GameState, key: string) => Math.round(ABROAD_MAP[key].costUsd * s.econ.usd);

export function openAbroad(s: GameState, key: string, lineId: string) {
  const r = abroadReq(s);
  if (!r.ok) return { ok: false, msg: `Şart: ${r.req}` };
  if (!s.shops.some((x) => x.lineId === lineId)) return { ok: false, msg: 'Türkiye’de bu iş kolunda dükkanın olmalı.' };
  if (s.company.abroad.some((a) => a.cityKey === key && a.lineId === lineId)) return { ok: false, msg: 'Bu şehirde bu iş kolunda zaten şuben var.' };
  const cost = abroadCostTL(s, key);
  if (s.cash < cost) return { ok: false, msg: `${fmtTL(cost)} gerekli (döviz bazlı).` };
  s.cash -= cost;
  s.month.investment += cost;
  const avgRep = s.shops.reduce((a, x) => a + x.reputation, 0) / Math.max(1, s.shops.length);
  s.company.abroad.push({ id: uid(s, 'ab'), cityKey: key, lineId, openedDay: s.day, awareness: 8 + s.company.brand.national * 0.2, quality: clamp(avgRep / 100 + randRange(-0.1, 0.1), 0.3, 1), lastProfitUsd: 0 });
  const c = ABROAD_MAP[key];
  addLog(s, `${c.flag} ${s.company.brand.name} ${ek(c.name, 'de')} açıldı! (${getLine(lineId).short})`, 'good');
  return { ok: true, msg: `${c.name} şubesi açıldı.` };
}

export function closeAbroad(s: GameState, id: string) {
  const a = s.company.abroad.find((x) => x.id === id);
  if (!a) return { ok: false, msg: 'Yok' };
  const v = abroadCostTL(s, a.cityKey) * 0.45;
  s.cash += v;
  s.month.income += v;
  s.company.abroad = s.company.abroad.filter((x) => x.id !== id);
  return { ok: true, msg: `Şube devredildi: ${fmtTL(v)}.` };
}

export function monthlyAbroad(s: GameState) {
  for (const a of s.company.abroad) {
    const c = ABROAD_MAP[a.cityKey];
    a.awareness = clamp(a.awareness + (100 - a.awareness) * 0.06 + s.company.brand.national * 0.02, 0, 100);
    a.quality = clamp(a.quality + randRange(-0.04, 0.04), 0.2, 1);
    const fit = c.fit[a.lineId] ?? 0.85;
    const revenue = c.baseUsd * fit * (0.35 + 0.65 * (a.awareness / 100)) * (0.75 + c.diaspora * 0.3 + c.tourism * 0.15) * (0.6 + a.quality * 0.6);
    const costs = c.baseUsd * (1 - c.margin) * 0.9;
    const profit = revenue - costs;
    a.lastProfitUsd = Math.round(profit);
    const tl = profit * s.econ.usd;
    s.cash += tl;
    if (tl >= 0) s.month.income += tl;
    else s.month.other += -tl;
  }
}

export function abroadCountries(s: GameState) {
  return new Set(s.company.abroad.map((a) => ABROAD_MAP[a.cityKey].country)).size;
}
