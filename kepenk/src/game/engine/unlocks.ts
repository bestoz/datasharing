// Dükkan sayfasındaki bölümler oyuncuyu boğmasın diye sırayla açılır.
// Bir bölüm açılınca haberlere düşer, ilk girişte kısa bir tanıtım gösterilir.
import type { GameState } from '../types';
import { B2B } from './b2b';
import { hasGoods, isServiceLine } from '../data/lines';
import { HOURS_UNLOCK_DAY } from './hours';
import { uid } from './util';

export interface TabUnlock {
  id: string;
  day: number; // en erken açılış günü
  name: string;
  text: string;
  b2b?: boolean;
  goods?: boolean; // sadece mal satan dükkanlarda
}

export const BASE_TABS = ['ozet', 'urunler', 'personel'];

export const TAB_UNLOCKS: TabUnlock[] = [
  { id: 'tedarik', day: 15, goods: true, name: 'Tedarik', text: 'Malı aldığın toptancıyı burada görürsün. Pazarlık yapabilir, daha ucuz ya da daha kaliteli birine geçebilirsin.' },
  { id: 'ayar', day: 35, name: 'İşletme Ayarları', text: 'Pazar günü açık mı kapalı mı, veresiye defteri ve stok düzeni gibi günlük kararlar burada.' },
  { id: 'mahalle', day: 55, name: 'Mahalle & Rakipler', text: 'Semtteki rakiplerini ve komşu esnafı tanı. Komşularla iyi geçinmek müşteri getirir.' },
  { id: 'gorunum', day: 80, name: 'Dükkan & Ekipman', text: 'Dekoru, tabelayı ve ekipmanı yenileyebilirsin. Bakımlı dükkan daha çok müşteri çeker.' },
  { id: 'pazarlama', day: 105, name: 'Pazarlama & Yorumlar', text: 'Kampanya yap, sosyal medya hesabı aç, müşteri yorumlarına cevap ver.' },
  { id: 'evrak', day: 135, name: 'Evrak & Denetim', text: 'Ruhsat, sigorta ve izinlerini buradan takip et. Eksik evrak denetimde cezaya döner.' },
  { id: 'toptan', day: 180, name: 'Toptan Dağıtım', text: 'Ürettiğin malı başka dükkanlara satarak ek gelir kurabilirsin.', b2b: true },
];

/** Her bölüme ilk girişte gösterilen kısa tanıtım */
export const TAB_INTRO: Record<string, { title: string; text: string }> = {
  urunler: { title: 'Ürünler ne işe yarar?', text: 'Sattığın ürün gruplarını ve fiyatlarını burada görürsün. Fiyatı artırırsan kârın artar ama müşteri azalabilir. Raf boşalırsa müşteri eli boş döner, stoklara göz kulak ol.' },
  personel: { title: 'Personel ne işe yarar?', text: 'Çalışanlarını burada yönetirsin. Kapıya gelen adaylardan birini işe alabilir ya da ilan verebilirsin. Maaşı düşük tutarsan moral düşer, iyi eleman kaçar.' },
  tedarik: { title: 'Tedarik ne işe yarar?', text: 'Malı kimden aldığını burada seçersin. Ucuz toptancı kârını artırır ama malı çabuk bozulabilir ya da geç gelebilir. İlişkin iyileştikçe pazarlıkla indirim alırsın.' },
  ayar: { title: 'İşletme ayarları ne işe yarar?', text: 'Pazar günü açık kalmak, veresiye defteri, son kullanma tarihi kontrolü gibi günlük kararları buradan verirsin. Bir süre sonra çalışma saatlerini de buradan belirleyeceksin.' },
  mahalle: { title: 'Mahalle ne işe yarar?', text: 'Komşu esnafla ilişkini ve rakiplerini burada görürsün. Komşuna bir çay ısmarlamak ufak ama işe yarar bir adım. Rakiplerin fiyatlarına bakarak kendi fiyatını ayarlayabilirsin.' },
  gorunum: { title: 'Dükkan & ekipman ne işe yarar?', text: 'Dekor, tabela ve ekipman burada. Bakımsız dükkan müşteri kaçırır, bozuk ekipman satışları düşürür. Tabelanı değiştirirsen bilinirliğin artar.' },
  pazarlama: { title: 'Pazarlama ne işe yarar?', text: 'Kampanya başlatabilir, sosyal medya hesabı açabilir, yorumlara cevap verebilirsin. Ucuz bir el ilanı bile mahallede adını duyurur.' },
  evrak: { title: 'Evrak & denetim ne işe yarar?', text: 'Ruhsat, sigorta ve izinlerin burada. Süresi dolanları yenile, yoksa denetim gelince ceza yersin.' },
  toptan: { title: 'Toptan dağıtım ne işe yarar?', text: 'Başka dükkanlara düzenli mal satarak ek gelir kurarsın. Bunun için dağıtım aracı ve yeterli üretim gerekir.' },
};

/** Bölüm tanıtımı, iş koluna göre */
export function introFor(tab: string, lineId: string) {
  if (tab === 'urunler' && isServiceLine(lineId))
    return { title: 'Hizmetler ne işe yarar?', text: 'Sunduğun hizmetleri ve fiyatlarını burada görürsün. Fiyatı artırırsan kârın artar ama müşteri azalabilir. Yeni bir hizmet eklemek yeni müşteri getirir.' };
  return TAB_INTRO[tab];
}

/** Ana sayfalar da sırayla açılır: yeni başlayan biri ilk gün şirket kurmayı düşünmez */
export const NAV_UNLOCKS: { id: string; day: number; name: string; text: string }[] = [
  { id: 'harita', day: 70, name: 'Harita', text: 'Şehirleri ve semtleri haritada görebilir, rakiplerinin nerede olduğuna bakabilirsin. İleride yeni dükkan açacağın yeri buradan seçersin.' },
  { id: 'sirket', day: 150, name: 'Şirket', text: 'Şirketleşme, marka, kendi ürünün, franchise ve yurt dışı. Esnaflıktan holdinge giden yol burada başlıyor.' },
];

export function navOpen(g: GameState, id: string) {
  const u = NAV_UNLOCKS.find((x) => x.id === id);
  if (!u) return true;
  return !!g.flags[`nav-${id}`] || g.shops.length > 1 || g.company.legalForm !== 'sahis';
}

const UNLOCK_MAP: Record<string, TabUnlock> = Object.fromEntries(TAB_UNLOCKS.map((u) => [u.id, u]));
const MIN_GAP = 15; // iki bölüm arasında en az gün
const FORCE_GAP = 35; // önceki bölüme bakılmasa da açılır

const list = (g: GameState) => (Array.isArray(g.flags.unlockedTabs) ? (g.flags.unlockedTabs as string[]) : null);

export function tabOpen(g: GameState, id: string) {
  if (BASE_TABS.includes(id)) return true;
  if (g.flags[`tab-${id}`] || g.shops.length > 1) return true;
  const l = list(g);
  if (l) return l.includes(id);
  const u = UNLOCK_MAP[id];
  return !u || g.day >= u.day; // eski kayıtlar
}

/** Yeni açılmış ve henüz bakılmamış bölüm mü? */
export function tabIsNew(g: GameState, id: string) {
  if (!UNLOCK_MAP[id] || !tabOpen(g, id) || g.flags[`seenTab-${id}`]) return false;
  const at = (g.flags[`unlockDay-${id}`] as number) ?? UNLOCK_MAP[id].day;
  return g.day - at < 40;
}

/** Sıradaki kapalı bölüm ve ne zaman açılacağı */
export function nextTab(g: GameState, lineId: string): { u: TabUnlock; inDays: number; waitFor?: string } | null {
  if (g.shops.length > 1) return null;
  const u = TAB_UNLOCKS.find((x) => !tabOpen(g, x.id) && (!x.b2b || B2B[lineId]) && (!x.goods || hasGoods(lineId)));
  if (!u) return null;
  const l = list(g) ?? [];
  const last = (g.flags.lastUnlockDay as number) ?? 0;
  const prev = l[l.length - 1];
  const prevSeen = !prev || !!g.flags[`seenTab-${prev}`];
  const inDays = Math.max(1, Math.max(u.day, last + (prevSeen ? MIN_GAP : FORCE_GAP)) - g.day);
  return { u, inDays, waitFor: prevSeen ? undefined : UNLOCK_MAP[prev]?.name };
}

export interface Notice {
  title: string;
  text: string;
  tab?: string;
  shopId?: string;
  cta?: string; // bölüme gitmeyen bilgi penceresinin düğmesi
  /** oyunu durdurmayan bilgi kartı (yeni bölüm açıldı); day: gösterildiği gün */
  soft?: boolean;
  day?: number;
}

function announce(s: GameState, title: string, text: string, tab: string): Notice {
  s.log.unshift({ id: uid(s, 'n'), day: s.day, title, text, type: 'good', shopId: s.shops[0]?.id, tab });
  if (s.log.length > 250) s.log.length = 250;
  return { title, text, tab, shopId: s.shops[0]?.id };
}

/** Her gün: sıradaki bölümün açılma zamanı geldiyse aç ve haber ver */
export function checkUnlocks(s: GameState): Notice | null {
  if (s.shops.length !== 1) return null;
  if (!list(s)) {
    s.flags.unlockedTabs = s.day <= 1 ? [] : TAB_UNLOCKS.filter((u) => s.day >= u.day).map((u) => u.id);
    for (const u of NAV_UNLOCKS) if (s.day > 1 && s.day >= u.day) s.flags[`nav-${u.id}`] = true;
    s.flags.lastUnlockDay = s.day;
  }
  const l = list(s)!;
  // ana sayfalar
  for (const u of NAV_UNLOCKS) {
    if (!s.flags[`nav-${u.id}`] && s.day >= u.day) {
      s.flags[`nav-${u.id}`] = true;
      s.log.unshift({ id: uid(s, 'n'), day: s.day, title: `Yeni sayfa açıldı: ${u.name}`, text: u.text, type: 'good' });
      return { title: `Yeni sayfa: ${u.name}`, text: `${u.text} Alttaki menüde seni bekliyor.`, cta: 'Tamam' };
    }
  }
  // çalışma saatleri
  if (!s.flags.hoursAnnounced && s.day >= HOURS_UNLOCK_DAY && tabOpen(s, 'ayar')) {
    s.flags.hoursAnnounced = true;
    return announce(s, 'Yeni: Çalışma saatleri', 'Artık dükkanın açılış ve kapanış saatini sen belirleyebilirsin. Uzun saat daha çok müşteri getirir ama yeterli çalışan ister.', 'ayar');
  }
  const nx = nextTab(s, s.shops[0].lineId);
  if (!nx || nx.inDays > 1 || s.day < nx.u.day) return null;
  const last = (s.flags.lastUnlockDay as number) ?? 0;
  const prev = l[l.length - 1];
  const prevSeen = !prev || !!s.flags[`seenTab-${prev}`];
  if (s.day - last < (prevSeen ? MIN_GAP : FORCE_GAP)) return null;
  l.push(nx.u.id);
  s.flags.lastUnlockDay = s.day;
  s.flags[`unlockDay-${nx.u.id}`] = s.day;
  return announce(s, `Yeni bölüm açıldı: ${nx.u.name}`, nx.u.text, nx.u.id);
}
