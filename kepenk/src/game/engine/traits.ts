// Semt karakterleri: her oyunda her semte rastgele 2-3 özellik düşer.
// Müşteri akışını değiştirir ve semte özel olaylar getirir. Böylece hiçbir oyun ve hiçbir semt aynı değil.
import { getNb } from '../data/cities';
import type { GameState, Shop } from '../types';
import type { DayCtx } from './economy';
import { shopHours } from './hours';
import { addLog, rand } from './util';

export interface NbTrait {
  id: string;
  name: string;
  desc: string;
  factor: (lineId: string, ctx: DayCtx, shop: Shop) => number;
}

const pick = (m: Record<string, number>, lineId: string, d = 1) => m[lineId] ?? d;
const summer = (ctx: DayCtx) => ctx.month >= 5 && ctx.month <= 7;

export const NB_TRAITS: NbTrait[] = [
  {
    id: 'pazar',
    name: 'Salı pazarı',
    desc: 'Salı günleri sokakta semt pazarı kuruluyor. Manav ve kasap o gün zorlanır, bakkal, fırın ve çay ocakları kalabalıktan pay alır.',
    factor: (l, c) => (c.weekday === 2 ? pick({ manav: 0.65, kasap: 0.85, balikci: 0.75, bakkal: 1.15, firin: 1.15, kahve: 1.2, cigkofte: 1.1, doner: 1.15, pide: 1.1 }, l) : 1),
  },
  {
    id: 'okul',
    name: 'Okulun dibinde',
    desc: 'Köşede bir ortaokul var. Hafta içi öğrenci ve veli eksik olmaz, yaz tatilinde sokak sessizleşir.',
    factor: (l, c) => {
      const m = { kirtasiye: 1.45, waffle: 1.2, firin: 1.15, bakkal: 1.1, doner: 1.1, cigkofte: 1.15, kuruyemis: 1.1, kuafor: 1.05 };
      if (summer(c)) return pick({ kirtasiye: 0.6, waffle: 0.9 }, l);
      return c.weekend ? 1 : pick(m, l);
    },
  },
  {
    id: 'cami',
    name: 'Cuma cemaati',
    desc: 'Hemen yanda büyük bir cami var. Cuma namazı çıkışı sokak dolup taşar.',
    factor: (l, c) => (c.weekday === 5 ? pick({ firin: 1.3, baklava: 1.45, pide: 1.25, kahve: 1.2, kuruyemis: 1.25, cicekci: 1.1, lokanta: 1.2, doner: 1.15, bakkal: 1.1 }, l) : 1),
  },
  {
    id: 'sanayi',
    name: 'Sanayi sitesi',
    desc: 'Arka sokaklar oto sanayi. Hafta içi öğle arası ustalar akın eder, hafta sonu ortalık ölü.',
    factor: (l, c) => {
      const lunch = { lokanta: 1.3, doner: 1.25, pide: 1.25, kahve: 1.15, cigkofte: 1.2, bakkal: 1.1, nalbur: 1.3, oto: 1.2 };
      return c.weekend ? pick({ lokanta: 0.75, doner: 0.8, pide: 0.85, nalbur: 0.8 }, l) : pick(lunch, l);
    },
  },
  {
    id: 'stadyum',
    name: 'Stada yakın',
    desc: 'Stadyum iki sokak ötede. Maç günleri taraftar akını olur, ama gerginlik de eksik olmaz.',
    factor: (l, c) => (c.weekday === 0 || c.weekday === 6 ? pick({ doner: 1.3, kahve: 1.25, bakkal: 1.2, cigkofte: 1.25, pide: 1.15, kuruyemis: 1.2, butik: 0.85, cicekci: 0.85 }, l) : 1),
  },
  {
    id: 'hastane',
    name: 'Hastane yakını',
    desc: 'Karşıda bir devlet hastanesi var. Hasta yakınları ve refakatçiler her gün yoldan geçer.',
    factor: (l) => pick({ cicekci: 1.35, lokanta: 1.12, kuruyemis: 1.1, telefon: 1.12, bakkal: 1.08, firin: 1.08, kahve: 1.05 }, l),
  },
  {
    id: 'yurt',
    name: 'Öğrenci yurdu',
    desc: 'Sokakta büyük bir üniversite yurdu var. Okul açıkken öğrenciler gelir, yazın sokak boşalır.',
    factor: (l, c) => {
      if (summer(c)) return pick({ kahve: 0.75, waffle: 0.75, kirtasiye: 0.7, telefon: 0.85, cigkofte: 0.8, emlak: 0.9 }, l);
      return pick({ kahve: 1.25, waffle: 1.3, kirtasiye: 1.3, telefon: 1.2, cigkofte: 1.25, doner: 1.15, emlak: 1.2, kuafor: 1.1 }, l);
    },
  },
  {
    id: 'gece',
    name: 'Gece hayatı',
    desc: 'Etrafta mekanlar var, sokak gece yarısına kadar canlı. Geç saate kadar açık kalanlar kazanır.',
    factor: (l, c, sh) => (shopHours(sh).close >= 23 ? pick({ bakkal: 1.15, kahve: 1.2, doner: 1.2, cigkofte: 1.2, waffle: 1.25, pide: 1.1, kuruyemis: 1.15 }, l) : 1),
  },
  {
    id: 'turist',
    name: 'Turist yolu',
    desc: 'Tarihi bir yapıya giden yolun üstündesin. Yazın turist kafileleri uğrar.',
    factor: (l, c) => (summer(c) ? pick({ kahve: 1.25, baklava: 1.3, kuruyemis: 1.3, butik: 1.2, cicekci: 1.1, waffle: 1.2, doner: 1.15 }, l, 1.05) : 1),
  },
  {
    id: 'site',
    name: 'Yeni siteler',
    desc: 'Yakına kapalı siteler yapıldı. Aileler ve evcil hayvan sahipleri çoğaldı.',
    factor: (l) => pick({ petshop: 1.3, kuafor: 1.15, kuru: 1.2, manav: 1.1, emlak: 1.2, cicekci: 1.1, firin: 1.05 }, l),
  },
  {
    id: 'emekli',
    name: 'Emekli sokağı',
    desc: 'Sakin, yaşlı nüfuslu bir sokak. Sabahları sohbet eden emekliler, sadık ama fiyata dikkat eden müşteriler.',
    factor: (l) => pick({ ayakkabi: 1.25, kasap: 1.1, manav: 1.1, kahve: 1.15, firin: 1.08, waffle: 0.8, telefon: 0.85, butik: 0.85 }, l),
  },
  {
    id: 'durak',
    name: 'Durak önü',
    desc: 'Dükkanın tam önünde otobüs durağı var. Bütün gün yaya trafiği.',
    factor: (l) => pick({ firin: 1.15, bakkal: 1.12, kuruyemis: 1.12, telefon: 1.1, cigkofte: 1.1 }, l, 1.06),
  },
  {
    id: 'insaat',
    name: 'Dönüşüm şantiyesi',
    desc: 'Karşıdaki binalar yıkılıp yeniden yapılıyor. İnşaat işçileri müşteri olur ama toz ve gürültü bazılarını kaçırır.',
    factor: (l, c) => (c.weekday === 0 ? 1 : pick({ lokanta: 1.2, doner: 1.2, pide: 1.15, bakkal: 1.12, nalbur: 1.3, firin: 1.08, butik: 0.85, cicekci: 0.85, kahve: 0.95 }, l)),
  },
];

const MAP: Record<string, NbTrait> = Object.fromEntries(NB_TRAITS.map((t) => [t.id, t]));

export const traitsOf = (s: GameState, nbId: string): NbTrait[] => ((s.flags[`tr-${nbId}`] as string[] | undefined) ?? []).map((id) => MAP[id]).filter(Boolean);
export const hasTrait = (s: GameState, nbId: string, id: string) => ((s.flags[`tr-${nbId}`] as string[] | undefined) ?? []).includes(id);

/** Semte ilk kez dükkan açılınca karakterini belirle ve haber ver */
export function ensureTraits(s: GameState, nbId: string, announce = true) {
  if (s.flags[`tr-${nbId}`]) return;
  const pool = [...NB_TRAITS];
  const n = rand() < 0.3 ? 3 : 2;
  const ids: string[] = [];
  while (ids.length < n && pool.length) {
    const i = Math.floor(rand() * pool.length);
    ids.push(pool.splice(i, 1)[0].id);
  }
  s.flags[`tr-${nbId}`] = ids;
  if (announce) {
    const nb = getNb(nbId);
    const shop = s.shops.find((x) => x.nbId === nbId);
    const names = ids.map((id) => MAP[id].name).join(', ');
    addLog(s, `${nb.name} semtinin karakteri: ${names}. ${MAP[ids[0]].desc}`, 'news', shop?.id);
  }
}

/** Bugünkü semt etkisi (dükkanın iş koluna göre) */
export function traitFactor(s: GameState, shop: Shop, ctx: DayCtx) {
  let f = 1;
  for (const t of traitsOf(s, shop.nbId)) f *= t.factor(shop.lineId, ctx, shop);
  return f;
}

/** Her oyunda olayların sıklığı biraz farklı olsun: aynı olaylar her oyunda aynı sıklıkta gelmesin */
export function eventMix(s: GameState, id: string) {
  let seed = (s.flags.mixSeed as number) ?? 0;
  if (!seed) return 1;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const x = ((seed ^ (seed >>> 15)) % 1000) / 1000;
  return 0.35 + x * 1.3;
}
