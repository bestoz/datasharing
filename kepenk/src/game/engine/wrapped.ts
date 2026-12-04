// Oyun sonu özeti ("Wrapped") ve geçmiş oyunlar defteri için veriler
import { getLine } from '../data/lines';
import type { GameState } from '../types';
import { BADGES, badgesEarned } from './achievements';
import { castOf, CAST_INFO } from './cast';
import { dateOf, fmtDate, fmtTL } from './util';

export interface Persona {
  id: string;
  title: string;
  text: string;
}

export interface Wrapped {
  owner: string;
  company: string;
  firstShop: string;
  lineName: string;
  place: string;
  startYear: number;
  endYear: number;
  days: number;
  customers: number;
  revenue: number;
  bestMonth?: { label: string; profit: number };
  worstMonth?: { label: string; profit: number };
  hardest?: { date: string; cash: number };
  hires: number;
  firstHire?: string;
  peakShops: number;
  cities: number;
  rivalsBeaten: number;
  thieves: number;
  vacations: number;
  hospital: number;
  events: number;
  badges: { name: string; desc: string }[];
  bestFriend?: { name: string; title: string };
  persona: Persona;
  endingTitle: string;
  endingGood: boolean;
  score: number;
  realNetWorth: number;
}

const PERSONAS: { id: string; title: string; text: string; test: (s: GameState, w: Partial<Wrapped>) => boolean }[] = [
  { id: 'holding', title: 'Holding Patronu', text: 'Bir kepenkle başladın, şirketler grubuyla bitirdin. Esnaflıktan holdinge giden yolu yürüdün.', test: (s) => s.company.legalForm === 'holding' || s.company.legalForm === 'anonim' },
  { id: 'zincir', title: 'Zincirin Kurucusu', text: 'Bir dükkan sana yetmedi. Şube şube büyüdün, adın semt semt yayıldı.', test: (_s, w) => (w.peakShops ?? 0) >= 5 },
  { id: 'avci', title: 'Rakip Avcısı', text: 'Karşı dükkanlar bir bir kepenk indirdi ya da sana devretti. Mahallede rakip bırakmadın.', test: (_s, w) => (w.rivalsBeaten ?? 0) >= 2 },
  { id: 'sevgili', title: 'Mahallenin Sevgilisi', text: 'Müşterin seni sevdi, komşun sana çay ikram etti. Senin dükkanın bir uğrak yeri oldu.', test: (s) => s.shops.some((sh) => sh.reputation >= 80) },
  { id: 'gece', title: 'Gece Kuşu', text: 'Mahalle uyurken senin ışığın yanıyordu. Geç saatlerin müşterisi hep sende.', test: (s) => !!badgesEarned(s).gece_kusu },
  { id: 'temkin', title: 'Temkinli Esnaf', text: 'Borca girmedin, adım adım ilerledin. Yavaş ama sağlam.', test: (s) => !!badgesEarned(s).borcsuz },
  { id: 'savasci', title: 'Yıkılmayan Esnaf', text: 'Batmanın eşiğine geldin, yine de kepengi kaldırdın. Hikâyenin en güçlü yanı bu.', test: (s) => !!s.flags.comeback },
  { id: 'kumarbaz', title: 'Gözü Kara Esnaf', text: 'Tefeciden kumara, tehlikeli yollardan çekinmedin. Kimi zaman kazandın, kimi zaman bedel ödedin.', test: (s) => !!s.flags.tefeciTaken },
  { id: 'emekci', title: 'Tezgahın Emekçisi', text: 'Sabahın köründe açtın, geç vakit kapattın. Dükkanın her köşesinde senin alın terin var.', test: (s) => s.owner.hospitalizations > 0 || (s.flags.vacations as number ?? 0) === 0 },
  { id: 'esnaf', title: 'Mahalle Esnafı', text: 'Sade, dürüst, güler yüzlü. Mahallenin bir parçası oldun.', test: () => true },
];

export function buildWrapped(s: GameState): Wrapped {
  const first = (s.flags.first as { name: string; nb: string; city: string; line: string } | undefined) ?? { name: s.shops[0]?.name ?? 'Dükkan', nb: '', city: '', line: s.shops[0]?.lineId ?? 'bakkal' };
  const months = s.monthly.filter((m) => m.revenue > 0);
  const best = months.length ? months.reduce((a, b) => (b.profit > a.profit ? b : a)) : undefined;
  const worst = months.length ? months.reduce((a, b) => (b.profit < a.profit ? b : a)) : undefined;
  const mc = s.flags.minCash as { v: number; day: number } | undefined;
  const ach = badgesEarned(s);
  const badges = BADGES.filter((b) => ach[b.id] !== undefined).map((b) => ({ name: b.name, desc: b.desc }));
  // en iyi tanıdık yüz
  let bestFriend: Wrapped['bestFriend'];
  let bestRel = 64;
  const nbs = new Set([...s.shops.map((x) => x.nbId), ((s.flags.first as { nbId?: string } | undefined)?.nbId ?? '')]);
  for (const nbId of nbs) for (const m of castOf(s, nbId)) if (m.rel > bestRel) {
    bestRel = m.rel;
    bestFriend = { name: m.name, title: CAST_INFO[m.role].title };
  }
  const startYear = dateOf(0).getUTCFullYear();
  const w: Partial<Wrapped> = {
    owner: s.owner.name,
    company: s.company.name,
    firstShop: first.name,
    lineName: getLine(first.line)?.name ?? '',
    place: [first.nb, first.city].filter(Boolean).join(', '),
    startYear,
    endYear: startYear + Math.floor(s.day / 365),
    days: s.day,
    customers: Math.round((s.flags.custTotal as number) ?? 0),
    revenue: Math.round(s.stats.totalRevenue),
    bestMonth: best && best.profit > 0 ? { label: best.label, profit: Math.round(best.profit) } : undefined,
    worstMonth: worst && worst.profit < 0 ? { label: worst.label, profit: Math.round(worst.profit) } : undefined,
    hardest: mc ? { date: fmtDate(mc.day), cash: mc.v } : undefined,
    hires: (s.flags.hires as number) ?? 0,
    firstHire: s.flags.firstHireName as string | undefined,
    peakShops: s.peakShops,
    cities: new Set(s.shops.map((x) => x.cityId)).size,
    rivalsBeaten: ((s.flags.rivalsClosed as number) ?? 0) + ((s.flags.rivalsBought as number) ?? 0),
    thieves: s.stats.thievesCaught,
    vacations: (s.flags.vacations as number) ?? 0,
    hospital: s.owner.hospitalizations,
    events: s.stats.eventsSeen,
    badges,
    bestFriend,
    endingTitle: s.ending?.title.replace(/^[^\p{L}]+/u, '') ?? 'Hikâye sürüyor',
    endingGood: !!s.ending?.good,
    score: s.ending?.score ?? 0,
    realNetWorth: Math.round(s.ending?.realNetWorth ?? 0),
  };
  const p = PERSONAS.find((x) => x.test(s, w))!;
  return { ...(w as Wrapped), persona: { id: p.id, title: p.title, text: p.text } };
}

// ---------- geçmiş oyunlar defteri ----------
export interface PastGame {
  id: string;
  date: string;
  owner: string;
  company: string;
  line: string;
  place: string;
  days: number;
  ending: string;
  good: boolean;
  score: number;
  realNetWorth: number;
  peakShops: number;
  badges: number;
  persona: string;
  scenario?: string;
  /** aile kuşağı (2 = çocukla devam) */
  gen?: number;
}

const KEY = 'kepenk-history';

export function loadHistory(): PastGame[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as PastGame[];
  } catch {
    return [];
  }
}

export interface Records {
  bestScore?: PastGame;
  longest?: PastGame;
  richest?: PastGame;
}

export function records(list: PastGame[]): Records {
  const by = (f: (g: PastGame) => number) => (list.length ? list.reduce((a, b) => (f(b) > f(a) ? b : a)) : undefined);
  return { bestScore: by((g) => g.score), longest: by((g) => g.days), richest: by((g) => g.realNetWorth) };
}

/** Biten oyunu deftere yaz; hangi rekorların kırıldığını döndürür */
export function recordGame(s: GameState, w: Wrapped): { newRecords: string[] } {
  const list = loadHistory();
  const before = records(list);
  const entry: PastGame = {
    id: `${s.seed}-${s.day}`,
    date: new Date().toISOString(),
    owner: w.owner,
    company: w.company,
    line: w.lineName,
    place: w.place,
    days: w.days,
    ending: w.endingTitle,
    good: w.endingGood,
    score: w.score,
    realNetWorth: w.realNetWorth,
    peakShops: w.peakShops,
    badges: w.badges.length,
    persona: w.persona.title,
    scenario: (s.flags.scenarioName as string | undefined) ?? undefined,
    gen: (s.flags.legacy as { gen: number } | undefined)?.gen,
  };
  if (list.some((x) => x.id === entry.id)) return { newRecords: [] };
  list.unshift(entry);
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    /* depolama yok */
  }
  const out: string[] = [];
  if (list.length > 1) {
    if (!before.bestScore || entry.score > before.bestScore.score) out.push('En yüksek skor');
    if (!before.longest || entry.days > before.longest.days) out.push('En uzun esnaflık');
    if (!before.richest || entry.realNetWorth > before.richest.realNetWorth) out.push('En büyük servet');
  }
  return { newRecords: out };
}

export const fmtWrapTL = (v: number) => fmtTL(v);
