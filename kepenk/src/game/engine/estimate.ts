// Semt seçerken aylık kâr tahmini: oyunun kendi talep, fiyat, maliyet ve personel
// formüllerinden, bilinirlik oturduktan sonraki "normal bir ay" için kaba hesap.
import { getCity, getNb } from '../data/cities';
import { DECOR_MAP, SIGN_MAP } from '../data/decor';
import { getLine } from '../data/lines';
import { FAIR_PRICE, OUTSIDE, PRICE_ELASTIC, QUALITY_EXPECT, segments, staticPotential } from './demand';
import { defaultHours } from './hours';
import { defaultTargetDays, expectedCompetitors, openingCost } from './init';

const QUALITY_SENS = [0, 0.05, 0.08, 0.12, 0.17, 0.24];
const PREMIUM_PP = [0, 0.12, 0.32, 0.68, 1.1, 1.45];
const CITY_WAGE: Record<string, number> = { istanbul: 1.08, ankara: 1.0, izmir: 1.02, antalya: 1.0 };
const MIN_WAGE = 34000;

export interface ShopEstimate {
  customers: number;
  demand: number;
  revenue: number;
  profit: number;
  open: number;
  /** aylık kâr / açılış maliyeti */
  roi: number;
  staff: number;
  rent: number;
  /** 1 (zayıf) – 5 (çok iyi) */
  stars: number;
  /** semtin bu iş için en büyük sorunu */
  issue: '' | 'az-musteri' | 'pahali-kira' | 'rakip' | 'uyumsuz';
}

export const ISSUE_TEXT: Record<ShopEstimate['issue'], string> = {
  '': '',
  uyumsuz: 'Bu semtin müşterisi bu işe pek uymuyor',
  rakip: 'Rakip çok, pay küçük kalır',
  'pahali-kira': 'Kira, kazanca göre yüksek',
  'az-musteri': 'Bu iş için müşteri az',
};

export function estimateShop(lineId: string, nbId: string, decor = 'klasik', sign = 'boya', opts: { comps?: number } = {}): ShopEstimate {
  const line = getLine(lineId);
  const nb = getNb(nbId);
  const city = getCity(nb.cityId);
  const t0 = line.tiers[0];
  const pp = nb.pp;
  const fair = FAIR_PRICE[pp];
  const E = PRICE_ELASTIC[pp];
  // talep: haftasonu ortalaması dahil
  const pot = staticPotential(lineId, nbId) * ((6 + line.weekend) / 7);
  // bizim çekiciliğimiz (adil fiyat, oturmuş bilinirlik ve itibar)
  const style = DECOR_MAP[decor];
  const decorF = (1 + ((style ? style.appeal[pp - 1] : 1) - 1) * line.decorImportance) * (SIGN_MAP[sign]?.appeal[pp - 1] ?? 1);
  const A = Math.exp(-E * (fair - 1)) * (0.45 + 62 / 90) * (0.25 + 0.75 * 0.75) * decorF * t0.appeal * 1.01;
  // ortalama bir rakip
  const bias = [0, -0.06, -0.03, 0, 0.05, 0.12][pp];
  const cq = 2 + pp * 0.35 + 0.1;
  const rivalA = Math.exp(-E * bias) * Math.min(1.6, Math.max(0.45, 1 + QUALITY_SENS[pp] * (cq - QUALITY_EXPECT[pp]) * 2)) * (0.45 + 57.5 / 90) * 0.7;
  const comps = opts.comps ?? expectedCompetitors(lineId, nbId);
  const share = A / (A + comps * rivalA + OUTSIDE);
  const demand = pot * share;
  // kapasite: patron + elemanlar
  const ownerCap = line.perStaff * (0.7 + 0.1 * 2);
  const staffCap = line.perStaff * (0.62 + 0.12 * 2.5) * 0.88;
  const physical = t0.capacity;
  const want = Math.min(demand, physical);
  const staff = Math.max(1, Math.ceil(Math.max(0, want - ownerCap) / staffCap));
  const customers = Math.min(want, ownerCap + staff * staffCap);
  // sepet: başlangıçta açık reyonlar
  const seg = segments(nb);
  let ticket = 0,
    cogs = 0,
    waste = 0;
  const [o, c] = defaultHours(lineId);
  void o;
  void c;
  for (const cat of line.categories) {
    if ((cat.minTier ?? 0) > 0 || cat.imported || cat.tekel) continue;
    if (cat.alcohol && city.alcohol < 0.5) continue;
    const prem = cat.premium ? 1 - cat.premium + cat.premium * PREMIUM_PP[pp] : 1;
    const alc = cat.alcohol ? city.alcohol : 1;
    let segF = 1;
    if ((cat.premium ?? 0) >= 0.6) segF = Math.min(1.8, Math.max(0.4, 1 + seg.turist * 1.6 + seg.beyazyaka * 0.6 - seg.isci * 0.6 - seg.emekli * 0.3));
    const u = cat.share * cat.units * prem * alc * segF;
    const unitCost = cat.price * cat.cost;
    ticket += u * cat.price * fair;
    cogs += u * unitCost;
    if (!cat.service && cat.perish > 0) waste += u * unitCost * Math.min(0.95, cat.perish) * (defaultTargetDays(cat.perish) + 1) * 0.45;
  }
  if (lineId === 'emlak') ticket *= 0.85; // komisyonlar seyrek gelir
  const days = 30;
  const revenue = customers * ticket * days;
  const wages = staff * MIN_WAGE * (1 + 0.17 * 1.5) * (CITY_WAGE[nb.cityId] ?? 0.95);
  const fixed = nb.rent + line.utilities + 18000;
  const gross = revenue - customers * cogs * days - customers * waste * days;
  const pre = gross - wages - fixed;
  const tax = Math.max(0, gross) * 0.07 + Math.max(0, pre) * 0.17;
  // ham hesap olayları, dalgalanmaları ve büyüme masraflarını görmez: makul oyuncu
  // simülasyonlarına göre ölçeklenir (gerçek ≈ 24 bin + 0,29 × ham)
  const profit = 24000 + 0.29 * (pre - tax);
  const open = openingCost(null, lineId, nbId, decor, sign).total;
  const roi = profit / open;
  const stars = roi >= 0.19 ? 5 : roi >= 0.13 ? 4 : roi >= 0.08 ? 3 : roi >= 0.03 ? 2 : 1;
  let issue: ShopEstimate['issue'] = '';
  if (stars <= 2) {
    if (t0.ppAffinity[pp - 1] < 0.85) issue = 'uyumsuz';
    else if (comps >= 3 && share < 0.25) issue = 'rakip';
    else if (nb.rent > revenue * 0.15) issue = 'pahali-kira';
    else issue = 'az-musteri';
  }
  return { customers: Math.round(customers), demand: Math.round(demand), revenue: Math.round(revenue), profit: Math.round(profit), open, roi, staff, rent: nb.rent, stars, issue };
}
