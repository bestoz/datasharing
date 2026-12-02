// Mahallenin tanıdık yüzleri: her semtte tekrar tekrar karşına çıkan beş kişi
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import type { GameState } from '../types';
import { chance, clamp, pick } from './util';

export type CastRole = 'muhtar' | 'ogretmen' | 'teyze' | 'delikanli' | 'kapici';

export interface CastMember {
  role: CastRole;
  name: string;
  rel: number; // 0-100
}

export const CAST_INFO: Record<CastRole, { title: string; desc: string }> = {
  muhtar: { title: 'Muhtar', desc: 'Mahallede her şeyden haberi olur, belediyeyle arası iyidir.' },
  ogretmen: { title: 'Emekli öğretmen', desc: 'Mahallenin büyüğü, çocukları ve gençleri iyi tanır.' },
  teyze: { title: 'Dedikoducu komşu', desc: 'Ne söylerse bütün mahalle duyar. İyi de anlatır, kötü de.' },
  delikanli: { title: 'Mahallenin delikanlısı', desc: 'Eli ayağı tutan, yardımsever ama başı dertten kurtulmayan genç.' },
  kapici: { title: 'Apartman görevlisi', desc: 'Bütün apartmanın alışverişini toplar, kimin neye ihtiyacı var bilir.' },
};

export function ensureCast(s: GameState, nbId: string) {
  if (s.flags[`cast-${nbId}`]) return;
  const female = chance(0.4);
  const cast: CastMember[] = [
    { role: 'muhtar', name: `${pick(female ? FEMALE_NAMES : MALE_NAMES)} ${female ? 'Hanım' : 'Bey'}`, rel: 50 },
    { role: 'ogretmen', name: chance(0.6) ? `${pick(FEMALE_NAMES)} Öğretmen` : `${pick(MALE_NAMES)} Hoca`, rel: 50 },
    { role: 'teyze', name: `${pick(FEMALE_NAMES)} Teyze`, rel: 50 },
    { role: 'delikanli', name: pick(MALE_NAMES), rel: 50 },
    { role: 'kapici', name: `${pick(MALE_NAMES)} Efendi`, rel: 50 },
  ];
  s.flags[`cast-${nbId}`] = cast;
}

export const castOf = (s: GameState, nbId: string): CastMember[] => (s.flags[`cast-${nbId}`] as CastMember[] | undefined) ?? [];
export const castMember = (s: GameState, nbId: string, role: CastRole) => castOf(s, nbId).find((c) => c.role === role);
export const castRel = (m: CastMember | undefined, d: number) => m && (m.rel = clamp(m.rel + d, 0, 100));
export const relWord = (r: number) => (r >= 75 ? 'çok iyi' : r >= 58 ? 'iyi' : r >= 40 ? 'idare eder' : 'soğuk');

/** Günlük: borç alan delikanlı sözünü tutar */
export function castDaily(s: GameState, earnFn: (amount: number) => void, log: (text: string, shopId: string) => void) {
  for (const sh of s.shops) {
    const due = s.flags[`payback-${sh.id}`] as number | undefined;
    if (due && due <= s.day) {
      s.flags[`payback-${sh.id}`] = 0;
      const m = castMember(s, sh.nbId, 'delikanli');
      earnFn(5500 * s.econ.priceIndex);
      if (m) m.rel = clamp(m.rel + 8, 0, 100);
      log(`${m?.name ?? 'Delikanlı'} borcunu fazlasıyla getirdi, yanında bir kutu da lokum vardı.`, sh.id);
    }
  }
}
