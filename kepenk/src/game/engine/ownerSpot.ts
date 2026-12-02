// Patronun dükkandaki yeri işler büyüdükçe değişir: tezgah, dükkanın başı, yönetim
import type { GameState, Shop } from '../types';

export type OwnerSpot = 0 | 1 | 2;

export function ownerSpot(g: GameState, shop: Shop): OwnerSpot {
  const mudur = shop.staff.some((s) => s.role === 'mudur');
  if (shop.tier >= 2 || mudur || g.shops.length >= 3) return 2;
  if (shop.tier >= 1 || shop.staff.length >= 2 || g.shops.length >= 2) return 1;
  return 0;
}

export const SPOT_TEXT: { here: string; go: string; place: string; hint: string }[] = [
  { here: 'Tezgahtasın', go: 'Tezgaha geç', place: 'tezgahta', hint: 'Tezgahta müşteriyle sen ilgilenirsin. Kapasite ve itibar artar, çalışanlar kaçak yapamaz.' },
  { here: 'Dükkanın başındasın', go: 'Dükkanın başına geç', place: 'dükkanda', hint: 'Tezgahı çalışanlara bırakıp dükkanın başında durursun: ekibi yönetir, müşteriyi karşılarsın.' },
  { here: 'Buradan yönetiyorsun', go: 'Buradan yönet', place: 'işin başında', hint: 'Arka odadaki masandan işleri yönetirsin. Ekip senin varlığını hisseder.' },
];
