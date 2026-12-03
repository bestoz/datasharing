// Nesil devri: iyi biten bir oyunun sonunda kepenk çocuğa geçer.
// Bir dükkan itibarı, müdavimleri ve ekibiyle devredilir; servetin küçük bir kısmı miras olarak gelir.
// Yeni oyun aynı aile adıyla ve şirket adıyla başlar, ilk günden bütün bölümler açıktır.
import type { GameState, NewGameSetup, Shop, Staff } from '../types';
import { getLine } from '../data/lines';
import { getNb } from '../data/cities';
import { netWorth, realValue } from './finance';
import { initProducts, newGame, openingCost } from './init';
import { NAV_UNLOCKS, TAB_UNLOCKS } from './unlocks';
import { addLog, clamp, DAY_MS, ek, fmtTL, setCalendar, START, uid } from './util';

export interface Legacy {
  /** bu oyunun kuşağı: 2 = ikinci kuşak */
  gen: number;
  parent: string;
  parentGender: 'kadin' | 'erkek';
  /** önceki patronun tezgahta geçirdiği yıl */
  years: number;
  shopName: string;
  /** kurucudan bugüne patronlar */
  lineage: string[];
}

/** Devrin mümkün olduğu sonlar: dükkanlar hâlâ ailede */
const HEIR_ENDINGS = new Set(['zaman', 'emekli', 'mahalle', 'turkiye', 'marka', 'yurtdisi', 'halka_arz', 'saglik']);

export const legacyOf = (s: GameState) => s.flags.legacy as Legacy | undefined;

export function canHandOver(s: GameState) {
  return !!s.ending && HEIR_ENDINGS.has(s.ending.id) && s.shops.length > 0;
}

export function surnameOf(s: GameState) {
  const p = s.owner.name.trim().split(/\s+/);
  return p.length > 1 ? p[p.length - 1] : '';
}

/** Miras: bugünün parasıyla servetin %12'si, 250 bin ile 2 milyon arası. Gerisi aileye ve büyük şirkete kalır. */
export function inheritance(s: GameState) {
  const real = realValue(s, netWorth(s));
  return Math.round(clamp(real * 0.12, 250000, 2000000) / 10000) * 10000;
}

/** Varsayılan: ilk açılan dükkan hâlâ duruyorsa o (baba ocağı), yoksa en itibarlı dükkan */
export function defaultHeirShop(s: GameState): Shop | undefined {
  const first = s.flags.first as { name: string; nbId?: string } | undefined;
  const founding = s.shops.find((x) => x.name === first?.name && (!first?.nbId || x.nbId === first.nbId));
  return founding ?? [...s.shops].sort((a, b) => b.reputation - a.reputation)[0];
}

const carryRep = (v: number) => Math.round(50 + (v - 50) * 0.8);
const carryReg = (v: number) => Math.round(v * 0.7);
const carryAw = (v: number) => Math.max(18, Math.round(v * 0.8));

/** Devredilecek ekip: en kıdemli 2/4/8 kişi (dükkan büyüklüğüne göre) */
function crewOf(sh: Shop) {
  const max = [2, 4, 8][sh.tier] ?? 2;
  return [...sh.staff].sort((a, b) => a.hiredDay - b.hiredDay).slice(0, max);
}

export interface HeirPreview {
  shop: Shop;
  rep: number;
  reg: number;
  aw: number;
  crew: Staff[];
  cash: number;
  tierName: string;
}

export function heirPreview(s: GameState, shopId: string): HeirPreview | null {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return null;
  return { shop: sh, rep: carryRep(sh.reputation), reg: carryReg(sh.regulars ?? 0), aw: carryAw(sh.awareness), crew: crewOf(sh), cash: inheritance(s), tierName: getLine(sh.lineId).tiers[sh.tier].name };
}

export interface HeirOpts {
  childName: string;
  gender: 'kadin' | 'erkek';
  shopId: string;
}

export function heirGame(prev: GameState, o: HeirOpts): GameState {
  const sh = prev.shops.find((x) => x.id === o.shopId) ?? defaultHeirShop(prev)!;
  const sur = surnameOf(prev);
  const first = o.childName.trim().split(/\s+/)[0] || (o.gender === 'kadin' ? 'Elif' : 'Emre');
  const cash = inheritance(prev);
  const cost = openingCost(null, sh.lineId, sh.nbId, sh.decor.style, sh.sign);
  const setup: NewGameSetup = {
    ownerName: sur ? `${first} ${sur}` : first,
    gender: o.gender,
    backstoryId: 'miras',
    // dükkan mirasla geliyor: açılış masrafı kasadan düşmesin
    startCash: cash + cost.total,
    startDebt: 0,
    cityId: sh.cityId,
    nbId: sh.nbId,
    lineId: sh.lineId,
    shopName: sh.name,
    decorStyle: sh.decor.style,
    companyName: prev.company.name,
    sign: sh.sign,
    signFont: sh.signFont,
    signFg: sh.signFg,
    signBg: sh.signBg,
    difficulty: (prev.flags.difficulty as NewGameSetup['difficulty']) ?? 'normal',
  };
  // takvim: önceki neslin bittiği yılın ertesi 1 Ocak'ından başla (gün sayacı yine 0)
  const endYear = new Date(START + (prev.day + ((prev.flags.calOffset as number | undefined) ?? 0)) * DAY_MS).getUTCFullYear();
  const calOffset = Math.round((Date.UTC(endYear + 1, 0, 1) - START) / DAY_MS);
  setCalendar({ flags: { calOffset } });
  const g = newGame(setup);
  g.flags.calOffset = calOffset;
  g.month.investment = 0;
  const ns = g.shops[0];
  const line = getLine(sh.lineId);
  // büyüklük
  if (sh.tier > 0) {
    ns.rent = Math.round((ns.rent * line.tiers[sh.tier].rentMult) / line.tiers[0].rentMult);
    ns.tier = sh.tier;
  }
  ns.reputation = carryRep(sh.reputation);
  ns.regulars = carryReg(sh.regulars ?? 0);
  ns.awareness = carryAw(sh.awareness);
  ns.decor.condition = clamp(sh.decor.condition, 40, 100);
  ns.equipment.level = sh.equipment.level;
  ns.equipment.condition = clamp(sh.equipment.condition, 40, 100);
  ns.addons = [...sh.addons];
  ns.open = sh.open;
  ns.close = sh.close;
  ns.hours = sh.hours;
  ns.sundayOpen = sh.sundayOpen;
  ns.rating = sh.rating;
  // komşular aynı, ilişkiler biraz tazelenmiş
  ns.neighbors = sh.neighbors.map((n) => ({ ...n, id: uid(g, 'nb'), relation: clamp(Math.round(n.relation * 0.8 + 10), 0, 100), lastAction: -99 }));
  // ekip: en kıdemliler kalır, maaşlar bugünün parasına çevrilir
  const pi = prev.econ.priceIndex || 1;
  for (const st of crewOf(sh)) {
    ns.staff.push({
      ...st,
      id: uid(g, 'st'),
      wage: Math.round(st.wage / pi),
      hiredDay: -Math.min(3650, prev.day - st.hiredDay),
      sickUntil: 0,
      trainingUntil: 0,
      morale: clamp(st.morale, 55, 90),
    });
  }
  // fiyat ve ürün seçimi aynen kalır; talep tahmini yeni duruma göre baştan kurulur
  for (const [id, p] of Object.entries(ns.products)) {
    const op = sh.products[id];
    if (op) {
      p.enabled = op.enabled;
      p.priceMult = op.priceMult;
      p.targetDays = op.targetDays;
    }
    p.avgSales = 0;
  }
  initProducts(g, ns);
  // patron: dükkanda büyümüş, mahalle tanıyor
  g.owner.experience = 200;
  g.owner.reputation = 60;
  g.owner.stress = 10;
  g.company.creditScore = Math.max(g.company.creditScore, Math.round((prev.company.creditScore ?? 50) * 0.9));
  // deneyimli oyuncu: bütün bölümler baştan açık
  g.flags.unlockedTabs = TAB_UNLOCKS.map((u) => u.id);
  for (const u of TAB_UNLOCKS) g.flags[`seenTab-${u.id}`] = true;
  for (const u of NAV_UNLOCKS) g.flags[`nav-${u.id}`] = true;
  g.flags.hoursAnnounced = true;
  g.flags.lastUnlockDay = 0;
  const pl = legacyOf(prev);
  const years = Math.max(1, Math.round(prev.day / 365));
  const leg: Legacy = {
    gen: (pl?.gen ?? 1) + 1,
    parent: prev.owner.name,
    parentGender: prev.owner.gender,
    years,
    shopName: sh.name,
    lineage: [...(pl?.lineage ?? []), prev.owner.name],
  };
  g.flags.legacy = leg;
  // açılış haberleri
  const pFirst = prev.owner.name.split(' ')[0];
  const rel = prev.owner.gender === 'kadin' ? 'Annen' : 'Baban';
  g.log = g.log.filter((x) => !x.text.startsWith('Hikâyen:') && !x.text.startsWith('🎉'));
  // haberler en yeni üstte: önce miras, sonra anahtar, en üstte hikâye
  addLog(g, `💰 Miras: ${fmtTL(cash)}. Servetin geri kalanı ${ek(pFirst, 'in')} emekliliğine ve aileye kaldı.`, 'info');
  addLog(
    g,
    `🔑 ${ns.name} artık senin. ${getNb(sh.nbId).name} seni ${ek(pFirst, 'in')} çocuğu olarak tanıyor${ns.staff.length ? `, ${ns.staff.length} kişilik ekip yerinde` : ''}. İlk aylarda ${rel.toLowerCase()} ${prev.owner.gender === 'kadin' ? 'de' : 'da'} tezgahta sana yardım edecek.`,
    'good',
    ns.id,
  );
  addLog(g, `📜 ${leg.gen}. kuşak. ${rel} ${pFirst} ${years} yıl tezgahın arkasında durdu; bugün kepengin anahtarını sana verdi.`, 'info');
  return g;
}
