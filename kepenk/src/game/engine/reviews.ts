import { getNb } from '../data/cities';
import { FEMALE_NAMES, MALE_NAMES, SURNAMES } from '../data/names';
import type { GameState, Shop } from '../types';
import { chance, clamp, gauss, pick, uid, addLog, P, spend } from './util';
import { lt } from './lineText';

export interface DayExperience {
  customers: number;
  stockout: number; // 0..1
  turned: number; // 0..1
  priceGap: number; // fair - price (pozitif = ucuz)
  qualityGap: number; // kalite - beklenti
}

const POS: Record<string, string[]> = {
  genel: ['Mahallenin en iyisi, her zaman güler yüz!', 'Temiz, düzenli, fiyatlar makul. Tavsiye ederim.', 'Esnaf dediğin böyle olur. Eline sağlık!', 'Çalışanlar çok ilgili, hep buradan alıyorum.', 'Kalite gerçekten fark ediliyor.', 'Hızlı ve samimi hizmet, teşekkürler.'],
  ucuz: ['Fiyatlar çevreye göre çok uygun!', 'Bu ekonomide bu fiyatlar ilaç gibi.'],
  kalite: ['Ürünler taptaze, kalite tartışılmaz.', 'Biraz pahalı ama değer, kalite üst düzey.'],
  patron: ['Patron bizzat ilgileniyor, sohbeti de güzel.', 'Sahibi çok efendi bir insan.'],
};
const NEG: Record<string, string[]> = {
  genel: ['İlgisiz personel, bir daha gelmem.', 'Beklediğim gibi değildi.', 'Ortam pek temiz değil.', 'Fiyat-performans zayıf.'],
  stok: ['Aradığım hiçbir şey yoktu, raflar bomboş!', 'Üç gündür aynı ürün yok, ne biçim iş?'],
  kuyruk: ['Yarım saat sıra bekledim, kimse ilgilenmedi.', 'Çok kalabalık, personel yetişemiyor.'],
  pahali: ['Fahiş fiyat! Karşıdaki yarı fiyatına satıyor.', 'Bu fiyatlar soygun.'],
  kalite: ['Ürünler bayattı, tarihine bakın!', 'Kalite düştü, eskisi gibi değil.'],
  kirli: ['Dükkan çok bakımsız, camlar kırık.', 'Hijyen sıfır.'],
};

/** Hizmet ve yemek işlerinde "ürün", "raf" geçmesin: o iş koluna uyan yorumlar */
const SVC_POS: Record<string, string[]> = {
  kalite: ['İşçilik gerçekten fark ediliyor, ellerine sağlık.', 'Biraz pahalı ama değer, iş tertemiz.'],
};
const SVC_NEG: Record<string, string[]> = {
  stok: ['Malzeme yok dediler, işimi yapmadan gönderdiler.', 'Üç gündür aynı şey eksik, ne biçim iş?'],
  kalite: ['İş baştan savma yapıldı, tekrar gitmem.', 'İşçilik düştü, eskisi gibi değil.'],
};
const FOOD_NEG: Record<string, string[]> = {
  stok: ['Menüdekilerin yarısı bitmişti!', 'Üç gündür aynı şey yok, ne biçim iş?'],
  kalite: ['Yemek bayattı, bir daha yemem.', 'Lezzet düştü, eskisi gibi değil.'],
};
const MID = ['Fena değil, idare eder.', 'Ortalama bir yer.', 'Fiyatlar biraz yüksek ama olur.'];

function author() {
  const f = chance(0.5);
  return `${pick(f ? FEMALE_NAMES : MALE_NAMES)} ${pick(SURNAMES)[0]}.`;
}

export function dailyReviews(s: GameState, shop: Shop, x: DayExperience) {
  if (x.customers <= 0) return;
  const nb = getNb(shop.nbId);
  const boost = shop.reviewBoostUntil > s.day;
  const rate = 0.0013 * (0.6 + nb.pp * 0.15) * (boost ? 2.5 : 1) * (1 + (nb.students ?? 0));
  let n = 0;
  let expected = x.customers * rate;
  while (expected > 0 && n < 3) {
    if (Math.random() < Math.min(1, expected)) n++;
    expected -= 1;
  }
  for (let i = 0; i < n; i++) {
    let mean = 1.2 + shop.reputation / 26;
    let reason = 'genel';
    if (x.stockout > 0.15 && chance(x.stockout)) {
      mean -= 1.6;
      reason = 'stok';
    } else if (x.turned > 0.15 && chance(x.turned)) {
      mean -= 1.4;
      reason = 'kuyruk';
    } else if (x.priceGap < -0.12 && chance(0.5)) {
      mean -= 1.2;
      reason = 'pahali';
    } else if (x.qualityGap < -0.8 && chance(0.4)) {
      mean -= 1.2;
      reason = 'kalite';
    } else if ((shop.decor.condition < 40 || shop.windowsBroken) && chance(0.4)) {
      mean -= 1.2;
      reason = 'kirli';
    }
    if (boost) mean += 0.4;
    const stars = clamp(Math.round(gauss(mean, 0.9)), 1, 5);
    let text: string;
    const L = lt(shop.lineId);
    const pos = L.svc ? { ...POS, ...SVC_POS } : POS;
    const neg = L.svc ? { ...NEG, ...SVC_NEG } : L.food ? { ...NEG, ...FOOD_NEG } : NEG;
    if (stars >= 4) {
      const pool = x.priceGap > 0.1 && chance(0.4) ? pos.ucuz : x.qualityGap > 0.6 && chance(0.4) ? pos.kalite : s.owner.shopId === shop.id && chance(0.3) ? pos.patron : pos.genel;
      text = pick(pool);
    } else if (stars <= 2) text = pick(neg[reason] ?? neg.genel);
    else text = pick(L.svc ? MID : [...MID, L.food ? 'Bazı yemekler iyi, bazıları değil.' : 'Bazı ürünler iyi, bazıları değil.']);
    addReview(s, shop, stars, text);
  }
}

export function addReview(s: GameState, shop: Shop, stars: number, text: string, fake = false) {
  shop.reviews.unshift({ id: uid(s, 'rv'), day: s.day, stars, text, author: author(), replied: false, fake });
  if (shop.reviews.length > 30) shop.reviews.length = 30;
  shop.reviewCount += 1;
  const w = 1 / Math.min(shop.reviewCount + 4, 80);
  shop.rating = clamp(shop.rating + (stars - shop.rating) * w, 1, 5);
}

export function ratingFactor(shop: Shop, pp: number) {
  if (shop.reviewCount < 5) return 1;
  return clamp(1 + (shop.rating - 3.9) * (pp >= 3 ? 0.08 : 0.05), 0.8, 1.12);
}

export function replyReview(s: GameState, shopId: string, reviewId: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  const r = sh?.reviews.find((x) => x.id === reviewId);
  if (!sh || !r) return { ok: false, msg: 'Yorum bulunamadı.' };
  if (r.replied) return { ok: false, msg: 'Zaten cevapladın.' };
  r.replied = true;
  s.owner.stress = clamp(s.owner.stress + 0.3, 0, 100);
  if (r.stars <= 2 && chance(0.35)) {
    const old = r.stars;
    r.stars = Math.min(5, r.stars + 2);
    sh.rating = clamp(sh.rating + (r.stars - old) / Math.min(sh.reviewCount + 4, 80), 1, 5);
    return { ok: true, msg: `${r.author} cevabından memnun kaldı ve puanını ${r.stars} yıldıza çıkardı!` };
  }
  sh.rating = clamp(sh.rating + 0.004, 1, 5);
  return { ok: true, msg: 'Cevabın yayınlandı. Müşteriler ilgilendiğini görüyor.' };
}

export function reviewIncentive(s: GameState, shopId: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return { ok: false, msg: 'Dükkan yok' };
  if (sh.reviewBoostUntil > s.day) return { ok: false, msg: 'Kampanya zaten sürüyor.' };
  const cost = P(s, 4000);
  if (s.cash < cost) return { ok: false, msg: 'Para yok.' };
  spend(s, cost, 'marketing');
  sh.reviewBoostUntil = s.day + 14;
  return { ok: true, msg: '“Yorum yapana çay/tatlı bizden” kampanyası başladı (14 gün).' };
}

export function buyFakeReviews(s: GameState, shopId: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return { ok: false, msg: 'Dükkan yok' };
  const cost = P(s, 7500);
  if (s.cash < cost) return { ok: false, msg: 'Para yok.' };
  spend(s, cost, 'marketing');
  for (let i = 0; i < 12; i++) addReview(s, sh, 5, pick(['Harika!!! Herkese tavsiye ederim!!!', 'Mükemmel hizmet 5 yıldız', 'Çok iyi çok güzel süper']), true);
  if (chance(0.3)) {
    sh.reviews = sh.reviews.filter((r) => !r.fake);
    sh.rating = clamp(sh.rating - 0.9, 1, 5);
    sh.reputation = clamp(sh.reputation - 6, 0, 100);
    addLog(s, `🚫 ${sh.name}: Harita platformu sahte yorumları tespit etti! Yorumlar silindi, sayfana uyarı etiketi kondu.`, 'bad', sh.id);
    return { ok: false, msg: 'Platform sahte yorumları yakaladı! Puanın çakıldı.' };
  }
  return { ok: true, msg: '12 adet 5 yıldızlı yorum yayınlandı… umarım kimse fark etmez.' };
}
