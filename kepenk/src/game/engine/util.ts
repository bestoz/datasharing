import type { GameState, LogEntry, MonthAcc } from '../types';

// ---------- RNG (tohumlanabilir) ----------
let _seed = (Date.now() ^ 0x5bd1e995) >>> 0;
export function setSeed(seed: number) {
  _seed = seed >>> 0;
}
export function getSeed() {
  return _seed;
}
export function rand(): number {
  _seed = (_seed + 0x6d2b79f5) >>> 0;
  let t = _seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randRange = (a: number, b: number) => a + (b - a) * rand();
export const randInt = (a: number, b: number) => Math.floor(randRange(a, b + 1));
export const chance = (p: number) => rand() < p;
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
export function pickWeighted<T>(items: readonly T[], weight: (t: T) => number): T | undefined {
  const ws = items.map(weight);
  const total = ws.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0) return undefined;
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0, ws[i]);
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
export function gauss(mean = 0, sd = 1) {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Tarih ----------
export const START = Date.UTC(2026, 0, 1);
export const DAY_MS = 86400000;
/** Takvim kayması (gün): nesil devrinde yeni oyun önceki neslin bittiği yılın ertesinden başlar.
 *  Oyun içi gün sayacı yine 0'dan başlar; yalnızca tarih ve takvim (hafta günü, bayramlar) kayar. */
let CAL_OFF = 0;
export const calOffset = () => CAL_OFF;
export function setCalendar(g: { flags: Record<string, unknown> } | null | undefined) {
  CAL_OFF = (g?.flags.calOffset as number | undefined) ?? 0;
}
export const dateOf = (day: number) => new Date(START + (day + CAL_OFF) * DAY_MS);
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export function fmtDate(day: number, withWeekday = false) {
  const d = dateOf(day);
  const s = `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return withWeekday ? `${s}, ${GUNLER[d.getUTCDay()]}` : s;
}
export function fmtMonth(day: number) {
  const d = dateOf(day);
  return `${AYLAR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** takvim tarihinin oyun günü (kaymaya göre) */
export const dayOfDate = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m, d) - START) / DAY_MS) - CAL_OFF;
export const yearsPlayed = (day: number) => day / 365.25;

// ---------- Para ----------
const nf0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export function fmtTL(v: number, short = true): string {
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (short) {
    if (a >= 1e12) return `${sign}${nf1.format(a / 1e12)}\u00a0Tn\u00a0₺`;
    if (a >= 1e9) return `${sign}${nf1.format(a / 1e9)}\u00a0Mr\u00a0₺`;
    if (a >= 1e7) return `${sign}${nf1.format(a / 1e6)}\u00a0Mn\u00a0₺`;
  }
  return `${sign}${nf0.format(Math.round(a))}\u00a0₺`;
}
export const fmtNum = (v: number) => nf0.format(Math.round(v));
export const fmtPct = (v: number, digits = 1) => `%${(v * 100).toFixed(digits).replace('.', ',')}`;

// ---------- Durum yardımcıları ----------
export function uid(s: GameState, prefix: string) {
  s.nextId += 1;
  return `${prefix}${s.nextId}`;
}

// tek dükkanı olana çoğul metin gösterme ("tüm dükkanlarda" yerine "dükkanında")
export const pl = (s: GameState, many: string, one: string) => (s.shops.length > 1 ? many : one);

export function addLog(s: GameState, text: string, type: LogEntry['type'] = 'info', shopId?: string) {
  s.log.unshift({ day: s.day, text, type, shopId });
  if (s.log.length > 250) s.log.length = 250;
}

export const P = (s: GameState, amount: number) => Math.round(amount * s.econ.priceIndex);
export const PC = (s: GameState, amount: number) => Math.round(amount * s.econ.costIndex);

export function emptyMonth(): MonthAcc {
  return { revenue: 0, cogs: 0, waste: 0, theft: 0, rent: 0, wages: 0, utilities: 0, marketing: 0, repairs: 0, fines: 0, interest: 0, tax: 0, other: 0, income: 0, investment: 0 };
}

export type CostCat = keyof MonthAcc;

/** Nakit öder ve aylık rapora işler. */
export function spend(s: GameState, amount: number, cat: CostCat) {
  if (!isFinite(amount) || amount === 0) return;
  if (cat === 'fines') amount *= diff(s).fines;
  s.cash -= amount;
  s.month[cat] += amount;
}
/** Nakit gelir (ciro dışı). */
export function earn(s: GameState, amount: number, cat: CostCat = 'income') {
  if (!isFinite(amount) || amount === 0) return;
  s.cash += amount;
  s.month[cat] += amount;
}

/** Zorluk çarpanları */
export function diff(s: GameState) {
  const d = (s.flags.difficulty as string) ?? 'normal';
  if (d === 'kolay') return { demand: 1.12, events: 0.7, overdraft: 1.6, fines: 0.7 };
  if (d === 'zor') return { demand: 0.92, events: 1.2, overdraft: 0.7, fines: 1.25 };
  return { demand: 1, events: 1, overdraft: 1, fines: 1 };
}

/** Oyuncunun cinsiyetine göre hitap */
export function hitap(s: GameState, kind: 'abi' | 'amca' | 'ogul' | 'baba' | 'adam' | 'bey') {
  const k = s.owner.gender === 'kadin';
  switch (kind) {
    case 'abi':
      return k ? 'abla' : 'abi';
    case 'amca':
      return k ? 'teyze' : 'amca';
    case 'ogul':
      return k ? 'kızım' : 'oğlum';
    case 'baba':
      return k ? 'Anne' : 'Baba';
    case 'adam':
      return k ? 'iyi kadınsın' : 'iyi adamsın';
    case 'bey':
      return k ? 'Hanım' : 'Bey';
  }
}

/** Türkçe ek: ünlü uyumu ve sert ünsüzlere göre ("Köşe Market'in", "Kafe'de", "Market'te") */
const DIG = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
/** Sayıya hal eki, okunuşuna göre: 90'a, 85'e, %60'ı, 12.5'e */
export function numEk(n: number | string, kind: 'de' | 'den' | 'e' | 'in' | 'i'): string {
  const str = String(n);
  const v = Number(str.replace(/[^\d]/g, '')) || 0;
  const word = v % 10 ? DIG[v % 10] : v % 100 ? TENS[(v % 100) / 10] : v % 1000 ? 'yüz' : v % 1e6 ? 'bin' : v ? 'milyon' : 'sıfır';
  return str + ek(word, kind).slice(word.length);
}

export function ek(word: string, kind: 'de' | 'den' | 'e' | 'in' | 'i'): string {
  const w = word.trim();
  if (!w) return w;
  const low = w.toLocaleLowerCase('tr-TR');
  const last = low[low.length - 1];
  let v = 'e';
  for (let i = low.length - 1; i >= 0; i--) {
    if ('aeıioöuü'.includes(low[i])) {
      v = low[i];
      break;
    }
  }
  const endsVowel = 'aeıioöuü'.includes(last);
  const hard = 'çfhkpsşt'.includes(last);
  const front = 'eiöü'.includes(v);
  const a = front ? 'e' : 'a';
  // "Simit Sarayı", "Pide Salonu", "Çınar Kıraathanesi": iyelik ekli tamlama 'n' kaynaştırması alır
  const words = low.split(/\s+/);
  const possessive = words.length >= 2 && 'ıiuü'.includes(last) && !'aeıioöuü'.includes(low[low.length - 2] ?? '');
  if (possessive) {
    const h0 = ({ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' } as Record<string, string>)[v] ?? 'i';
    if (kind === 'de') return `${w}'nd${a}`;
    if (kind === 'den') return `${w}'nd${a}n`;
    if (kind === 'e') return `${w}'n${a}`;
    if (kind === 'i') return `${w}'n${h0}`;
    return `${w}'n${h0}n`;
  }
  if (kind === 'de') return `${w}'${hard ? 't' : 'd'}${a}`;
  if (kind === 'den') return `${w}'${hard ? 't' : 'd'}${a}n`;
  if (kind === 'e') return `${w}'${endsVowel ? 'y' : ''}${a}`;
  const h = ({ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' } as Record<string, string>)[v] ?? 'i';
  if (kind === 'i') return `${w}'${endsVowel ? 'y' : ''}${h}`;
  return `${w}'${endsVowel ? 'n' : ''}${h}n`;
}

/** Oyun süresi: "3 yıl 2 ay", "20 yıl", "5 ay" (ay yuvarlanır, 12 ay bir yıla döner) */
export function fmtSpan(days: number): string {
  const m = Math.max(1, Math.round(days / (365 / 12)));
  const y = Math.floor(m / 12);
  const mo = m % 12;
  if (!y) return `${mo} ay`;
  return mo ? `${y} yıl ${mo} ay` : `${y} yıl`;
}
