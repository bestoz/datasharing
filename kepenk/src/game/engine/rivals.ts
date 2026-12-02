// Rakip esnafın yüzü: sahibi, kişiliği ve seninle arası
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import type { Competitor, GameState, Shop } from '../types';
import { chance, clamp, pick } from './util';

export const PERSONA: Record<NonNullable<Competitor['persona']>, { name: string; desc: string }> = {
  agresif: { name: 'Fiyat kırıcı', desc: 'Müşteriyi fiyatla çeker, rakibini ezmek ister.' },
  kurnaz: { name: 'Kurnaz', desc: 'Güler yüzlü ama arkandan iş çevirir.' },
  centilmen: { name: 'Centilmen', desc: 'Rekabeti sever ama esnaf ahlakından şaşmaz.' },
  yorgun: { name: 'Yorgun usta', desc: 'Yıllardır bu işte, artık bırakmayı düşünüyor.' },
  kurumsal: { name: 'Zincir şube', desc: 'Merkezden yönetilir, fiyatları kampanyalarla oynar.' },
};

/** Eski kayıtlar ve yeni rakipler için sahip ve kişilik ata */
export function ensureRival(c: Competitor) {
  if (c.persona) return;
  if (c.isChain) {
    c.persona = 'kurumsal';
    c.owner = `Şube müdürü ${pick(MALE_NAMES.concat(FEMALE_NAMES))}`;
  } else {
    const female = chance(0.3);
    const first = pick(female ? FEMALE_NAMES : MALE_NAMES);
    c.owner = `${first} ${female ? pick(['Hanım', 'Abla']) : pick(['Usta', 'Bey', 'Abi'])}`;
    c.persona = c.health < 50 && chance(0.5) ? 'yorgun' : pick(['agresif', 'kurnaz', 'centilmen', 'centilmen', 'yorgun'] as const);
  }
  c.rel = 50;
}

/** Bu dükkanın rakipleri arasında kişiliği uyan biri */
export function rivalFor(s: GameState, sh: Shop, personas: Competitor['persona'][], filter?: (c: Competitor) => boolean) {
  const list = s.competitors.filter((c) => c.nbId === sh.nbId && c.lineId === sh.lineId && c.health > 0 && personas.includes(c.persona) && (!filter || filter(c)));
  // anlaşmalı rakip sadece dostça olaylarda çıkar
  const hostile = personas.length && personas.every((p) => p === 'agresif' || p === 'kurnaz');
  if (hostile) return pick(list.filter((c) => !(c.pactUntil && c.pactUntil > s.day))) ?? undefined;
  return list.length ? pick(list) : undefined;
}

export const relChange = (c: Competitor, d: number) => (c.rel = clamp((c.rel ?? 50) + d, 0, 100));

/** Günlük: fiyat kırma süresi biten rakip fiyatını toparlar */
export function rivalsDaily(s: GameState) {
  for (const c of s.competitors) {
    ensureRival(c);
    if (c.cutUntil && c.cutUntil <= s.day) {
      c.priceLevel = clamp(c.priceLevel + 0.08, 0.8, 1.35);
      c.cutUntil = 0;
    }
  }
}
