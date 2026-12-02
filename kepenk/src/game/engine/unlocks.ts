// Dükkan sayfasındaki bölümler oyuncuyu boğmasın diye zamanla açılır
import type { GameState } from '../types';
import { B2B } from './b2b';
import { addLog } from './util';
import { HOURS_UNLOCK_DAY } from './hours';

export interface TabUnlock {
  id: string;
  day: number;
  name: string;
  text: string;
  b2b?: boolean;
  feature?: boolean;
}

export const BASE_TABS = ['ozet', 'urunler', 'personel'];

export const TAB_UNLOCKS: TabUnlock[] = [
  { id: 'tedarik', day: 4, name: 'Tedarik', text: 'Malı aldığın toptancıyı burada görürsün. Pazarlık yapabilir, daha ucuz ya da daha kaliteli birine geçebilirsin.' },
  { id: 'ayar', day: 8, name: 'İşletme Ayarları', text: 'Pazar günü açık mı kapalı mı, veresiye defteri ve stok düzeni gibi günlük kararlar burada.' },
  { id: 'mahalle', day: 12, name: 'Mahalle & Rakipler', text: 'Semtteki rakiplerini ve komşu esnafı tanı. Komşularla iyi geçinmek müşteri getirir.' },
  { id: 'gorunum', day: 18, name: 'Dükkan & Ekipman', text: 'Dekoru, tabelayı ve ekipmanı yenileyebilirsin. Bakımlı dükkan daha çok müşteri çeker.' },
  { id: 'pazarlama', day: 25, name: 'Pazarlama & Yorumlar', text: 'Kampanya yap, sosyal medya hesabı aç, müşteri yorumlarına cevap ver.' },
  { id: 'evrak', day: 35, name: 'Evrak & Denetim', text: 'Ruhsat, sigorta ve izinlerini buradan takip et. Eksik evrak denetimde cezaya döner.' },
  { id: 'toptan', day: 50, name: 'Toptan Dağıtım', text: 'Ürettiğin malı başka dükkanlara satarak ek gelir kurabilirsin.', b2b: true },
];

const UNLOCK_MAP: Record<string, TabUnlock> = Object.fromEntries(TAB_UNLOCKS.map((u) => [u.id, u]));

export function tabOpen(g: GameState, id: string) {
  if (BASE_TABS.includes(id)) return true;
  if (g.flags[`tab-${id}`] || g.shops.length > 1) return true;
  const u = UNLOCK_MAP[id];
  return !u || g.day >= u.day;
}

/** Yakın zamanda açılmış ve henüz bakılmamış bölüm mü? */
export function tabIsNew(g: GameState, id: string) {
  const u = UNLOCK_MAP[id];
  return !!u && tabOpen(g, id) && !g.flags[`seenTab-${id}`] && g.day - u.day < 30;
}

/** Sıradaki kapalı bölüm */
export function nextTab(g: GameState, lineId: string) {
  if (g.shops.length > 1) return null;
  return TAB_UNLOCKS.find((u) => !tabOpen(g, u.id) && (!u.b2b || B2B[lineId])) ?? null;
}

/** Bugün açılan bölümü haber olarak düş, açılanı döndür */
export function checkUnlocks(s: GameState): TabUnlock | null {
  if (s.shops.length !== 1) return null;
  if (s.day === HOURS_UNLOCK_DAY) {
    const u: TabUnlock = { id: 'ayar', day: HOURS_UNLOCK_DAY, feature: true, name: 'Çalışma saatleri', text: 'Artık dükkanın açılış ve kapanış saatlerini sen belirleyebilirsin. Uzun saat daha çok müşteri getirir ama yeterli çalışan ister.' };
    addLog(s, `Yeni: ${u.name}. ${u.text}`, 'good', s.shops[0].id);
    return u;
  }
  const u = TAB_UNLOCKS.find((x) => x.day === s.day);
  if (!u || s.flags[`tab-${u.id}`]) return null;
  if (u.b2b && !B2B[s.shops[0].lineId]) return null;
  addLog(s, `Yeni bölüm açıldı: ${u.name}. ${u.text}`, 'good', s.shops[0].id);
  return u;
}
