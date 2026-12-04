// Birikim ve yatırım: kasada boş duran para enflasyonda erimesin.
// Fiyatlar ay başında güncellenir; gün içinde al-sat kazandırmaz, alış-satış makası da kısa vadeli işlemi cezalandırır.
// Uzun vadede hiçbiri iyi işleyen bir dükkan kadar kazandırmaz: yatırım, işi büyütmenin değil boştaki paranın yeridir.
import type { AssetId, GameState, Holding, Portfolio } from '../types';
import { addLog, clamp, fmtTL, gauss } from './util';

export interface AssetInfo {
  id: AssetId;
  name: string;
  /** birim adı: "1 gr", "1 $" */
  unit: string;
  /** alış-satış makası (toplam): yarısı alışta, yarısı satışta */
  spread: number;
  risk: 'Düşük' | 'Orta' | 'Yüksek';
  desc: string;
}

export const ASSETS: AssetInfo[] = [
  { id: 'mevduat', name: 'TL mevduat', unit: '₺', spread: 0, risk: 'Düşük', desc: 'Bankada faiz. Her ay politika faizinden stopaj düşülmüş getiri eklenir. İstediğin an çekersin, kayıp riski yok.' },
  { id: 'dolar', name: 'Dolar', unit: '$', spread: 0.01, risk: 'Orta', desc: 'Kur şokunda ve krizde değer kazanır. Sakin zamanda enflasyonun biraz gerisinde kalır.' },
  { id: 'altin', name: 'Gram altın', unit: 'gr', spread: 0.02, risk: 'Orta', desc: 'Hem dünya altın fiyatıyla hem dolarla oynar. Kriz zamanı parlar, makası geniştir.' },
  { id: 'borsa', name: 'Borsa endeks fonu', unit: 'pay', spread: 0.006, risk: 'Yüksek', desc: 'Büyüme döneminde koşar, durgunluk ve krizde sert düşer. Uzun vadede en çok kazandıran ama en çok sarsan araç.' },
];
export const ASSET_MAP = Object.fromEntries(ASSETS.map((a) => [a.id, a])) as Record<AssetId, AssetInfo>;

const GRAM_PER_OZ = 31.1035;
const GOLD_START = 4000;
const BIST_START = 11000;
/** mevduat faizinden kesilen stopaj sonrası kalan pay */
const DEPOSIT_NET = 0.75;
/** en küçük işlem */
export const MIN_TRADE = 500;

const emptyHolding = (): Holding => ({ units: 0, cost: 0 });
export const emptyPortfolio = (): Portfolio => ({ mevduat: emptyHolding(), dolar: emptyHolding(), altin: emptyHolding(), borsa: emptyHolding() });

/** eski kayıtta yatırım alanı yoksa boş portföy */
export function portfolio(s: GameState): Portfolio {
  s.invest ??= emptyPortfolio();
  for (const a of ASSETS) s.invest[a.id] ??= emptyHolding();
  return s.invest;
}
const goldUsd = (s: GameState) => s.econ.goldUsd ?? GOLD_START;
const bist = (s: GameState) => s.econ.bist ?? BIST_START * s.econ.priceIndex;

/** bir birimin piyasa (orta) fiyatı, TL */
export function assetPrice(s: GameState, id: AssetId) {
  if (id === 'mevduat') return 1;
  if (id === 'dolar') return s.econ.usd;
  if (id === 'altin') return (goldUsd(s) / GRAM_PER_OZ) * s.econ.usd;
  return bist(s) / 100;
}
export const buyPrice = (s: GameState, id: AssetId) => assetPrice(s, id) * (1 + ASSET_MAP[id].spread / 2);
export const sellPrice = (s: GameState, id: AssetId) => assetPrice(s, id) * (1 - ASSET_MAP[id].spread / 2);

/** mevduatın aylık net getirisi */
export const depositMonthly = (s: GameState) => (s.econ.rate / 12) * DEPOSIT_NET;

/** elindeki varlığın bugün satsan alacağın TL */
export const holdingValue = (s: GameState, id: AssetId) => (s.invest?.[id]?.units ?? 0) * sellPrice(s, id);
export const portfolioValue = (s: GameState) => ASSETS.reduce((a, x) => a + holdingValue(s, x.id), 0);
export const portfolioCost = (s: GameState) => ASSETS.reduce((a, x) => a + (s.invest?.[x.id]?.cost ?? 0), 0);

type Result = { ok: boolean; msg: string };

export function buyAsset(s: GameState, id: AssetId, tl: number): Result {
  const a = ASSET_MAP[id];
  if (!a) return { ok: false, msg: 'Böyle bir yatırım aracı yok.' };
  tl = Math.floor(tl);
  if (!(tl >= MIN_TRADE)) return { ok: false, msg: `En az ${fmtTL(MIN_TRADE)} ile alabilirsin.` };
  if (tl > s.cash) return { ok: false, msg: 'Kasada bu kadar nakit yok.' };
  const h = portfolio(s)[id];
  h.units += tl / buyPrice(s, id);
  h.cost += tl;
  s.cash -= tl;
  addLog(s, `💹 ${fmtTL(tl)} ile ${a.name.toLocaleLowerCase('tr')} aldın.`, 'money');
  return { ok: true, msg: `${a.name}: ${fmtTL(tl)} yatırıldı.` };
}

/** tl kadarını sat; tl verilmezse ya da eldekinden fazlaysa hepsini */
export function sellAsset(s: GameState, id: AssetId, tl?: number): Result {
  const a = ASSET_MAP[id];
  const h = portfolio(s)[id];
  if (!a || h.units <= 0) return { ok: false, msg: 'Satacak bir şey yok.' };
  const price = sellPrice(s, id);
  const all = tl === undefined || tl >= h.units * price - 1;
  if (!all && !(tl! >= MIN_TRADE)) return { ok: false, msg: `En az ${fmtTL(MIN_TRADE)} satabilirsin.` };
  const units = all ? h.units : tl! / price;
  const proceeds = units * price;
  const costPart = h.cost * (units / h.units);
  h.units = all ? 0 : h.units - units;
  h.cost = all ? 0 : h.cost - costPart;
  s.cash += proceeds;
  const gain = proceeds - costPart;
  addLog(s, `💹 ${a.name} sattın: ${fmtTL(proceeds)} (${gain >= 0 ? 'kâr +' : 'zarar −'}${fmtTL(Math.abs(gain))}).`, gain >= 0 ? 'money' : 'bad');
  return { ok: true, msg: `${a.name}: ${fmtTL(proceeds)} kasaya geçti.` };
}

/** Aylık piyasa: altın ve borsa hareket eder, mevduata faiz eklenir. crisisStart: bu ay kriz başladı */
export function monthlyMarkets(s: GameState, crisisStart: boolean) {
  const e = s.econ;
  e.goldUsd ??= GOLD_START;
  e.bist ??= BIST_START * e.priceIndex;
  // altın: dünya fiyatı hafif yukarı eğilimli, krizde güvenli liman
  const g = 0.0005 + gauss(0, 0.035) + (e.phase === 'kriz' ? 0.01 : 0) + (crisisStart ? 0.05 : 0);
  e.goldUsd *= 1 + clamp(g, -0.15, 0.22);
  // borsa: TL bazında enflasyon + dönem primi, sert dalgalı; kriz başında çöküş
  const prem = { buyume: 0.026, normal: 0.012, durgunluk: -0.004, kriz: -0.012 }[e.phase];
  const b = e.inflation + prem + gauss(0, 0.05) + (crisisStart ? -0.1 : 0);
  e.bist *= 1 + clamp(b, -0.3, 0.3);
  // mevduat faizi
  if (s.invest) {
    const d = s.invest.mevduat;
    if (d && d.units > 0) d.units *= 1 + depositMonthly(s);
  }
}

/** Kasa icra sınırını aşınca yatırımlar bozdurulur: önce mevduat, sonra dolar, altın, borsa */
export function liquidateFor(s: GameState, need: number) {
  if (!s.invest || need <= 0) return 0;
  let got = 0;
  for (const id of ['mevduat', 'dolar', 'altin', 'borsa'] as AssetId[]) {
    if (got >= need) break;
    const h = s.invest[id];
    if (!h || h.units <= 0) continue;
    const v = h.units * sellPrice(s, id);
    const take = Math.min(v, need - got);
    const before = s.cash;
    sellAsset(s, id, take >= v - 1 ? undefined : Math.max(MIN_TRADE, take));
    got += s.cash - before;
  }
  if (got > 0) addLog(s, `⚠️ Kasa eksiye düştü: yatırımlardan ${fmtTL(got)} bozdurulup borca yatırıldı.`, 'bad');
  return got;
}
