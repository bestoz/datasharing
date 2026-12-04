import { CITIES } from '../data/cities';
import type { City, GameState, Weather } from '../types';
import { addLog, calOffset, chance, clamp, dateOf, dayOfDate, fmtPct, gauss, pick, rand, randInt, randRange } from './util';
import { assetPrice, monthlyMarkets } from './invest';

// ---------- Takvim ----------
export interface DayCtx {
  day: number;
  month: number;
  weekday: number;
  weekend: boolean;
  special: string[];
}

// mutlak gün (takvim kaymasından bağımsız, modül yüklenirken kayma 0)
const RAMAZAN_BASE = Math.round((Date.UTC(2026, 1, 18) - Date.UTC(2026, 0, 1)) / 86400000);
function lunarWindows(day: number) {
  const res: string[] = [];
  // yalnızca bu güne yakın üç ramazan penceresi (nesil devrinde takvim on yıllarca ileri gidebilir)
  const k0 = Math.floor((day - RAMAZAN_BASE) / 354.37) - 1;
  for (let k = k0; k <= k0 + 2; k++) {
    const start = RAMAZAN_BASE + Math.round(k * 354.37);
    if (day >= start && day < start + 29) res.push('ramazan');
    if (day >= start + 29 && day < start + 32) res.push('bayram');
    if (day >= start + 97 && day < start + 101) res.push('kurban');
    for (const k of [-59, -31, -15, 26, -177]) if (day === start + k) res.push('kandil');
    if (day >= start + 137 && day <= start + 139) res.push('asure');
  }
  return res;
}

export function dayCtx(day: number): DayCtx {
  const d = dateOf(day);
  const m = d.getUTCMonth();
  const dd = d.getUTCDate();
  const wd = d.getUTCDay();
  const special = lunarWindows(day + calOffset());
  if (m === 1 && (dd === 13 || dd === 14)) special.push('sevgililer');
  if (m === 4 && dd >= 8 && dd <= 10) special.push('anneler');
  if (m === 11 && dd >= 28) special.push('yilbasi');
  if (m === 8 && dd >= 8 && dd <= 20) special.push('okul');
  if (m === 5 && dd >= 19 && dd <= 21) special.push('babalar');
  if (m === 10 && dd >= 23 && dd <= 24) special.push('ogretmenler');
  if (m === 10 && dd >= 25 && dd <= 30) special.push('efsanecuma');
  if ((m === 0 && dd >= 22 && dd <= 24) || (m === 5 && dd >= 25 && dd <= 27)) special.push('karne');
  if (m >= 5 && m <= 7) special.push('yaz');
  if (m === 11 || m <= 1) special.push('kis');
  if (m >= 10 || m <= 1) special.push('hamsi');
  if ((m === 3 && dd >= 15) || (m >= 4 && m <= 7)) special.push('avyasagi');
  return { day, month: m, weekday: wd, weekend: wd === 0 || wd === 6, special };
}

export function upcomingSpecials(day: number, horizon = 60) {
  const out: { key: string; name: string; inDays: number }[] = [];
  const seen = new Set(dayCtx(day).special);
  for (let i = 1; i <= horizon; i++) {
    for (const k of dayCtx(day + i).special) {
      if (seen.has(k) || !SPECIAL_NAMES[k]) continue;
      seen.add(k);
      out.push({ key: k, name: SPECIAL_NAMES[k], inDays: i });
    }
  }
  return out;
}

export function upcomingSpecial(day: number): { name: string; key: string; inDays: number } | null {
  const names: Record<string, string> = {
    ramazan: 'Ramazan',
    bayram: 'Ramazan Bayramı',
    kurban: 'Kurban Bayramı',
    sevgililer: 'Sevgililer Günü',
    anneler: 'Anneler Günü',
    yilbasi: 'Yılbaşı',
    okul: 'Okulların açılışı',
    kandil: 'Kandil',
    asure: 'Aşure günü',
    babalar: 'Babalar Günü',
    ogretmenler: 'Öğretmenler Günü',
    efsanecuma: 'Efsane Cuma indirimleri',
    karne: 'Karne günü',
  };
  const now = new Set(dayCtx(day).special);
  for (let i = 1; i <= 21; i++) {
    const sp = dayCtx(day + i).special.filter((x) => names[x] && !now.has(x));
    if (sp.length) return { name: names[sp[0]], key: sp[0], inDays: i };
  }
  return null;
}

export const SPECIAL_NAMES: Record<string, string> = {
  ramazan: '🌙 Ramazan',
  bayram: '🍬 Ramazan Bayramı',
  kurban: '🐑 Kurban Bayramı',
  sevgililer: '❤️ Sevgililer Günü',
  anneler: '💐 Anneler Günü',
  yilbasi: '🎄 Yılbaşı',
  okul: '🎒 Okullar açılıyor',
  kandil: '🕯️ Kandil',
  asure: '🥣 Aşure günü',
  babalar: '👔 Babalar Günü',
  ogretmenler: '🍎 Öğretmenler Günü',
  efsanecuma: '🛍️ Efsane Cuma',
  karne: '📜 Karne günü',
};

// ---------- Hava durumu ----------
const CLIMATE: Record<City['climate'], { t: number[]; r: number[]; coast: boolean }> = {
  marmara: { t: [6, 6, 8, 12, 17, 22, 25, 25, 21, 16, 12, 8], r: [0.38, 0.33, 0.3, 0.25, 0.18, 0.12, 0.07, 0.08, 0.15, 0.25, 0.33, 0.38], coast: true },
  ege: { t: [9, 10, 12, 16, 21, 26, 28, 28, 24, 19, 14, 10], r: [0.35, 0.3, 0.25, 0.2, 0.12, 0.05, 0.02, 0.02, 0.07, 0.18, 0.28, 0.35], coast: true },
  akdeniz: { t: [11, 12, 14, 17, 22, 26, 29, 29, 26, 21, 16, 12], r: [0.32, 0.28, 0.22, 0.15, 0.08, 0.03, 0.01, 0.01, 0.05, 0.15, 0.25, 0.33], coast: true },
  ic: { t: [0, 2, 6, 11, 16, 20, 24, 24, 19, 13, 7, 2], r: [0.22, 0.22, 0.22, 0.22, 0.2, 0.12, 0.05, 0.04, 0.07, 0.14, 0.18, 0.22], coast: false },
  karadeniz: { t: [7, 7, 8, 11, 15, 20, 23, 23, 20, 16, 12, 9], r: [0.45, 0.42, 0.42, 0.38, 0.35, 0.3, 0.28, 0.32, 0.38, 0.45, 0.45, 0.45], coast: true },
  guneydogu: { t: [3, 5, 10, 15, 21, 28, 32, 32, 27, 19, 11, 5], r: [0.28, 0.28, 0.25, 0.22, 0.12, 0.02, 0, 0, 0.02, 0.1, 0.2, 0.28], coast: false },
};

export const WEATHER_INFO: Record<Weather, { name: string; icon: string }> = {
  gunesli: { name: 'Güneşli', icon: '☀️' },
  bulutlu: { name: 'Bulutlu', icon: '⛅' },
  yagmur: { name: 'Yağmurlu', icon: '🌧️' },
  saganak: { name: 'Sağanak', icon: '⛈️' },
  kar: { name: 'Karlı', icon: '❄️' },
  sicak: { name: 'Aşırı sıcak', icon: '🥵' },
  firtina: { name: 'Fırtına', icon: '🌪️' },
};

export function updateWeather(s: GameState, ctx: DayCtx) {
  for (const city of CITIES) {
    const cl = CLIMATE[city.climate];
    const prev = s.econ.weather[city.id] ?? 'gunesli';
    const temp = Math.round(cl.t[ctx.month] + gauss(0, 3.2));
    let w: Weather;
    const wet = prev === 'yagmur' || prev === 'saganak' || prev === 'kar';
    const rainP = cl.r[ctx.month] * (wet ? 1.5 : 0.85);
    if (rand() < rainP) {
      if (temp <= 2) w = 'kar';
      else w = rand() < (city.climate === 'karadeniz' ? 0.3 : 0.22) ? 'saganak' : 'yagmur';
    } else if (temp >= 34 || (temp >= 31 && rand() < 0.4)) w = 'sicak';
    else if (cl.coast && (ctx.month <= 2 || ctx.month >= 10) && rand() < 0.03) w = 'firtina';
    else w = rand() < 0.3 ? 'bulutlu' : 'gunesli';
    s.econ.weather[city.id] = w;
    s.econ.temp[city.id] = temp;
  }
}

// ---------- Makro ekonomi ----------
const PHASE_NAMES = { buyume: 'Büyüme', normal: 'Normal', durgunluk: 'Durgunluk', kriz: 'Kriz' };
export const phaseName = (p: keyof typeof PHASE_NAMES) => PHASE_NAMES[p];

export function initEconomy(): GameState['econ'] {
  return {
    phase: 'normal',
    phaseMonths: 0,
    inflation: 0.022,
    usd: 43.0,
    usdLag: 43.0,
    usdStart: 43.0,
    goldUsd: 4000,
    bist: 11000,
    rate: 0.38,
    priceIndex: 1,
    costIndex: 1,
    minWage: 34000,
    demand: 1,
    pandemic: 0,
    pandemicStage: 0,
    electionDay: nextElection(),
    electionEffectUntil: 0,
    quakeUntil: 0,
    weather: {},
    temp: {},
    history: [],
  };
}

/** 2028'den beri beş yılda bir; takvim kaydıysa (nesil devri) sıradaki seçim */
function nextElection() {
  let y = 2028;
  while (dayOfDate(y, 4, 14) < 60) y += 5;
  return dayOfDate(y, 4, 14);
}

/** Aylık makro güncelleme. Haber/olay listesi döner. */
export function monthlyEconomy(s: GameState): string[] {
  const e = s.econ;
  const news: string[] = [];
  e.phaseMonths += 1;
  const prevPhase = e.phase;

  // seçim dönemi (arka plan etkisi)
  const toElection = e.electionDay - s.day;
  let electionBoost = 0;
  if (toElection > 0 && toElection < 150) electionBoost = 0.03;
  if (toElection <= 0) {
    // seçim geçti
    e.electionEffectUntil = s.day + 90;
    const d = dateOf(e.electionDay);
    const nextYear = d.getUTCFullYear() + (d.getUTCMonth() < 4 ? 4 : 1);
    e.electionDay = dayOfDate(nextYear, d.getUTCMonth() < 4 ? 4 : 2, 14 + randInt(0, 10));
    news.push('Seçim süreci tamamlandı. Piyasalar yeni döneme göre fiyatlanıyor.');
    if (chance(0.25) && e.phase !== 'kriz') {
      e.phase = 'kriz';
      e.phaseMonths = 0;
    }
  } else if (toElection < 150 && toElection >= 120) {
    news.push('Seçim takvimi yaklaşırken piyasalarda temkinli bir bekleyiş var.');
  }

  // faz geçişi
  const r = rand();
  // uzun vadede zamanın ~%35'i durgunluk ya da kriz: krizler gelir ama kalıcı olmaz
  if (e.phase === 'normal') {
    if (r < 0.08) e.phase = 'buyume';
    else if (r < 0.13) e.phase = 'durgunluk';
    else if (r < 0.145) e.phase = 'kriz';
  } else if (e.phase === 'buyume') {
    if (e.phaseMonths > 4 && r < 0.12) e.phase = 'normal';
    else if (e.phaseMonths > 8 && r < 0.17) e.phase = 'kriz';
  } else if (e.phase === 'durgunluk') {
    if (e.phaseMonths > 3 && r < 0.2) e.phase = 'normal';
    else if (r < 0.03) e.phase = 'kriz';
  } else if (e.phase === 'kriz') {
    if (e.phaseMonths > 3 && r < 0.3) e.phase = 'durgunluk';
  }
  if (e.phase !== prevPhase) {
    e.phaseMonths = 0;
    if (e.phase === 'kriz') {
      const jump = randRange(0.15, 0.38);
      e.usd *= 1 + jump;
      e.rate = Math.min(0.75, e.rate + randRange(0.06, 0.15));
      news.push(`⚠️ Kur şoku! Dolar bir haftada ${fmtPct(jump, 0)} yükseldi. Ekonomi kriz dönemine girdi.`);
      s.flags.kurSoku = s.day;
    } else if (e.phase === 'durgunluk') news.push('Ekonomide durgunluk: Müşteriler harcamalarını kısıyor.');
    else if (e.phase === 'buyume') news.push('Ekonomi canlanıyor: Tüketici güveni yükselişte.');
    else news.push('Ekonomi normale dönüyor.');
  }

  // enflasyon
  const baseInfl = { buyume: 0.016, normal: 0.021, durgunluk: 0.024, kriz: 0.05 }[e.phase];
  e.inflation = clamp(e.inflation * 0.5 + baseInfl * 0.5 + gauss(0, 0.004), 0.004, 0.12);
  e.costIndex *= 1 + e.inflation;
  e.priceIndex += (e.costIndex - e.priceIndex) * (e.phase === 'kriz' ? 0.45 : 0.65);

  // kur
  e.usd *= 1 + e.inflation - 0.004 + gauss(0, 0.012);
  e.usdLag += (e.usd - e.usdLag) * 0.4;

  // faiz
  const annInfl = Math.pow(1 + e.inflation, 12) - 1;
  const target = clamp(annInfl + (e.phase === 'kriz' ? 0.12 : 0.05), 0.12, 0.8);
  e.rate += (target - e.rate) * 0.25;

  // talep
  const baseDemand = { buyume: 1.08, normal: 1.0, durgunluk: 0.9, kriz: 0.8 }[e.phase];
  e.demand = baseDemand + electionBoost;

  // asgari ücret (Ocak & Temmuz)
  const m = dateOf(s.day).getUTCMonth();
  if (m === 0 || m === 6) {
    const last6 = e.history.slice(-6).reduce((acc, h) => acc * (1 + h.inflation), 1) - 1;
    const hike = Math.max(0.05, last6 * randRange(0.85, 1.2));
    e.minWage = Math.round(e.minWage * (1 + hike));
    s.flags.minWageHike = { day: s.day, hike };
    news.push(`Asgari ücrete ${fmtPct(hike, 0)} zam yapıldı. İşveren maliyeti artık ${Math.round(e.minWage).toLocaleString('tr-TR')} ₺.`);
  }

  // salgın
  if (e.pandemic > 0) {
    // günlük sayaçla azalır (tick içinde)
  } else if (!s.flags.pandemicHad && s.day > 540 && chance(0.008)) {
    e.pandemic = randInt(75, 110);
    e.pandemicStage = 1;
    s.flags.pandemicHad = true;
    s.flags.pandemicStart = s.day;
  }

  // altın, borsa, mevduat faizi
  monthlyMarkets(s, e.phase === 'kriz' && prevPhase !== 'kriz');

  e.history.push({ day: s.day, inflation: e.inflation, usd: e.usd, rate: e.rate, phase: e.phase, gold: assetPrice(s, 'altin'), bist: e.bist });
  if (e.history.length > 240) e.history.shift();
  return news;
}

export function dailyMacro(s: GameState) {
  const e = s.econ;
  if (e.pandemic > 0) {
    e.pandemic -= 1;
    if (e.pandemic === 0) {
      if (e.pandemicStage === 1) {
        e.pandemicStage = 2;
        e.pandemic = 90;
        addLog(s, '😷 Kısıtlamalar gevşedi: Normalleşme dönemi başladı.', 'news');
      } else {
        e.pandemicStage = 0;
        addLog(s, '🎉 Salgın sona erdi, hayat normale döndü.', 'news');
      }
    }
  }
}

export function pandemicFactor(s: GameState, lineFactor: number, hasOnline: boolean) {
  const e = s.econ;
  if (e.pandemicStage === 0) return 1;
  const f = e.pandemicStage === 1 ? lineFactor : 1 - (1 - lineFactor) * 0.4;
  if (hasOnline && f < 1) return f + (1 - f) * 0.55;
  return f;
}

export const randomCityWithQuake = (): City | undefined => {
  const pool = CITIES.filter((c) => c.quake > 0);
  return pool.length ? pick(pool) : undefined;
};
