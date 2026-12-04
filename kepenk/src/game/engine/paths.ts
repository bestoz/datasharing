// Yol ayrımları: oyunun belli anlarında işin yönünü belirleyen, bütün oyun boyunca geçerli büyük kararlar.
// Her seçenek bir şey kazandırır, bir şey kaybettirir; doğru cevap yoktur, oyun tarzı vardır.
import type { EventChoiceView, GameState, Shop } from '../types';
import type { EventDef } from './events';
import { addLog, clamp } from './util';

export type Kimlik = 'esnaf' | 'ucuz' | 'kalite';
export type Buyume = 'sube' | 'buyut' | 'saglam';
export type Ekip = 'ben' | 'ekip' | 'usta';
export interface Yol {
  kimlik?: Kimlik;
  buyume?: Buyume;
  ekip?: Ekip;
  /** son yol ayrımının günü: iki karar arasında en az 20 gün */
  day?: number;
  /** büyüme yolunun tek seferlik indirimi kullanıldı mı */
  used?: boolean;
}
export const yol = (s: GameState) => (s.flags.yol ?? {}) as Yol;
const setYol = (s: GameState, y: Partial<Yol>) => (s.flags.yol = { ...yol(s), ...y, day: s.day });

export const KIMLIK_NAME: Record<Kimlik, string> = { esnaf: 'Mahallenin esnafı', ucuz: 'Ucuz ve hızlı', kalite: 'Kaliteli ve özenli' };
export const BUYUME_NAME: Record<Buyume, string> = { sube: 'İkinci şubeye hazırlık', buyut: 'Dükkanı büyütmek', saglam: 'Sağlam kalmak' };
export const EKIP_NAME: Record<Ekip, string> = { ben: 'Her şeyin başında ben', ekip: 'Ekibime güvenirim', usta: 'Usta yetiştirmek' };

// ---------- kalıcı etkiler ----------
/** müşterinin fiyatı algılayışı: ucuz yolunda fiyatlar daha ucuz görünür */
export const pathPrice = (s: GameState) => (yol(s).kimlik === 'ucuz' ? 0.96 : 1);
/** kalite algısı */
export const pathQuality = (s: GameState) => ({ ucuz: 0.94, kalite: 1.08, esnaf: 1 })[yol(s).kimlik ?? 'esnaf'];
/** malın geliş fiyatı: özenli dükkan daha iyi malı seçer */
export const pathCost = (s: GameState) => (yol(s).kimlik === 'kalite' ? 1.02 : 1);
/** müdavim kazanma hızı */
export const pathRegulars = (s: GameState) => (yol(s).kimlik === 'esnaf' ? 1.6 : 1);
/** servis hızı (kapasite) */
export function pathCapacity(s: GameState, shop: Shop) {
  const y = yol(s);
  let m: number = y.kimlik ? { ucuz: 1.08, kalite: 0.95, esnaf: 0.97 }[y.kimlik] : 1;
  if (y.ekip === 'ben' && s.owner.shopId === shop.id && s.owner.awayUntil <= s.day) m *= 1.1;
  return m;
}
/** patronun günlük stres değişimine eklenen */
export function pathStress(s: GameState) {
  const y = yol(s);
  return (y.ekip === 'ben' ? 0.05 : y.ekip === 'ekip' ? -0.04 : y.ekip === 'usta' ? -0.02 : 0) + (y.buyume === 'saglam' ? -0.03 : 0);
}
/** banka eksi limiti çarpanı */
export const pathOverdraft = (s: GameState) => (yol(s).buyume === 'saglam' ? 1.5 : 1);
/** çalışanların ustalaşma hızı */
export const pathSkill = (s: GameState) => (yol(s).ekip === 'ekip' ? 2 : 1);
/** bir sonraki yeni dükkanın ekipman ve dekoru */
export const pathOpening = (s: GameState | null) => (s && yol(s).buyume === 'sube' && !yol(s).used ? 0.7 : 1);
/** bir sonraki büyütme */
export const pathUpgrade = (s: GameState) => (yol(s).buyume === 'buyut' && !yol(s).used ? 0.7 : 1);
/** tek seferlik indirim kullanıldı */
export function usePathDiscount(s: GameState, kind: Buyume) {
  if (yol(s).buyume === kind && !yol(s).used) s.flags.yol = { ...yol(s), used: true };
}

/** Oyuncunun seçtiği yollar, kısa: ana sayfada ve sonda gösterilir */
export function pathSummary(s: GameState) {
  const y = yol(s);
  return [y.kimlik && KIMLIK_NAME[y.kimlik], y.buyume && BUYUME_NAME[y.buyume], y.ekip && EKIP_NAME[y.ekip]].filter(Boolean) as string[];
}

// ---------- kararlar ----------
const C = (label: string, hint?: string, tone?: EventChoiceView['tone']): EventChoiceView => ({ label, hint, tone });
const bestStaff = (sh?: Shop) => (sh ? [...sh.staff].filter((x) => x.role !== 'mudur').sort((a, b) => b.skill - a.skill || b.morale - a.morale)[0] : undefined);

export const PATH_EVENTS: EventDef[] = [
  {
    id: 'yol_kimlik',
    scope: 'shop',
    build: (_s, _c, sh) => ({
      title: 'Yol ayrımı: Dükkanın kimliği',
      icon: '🧭',
      text: `${sh?.name ?? 'Dükkan'} üç haftadır açık, mahalle seni tanımaya başladı. Nasıl bir dükkan olacağına karar verme zamanı. Bu seçim oyun boyunca geçerli.`,
      choices: [
        C(KIMLIK_NAME.esnaf, 'Müdavimler çok daha hızlı gelir, komşularla aran iyi olur. Sohbet uzar, tezgah biraz yavaşlar.'),
        C(KIMLIK_NAME.ucuz, 'Fiyatların daha ucuz algılanır, servis hızlanır. Kaliteye güven biraz düşer.'),
        C(KIMLIK_NAME.kalite, 'Müşteri kaliteni daha çok takdir eder. Mal biraz pahalıya gelir, servis yavaşlar.'),
      ],
    }),
    resolve: (s, _c, i, sh) => {
      const k = (['esnaf', 'ucuz', 'kalite'] as Kimlik[])[i] ?? 'esnaf';
      setYol(s, { kimlik: k });
      if (k === 'esnaf') for (const x of s.shops) for (const n of x.neighbors) n.relation = clamp(n.relation + 8, 0, 100);
      return [
        k === 'esnaf'
          ? `Kapın herkese açık, çayın hep demli. ${sh?.name ?? 'Dükkan'} mahallenin buluşma noktası olacak.`
          : k === 'ucuz'
            ? 'Etiketler aşağı, tempo yukarı. Bol müşteri, hızlı tezgah.'
            : 'Her ürünü kendin seçeceksin. Az ama öz, pahalı ama sağlam.',
        'good',
      ];
    },
  },
  {
    id: 'yol_buyume',
    scope: 'global',
    build: () => ({
      title: 'Yol ayrımı: Büyüme yolu',
      icon: '🧭',
      text: 'Dört aydır kepenk açıyorsun. Kasaya bakınca önünde üç yol görüyorsun. Hangisine hazırlanacaksın?',
      choices: [
        C('İkinci şubeye hazırlan', 'Açacağın bir sonraki dükkanın ekipman ve dekoru %30 ucuza gelir.'),
        C('Bu dükkanı büyüt', 'Dükkanı bir üst boyuta büyütmek %30 ucuza gelir.'),
        C('Sağlam kal, borçsuz büyü', 'Banka limitin kalıcı olarak %50 artar, kredi notun yükselir, stresin daha yavaş birikir.'),
      ],
    }),
    resolve: (s, _c, i) => {
      const b = (['sube', 'buyut', 'saglam'] as Buyume[])[i] ?? 'saglam';
      setYol(s, { buyume: b, used: false });
      if (b === 'saglam') s.company.creditScore = clamp(s.company.creditScore + 8, 0, 100);
      return [
        b === 'sube'
          ? 'Gözün başka semtlerde. Ustalarla konuştun: ikinci dükkanı açtığında tezgahı ve dekoru indirimli gelecek.'
          : b === 'buyut'
            ? 'Yandaki boşalan yer için ev sahibiyle konuştun. Dükkanı büyüttüğünde indirimli olacak.'
            : 'Acele yok. Banka bu düzenli halini sevdi; limitin arttı.',
        'good',
      ];
    },
  },
  {
    id: 'yol_ekip',
    scope: 'shop',
    prepare: (_s, sh) => (sh && sh.staff.some((x) => x.role !== 'mudur') ? { best: bestStaff(sh)!.name.split(' ')[0] } : null),
    build: (_s, c) => ({
      title: 'Yol ayrımı: Ekip mi, sen mi?',
      icon: '🧭',
      text: 'Ekibin oturmaya başladı. Dükkanı bundan sonra nasıl yöneteceksin?',
      choices: [
        C(EKIP_NAME.ben, 'Tezgahtayken dükkan %10 daha çok iş çıkarır. Stresin daha hızlı birikir.'),
        C(EKIP_NAME.ekip, 'Çalışanların morali hemen yükselir, iki kat hızlı ustalaşırlar. Maaşları %5 artar, sen daha rahat edersin.'),
        C(`${c.best} usta olsun`, `${c.best} iki kademe ustalaşır, maaşı %15 artar. Sen biraz nefes alırsın.`),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const e = (['ben', 'ekip', 'usta'] as Ekip[])[i] ?? 'ekip';
      setYol(s, { ekip: e });
      if (e === 'ekip')
        for (const x of s.shops)
          for (const st of x.staff) {
            st.morale = clamp(st.morale + 12, 0, 100);
            st.wage = Math.round(st.wage * 1.05);
          }
      if (e === 'usta') {
        const st = bestStaff(sh);
        if (st) {
          st.skill = Math.min(5, st.skill + 2);
          st.wage = Math.round(st.wage * 1.15);
          st.morale = clamp(st.morale + 15, 0, 100);
        }
      }
      return [
        e === 'ben'
          ? 'Sabah ilk sen, akşam son sen. Dükkan senin elinde, yorgunluk da.'
          : e === 'ekip'
            ? 'Ekibe güvendiğini söyledin, maaşlara küçük bir zam yaptın. Gözlerinde başka bir hevesle çalışıyorlar.'
            : `${c.best} artık dükkanın ustası. Sen yokken de işler yolunda gidecek.`,
        'good',
      ];
    },
  },
];

/** Sırası gelen yol ayrımını aç. Açtıysa true. */
export function checkPaths(s: GameState, trigger: (id: string, sh?: Shop) => boolean) {
  ensurePathStart(s);
  const y = yol(s);
  if (s.day - (y.day ?? -99) < 20) return false;
  const first = s.shops[0];
  if (!first) return false;
  const opened = (s.flags.yolStart as number) ?? 0;
  const age = s.day - opened;
  if (!y.kimlik && age >= 21) return trigger('yol_kimlik', first);
  if (y.kimlik && !y.buyume && age >= 120) return trigger('yol_buyume');
  if (y.kimlik && y.buyume && !y.ekip && age >= 210) {
    const sh = s.shops.find((x) => x.id === s.owner.shopId && x.staff.length) ?? s.shops.find((x) => x.staff.length);
    if (sh) return trigger('yol_ekip', sh);
  }
  return false;
}

/** Eski kayıt: yol ayrımları kayıt açıldığı günden saymaya başlar */
export function ensurePathStart(s: GameState) {
  if (s.flags.yolStart !== undefined) return;
  s.flags.yolStart = s.day <= 30 ? 0 : s.day - 21;
  if (s.day > 30) addLog(s, '🧭 Yeni: oyunun belli anlarında işinin yönünü belirleyen "yol ayrımı" kararları gelecek.', 'info');
}
