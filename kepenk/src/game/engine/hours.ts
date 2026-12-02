// Çalışma saatleri: açılış/kapanış, mesai, personel yeterliliği
import type { GameState, Shop } from '../types';
import { staffCost } from './staff';
import { clamp } from './util';

/** İş koluna göre olağan açılış ve kapanış saatleri */
export const DEFAULT_HOURS: Record<string, [number, number]> = {
  bakkal: [8, 24],
  manav: [8, 21],
  cigkofte: [10, 24],
  kahve: [8, 24],
  kuafor: [9, 21],
  firin: [5, 21],
  doner: [10, 24],
  kasap: [8, 20],
  kuruyemis: [9, 23],
  telefon: [10, 21],
  cicekci: [9, 21],
  lokanta: [7, 22],
  waffle: [12, 24],
  balikci: [8, 21],
  kirtasiye: [8, 20],
  baklava: [8, 23],
  pide: [11, 24],
  oto: [8, 19],
  butik: [10, 22],
  petshop: [10, 21],
  nalbur: [8, 19],
  kuru: [8, 20],
  ayakkabi: [9, 20],
  emlak: [9, 20],
};

/** Geç saatte müşterisi olan işler: gece açık kalmak olağan */
const LATE = new Set(['bakkal', 'kahve', 'doner', 'cigkofte', 'pide', 'waffle', 'baklava', 'kuruyemis', 'lokanta']);
/** Sabah erkenden müşterisi olan işler */
const EARLY = new Set(['firin', 'kahve', 'lokanta', 'manav', 'kasap', 'balikci', 'bakkal']);

export const defaultHours = (lineId: string) => DEFAULT_HOURS[lineId] ?? [9, 21];
export const lateIsNormal = (lineId: string) => LATE.has(lineId);
export const earlyIsNormal = (lineId: string) => EARLY.has(lineId);

/** Saat ayarı kaçıncı günden sonra açılır */
export const HOURS_UNLOCK_DAY = 50;
export const hoursUnlocked = (g: GameState) => !!g.flags.hoursAnnounced || g.shops.length > 1 || !!g.flags['tab-saat'];

export function shopHours(shop: Shop) {
  if (shop.open !== undefined && shop.close !== undefined) return { open: shop.open, close: shop.close, len: shop.close - shop.open };
  const [o, c] = defaultHours(shop.lineId);
  // eski kayıtlar: kısa / normal / uzun
  const open = shop.hours === 2 ? Math.max(0, o - 1) : o;
  const close = shop.hours === 0 ? c - 3 : shop.hours === 2 ? Math.min(24, c + 2) : c;
  return { open, close, len: close - open };
}

export const fmtHour = (h: number) => `${String(h % 24 === 0 && h > 0 ? 24 : h).padStart(2, '0')}:00`;

/** Saatlerin talebe etkisi (iş kolunun olağan saatleri = 1) */
export function hoursDemand(shop: Shop) {
  const [o, c] = defaultHours(shop.lineId);
  const { open, close } = shopHours(shop);
  const late = close - c;
  const early = o - open;
  let f = 1;
  f += late > 0 ? 0.03 * (LATE.has(shop.lineId) ? 0.8 : 0.3) * late : 0.04 * late;
  f += early > 0 ? 0.03 * (EARLY.has(shop.lineId) ? 0.8 : 0.3) * early : 0.04 * early;
  return clamp(f, 0.5, 1.25);
}

export interface Staffing {
  len: number;
  crew: number; // aynı anda gereken kişi
  need: number; // günlük gereken kişi-saat
  staffNormal: number; // çalışanların normal mesaisi
  ownerHours: number; // patronun tezgahta geçirdiği saat
  overtime: number; // çalışanlara düşen fazla mesai (saat/gün)
  otPerHead: number;
  uncovered: number; // kimsenin olmadığı / eksik kalan kişi-saat
  otCostDay: number; // fazla mesai ücreti (TL/gün)
  workers: number;
}

const NORMAL_H = 9;
const MAX_OT = 2.5;

export function staffing(s: GameState, shop: Shop): Staffing {
  const { len } = shopHours(shop);
  const crew = [1, 2, 3][shop.tier] ?? 1;
  const need = len * crew;
  const working = shop.staff.filter((st) => st.sickUntil <= s.day && st.trainingUntil <= s.day && st.role !== 'guvenlik' && st.role !== 'temizlik');
  const workers = working.length;
  const staffNormal = Math.min(need, workers * NORMAL_H);
  let rest = need - staffNormal;
  const ownerHere = s.owner.shopId === shop.id && s.owner.awayUntil <= s.day;
  const ownerHours = ownerHere ? Math.min(rest, len) : 0;
  rest -= ownerHours;
  const overtime = Math.min(rest, workers * MAX_OT);
  rest -= overtime;
  const otPerHead = workers ? overtime / workers : 0;
  const hourly = workers ? working.reduce((a, st) => a + staffCost(st), 0) / workers / 30 / NORMAL_H : 0;
  return { len, crew, need, staffNormal, ownerHours, overtime, otPerHead, uncovered: Math.max(0, rest), otCostDay: overtime * hourly * 1.5, workers };
}

/** Kapasite çarpanı: açık saat ve eksik personel */
export function hoursCapacity(s: GameState, shop: Shop) {
  const st = staffing(s, shop);
  const [o, c] = defaultHours(shop.lineId);
  const base = clamp(1 + 0.03 * (st.len - (c - o)), 0.65, 1.35);
  const gap = st.need > 0 ? st.uncovered / st.need : 0;
  return base * (1 - 0.6 * gap);
}

export function hoursPhysical(shop: Shop) {
  const [o, c] = defaultHours(shop.lineId);
  return clamp(1 + 0.03 * (shopHours(shop).len - (c - o)), 0.65, 1.35);
}

/** Elektrik, su, ısınma: açık kalınan saate göre */
export function hoursUtility(shop: Shop) {
  const [o, c] = defaultHours(shop.lineId);
  return clamp(0.6 + (0.4 * shopHours(shop).len) / (c - o), 0.7, 1.6);
}

/** Patronun stres çarpanı: tezgahta geçirdiği saate göre */
export function ownerHoursStress(s: GameState, shop: Shop) {
  // kısa mesai az yorar, uzun mesai hızla yıpratır (saatin karesiyle)
  // günde 5 saat: ayda ~2 puan · 8 saat: ~4 · 12 saat: ~9 · 16 saat: ~15
  const oh = staffing(s, shop).ownerHours;
  return clamp(0.25 + 0.015 * oh * oh, 0.25, 6);
}
