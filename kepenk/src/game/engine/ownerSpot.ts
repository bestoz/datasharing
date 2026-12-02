// Patronun dükkandaki yeri işler büyüdükçe değişir: tezgah, dükkanın başı, ofis, yönetim ofisi
import type { GameState, Shop } from '../types';

export type OwnerSpot = 0 | 1 | 2 | 3;

export function ownerSpot(g: GameState, shop: Shop): OwnerSpot {
  if (g.shops.length >= 5 || g.company.legalForm === 'anonim' || g.company.legalForm === 'holding') return 3;
  const mudur = shop.staff.some((s) => s.role === 'mudur');
  if (shop.tier >= 2 || mudur || g.shops.length >= 3) return 2;
  if (shop.tier >= 1 || shop.staff.length >= 2 || g.shops.length >= 2) return 1;
  return 0;
}

export const SPOT_TEXT: { here: string; go: string; hint: string; next?: string }[] = [
  { here: 'Tezgahtasın', go: 'Tezgaha geç', hint: 'Müşteriyle sen ilgilenirsin. Kapasite ve itibar artar, çalışanlar kaçak yapamaz.', next: 'İkinci çalışanı alınca tezgahı ekibe bırakıp dükkanın başına geçersin.' },
  { here: 'Dükkanın başındasın', go: 'Dükkanın başına geç', hint: 'Tezgah ekipte, sen müşteriyi karşılar, ekibe göz kulak olursun.', next: 'Müdür alınca ya da dükkanı en büyük seviyeye çıkarınca ofise geçersin.' },
  { here: 'Ofistesin', go: 'Ofise geç', hint: 'Arka odadaki masandan işleri yönetirsin. Ekip senin varlığını hisseder.', next: '5 dükkana ulaşınca ya da A.Ş. olunca yönetim ofisine taşınırsın.' },
  { here: 'Yönetim ofisindesin', go: 'Yönetim ofisine geç', hint: 'Bütün şirketi buradan yönetirsin. Dükkan işleri müdürlerde.' },
];

/** Ofis işlerinde (emlak) tezgah yok: masa denir */
export function spotText(spot: number, lineId: string) {
  const t = SPOT_TEXT[spot];
  if (lineId !== 'emlak') return t;
  const sw = (x?: string) => x?.replace(/Tezgahtasın/g, 'Masandasın').replace(/Tezgaha geç/g, 'Masana geç').replace(/tezgahı/g, 'müşteri masasını').replace(/Tezgah ekipte/g, 'Müşteri masası ekipte');
  return { here: sw(t.here)!, go: sw(t.go)!, hint: sw(t.hint)!, next: sw(t.next) };
}
