// Danışman: oyuncuya sade dille öneriler
import type { GameState } from '../game/types';
import { getLine } from '../game/data/lines';
import { getNb } from '../game/data/cities';
import { activeCategories, capacity, FAIR_PRICE, shopMix } from '../game/engine/demand';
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
}

export function adviceFor(g: GameState): Tip[] {
  const tips: Tip[] = [];
  const last = g.monthly[g.monthly.length - 1];
  if (g.cash < 0) tips.push({ prio: 100, tone: 'bad', text: 'Kasan eksiye düştü. Gereksiz harcamaları durdur, fiyatları biraz artır ya da küçük bir kredi çek.', btn: 'Finansa git', tab: 'finans' });
  else if (last && last.profit < 0 && g.cash / -last.profit < 3) tips.push({ prio: 90, tone: 'bad', text: `Geçen ay zarar ettin. Bu gidişle kasandaki para yaklaşık ${Math.max(1, Math.floor(g.cash / -last.profit))} ay yeter.`, btn: 'Nereye gidiyor?', tab: 'finans' });
  if (g.owner.stress > 75) tips.push({ prio: 85, tone: 'bad', text: `Stresin çok yüksek (${Math.round(g.owner.stress)}). Biraz dinlenmezsen hastalanabilirsin. Birkaç günlük mola iyi gelir.`, btn: 'Tatile çık', tab: 'ayarlar' });
  for (const sh of g.shops) {
    const st = sh.stats.slice(-7);
    const cust = st.reduce((a, x) => a + x.customers, 0) / Math.max(1, st.length);
    const turned = st.reduce((a, x) => a + x.turned, 0) / Math.max(1, st.length);
    const empty = activeCategories(g, sh).filter((c) => !c.service && sh.products[c.id].avgSales > 1 && sh.products[c.id].stock < sh.products[c.id].avgSales * 0.3);
    if (!sh.staff.length && g.owner.shopId !== sh.id) tips.push({ prio: 95, tone: 'bad', text: `${ek(sh.name, 'de')} kimse yok, dükkan açılamıyor. Ya oraya sen geç ya da birini işe al.`, btn: 'Personel', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel' });
    if (empty.length) tips.push({ prio: 80, tone: 'warn', text: `${ek(sh.name, 'de')} ${empty.map((c) => c.name.toLowerCase()).slice(0, 2).join(', ')} rafı boşalmak üzere. Müşteri eli boş dönüyor.`, btn: 'Sipariş ver', tab: 'dukkanlar', shopId: sh.id, shopTab: 'tedarik' });
    if (cust > 5 && turned > cust * 0.15) tips.push({ prio: 70, tone: 'warn', text: `${ek(sh.name, 'de')} müşteriler sıra beklemekten sıkılıp gidiyor (günde ~${Math.round(turned)} kişi). Bir çalışan daha almalısın.`, btn: 'İşe al', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel' });
    if (sh.equipment.broken) tips.push({ prio: 75, tone: 'warn', text: `${ek(sh.name, 'de')} ${getLine(sh.lineId).equipment.toLowerCase()} bozuk. Tamir ettirmezsen satışların düşer.`, btn: 'Tamir et', tab: 'dukkanlar', shopId: sh.id, shopTab: 'gorunum' });
    const nb = getNb(sh.nbId);
    const mix = shopMix(g, sh);
    if (mix.price > FAIR_PRICE[nb.pp] + 0.15) tips.push({ prio: 60, tone: 'warn', text: `${sh.name}, ${nb.name} için pahalı kalıyor. Fiyatları biraz indirirsen daha çok müşteri gelir.`, btn: 'Fiyatlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'urunler' });
    else if (mix.price < 0.97 && sh.reputation > 60 && cust > capacity(g, sh) * 0.8) tips.push({ prio: 40, tone: 'info', text: `${sh.name} dolu ve sevilen bir dükkan. Fiyatları biraz artırırsan kârın yükselir.`, btn: 'Fiyatlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'urunler' });
    if (sh.staff.some((x) => x.morale < 35)) tips.push({ prio: 55, tone: 'warn', text: `${ek(sh.name, 'de')} morali bozuk çalışanların var. Küçük bir zam ya da ilgi işe yarar, yoksa istifa edebilirler.`, btn: 'Personel', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel' });
    if (sh.expiredRisk > 25) tips.push({ prio: 58, tone: 'warn', text: `${ek(sh.name, 'de')} rafta tarihi geçmiş ürün birikiyor. Denetim gelirse ceza yersin. SKT kontrolünü sıkılaştır.`, btn: 'Ayarlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'ayar' });
    if (sh.decor.condition < 45) tips.push({ prio: 45, tone: 'info', text: `${sh.name} biraz bakımsız görünüyor. Boya badana müşteriyi geri getirir.`, btn: 'Bakım', tab: 'dukkanlar', shopId: sh.id, shopTab: 'gorunum' });
    if (g.day - sh.openedDay > 30 && sh.awareness < 35) tips.push({ prio: 50, tone: 'info', text: `${ek(sh.name, 'i')} mahallede pek bilen yok. El ilanı dağıtmak ucuz ve etkili bir başlangıç.`, btn: 'Kampanya', tab: 'dukkanlar', shopId: sh.id, shopTab: 'pazarlama' });
    if (sh.reviewCount >= 5 && sh.rating < 3.5) tips.push({ prio: 48, tone: 'info', text: `${ek(sh.name, 'in')} puanı düşük (${sh.rating.toFixed(1)}). Kötü yorumlara nazikçe cevap vermek puanı toparlar.`, btn: 'Yorumlar', tab: 'dukkanlar', shopId: sh.id, shopTab: 'pazarlama' });
    if (sh.staff.some((x) => !x.insured)) tips.push({ prio: 35, tone: 'info', text: `${ek(sh.name, 'de')} sigortasız çalışan var. Denetimde yakalanırsan ceza ağır olur.`, btn: 'Personel', tab: 'dukkanlar', shopId: sh.id, shopTab: 'personel' });
    if (complianceFor(g, sh).some((c) => !isCompliant(g, sh, c.id))) tips.push({ prio: 30, tone: 'info', text: `${ek(sh.name, 'in')} bazı evrakları eksik ya da süresi dolmuş. Denetimden önce tamamla.`, btn: 'Evrak', tab: 'dukkanlar', shopId: sh.id, shopTab: 'evrak' });
    if (canUpgradeTier(g, sh).ok && g.cash > tierUpgradeCost(g, sh) * 1.3) tips.push({ prio: 42, tone: 'good', text: `${ek(sh.name, 'i')} büyütecek kadar paran var. Daha büyük dükkan, daha çok müşteri ve yeni reyonlar demek.`, btn: 'Büyüt', tab: 'dukkanlar', shopId: sh.id, shopTab: 'ozet' });
  }
  const first = g.shops[0];
  if (first && g.day > 180 && g.cash > openingCost(g, first.lineId, first.nbId, 'klasik').total * 1.6) tips.push({ prio: 38, tone: 'good', text: 'Kasan iyi durumda. İkinci bir şube açmayı düşünebilirsin.', btn: 'Yeni dükkan', tab: 'dukkanlar' });
  if (g.shops.length >= 2 && g.company.legalForm === 'sahis') tips.push({ prio: 33, tone: 'good', text: 'Artık birden fazla dükkanın var. Limited şirket kurarsan daha büyük krediler ve ithalat yolu açılır.', btn: 'Şirket', tab: 'sirket' });
  if (g.shops.length >= 3 && !g.company.brand.registered) tips.push({ prio: 32, tone: 'good', text: 'Üç dükkanın oldu. Kendi markanı tescil edersen bütün dükkanlar aynı adla tanınır.', btn: 'Marka', tab: 'sirket' });
  if (!tips.length) tips.push({ prio: 1, tone: 'good', text: 'İşler yolunda görünüyor. Komşu esnafla bir çay içmeyi, ara sıra fiyatlara göz atmayı unutma.', btn: 'Dükkanlar', tab: 'dukkanlar' });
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
