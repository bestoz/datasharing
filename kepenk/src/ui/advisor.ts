// Danışman: oyuncuya sade dille öneriler
import type { GameState } from '../game/types';
import { getLine } from '../game/data/lines';
import { getNb } from '../game/data/cities';
import { activeCategories, capacity, FAIR_PRICE, shopMix, upgradeFits } from '../game/engine/demand';
import { canUpgradeTier, tierUpgradeCost } from '../game/engine/actions';
import { openingCost } from '../game/engine/init';
import { complianceFor, isCompliant } from '../game/engine/compliance';
import { fmtTL, ek } from '../game/engine/util';
import type { Tab } from '../store';

export interface Tip {
  tone: 'bad' | 'warn' | 'good' | 'info';
  text: string;
  btn: string;
  tab: Tab;
  shopId?: string;
  shopTab?: string;
  prio: number;
  /** Düğme bu karar penceresini açar (koşul hâlâ geçerliyse) */
  decision?: string;
}

export function adviceFor(g: GameState): Tip[] {
  const tips: Tip[] = [];
  const last = g.monthly[g.monthly.length - 1];
  if (g.cash < 0) tips.push({ prio: 100, tone: 'bad', text: 'Kasan eksiye düştü. Harcamaları kıs ya da küçük bir kredi çek.', btn: 'Finansa git', tab: 'finans' });
  else if (last && last.profit < 0 && g.cash / -last.profit < 3) tips.push({ prio: 90, tone: 'bad', text: `Geçen ay zarar ettin. Bu gidişle kasan ~${Math.max(1, Math.floor(g.cash / -last.profit))} ay yeter.`, btn: 'Nereye gidiyor?', tab: 'finans' });
  if (!g.shops.length) tips.push({ prio: 110, tone: 'warn', text: `Hiç dükkanın kalmadı. Kasandaki ${fmtTL(g.cash)} ile yeni bir dükkan açabilirsin.`, btn: 'Dükkan aç', tab: 'dukkanlar' });
  if (g.owner.stress > 75 && g.owner.awayUntil <= g.day) tips.push({ prio: 85, tone: 'bad', text: `Stresin çok yüksek (${Math.round(g.owner.stress)}), hastalanabilirsin.`, btn: 'Dinlen', tab: 'ayarlar', decision: 'dn_stres' });
  for (const sh of g.shops) {
    const st = sh.stats.slice(-7);
    const cust = st.reduce((a, x) => a + x.customers, 0) / Math.max(1, st.length);
    const turned = st.reduce((a, x) => a + x.turned, 0) / Math.max(1, st.length);
    const soon = (id: string) => sh.orders.some((o) => o.arriveDay <= g.day + 1 && (o.items[id]?.qty ?? 0) > 0);
    const empty = activeCategories(g, sh).filter((c) => !c.service && sh.products[c.id].avgSales > 1 && sh.products[c.id].stock < sh.products[c.id].avgSales * 0.3 && !soon(c.id));
    if (!sh.staff.length && g.owner.shopId !== sh.id) tips.push({ prio: 95, tone: 'bad', text: `${ek(sh.name, 'de')} kimse yok, dükkan açılamıyor.`, btn: 'Personel', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel' });
    if (empty.length) tips.push({ prio: 80, tone: 'warn', text: `${ek(sh.name, 'de')} ${empty.map((c) => c.name.toLowerCase()).slice(0, 2).join(' ve ')} rafı boşalıyor.`, btn: 'Sipariş ver', tab: 'dukkanlar', shopId: sh.id, shopTab: 'tedarik', decision: 'dn_stok' });
    if (cust > 5 && turned > cust * 0.15) tips.push({ prio: 70, tone: 'warn', text: `${ek(sh.name, 'de')} sıra uzuyor, günde ~${Math.round(turned)} kişi beklemeden gidiyor.`, btn: 'Çöz', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel', decision: 'dn_kuyruk' });
    if (sh.equipment.broken) tips.push({ prio: 75, tone: 'warn', text: `${ek(sh.name, 'de')} ${getLine(sh.lineId).equipment.toLowerCase()} bozuk, satışlar düşüyor.`, btn: 'Tamir et', tab: 'dukkanlar', shopId: sh.id, shopTab: 'gorunum', decision: 'dn_ariza' });
    const nb = getNb(sh.nbId);
    const mix = shopMix(g, sh);
    if (mix.price > FAIR_PRICE[nb.pp] + 0.15) tips.push({ prio: 60, tone: 'warn', text: `${sh.name}, ${nb.name} için pahalı kalıyor.`, btn: 'Fiyatlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'urunler', decision: 'dn_pahali' });
    else if (mix.price < 0.97 && sh.reputation > 60 && cust > capacity(g, sh) * 0.8) tips.push({ prio: 40, tone: 'info', text: `${sh.name} dolu ve seviliyor. Fiyatları biraz artırabilirsin.`, btn: 'Fiyatlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'urunler', decision: 'dn_ucuz' });
    if (sh.staff.some((x) => x.morale < 35)) tips.push({ prio: 55, tone: 'warn', text: `${ek(sh.name, 'de')} morali bozuk bir çalışanın var, istifa edebilir.`, btn: 'İlgilen', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel', decision: 'dn_moral' });
    if (sh.expiredRisk > 25) tips.push({ prio: 58, tone: 'warn', text: `${ek(sh.name, 'de')} rafta tarihi geçmiş ürün birikiyor.`, btn: 'Düzelt', tab: 'dukkanlar', shopId: sh.id, shopTab: 'ayar', decision: 'dn_skt' });
    if (sh.decor.condition < 45) tips.push({ prio: 45, tone: 'info', text: `${sh.name} bakımsız görünüyor.`, btn: 'Bakım', tab: 'dukkanlar', shopId: sh.id, shopTab: 'gorunum', decision: 'dn_bakim' });
    // sıra zaten taşıyorsa reklam önermek ters: önce yetişmek lazım
    if (g.day - sh.openedDay > 30 && sh.awareness < 35 && turned <= cust * 0.1) tips.push({ prio: 50, tone: 'info', text: `${ek(sh.name, 'i')} mahallede pek bilen yok.`, btn: 'Tanıt', tab: 'dukkanlar', shopId: sh.id, shopTab: 'pazarlama', decision: 'dn_tanin' });
    if (sh.reviewCount >= 5 && sh.rating < 3.5) tips.push({ prio: 48, tone: 'info', text: `${ek(sh.name, 'in')} puanı düşük (${sh.rating.toFixed(1)}). Kötü yorumlara cevap ver.`, btn: 'Yorumlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'pazarlama' });
    if (sh.staff.some((x) => !x.insured)) tips.push({ prio: 35, tone: 'info', text: `${ek(sh.name, 'de')} sigortasız çalışan var, denetimde ceza ağır.`, btn: 'Personel', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel' });
    if (complianceFor(g, sh).some((c) => !isCompliant(g, sh, c.id))) tips.push({ prio: 30, tone: 'info', text: `${ek(sh.name, 'in')} bazı evrakları eksik.`, btn: 'Evrak', tab: 'dukkanlar', shopId: sh.id, shopTab: 'evrak' });
    if (canUpgradeTier(g, sh).ok && upgradeFits(sh.lineId, sh.tier, sh.nbId) && g.cash > tierUpgradeCost(g, sh) * 1.3) tips.push({ prio: 42, tone: 'good', text: `${ek(sh.name, 'i')} büyütecek kadar paran var.`, btn: 'Büyüt', tab: 'dukkanlar', shopId: sh.id, shopTab: 'ozet' });
  }
  const first = g.shops[0];
  if (first && g.day > 180 && g.cash > openingCost(g, first.lineId, first.nbId, 'klasik').total * 1.6) tips.push({ prio: 38, tone: 'good', text: 'Kasan iyi durumda, ikinci bir şube açabilirsin.', btn: 'Yeni dükkan', tab: 'dukkanlar' });
  if (g.shops.length >= 2 && g.company.legalForm === 'sahis') tips.push({ prio: 33, tone: 'good', text: 'Birden fazla dükkanın var. Şirket kurarsan daha büyük krediler açılır.', btn: 'Şirket', tab: 'sirket' });
  if (g.shops.length >= 3 && !g.company.brand.registered) tips.push({ prio: 32, tone: 'good', text: 'Üç dükkanın oldu, markanı tescil ettirebilirsin.', btn: 'Marka', tab: 'sirket' });
  if (!tips.length) tips.push({ prio: 1, tone: 'good', text: 'İşler yolunda. Ara sıra fiyatlara göz atmayı unutma.', btn: 'Dükkanlar', tab: 'dukkanlar' });
  return tips.sort((a, b) => b.prio - a.prio);
}

export function statusSentences(g: GameState): string[] {
  const out: string[] = [];
  const last = g.monthly[g.monthly.length - 1];
  if (last) out.push(last.profit >= 0 ? `Geçen ay ${fmtTL(last.profit)} kâr ettin.` : `Geçen ay ${fmtTL(-last.profit)} zarar ettin.`);
  else out.push('İlk ayındasın. İlk aylarda zarar etmek normaldir, müşteri seni yeni tanıyor.');
  const hist = g.history.slice(-30);
  if (hist.length > 5) {
    const d = hist[hist.length - 1].cash - hist[0].cash;
    out.push(d >= 0 ? `Son bir ayda kasana ${fmtTL(d)} girdi.` : `Son bir ayda kasandan ${fmtTL(-d)} çıktı.`);
  }
  const e = g.econ;
  out.push(e.phase === 'kriz' ? 'Ekonomi krizde: müşteriler harcamayı kıstı, maliyetler hızla artıyor.' : e.phase === 'durgunluk' ? 'Piyasa durgun, müşteriler biraz cimri.' : e.phase === 'buyume' ? 'Ekonomi canlı, insanlar alışverişe hevesli.' : 'Piyasa normal seyrediyor.');
  return out;
}
