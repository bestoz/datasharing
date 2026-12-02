import { newGame } from '../game/engine/init';
import { getNb } from '../game/data/cities';
import type { GameState, Shop } from '../game/types';
import { getSeed, setSeed } from '../game/engine/util';

/** Sihirbaz ve menü için sahte oyun durumu (önizleme) */
export function createPreviewGame(o: { lineId: string; nbId: string; name: string; decor: string; sign: string; tier?: number; addons?: string[]; signFont?: string; signFg?: string; signBg?: string }): { g: GameState; shop: Shop } {
  const seed = getSeed();
  setSeed(12345);
  const nb = getNb(o.nbId);
  const g = newGame({ ownerName: 'Önizleme', gender: 'kadin', backstoryId: 'miras', startCash: 1e9, startDebt: 0, cityId: nb.cityId, nbId: o.nbId, lineId: o.lineId, shopName: o.name, decorStyle: o.decor, companyName: 'Önizleme', sign: o.sign });
  setSeed(seed);
  const shop = g.shops[0];
  shop.tier = o.tier ?? 0;
  shop.addons = o.addons ?? [];
  shop.signFont = o.signFont ?? 'normal';
  shop.signFg = o.signFg ?? '';
  shop.signBg = o.signBg ?? '';
  shop.stats.push({ day: 0, customers: 120, revenue: 0, profit: 0, turned: 0, potential: 0, share: 0 });
  g.econ.weather[nb.cityId] = 'gunesli';
  return { g, shop };
}
