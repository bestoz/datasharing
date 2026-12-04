import { getCity, getNb } from '../data/cities';
import { BACKSTORIES, DECOR_MAP, SIGN_MAP } from '../data/decor';
import { getLine } from '../data/lines';
import { CHAIN_NAMES, COMPETITOR_NAMES, FEMALE_NAMES, MALE_NAMES, NEIGHBOR_TRADES } from '../data/names';
import { suppliersFor } from '../data/suppliers';
import type { GameState, NewGameSetup, Neighbor, Shop } from '../types';
import { initEconomy, updateWeather, dayCtx } from './economy';
import { makeStaff, refreshWalkIns } from './staff';
import { addLog, chance, clamp, emptyMonth, pick, randInt, randRange, shuffle, uid } from './util';
import { categoryAvailable, potential, marketShare, categoryDemandPerCustomer, shopMix, capacity } from './demand';
import { defaultHours } from './hours';
import { ensureTraits } from './traits';
import { ensureCast } from './cast';
import { ensureRival } from './rivals';
import { pathOpening } from './paths';

export const SAVE_VERSION = 1;

/** Açılış kredisi: 36 ay, aylık %1,75 */
export const START_LOAN_RATE = 0.0175;
export const startLoanInstallment = (amount: number) => Math.round((amount * START_LOAN_RATE) / (1 - Math.pow(1 + START_LOAN_RATE, -36)));

export function rollStartCash(backstoryId: string) {
  const b = BACKSTORIES.find((x) => x.id === backstoryId) ?? BACKSTORIES[0];
  return Math.round(randRange(b.min, b.max) / 5000) * 5000;
}

export function openingCost(s: GameState | null, lineId: string, nbId: string, decorStyle: string, sign = 'boya') {
  const line = getLine(lineId);
  const nb = getNb(nbId);
  const city = getCity(nb.cityId);
  const pi = s ? s.econ.priceIndex : 1;
  const rent = Math.round(nb.rent * pi);
  const pd = pathOpening(s);
  const equipment = Math.round(line.tiers[0].cost * (0.75 + 0.25 * city.cost) * pi * pd);
  const decor = Math.round((DECOR_MAP[decorStyle]?.cost ?? 60000) * (0.8 + 0.2 * city.cost) * pi * pd);
  const deposit = rent * 2;
  const keyMoney = rent * [0, 0, 0, 0.5, 2, 5][nb.prestige];
  const permits = Math.round((15000 + (SIGN_MAP[sign]?.cost ?? 8000)) * pi);
  const stockEstimate = Math.round(line.potential * 0.15 * 140 * pi * (lineId === 'kuafor' ? 0.2 : 1));
  return { rent, equipment, decor, deposit, permits, keyMoney, stockEstimate, total: equipment + decor + deposit + permits + keyMoney };
}

function makeNeighbors(s: GameState): Neighbor[] {
  const trades = shuffle(NEIGHBOR_TRADES).slice(0, 3);
  const sides: Neighbor['side'][] = ['sol', 'sag', 'karsi'];
  return trades.map((t, i) => {
    const female = chance(0.35);
    const first = pick(female ? FEMALE_NAMES : MALE_NAMES);
    const honor = t.title ? (t.title === 'Usta' ? `${first} Usta` : `${t.title} ${first}`) : `${first} ${female ? 'Hanım' : 'Bey'}`;
    return { id: uid(s, 'nb'), name: honor, trade: t.trade, relation: randInt(40, 60), lastAction: -99, side: sides[i] };
  });
}

const LINE_COMP: Record<string, number> = { ayakkabi: 0.4, emlak: 0.9, kirtasiye: 0.6, baklava: 0.6, pide: 0.7, oto: 0.5, butik: 0.8, petshop: 0.5, nalbur: 0.5, kuru: 0.5, waffle: 0.6, balikci: 0.5, bakkal: 1, manav: 0.7, cigkofte: 0.7, kahve: 0.9, kuafor: 1, firin: 0.6, doner: 0.8, kasap: 0.55, kuruyemis: 0.5, telefon: 0.7, cicekci: 0.45, lokanta: 0.7 };

export function addCompetitor(s: GameState, lineId: string, nbId: string, chain = false) {
  const nb = getNb(nbId);
  const used = new Set(s.competitors.filter((c) => c.nbId === nbId).map((c) => c.name));
  const pool = (chain ? CHAIN_NAMES[lineId] : COMPETITOR_NAMES[lineId]).filter((n) => !used.has(n));
  const name = pool.length ? pick(pool) : `${pick(COMPETITOR_NAMES[lineId])} ${randInt(2, 9)}`;
  const priceBias = [0, -0.06, -0.03, 0, 0.05, 0.12][nb.pp];
  const comp = {
    id: uid(s, 'cp'),
    name,
    lineId,
    cityId: nb.cityId,
    nbId,
    priceLevel: chain ? randRange(0.86, 0.94) : clamp(1 + priceBias + randRange(-0.08, 0.08), 0.8, 1.35),
    quality: chain ? randRange(2.8, 3.4) : clamp(2 + nb.pp * 0.35 + randRange(-0.6, 0.8), 1.5, 4.8),
    reputation: chain ? randRange(55, 70) : randRange(40, 75),
    isChain: chain,
    health: randRange(50, 90),
    campaignUntil: 0,
    inspected: false,
    openedDay: s.day,
    share: 0,
  };
  ensureRival(comp);
  s.competitors.push(comp);
  return comp;
}

export function expectedCompetitors(lineId: string, nbId: string) {
  const nb = getNb(nbId);
  return Math.max(0, Math.round(nb.competition * 0.62 * (LINE_COMP[lineId] ?? 0.7)));
}

export function ensureCompetitors(s: GameState, lineId: string, nbId: string) {
  if (s.competitors.some((c) => c.nbId === nbId && c.lineId === lineId)) return;
  if (s.flags[`comp-${nbId}-${lineId}`]) return;
  s.flags[`comp-${nbId}-${lineId}`] = true;
  const nb = getNb(nbId);
  const n = Math.max(0, Math.round(nb.competition * 0.62 * (LINE_COMP[lineId] ?? 0.7) + randRange(-0.6, 0.6)));
  for (let i = 0; i < n; i++) addCompetitor(s, lineId, nbId, i === 0 && nb.competition >= 4 && chance(0.35) && !!CHAIN_NAMES[lineId]);
}

export function defaultTargetDays(perish: number) {
  if (perish >= 0.3) return 1;
  if (perish >= 0.1) return 2;
  if (perish >= 0.03) return 3;
  return 6;
}

export function initProducts(s: GameState, shop: Shop) {
  const line = getLine(shop.lineId);
  for (const c of line.categories) {
    if (!shop.products[c.id]) {
      shop.products[c.id] = { enabled: !c.alcohol || getCity(shop.cityId).alcohol >= 0.5, stock: 0, avgCost: 0, priceMult: 1, avgSales: 0, targetDays: defaultTargetDays(c.perish), soldToday: 0, lostToday: 0 };
    }
  }
  // tahmini talebi başlat
  const ctx = dayCtx(s.day);
  const pot = potential(s, shop, ctx);
  const share = marketShare(s, shop);
  const cust = Math.min(pot * share, Math.max(capacity(s, shop), 1)) * 1.3;
  const mix = shopMix(s, shop);
  for (const c of line.categories) {
    const p = shop.products[c.id];
    if (!categoryAvailable(s, shop, c)) continue;
    if (p.avgSales <= 0) p.avgSales = Math.max(1, cust * categoryDemandPerCustomer(s, shop, c, mix.price));
  }
}

export interface CreateShopOpts {
  lineId: string;
  nbId: string;
  name: string;
  decorStyle: string;
  tier?: number;
  free?: boolean;
  keyMoney?: number;
  sign?: string;
  signFont?: string;
  signFg?: string;
  signBg?: string;
  awareness?: number;
  reputation?: number;
}

export function createShop(s: GameState, o: CreateShopOpts): Shop {
  const nb = getNb(o.nbId);
  const line = getLine(o.lineId);
  const tier = o.tier ?? 0;
  const cost = openingCost(s, o.lineId, o.nbId, o.decorStyle);
  const sup = suppliersFor(o.lineId).find((x) => x.id.endsWith('standart'))!;
  const shop: Shop = {
    id: uid(s, 'sh'),
    name: o.name,
    lineId: o.lineId,
    cityId: nb.cityId,
    nbId: o.nbId,
    tier,
    openedDay: s.day,
    rent: Math.round(cost.rent * line.tiers[tier].rentMult),
    rentAnniversary: s.day + 365,
    decor: { style: o.decorStyle, condition: 100 },
    equipment: { level: 0, condition: 100, brokenUntil: 0, broken: false },
    addons: [],
    depts: [],
    sign: o.sign ?? 'boya',
    signFont: o.signFont ?? 'normal',
    signFg: o.signFg ?? '',
    signBg: o.signBg ?? '',
    awareness: o.awareness ?? 18,
    reputation: o.reputation ?? 50,
    products: {},
    supplierId: sup.id,
    autoOrder: true,
    orders: [],
    staff: [],
    candidates: [],
    candidatesDay: s.day,
    hours: 1,
    open: defaultHours(o.lineId)[0],
    close: defaultHours(o.lineId)[1],
    sundayOpen: true,
    sktPolicy: 1,
    stockPolicy: 1,
    veresiye: false,
    askidaEkmek: false,
    trafficMod: 1,
    trafficModUntil: 0,
    priceShock: 0,
    landlordMood: randInt(40, 70),
    campaigns: [{ id: uid(s, 'cm'), kind: 'acilis', until: s.day + 21, boost: 1.25, discount: 0 }],
    neighbors: makeNeighbors(s),
    expiredRisk: 0,
    hiddenLoss: 0,
    stats: [],
    month: { revenue: 0, cogs: 0, customers: 0, profit: 0 },
    lastMonth: { revenue: 0, cogs: 0, customers: 0, profit: 0 },
    closedUntil: 0,
    closedReason: '',
    usesBrand: s.company.brand.registered,
    relocateDeadline: 0,
    windowsBroken: false,
    flooded: 0,
    invested: cost.equipment + cost.decor + (o.keyMoney ?? 0) * 0.8,
    lastTheft: -99,
    register: 0,
    reviews: [],
    rating: 4.0,
    reviewCount: 0,
    reviewBoostUntil: 0,
    platforms: [],
    social: { manager: '', followers: 0, since: 0, lastPost: '' },
    compliance: {},
    b2b: { vans: 0, contracts: [], offers: [], offersDay: -999 },
  };
  if (shop.usesBrand) shop.name = `${s.company.brand.name} ${nb.name}`;
  if (!s.suppliers[sup.id]) s.suppliers[sup.id] = { relation: 50, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 };
  // ilk dükkanda patron tek başına başlar, sonraki şubelere bir eleman gelir
  if (s.shops.length > 0) shop.staff.push(makeStaff(s, 'personel', nb.cityId, 2.3));
  if (o.lineId === 'bakkal' && getCity(nb.cityId).alcohol >= 0.5) {
    // tekel ruhsatı ile başlamak bakkalın klasiğidir ama opsiyonel; başta yok
  }
  refreshWalkIns(s, shop);
  s.shops.push(shop);
  ensureTraits(s, o.nbId);
  ensureCast(s, o.nbId);
  ensureCompetitors(s, o.lineId, o.nbId);
  initProducts(s, shop);
  s.stats.shopsOpened += 1;
  s.peakShops = Math.max(s.peakShops, s.shops.length);
  return shop;
}

/** "fatma yılmaz" -> "Fatma Yılmaz" (Türkçe harflerle) */
export function titleCase(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1) : w))
    .join(' ');
}

export function newGame(setup: NewGameSetup): GameState {
  const back = BACKSTORIES.find((b) => b.id === setup.backstoryId) ?? BACKSTORIES[0];
  const s: GameState = {
    version: SAVE_VERSION,
    seed: Date.now() >>> 0,
    day: 0,
    owner: {
      name: titleCase(setup.ownerName),
      gender: setup.gender ?? 'erkek',
      backstory: back.id,
      shopId: null,
      stress: 15,
      health: 100,
      hospitalizations: 0,
      experience: 0,
      awayUntil: 0,
      awayReason: '',
      reputation: 50,
      criminalRecord: 0,
    },
    company: {
      name: setup.companyName,
      legalForm: 'sahis',
      brand: { registered: false, name: '', color: '#c0392b', awareness: {}, national: 0 },
      privateLabels: [],
      production: 0,
      importLicense: false,
      franchises: [],
      ownership: 1,
      creditScore: back.credit,
      abroad: [],
      execs: [],
      execCandidates: [],
      esnafOdasi: false,
    },
    cash: setup.startCash,
    homeCityId: setup.cityId,
    shops: [],
    closedShops: [],
    competitors: [],
    suppliers: {},
    loans: [],
    partners: [],
    econ: initEconomy(),
    log: [],
    history: [],
    monthly: [],
    month: emptyMonth(),
    payables: { rent: 0, wages: 0, utilities: 0, other: 0 },
    pendingEvents: [],
    scheduled: [],
    cooldowns: {},
    flags: {},
    ending: null,
    taxPolicy: 0,
    evadedTax: 0,
    audits: 0,
    overdraftStrikes: 0,
    nextId: 1,
    peakShops: 0,
    peakNetWorth: 0,
    stats: { totalRevenue: 0, eventsSeen: 0, thievesCaught: 0, shopsOpened: 0, shopsClosed: 0 },
  };
  s.flags.difficulty = setup.difficulty ?? 'normal';
  // her oyunda olayların sıklığı farklı karışsın
  s.flags.mixSeed = randInt(1, 999999999);
  if (setup.difficulty === 'kolay') s.cash = Math.round(s.cash * 1.25);
  updateWeather(s, dayCtx(0));
  if (setup.startDebt > 0) {
    const months = 24;
    const r = 0.035;
    const inst = Math.round((setup.startDebt * r) / (1 - Math.pow(1 + r, -months)));
    s.loans.push({ id: uid(s, 'ln'), kind: 'ticari', name: 'İhtiyaç Kredisi (başlangıç)', principal: setup.startDebt, balance: setup.startDebt, monthlyRate: r, monthsLeft: months, installment: inst, missed: 0, takenDay: 0 });
  }
  if (setup.startLoan && setup.startLoan > 0) {
    const months = 36;
    const inst = Math.round((setup.startLoan * START_LOAN_RATE) / (1 - Math.pow(1 + START_LOAN_RATE, -months)));
    s.loans.push({ id: uid(s, 'ln'), kind: 'esnaf', name: 'Esnaf Destek Kredisi (açılış)', principal: setup.startLoan, balance: setup.startLoan, monthlyRate: START_LOAN_RATE, monthsLeft: months, installment: inst, missed: 0, takenDay: 0 });
    s.flags.esnafLoanUsed = true;
  }
  const cost = openingCost(s, setup.lineId, setup.nbId, setup.decorStyle, setup.sign);
  s.cash -= cost.total;
  s.month.investment += cost.equipment + cost.decor + cost.permits + cost.keyMoney;
  s.flags.deposits = cost.deposit;
  const shop = createShop(s, { keyMoney: cost.keyMoney, lineId: setup.lineId, nbId: setup.nbId, name: setup.shopName, decorStyle: setup.decorStyle, sign: setup.sign, signFont: setup.signFont, signFg: setup.signFg, signBg: setup.signBg });
  s.owner.shopId = shop.id;
  s.flags.first = { name: shop.name, nb: getNb(setup.nbId).name, city: getCity(setup.cityId).name, line: setup.lineId, nbId: setup.nbId };
  addLog(s, `🎉 ${shop.name} kepenklerini açtı! ${getNb(setup.nbId).name}, ${getCity(setup.cityId).name}. İlk aylarda ailen de tezgahta sana yardım edecek.`, 'good', shop.id);
  addLog(s, `Hikâyen: ${back.text}`, 'info');
  return s;
}
