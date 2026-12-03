// Rozetler: küçük başarılar, günlük kontrol edilir
import type { GameState } from '../types';
import { castOf } from './cast';
import { neighborAvg } from './demand';
import { shopHours } from './hours';
import { uid } from './util';

export interface Badge {
  id: string;
  name: string;
  desc: string;
  check: (s: GameState) => boolean;
}

export const BADGES: Badge[] = [
  { id: 'siftah', name: 'Siftah', desc: 'İlk satışını yaptın.', check: (s) => s.shops.some((sh) => sh.stats.some((x) => x.revenue > 0)) },
  { id: 'bin_musteri', name: 'İlk 1.000 müşteri', desc: 'Kapından bin kişi girdi.', check: (s) => ((s.flags.custTotal as number) ?? 0) >= 1000 },
  { id: 'ilk_eleman', name: 'İlk eleman', desc: 'Artık yalnız değilsin.', check: (s) => !!s.flags.story1 },
  { id: 'ilk_kar', name: 'İlk kâr', desc: 'Bir ayı kârla kapattın.', check: (s) => s.monthly.some((m) => m.profit > 0) },
  { id: 'kar_6', name: 'Altı ay kâr', desc: 'Altı ay üst üste kâr ettin.', check: (s) => s.monthly.length >= 6 && s.monthly.slice(-6).every((m) => m.profit > 0) },
  { id: 'on_bin', name: 'Mahallenin esnafı', desc: 'Toplam 25.000 müşteri.', check: (s) => ((s.flags.custTotal as number) ?? 0) >= 25000 },
  { id: 'yuz_bin', name: 'Herkes seni tanıyor', desc: 'Toplam 100.000 müşteri.', check: (s) => ((s.flags.custTotal as number) ?? 0) >= 100000 },
  { id: 'yildiz', name: 'Yıldızlı esnaf', desc: 'En az 20 yorumla 4,5 puan.', check: (s) => s.shops.some((sh) => sh.reviewCount >= 20 && sh.rating >= 4.5) },
  { id: 'sevilen', name: 'Semtin sevgilisi', desc: 'İtibarın 85’i geçti.', check: (s) => s.shops.some((sh) => sh.reputation >= 85) },
  { id: 'komsu', name: 'İyi komşu', desc: 'Komşu esnafla aran çok iyi.', check: (s) => s.shops.some((sh) => sh.neighbors.length > 0 && neighborAvg(sh) >= 80) },
  { id: 'mahalleli', name: 'Mahallenin çocuğu', desc: 'Tanıdık yüzlerden biriyle aran çok iyi.', check: (s) => s.shops.some((sh) => castOf(s, sh.nbId).some((m) => m.rel >= 80)) },
  { id: 'rakip_dost', name: 'Rakip değil dost', desc: 'Bir rakibinle aran çok iyi.', check: (s) => s.competitors.some((c) => (c.rel ?? 0) >= 80) },
  { id: 'gece_kusu', name: 'Gece kuşu', desc: 'Gece yarısına kadar açık bir ay geçirdin.', check: (s) => s.day >= 30 && s.shops.some((sh) => shopHours(sh).close >= 24) },
  { id: 'tatil', name: 'Kendine iyi bak', desc: 'İlk tatilini yaptın.', check: (s) => s.owner.awayUntil > s.day && s.owner.awayReason === 'tatil' },
  { id: 'buyuk', name: 'Büyüdük', desc: 'Dükkanını bir üst seviyeye taşıdın.', check: (s) => s.shops.some((sh) => sh.tier >= 1) },
  { id: 'ikinci', name: 'İkinci şube', desc: 'İkinci dükkanını açtın.', check: (s) => s.peakShops >= 2 },
  { id: 'bes_sube', name: 'Beş şube', desc: 'Beş dükkana ulaştın.', check: (s) => s.peakShops >= 5 },
  // kasaya bakılmaz: yüklü sermayeyle başlayan ilk gün almasın, kazanılan kâr sayılır
  { id: 'milyon', name: 'İlk milyon', desc: 'Dükkanların toplam bir milyon lira kâr etti.', check: (s) => s.monthly.reduce((a, m) => a + m.profit, 0) >= 1_000_000 * s.econ.priceIndex },
  { id: 'borcsuz', name: 'Borçsuz bir yıl', desc: 'Bir yıl boyunca hiç kredi kullanmadın.', check: (s) => s.day >= 365 && s.day - ((s.flags.loanDay as number) ?? -1) >= 365 },
  { id: 'yil', name: 'Bir yılı devirdin', desc: 'Kepenk bir yıldır açık.', check: (s) => s.day >= 365 },
  { id: 'usta_cirak', name: 'Usta çırak', desc: 'İlk elemanın hikâyesi tamamlandı.', check: (s) => ((s.flags.story1 as { stage?: number } | undefined)?.stage ?? 0) === 3 },
  { id: 'sirket', name: 'Şirket kurdun', desc: 'Şahıs işletmesinden şirkete geçtin.', check: (s) => s.company.legalForm !== 'sahis' },
  { id: 'marka', name: 'Markan var', desc: 'Markanı tescil ettirdin.', check: (s) => s.company.brand.registered },
];

export const badgesEarned = (s: GameState) => (s.flags.ach as Record<string, number> | undefined) ?? {};

/** Günlük: sayaçları güncelle, yeni rozetleri ver. Yeni kazanılanları döndürür. */
export function checkAchievements(s: GameState): Badge[] {
  let today = 0;
  for (const sh of s.shops) {
    const last = sh.stats[sh.stats.length - 1];
    if (last && last.day === s.day) today += last.customers;
  }
  s.flags.custTotal = ((s.flags.custTotal as number) ?? 0) + today;
  if (s.loans.length) s.flags.loanDay = s.day;
  const got = { ...badgesEarned(s) };
  const fresh: Badge[] = [];
  for (const b of BADGES) {
    if (got[b.id] !== undefined) continue;
    if (b.check(s)) {
      got[b.id] = s.day;
      fresh.push(b);
      s.log.unshift({ id: uid(s, 'b'), day: s.day, title: `Yeni rozet: ${b.name}`, text: b.desc, type: 'good' });
    }
  }
  if (fresh.length) {
    s.flags.ach = got;
    if (s.log.length > 250) s.log.length = 250;
  }
  return fresh;
}
