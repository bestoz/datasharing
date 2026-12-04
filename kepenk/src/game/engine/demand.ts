import { getCity, getNb } from '../data/cities';
import { graffitiFactor } from './graffiti';
import { DECOR_MAP, SIGN_MAP } from '../data/decor';
import { getLine } from '../data/lines';
import { SUPPLIER_MAP } from '../data/suppliers';
import type { CategoryDef, Competitor, GameState, LineDef, Neighborhood, Shop, Staff } from '../types';
import { pandemicFactor, type DayCtx } from './economy';
import { ratingFactor } from './reviews';
import { socialFactor } from './social';
import { clamp, diff } from './util';
import { hoursCapacity, hoursDemand, hoursPhysical } from './hours';
import { traitFactor } from './traits';
import { pathCapacity, pathCost, pathPrice, pathQuality } from './paths';

// ---------- Müşteri profili ----------
export type Segment = 'ogrenci' | 'isci' | 'beyazyaka' | 'emekli' | 'aile' | 'turist';
export const SEGMENT_NAMES: Record<Segment, string> = {
  ogrenci: 'Öğrenci',
  isci: 'İşçi / Esnaf',
  beyazyaka: 'Beyaz yaka',
  emekli: 'Emekli',
  aile: 'Aile / Ev hanımı',
  turist: 'Turist',
};
export const SEGMENT_ICONS: Record<Segment, string> = { ogrenci: '🎓', isci: '👷', beyazyaka: '💼', emekli: '👴', aile: '👨‍👩‍👧', turist: '📸' };

const PP_BASE: Record<number, Omit<Record<Segment, number>, 'ogrenci' | 'turist'>> = {
  1: { isci: 0.45, aile: 0.3, emekli: 0.2, beyazyaka: 0.05 },
  2: { isci: 0.36, aile: 0.34, emekli: 0.2, beyazyaka: 0.1 },
  3: { isci: 0.22, aile: 0.34, emekli: 0.19, beyazyaka: 0.25 },
  4: { isci: 0.1, aile: 0.3, emekli: 0.15, beyazyaka: 0.45 },
  5: { isci: 0.05, aile: 0.25, emekli: 0.15, beyazyaka: 0.55 },
};

export function segments(nb: Neighborhood, ctx?: DayCtx): Record<Segment, number> {
  const summer = ctx ? ctx.month >= 5 && ctx.month <= 7 : false;
  let st = nb.students ?? 0;
  let tu = (nb.tourism ?? 0) * 0.5;
  if (ctx) {
    if (summer) {
      st *= 0.35;
      tu *= 1.6;
    } else if (ctx.month <= 2 || ctx.month >= 10) tu *= 0.5;
  }
  const rest = Math.max(0.1, 1 - st - tu);
  const b = PP_BASE[nb.pp];
  return {
    ogrenci: st,
    turist: tu,
    isci: b.isci * rest,
    aile: b.aile * rest,
    emekli: b.emekli * rest,
    beyazyaka: b.beyazyaka * rest,
  };
}

const SEG_AFF: Record<string, Partial<Record<Segment, number>>> = {
  bakkal: { aile: 1.2, emekli: 1.1, isci: 1.0, beyazyaka: 0.8, ogrenci: 0.9, turist: 0.8 },
  manav: { aile: 1.35, emekli: 1.2, isci: 0.9, beyazyaka: 0.8, ogrenci: 0.45, turist: 0.4 },
  cigkofte: { ogrenci: 1.7, isci: 1.3, aile: 0.8, beyazyaka: 0.9, emekli: 0.45, turist: 0.6 },
  kahve0: { emekli: 1.6, isci: 1.35, aile: 0.45, beyazyaka: 0.5, ogrenci: 0.9, turist: 0.4 },
  kahve: { ogrenci: 1.5, beyazyaka: 1.4, turist: 1.3, aile: 0.8, emekli: 0.6, isci: 0.6 },
  kuafor: { aile: 1.15, beyazyaka: 1.15, ogrenci: 1.0, isci: 0.95, emekli: 0.9, turist: 0.3 },
  firin: { aile: 1.2, isci: 1.15, emekli: 1.1, ogrenci: 1.0, beyazyaka: 0.9, turist: 0.8 },
  doner: { isci: 1.35, ogrenci: 1.4, beyazyaka: 1.1, aile: 0.75, emekli: 0.6, turist: 1.1 },
  kasap: { aile: 1.4, emekli: 1.2, isci: 0.9, beyazyaka: 0.9, ogrenci: 0.3, turist: 0.2 },
  kuruyemis: { aile: 1.15, emekli: 1.1, beyazyaka: 1.0, isci: 1.0, ogrenci: 0.9, turist: 1.2 },
  telefon: { ogrenci: 1.5, isci: 1.1, beyazyaka: 1.05, aile: 0.85, emekli: 0.6, turist: 0.7 },
  cicekci: { beyazyaka: 1.4, aile: 1.0, ogrenci: 0.9, emekli: 0.7, isci: 0.6, turist: 0.8 },
  lokanta: { isci: 1.4, beyazyaka: 1.2, emekli: 1.0, aile: 0.7, ogrenci: 0.8, turist: 1.0 },
  kirtasiye: { ogrenci: 1.7, aile: 1.2, beyazyaka: 1.0, isci: 0.7, emekli: 0.5, turist: 0.3 },
  baklava: { aile: 1.3, emekli: 1.2, beyazyaka: 1.1, turist: 1.4, isci: 0.8, ogrenci: 0.7 },
  pide: { isci: 1.3, aile: 1.2, ogrenci: 1.2, beyazyaka: 1.0, emekli: 0.9, turist: 1.0 },
  oto: { beyazyaka: 1.4, aile: 1.1, isci: 0.9, emekli: 0.8, ogrenci: 0.4, turist: 0.3 },
  butik: { beyazyaka: 1.4, ogrenci: 1.2, aile: 1.0, turist: 1.1, isci: 0.7, emekli: 0.6 },
  petshop: { aile: 1.3, beyazyaka: 1.3, emekli: 1.0, ogrenci: 0.8, isci: 0.7, turist: 0.2 },
  nalbur: { isci: 1.4, aile: 1.2, emekli: 1.0, beyazyaka: 0.8, ogrenci: 0.3, turist: 0.1 },
  ayakkabi: { emekli: 1.4, isci: 1.2, aile: 1.1, beyazyaka: 0.9, ogrenci: 0.6, turist: 0.2 },
  emlak: { beyazyaka: 1.3, aile: 1.3, ogrenci: 1.2, emekli: 0.8, isci: 0.8, turist: 0.5 },
  kuru: { beyazyaka: 1.6, aile: 1.1, emekli: 0.9, isci: 0.6, ogrenci: 0.5, turist: 0.6 },
  waffle: { ogrenci: 1.7, aile: 1.1, beyazyaka: 1.0, turist: 1.4, isci: 0.7, emekli: 0.4 },
  balikci: { aile: 1.3, emekli: 1.25, beyazyaka: 1.0, isci: 0.9, turist: 1.0, ogrenci: 0.5 },
};

export function segmentFit(lineId: string, tier: number, seg: Record<Segment, number>) {
  const key = lineId === 'kahve' && tier === 0 ? 'kahve0' : lineId;
  const aff = SEG_AFF[key] ?? {};
  let f = 0;
  for (const k of Object.keys(seg) as Segment[]) f += seg[k] * (aff[k] ?? 1);
  return f;
}

/** Bir seviyenin bu semtte ne kadar müşteri çekeceği (büyütme mantıklı mı?) */
export function tierFit(lineId: string, tier: number, nbId: string) {
  const line = getLine(lineId);
  const t = line.tiers[tier];
  if (!t) return 0;
  const nb = getNb(nbId);
  return t.ppAffinity[nb.pp - 1] * segmentFit(lineId, tier, segments(nb)) * t.appeal;
}
/** Bir üst seviye bu semtte daha az müşteri çekiyorsa false */
export const upgradeFits = (lineId: string, tier: number, nbId: string) => tierFit(lineId, tier + 1, nbId) >= tierFit(lineId, tier, nbId) * 0.97;

// ---------- Fiyat / maliyet / kalite ----------
export const PRICE_ELASTIC = [0, 3.4, 2.7, 2.0, 1.35, 0.85];
export const QUALITY_EXPECT = [0, 2, 2.5, 3, 3.6, 4.1];
const QUALITY_SENS = [0, 0.05, 0.08, 0.12, 0.17, 0.24];
const PREMIUM_PP = [0, 0.12, 0.32, 0.68, 1.1, 1.45];
export const FAIR_PRICE = [0, 1.0, 1.05, 1.12, 1.22, 1.35];

/** Reyon/bölüm satın alınması gereken kategori mi? */
export const needsDept = (c: CategoryDef) => (c.minTier ?? 0) > 0 || !!c.imported;

export function categoryAvailable(s: GameState, shop: Shop, c: CategoryDef) {
  if ((c.minTier ?? 0) > shop.tier) return false;
  if (needsDept(c) && !shop.depts.includes(c.id)) return false;
  if (c.maxTier !== undefined && shop.tier > c.maxTier) return false;
  if (c.tekel && !shop.addons.includes('tekel')) return false;
  if (c.imported && !s.company.importLicense) return false;
  return true;
}

export function activeCategories(s: GameState, shop: Shop) {
  const line = getLine(shop.lineId);
  return line.categories.filter((c) => categoryAvailable(s, shop, c) && shop.products[c.id]?.enabled !== false);
}

export function marketPrice(s: GameState, c: CategoryDef) {
  if (c.imported) return c.price * (s.econ.usdLag / s.econ.usdStart);
  return c.price * s.econ.priceIndex;
}

export function privateLabelFor(s: GameState, lineId: string, catId: string) {
  return s.company.privateLabels.find((p) => p.lineId === lineId && p.categoryId === catId);
}

export function plCostMult(s: GameState) {
  return [1, 0.84, 0.76, 0.68][s.company.production] ?? 1;
}

export function supplierDiscount(s: GameState, supplierId: string) {
  const rel = s.suppliers[supplierId];
  if (!rel) return 0;
  const d = rel.discountUntil > s.day ? rel.discount : 0;
  const relBonus = clamp((rel.relation - 50) / 1000, -0.03, 0.03);
  const exec = s.company.execs.some((e) => e.role === 'satinalma') ? 0.03 : 0;
  return d + relBonus + exec;
}

export function unitCost(s: GameState, shop: Shop, c: CategoryDef) {
  const sup = SUPPLIER_MAP[shop.supplierId];
  if (c.imported) return c.price * c.cost * (s.econ.usd / s.econ.usdStart) * 1.0;
  let cost = c.price * c.cost * s.econ.costIndex * (sup?.priceMult ?? 1) * (1 - supplierDiscount(s, shop.supplierId));
  const pl = privateLabelFor(s, shop.lineId, c.id);
  if (pl) cost *= plCostMult(s) * (1 + (pl.quality - 3) * 0.08);
  return cost * pathCost(s);
}

export function categoryQuality(s: GameState, shop: Shop, c: CategoryDef) {
  if (c.imported) return 4.6;
  const pl = privateLabelFor(s, shop.lineId, c.id);
  if (pl) return pl.quality;
  return SUPPLIER_MAP[shop.supplierId]?.quality ?? 3;
}

export function shopPrice(s: GameState, shop: Shop, c: CategoryDef) {
  const p = shop.products[c.id]?.priceMult ?? 1;
  return marketPrice(s, c) * p * (1 - campaignDiscount(shop, s.day));
}

export function campaignDiscount(shop: Shop, day: number) {
  return shop.campaigns.filter((c) => c.until > day).reduce((a, c) => Math.max(a, c.discount), 0);
}
export function campaignBoost(shop: Shop, day: number) {
  return shop.campaigns.filter((c) => c.until > day).reduce((a, c) => a * c.boost, 1);
}

/** Ağırlıklı ortalama fiyat çarpanı ve kalite */
export function shopMix(s: GameState, shop: Shop) {
  const cats = activeCategories(s, shop);
  let w = 0,
    pw = 0,
    qw = 0;
  for (const c of cats) {
    const weight = c.share * c.units * marketPrice(s, c);
    const p = (shop.products[c.id]?.priceMult ?? 1) * (1 - campaignDiscount(shop, s.day));
    w += weight;
    pw += weight * p;
    qw += weight * categoryQuality(s, shop, c);
  }
  return { price: w ? pw / w : 1, quality: w ? qw / w : 3, cats };
}

// ---------- Personel & kapasite ----------
const ROLE_CAP: Record<Staff['role'], number> = { cirak: 0.5, personel: 1, usta: 1.15, guvenlik: 0, temizlik: 0, mudur: 0.4 };

export function isWorking(st: Staff, day: number) {
  return st.sickUntil <= day && st.trainingUntil <= day;
}

export function ownerPresent(s: GameState, shop: Shop) {
  return s.owner.shopId === shop.id && s.owner.awayUntil <= s.day;
}

export function hasRole(s: GameState, shop: Shop, role: Staff['role']) {
  return shop.staff.some((st) => st.role === role && isWorking(st, s.day));
}

export function ownerSkill(s: GameState) {
  return 2 + Math.min(3, s.owner.experience / 400);
}

/** Açılış ayları: ilk dükkanda patron tezgahtayken ailesi de yardım eder (eşi, kardeşi, yeğeni).
 *  İlk 45 gün tam, 120. güne doğru azalarak biter. Yeni oyuncu ilk haftalarda sıradan kaçan müşteriyle boğulmasın.
 *  Değer: kaç kişilik ek tezgah gücü (perStaff çarpanı). */
export const FAMILY_FULL = 45;
export const FAMILY_END = 120;
export function familyHelp(s: GameState, shop: Shop) {
  if (shop.id !== s.shops[0]?.id || shop.openedDay > 5) return 0;
  const age = s.day - shop.openedDay;
  if (age >= FAMILY_END) return 0;
  return 0.9 * (age < FAMILY_FULL ? 1 : (FAMILY_END - age) / (FAMILY_END - FAMILY_FULL));
}

/** Mahalle yeni açılan ilk dükkanı haftalar içinde keşfeder: ilk iki buçuk hafta kapıya gelen, tezgahın
 *  kaldırabileceğini pek aşmaz; sonra her hafta biraz daha kalabalıklaşır (yoğun iş kollarında eleman ihtiyacı ~4. hafta). Talep zaten kapasitenin altındaysa etkisi yok,
 *  yalnızca ilk günlerdeki dev kuyruğu ve "hemen eleman al" baskısını önler. Devralınan dükkanı mahalle zaten tanır.
 *  Değer: günlük talebin kapasiteye oranının üst sınırı. */
export const DISCOVER_DAYS = 49;
export function discoverCap(s: GameState, shop: Shop) {
  if (shop.id !== s.shops[0]?.id || shop.openedDay > 5 || s.flags.legacy) return Infinity;
  const age = s.day - shop.openedDay;
  if (age >= DISCOVER_DAYS) return Infinity;
  return 1.03 + Math.max(0, age - 18) / 24;
}

export function capacity(s: GameState, shop: Shop) {
  const line = getLine(shop.lineId);
  const tier = line.tiers[shop.tier];
  const hoursCap = hoursCapacity(s, shop);
  let cap = 0;
  for (const st of shop.staff) {
    if (!isWorking(st, s.day)) continue;
    cap += ROLE_CAP[st.role] * line.perStaff * (0.62 + 0.12 * st.skill) * (0.7 + 0.3 * (st.morale / 100));
  }
  if (ownerPresent(s, shop)) {
    const stressPenalty = s.owner.stress > 80 ? 0.75 : 1;
    cap += line.perStaff * (0.7 + 0.1 * ownerSkill(s)) * stressPenalty;
    cap += line.perStaff * familyHelp(s, shop);
  }
  cap *= hoursCap;
  if (shop.equipment.broken) cap *= 0.6;
  const path = pathCapacity(s, shop);
  cap *= path;
  const physical = tier.capacity * hoursPhysical(shop) * (shop.addons.includes('oturma') ? 1.15 : 1) * Math.max(1, path);
  return Math.max(0, Math.min(cap, physical));
}

// ---------- Çekicilik ----------
export function decorFit(shop: Shop, nb: Neighborhood, line: LineDef) {
  const style = DECOR_MAP[shop.decor.style];
  const raw = style ? style.appeal[nb.pp - 1] : 1;
  return 1 + (raw - 1) * line.decorImportance;
}

export function neighborAvg(shop: Shop) {
  if (!shop.neighbors.length) return 50;
  return shop.neighbors.reduce((a, n) => a + n.relation, 0) / shop.neighbors.length;
}

export function effectiveAwareness(s: GameState, shop: Shop) {
  let aw = shop.awareness;
  if (shop.usesBrand && s.company.brand.registered) {
    const b = Math.max(s.company.brand.awareness[shop.cityId] ?? 0, s.company.brand.national * 0.8);
    aw = Math.max(aw, b * 0.9 + aw * 0.1);
  }
  return clamp(aw, 0, 100);
}

export interface AttractParts {
  A: number;
  priceF: number;
  qualityF: number;
  repF: number;
  decorF: number;
  awF: number;
  tierF: number;
  condF: number;
  campF: number;
  neighF: number;
  otherF: number;
  price: number;
  quality: number;
}

export function attractiveness(s: GameState, shop: Shop): AttractParts {
  const line = getLine(shop.lineId);
  const nb = getNb(shop.nbId);
  const mix = shopMix(s, shop);
  const pp = nb.pp;
  const priceF = clamp(Math.exp(-PRICE_ELASTIC[pp] * (mix.price * pathPrice(s) - 1)), 0.12, 2.3);
  const qualityF = clamp(1 + QUALITY_SENS[pp] * (mix.quality - QUALITY_EXPECT[pp]) * 2, 0.45, 1.6) * pathQuality(s);
  const repF = 0.45 + shop.reputation / 90;
  const decorF = decorFit(shop, nb, line) * (SIGN_MAP[shop.sign]?.appeal[pp - 1] ?? 1);
  const awF = 0.25 + 0.75 * (effectiveAwareness(s, shop) / 100);
  const tierF = line.tiers[shop.tier].appeal;
  const condF = 0.72 + 0.28 * (shop.decor.condition / 100);
  const campF = campaignBoost(shop, s.day);
  const neighF = 0.94 + 0.14 * (neighborAvg(shop) / 100);
  let otherF = 1;
  if (shop.windowsBroken) otherF *= 0.85;
  otherF *= graffitiFactor(shop);
  if (shop.flooded > 0) otherF *= 0.85;
  if (shop.addons.includes('sadakat')) otherF *= 1.06;
  if (shop.addons.includes('klima') && (s.econ.weather[shop.cityId] === 'sicak')) otherF *= 1.06;
  if (shop.addons.includes('oturma')) otherF *= 1.05;
  if (shop.veresiye) otherF *= pp <= 2 ? 1.1 : 1.02;
  if (shop.askidaEkmek) otherF *= 1.02;
  if (shop.priceShock > 0) otherF *= 1 - shop.priceShock;
  otherF *= ratingFactor(shop, pp);
  otherF *= socialFactor(shop, pp);
  otherF *= 1 + (shop.regulars ?? 0) / 600; // müdavimler
  const A = priceF * qualityF * repF * decorF * awF * tierF * condF * campF * neighF * otherF;
  return { A, priceF, qualityF, repF, decorF, awF, tierF, condF, campF, neighF, otherF, price: mix.price, quality: mix.quality };
}

export function competitorAttract(s: GameState, c: Competitor) {
  const nb = getNb(c.nbId);
  const pp = nb.pp;
  const priceF = clamp(Math.exp(-PRICE_ELASTIC[pp] * (c.priceLevel - 1)), 0.12, 2.3);
  const qualityF = clamp(1 + QUALITY_SENS[pp] * (c.quality - QUALITY_EXPECT[pp]) * 2, 0.45, 1.6);
  const repF = 0.45 + c.reputation / 90;
  const camp = c.campaignUntil > s.day ? 1.2 : 1;
  return priceF * qualityF * repF * (c.isChain ? 1.18 : 1) * camp * 0.7;
}

export const OUTSIDE = 0.35;

export function rivalsOf(s: GameState, shop: Shop) {
  return s.competitors.filter((c) => c.nbId === shop.nbId && c.lineId === shop.lineId);
}

/** Aynı semtte aynı iş kolundaki kendi diğer dükkanlarımız (yamyamlaşma) */
export function siblingsOf(s: GameState, shop: Shop) {
  return s.shops.filter((o) => o.id !== shop.id && o.nbId === shop.nbId && o.lineId === shop.lineId);
}

export function seasonalFactor(s: GameState, shop: Shop, ctx: DayCtx) {
  const line = getLine(shop.lineId);
  const nb = getNb(shop.nbId);
  const city = getCity(shop.cityId);
  let f = 1;
  for (const sp of ctx.special) {
    const v = line.seasonal[sp];
    if (v) f *= v;
  }
  if (line.id === 'bakkal' && ctx.special.includes('yilbasi')) f *= 0.85 + 0.15 * city.alcohol;
  const summer = ctx.month >= 5 && ctx.month <= 7;
  const winter = ctx.month === 11 || ctx.month <= 1;
  f *= 1 + city.summer * (summer ? 1 : winter ? -0.4 : 0);
  if (nb.tourism) f *= 1 + nb.tourism * (summer ? 0.45 : winter ? -0.3 : 0);
  if (nb.students && (ctx.month === 6 || ctx.month === 7)) f *= 1 - nb.students * 0.55;
  if (ctx.weekend) f *= line.weekend;
  return f;
}

export function weatherFactor(s: GameState, shop: Shop) {
  const line = getLine(shop.lineId);
  const w = s.econ.weather[shop.cityId];
  switch (w) {
    case 'yagmur':
      return line.rainEffect;
    case 'saganak':
      return line.rainEffect * 0.8;
    case 'kar':
      return 0.7;
    case 'sicak':
      return line.heatEffect * (shop.addons.includes('klima') ? 1.03 : 0.95);
    case 'firtina':
      return 0.8;
    default:
      return 1;
  }
}

export function potential(s: GameState, shop: Shop, ctx: DayCtx) {
  const line = getLine(shop.lineId);
  const nb = getNb(shop.nbId);
  const city = getCity(shop.cityId);
  const tier = line.tiers[shop.tier];
  const trafficMult = [0, 0.58, 0.78, 1.0, 1.28, 1.62][nb.traffic];
  const seg = segments(nb, ctx);
  const segF = segmentFit(line.id, shop.tier, seg);
  const hoursMult = hoursDemand(shop);
  const trafficMod = shop.trafficModUntil > s.day ? shop.trafficMod : 1;
  const pand = pandemicFactor(s, line.pandemic, shop.platforms.length > 0);
  const quake = s.econ.quakeUntil > s.day && s.flags.quakeCity === shop.cityId ? 0.6 : 1;
  const mod = s.flags[`nbMod-${nb.id}`] as { mult: number; until?: number } | undefined;
  const nbMod = mod && (!mod.until || mod.until > s.day) ? mod.mult : 1;
  // emlak: ekonomiye ve faize çok duyarlı
  const lineEcon = line.id === 'emlak' ? Math.pow(Math.max(0.3, s.econ.demand), 0.7) * clamp(1.25 - s.econ.rate * 0.8, 0.7, 1.15) : 1;
  return (
    lineEcon *
    line.potential *
    trafficMult *
    city.demand *
    (city.lineAffinity[line.id] ?? 1) *
    tier.ppAffinity[nb.pp - 1] *
    segF *
    seasonalFactor(s, shop, ctx) *
    traitFactor(s, shop, ctx) *
    weatherFactor(s, shop) *
    s.econ.demand *
    hoursMult *
    trafficMod *
    pand *
    quake *
    nbMod *
    diff(s).demand
  );
}

export function marketShare(s: GameState, shop: Shop, A?: number) {
  const a = A ?? attractiveness(s, shop).A;
  // müdavimler rakibe kolay kaymaz
  const rivals = rivalsOf(s, shop).reduce((acc, c) => acc + competitorAttract(s, c), 0) * (1 - (shop.regulars ?? 0) / 500);
  const sib = siblingsOf(s, shop).reduce((acc, o) => acc + attractiveness(s, o).A, 0);
  return a / (a + rivals + sib + OUTSIDE);
}

/** Kategori bazında beklenen talep çarpanı (dükkana gelen müşteri başına adet) */
export function categoryDemandPerCustomer(s: GameState, shop: Shop, c: CategoryDef, avgPrice: number) {
  const nb = getNb(shop.nbId);
  const city = getCity(shop.cityId);
  const p = (shop.products[c.id]?.priceMult ?? 1) * (1 - campaignDiscount(shop, s.day));
  const rel = Math.exp(-0.55 * PRICE_ELASTIC[nb.pp] * (p - avgPrice));
  const prem = c.premium ? 1 - c.premium + c.premium * PREMIUM_PP[nb.pp] : 1;
  const alc = c.alcohol ? city.alcohol : 1;
  let segF = 1;
  if (c.imported || (c.premium ?? 0) >= 0.6) {
    const seg = segments(nb);
    segF = clamp(1 + seg.turist * 1.6 + seg.beyazyaka * 0.6 - seg.isci * 0.6 - seg.emekli * 0.3, 0.4, 1.8);
  }
  return c.share * c.units * rel * prem * alc * segF;
}

/** Bir dükkanın aylık tahmini (UI için) */
export function estimateDaily(s: GameState, shop: Shop, ctx: DayCtx) {
  const pot = potential(s, shop, ctx);
  const att = attractiveness(s, shop);
  const share = marketShare(s, shop, att.A);
  const cap = capacity(s, shop);
  const customers = Math.min(pot * share, cap);
  return { pot, share, cap, customers, att };
}

/** Oyun başlamadan (semt seçiminde) kaba potansiyel tahmini */
export function staticPotential(lineId: string, nbId: string) {
  const line = getLine(lineId);
  const nb = getNb(nbId);
  const city = getCity(nb.cityId);
  const trafficMult = [0, 0.58, 0.78, 1.0, 1.28, 1.62][nb.traffic];
  return line.potential * trafficMult * city.demand * (city.lineAffinity[line.id] ?? 1) * line.tiers[0].ppAffinity[nb.pp - 1] * segmentFit(line.id, 0, segments(nb));
}
