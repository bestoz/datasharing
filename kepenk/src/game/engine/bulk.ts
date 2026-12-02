// Çok dükkanlı yönetim: bir ayarı bütün dükkanlara birden uygula
import { getNb } from '../data/cities';
import type { GameState, Shop } from '../types';
import { setPrice, setShopHours, setShopSetting } from './actions';
import { FAIR_PRICE, shopMix } from './demand';
import { defaultHours, hoursUnlocked } from './hours';

type Result = { ok: boolean; msg: string };
const each = (s: GameState, fn: (sh: Shop) => void) => {
  for (const sh of s.shops) fn(sh);
  return s.shops.length;
};

/** Her dükkanın fiyatını kendi semtinin adil seviyesine çek */
export function bulkFairPrices(s: GameState): Result {
  const n = each(s, (sh) => {
    const fair = FAIR_PRICE[getNb(sh.nbId).pp];
    const mix = shopMix(s, sh).price;
    if (mix <= 0) return;
    const f = fair / mix;
    for (const [id, p] of Object.entries(sh.products)) setPrice(s, sh.id, id, p.priceMult * f);
  });
  return { ok: true, msg: `${n} dükkanın fiyatı semtine göre ayarlandı.` };
}

export function bulkPriceAdjust(s: GameState, f: number): Result {
  const n = each(s, (sh) => {
    for (const [id, p] of Object.entries(sh.products)) setPrice(s, sh.id, id, p.priceMult * f);
  });
  return { ok: true, msg: `${n} dükkanda fiyatlar %${Math.round(Math.abs(f - 1) * 100)} ${f > 1 ? 'artırıldı' : 'indirildi'}.` };
}

export function bulkSetting<K extends 'sundayOpen' | 'sktPolicy' | 'stockPolicy' | 'autoOrder'>(s: GameState, key: K, value: Shop[K]): Result {
  const n = each(s, (sh) => void setShopSetting(s, sh.id, key, value));
  return { ok: true, msg: `${n} dükkana uygulandı.` };
}

export function bulkDefaultHours(s: GameState): Result {
  if (!hoursUnlocked(s)) return { ok: false, msg: 'Çalışma saatleri henüz açılmadı.' };
  const n = each(s, (sh) => {
    const [o, c] = defaultHours(sh.lineId);
    setShopHours(s, sh.id, o, c);
  });
  return { ok: true, msg: `${n} dükkan iş kolunun alışılmış saatlerine döndü.` };
}

/** Bütün dükkanlarda ortak değer: hepsi aynıysa değeri, değilse undefined */
export function common<K extends keyof Shop>(s: GameState, key: K): Shop[K] | undefined {
  const v = s.shops[0]?.[key];
  return s.shops.every((sh) => sh[key] === v) ? v : undefined;
}
