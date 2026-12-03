// Ay kapanınca: kâr neden değişti? En büyük üç neden ve tek bir öneri.
import type { GameState, MonthReport } from '../types';
import { rivalsOf } from './demand';
import { fmtTL } from './util';
import { tabOpen } from './unlocks';

export interface MonthSnap {
  day: number;
  cust: number;
  staff: number;
  wageHead: number;
  rent: number;
  rivals: number;
  phase: string;
  closed: number;
}

export interface WhyItem {
  label: string;
  /** kâra etkisi: eksi = kârı düşürdü */
  amount: number;
  note?: string;
}

export interface MonthWhy {
  label: string;
  profitDelta: number;
  items: WhyItem[];
  sentence: string;
  advice?: { text: string; tab?: string; shopId?: string };
}

const PHASE_RANK: Record<string, number> = { buyume: 0, normal: 1, durgunluk: 2, kriz: 3 };
const PHASE_NAME: Record<string, string> = { buyume: 'canlı', normal: 'normal', durgunluk: 'durgun', kriz: 'krizde' };

/** Bu ayın durum fotoğrafı (dükkanların ay verisi sıfırlandıktan sonra lastMonth'tan okunur) */
export function snapMonth(s: GameState, fromDay: number): MonthSnap {
  const staff = s.shops.reduce((a, sh) => a + sh.staff.length, 0);
  const wages = s.shops.reduce((a, sh) => a + sh.staff.reduce((b, st) => b + st.wage, 0), 0);
  let closed = 0;
  for (const sh of s.shops) closed += sh.stats.filter((x) => x.day > fromDay && x.potential === 0).length;
  return {
    day: s.day,
    cust: s.shops.reduce((a, sh) => a + sh.lastMonth.customers, 0),
    staff,
    wageHead: staff ? wages / staff / s.econ.priceIndex : 0,
    rent: s.shops.reduce((a, sh) => a + sh.rent, 0) / s.econ.priceIndex,
    rivals: s.shops.reduce((a, sh) => a + rivalsOf(s, sh).length, 0),
    phase: s.econ.phase,
    closed,
  };
}

const k = (v: number) => fmtTL(Math.abs(v));

export function explainMonth(s: GameState, cur: MonthReport, prev: MonthReport, now: MonthSnap, before: MonthSnap | undefined): MonthWhy | null {
  const dp = cur.profit - prev.profit;
  if (Math.abs(dp) < Math.max(Math.abs(prev.profit) * 0.1, 15000 * s.econ.priceIndex)) return null;
  const items: WhyItem[] = [];
  const gross = (m: MonthReport) => m.revenue - m.cogs - m.waste;
  // satış
  const dg = gross(cur) - gross(prev);
  {
    const notes: string[] = [];
    if (before && before.cust > 0) {
      const pct = Math.round(((now.cust - before.cust) / before.cust) * 100);
      if (Math.abs(pct) >= 3 && Math.sign(pct) === Math.sign(dg)) notes.push(`müşteri ${pct > 0 ? '+' : '−'}%${Math.abs(pct)}`);
    }
    // her not satışın değiştiği yönü açıklamalı: satış artmışken "kapalı kaldın" yazmak çelişkili okunur
    if (before && now.rivals > before.rivals && dg < 0) {
      const fresh = s.competitors.filter((c) => c.openedDay > before.day - 1 && s.shops.some((sh) => sh.nbId === c.nbId && sh.lineId === c.lineId));
      notes.push(fresh.length ? `yakınına ${fresh[0].name} açıldı` : 'yeni rakip açıldı');
    } else if (before && now.rivals < before.rivals && dg > 0) notes.push('bir rakip kapandı');
    // ekonomi notu sadece satışla aynı yönde değiştiyse
    if (before && Math.sign(PHASE_RANK[before.phase] - PHASE_RANK[now.phase]) === Math.sign(dg) && PHASE_RANK[now.phase] !== PHASE_RANK[before.phase]) notes.push(`ekonomi ${PHASE_NAME[now.phase]}`);
    const many = s.shops.length > 1;
    if (before && now.closed - before.closed >= 3 && dg < 0) notes.push(many ? `dükkanlar toplam ${now.closed} gün kapalı kaldı` : `${now.closed} gün kapalı kaldın`);
    else if (before && before.closed - now.closed >= 3 && dg > 0) notes.push(many ? `geçen ay dükkanlar toplam ${before.closed} gün kapalıydı` : `geçen ay ${before.closed} gün kapalıydın`);
    if (cur.waste - prev.waste > Math.abs(dg) * 0.4 && cur.waste > prev.waste && dg < 0) notes.push('fire arttı');
    items.push({ label: 'Satış', amount: dg, note: notes.join(', ') || undefined });
  }
  // giderler
  // up: not giderin arttığını mı (kâra etkisi eksi) azaldığını mı (artı) anlatıyor; ters yöndeyse yazılmaz
  const cost = (label: string, key: keyof MonthReport, note?: string, up = true) => {
    const d = -((cur[key] as number) - (prev[key] as number));
    items.push({ label, amount: d, note: note && (up ? d < 0 : d > 0) ? note : undefined });
  };
  let wageNote: string | undefined;
  let wageUp = true;
  if (before) {
    const dn = now.staff - before.staff;
    if (dn > 0) wageNote = `${dn} yeni eleman`;
    else if (dn < 0) (wageNote = `${-dn} kişi ayrıldı`), (wageUp = false);
    else if (now.wageHead > before.wageHead * 1.04) wageNote = 'zamlar';
  }
  cost('Maaşlar', 'wages', wageNote, wageUp);
  cost('Kira', 'rent', before && now.rent > before.rent * 1.02 ? 'kira zammı' : undefined);
  cost('Faturalar', 'utilities');
  cost('Tamir', 'repairs');
  cost('Ceza', 'fines');
  cost('Reklam', 'marketing');
  cost('Hırsızlık', 'theft');
  cost('Faiz', 'interest');
  cost('Olaylar ve abonelikler', 'other');
  items.push({ label: 'Diğer gelir', amount: cur.income - prev.income });
  cost('Vergi', 'tax');
  // kârın yönündeki en büyük üç neden (vergi sonuçtur, neden değil)
  const dir = Math.sign(dp);
  const top = items
    .filter((x) => x.label !== 'Vergi' && Math.sign(x.amount) === dir && Math.abs(x.amount) >= Math.abs(dp) * 0.12)
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
    .slice(0, 3);
  if (!top.length) return null;
  // gelir kalemleri işaretle, gider kalemleri "arttı/azaldı" ile: yanındaki çubuklar kâra etkiyi gösterdiği için
  // "reklam −66 bin" yazıp çubukta +66 bin göstermek çelişkili okunuyordu
  const part = (x: WhyItem) => {
    const note = x.note ? ` (${x.note})` : '';
    if (x.label === 'Satış' || x.label === 'Diğer gelir') return `${x.label.toLowerCase()} ${x.amount > 0 ? '+' : '−'}${k(x.amount)}${note}`;
    return `${x.label.toLowerCase()} ${k(x.amount)} ${x.amount > 0 ? 'azaldı' : 'arttı'}${note}`;
  };
  const sentence = `${dp < 0 ? 'Kâr' : 'Kâr'} geçen aya göre ${k(dp)} ${dp < 0 ? 'düştü' : 'arttı'}. ${dp < 0 ? 'Neden' : 'Sebep'}: ${top.map(part).join(', ')}.`;
  // öneri: kâr düştüyse en büyük nedene göre
  let advice: MonthWhy['advice'];
  if (dp < 0) {
    // en çok düşen dükkan
    const worst = [...s.shops].sort((a, b) => a.lastMonth.profit - b.lastMonth.profit)[0];
    const sid = worst?.id;
    const main = top[0];
    if (main.label === 'Maaşlar') {
      const cust = worst ? worst.lastMonth.customers / 30 : 0;
      advice = { text: cust > 0 ? 'Ekip müşteriye göre kalabalık mı, bir bak.' : 'Maaş yükünü gözden geçir.', tab: 'personel', shopId: sid };
    } else if (main.label === 'Satış') {
      if (main.note?.includes('açıldı')) advice = { text: 'Rakibine yakından bak, fiyatını ve kampanyanı ona göre ayarla.', tab: 'mahalle', shopId: sid };
      else if (main.note?.includes('ekonomi')) advice = { text: 'Ekonomi zayıf: fiyatlar müşteriye ağır gelebilir.', tab: 'urunler', shopId: sid };
      else if (main.note?.includes('fire')) advice = { text: 'Fire arttı: stoğu biraz azaltmayı dene.', tab: 'ayar', shopId: sid };
      else if (main.note?.includes('kapalı')) advice = undefined;
      else advice = { text: 'Müşteri azaldı: kısa bir kampanya iyi gelebilir.', tab: 'pazarlama', shopId: sid };
    } else if (main.label === 'Hırsızlık') advice = { text: 'Kasada kaçak ya da raftan hırsızlık olabilir: kamera ya da POS işe yarar.', tab: 'gorunum', shopId: sid };
    else if (main.label === 'Ceza') advice = { text: 'Ceza yedin: evraklarını gözden geçir.', tab: 'evrak', shopId: sid };
    else if (main.label === 'Kira') advice = { text: 'Kira ağırlaştıysa daha uygun bir semte taşınmayı düşünebilirsin.', tab: 'ayar', shopId: sid };
  }
  // henüz açılmamış bölüme yönlendirme
  if (advice?.tab && !tabOpen(s, advice.tab)) advice = { text: advice.text };
  return { label: cur.label, profitDelta: dp, items: items.filter((x) => Math.abs(x.amount) >= 1000), sentence, advice };
}
