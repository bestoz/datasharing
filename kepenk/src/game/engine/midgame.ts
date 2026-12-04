// Orta oyun araçları: müdavimler, konsept yenileme, rakiple anlaşma ve dostça devralma.
import { DECOR_MAP } from '../data/decor';
import type { GameState, Shop } from '../types';
import { restyleCost, buyCompetitor, buyoutCompetitorCost, findShop } from './actions';
import { relChange } from './rivals';
import { addLog, chance, clamp, fmtTL, P, randInt, spend, uid } from './util';

type Result = { ok: boolean; msg: string };
const ok = (msg: string): Result => ({ ok: true, msg });
const fail = (msg: string): Result => ({ ok: false, msg });

// ---------- müdavimler ----------
/** Günlük: iyi hizmet müdavim kazandırır, sıra/boş raf/bakımsızlık kaybettirir */
/** mult: müdavim kazanma hızı (yol ayrımı) */
export function regularsDaily(sh: Shop, x: { customers: number; turnedRatio: number; stockout: number }, mult = 1) {
  const r = sh.regulars ?? 0;
  if (x.customers <= 0) return;
  let d = ((sh.reputation - 45) / 200) * (1 - r / 100) * (sh.addons.includes('sadakat') ? 1.5 : 1);
  if (d > 0) d *= mult;
  d -= 0.0004 * r; // zamanla bazıları taşınır, başka yere alışır
  if (x.turnedRatio > 0.15) d -= 0.04;
  if (x.stockout > 0.2) d -= 0.04;
  if (sh.decor.condition < 40) d -= 0.015;
  if (sh.priceShock > 0.03) d -= 0.03;
  sh.regulars = clamp(r + d, 0, 100);
}

/** Müdavimlerin çekiciliğe katkısı (100 müdavimde +%17) */
export const regularsBoost = (sh: Shop) => 1 + (sh.regulars ?? 0) / 600;
/** Rakiplerin müdavimlerine etkisi azalır (100 müdavimde rakipler %20 daha az çeker) */
export const regularsShield = (sh: Shop) => 1 - (sh.regulars ?? 0) / 500;

export const regularsWord = (r: number) => (r >= 60 ? 'çok sadık bir müşteri kitlen var' : r >= 35 ? 'müdavimlerin oturdu' : r >= 15 ? 'müdavimlerin yeni yeni oluşuyor' : 'henüz müdavimin yok');

export const regularsNightCost = (s: GameState, sh: Shop) => P(s, 8000) * (1 + sh.tier * 0.6);
/** Müdavim akşamı: çay, tatlı, sohbet. Ayda bir. */
export function regularsNight(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  const last = (s.flags[`regNight-${sh.id}`] as number) ?? -99;
  if (s.day - last < 30) return fail(`Bir sonraki müdavim akşamı ${30 - (s.day - last)} gün sonra.`);
  const cost = regularsNightCost(s, sh);
  if (s.cash < cost) return fail('Nakit yetmiyor.');
  spend(s, cost, 'marketing');
  s.flags[`regNight-${sh.id}`] = s.day;
  sh.regulars = clamp((sh.regulars ?? 0) + 6, 0, 100);
  sh.reputation = clamp(sh.reputation + 1.5, 0, 100);
  addLog(s, `${sh.name}: müdavim akşamı yapıldı. Çaylar içildi, hatırlar soruldu.`, 'good', sh.id);
  return ok('Müdavimler çok memnun kaldı.');
}

// ---------- konsept yenileme ----------
export function conceptCost(s: GameState, sh: Shop) {
  return Math.round(restyleCost(s, sh, sh.decor.style) * 0.8 + P(s, 30000) * (1 + sh.tier * 0.5));
}
export function conceptReady(s: GameState, sh: Shop) {
  const last = (s.flags[`konsept-${sh.id}`] as number) ?? sh.openedDay;
  return s.day - last >= 300;
}
/** Konsept yenileme: menü, vitrin, tabela tazelenir; birkaç gün kapalı, sonra yeniden açılış etkisi */
export function refreshConcept(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  if (!conceptReady(s, sh)) return fail('Konsepti yakın zamanda yeniledin. En az 10 ay geçmeli.');
  const cost = conceptCost(s, sh);
  if (s.cash < cost) return fail(`Konsept yenileme için ${fmtTL(cost)} gerekli.`);
  spend(s, cost, 'investment');
  sh.invested += cost * 0.5;
  s.flags[`konsept-${sh.id}`] = s.day;
  sh.decor.condition = 100;
  sh.windowsBroken = false;
  sh.priceShock = 0;
  sh.closedUntil = s.day + 4;
  sh.closedReason = 'Konsept yenileniyor';
  sh.awareness = clamp(sh.awareness + 10, 0, 100);
  sh.reputation = clamp(sh.reputation + 3, 0, 100);
  sh.campaigns.push({ id: uid(s, 'cm'), kind: 'yenileme', until: s.day + 34, boost: 1.12, discount: 0 });
  addLog(s, `${sh.name} konseptini yeniliyor (${DECOR_MAP[sh.decor.style]?.name ?? 'yeni'} tarz, 4 gün kapalı). Açılışta herkes merak edip uğrayacak.`, 'info', sh.id);
  return ok('Konsept yenileme başladı.');
}

// ---------- rakiple anlaşma ----------
const PACT_ACCEPT: Record<string, number> = { centilmen: 0.7, yorgun: 0.6, kurnaz: 0.45, kurumsal: 0.25, agresif: 0.1 };

export function canPropose(s: GameState, compId: string) {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c || c.isChain || !c.met) return false;
  if (c.pactUntil && c.pactUntil > s.day) return false;
  return ((s.flags[`pactAsk-${c.id}`] as number) ?? -99) <= s.day - 60;
}

/** Fiyat anlaşması: altı ay boyunca birbirinizin fiyatını kırmazsınız */
export function proposePact(s: GameState, compId: string): Result {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c) return fail('Rakip yok');
  if (!canPropose(s, compId)) return fail('Şu an teklif edemezsin.');
  s.flags[`pactAsk-${c.id}`] = s.day;
  const p = (PACT_ACCEPT[c.persona ?? 'kurnaz'] ?? 0.4) + ((c.rel ?? 50) - 50) / 100;
  if (!chance(clamp(p, 0.05, 0.9))) {
    relChange(c, -4);
    return fail(`${c.owner ?? c.name}: "Ben fiyatımı kendim belirlerim." Teklifini geri çevirdi.`);
  }
  c.pactUntil = s.day + 180;
  c.priceLevel = Math.max(c.priceLevel, 1);
  c.cutUntil = 0;
  relChange(c, 6);
  // kurnaz rakip anlaşmayı bozabilir, ya da biri şikâyet eder
  if (c.persona === 'kurnaz' && chance(0.35)) s.flags[`pactBreak-${c.id}`] = s.day + randInt(40, 120);
  if (chance(0.08)) s.flags[`pactFine-${c.id}`] = s.day + randInt(60, 150);
  addLog(s, `${c.name} ile fiyat anlaşması yapıldı: altı ay kimse kimsenin fiyatını kırmayacak.`, 'good');
  return ok(`${c.owner ?? c.name} el sıkıştı. Altı ay fiyat savaşı yok.`);
}

/** Günlük: anlaşma cezası (Rekabet Kurumu) */
export function pactsDaily(s: GameState) {
  for (const c of s.competitors) {
    const brk = s.flags[`pactBreak-${c.id}`] as number | undefined;
    if (brk && brk <= s.day) {
      s.flags[`pactBreak-${c.id}`] = 0;
      if (c.pactUntil && c.pactUntil > s.day) {
        c.pactUntil = 0;
        c.priceLevel = clamp(c.priceLevel - 0.08, 0.8, 1.35);
        c.cutUntil = s.day + 30;
        relChange(c, -15);
        const sh = s.shops.find((x) => x.nbId === c.nbId && x.lineId === c.lineId);
        addLog(s, `${c.owner ?? c.name} anlaşmayı bozdu, gizlice fiyat kırdı! Kurnaz adammış.`, 'bad', sh?.id);
      }
    }
    const due = s.flags[`pactFine-${c.id}`] as number | undefined;
    if (due && due <= s.day) {
      s.flags[`pactFine-${c.id}`] = 0;
      const fine = P(s, 40000);
      spend(s, fine, 'fines');
      const sh = s.shops.find((x) => x.nbId === c.nbId && x.lineId === c.lineId);
      if (sh) sh.reputation = clamp(sh.reputation - 3, 0, 100);
      addLog(s, `Rekabet Kurumu ${c.name} ile yaptığın fiyat anlaşmasını duydu: ${fmtTL(fine)} ceza.`, 'bad', sh?.id);
    }
  }
}

// ---------- dostça devralma ----------
export const friendlyBuyCost = (s: GameState, compId: string) => Math.round(buyoutCompetitorCost(s, compId) * 1.5);
export function canFriendlyBuy(s: GameState, compId: string) {
  const c = s.competitors.find((x) => x.id === compId);
  return !!c && !c.isChain && c.health > 45 && (c.rel ?? 50) >= 70;
}
/** Arası çok iyi olan rakibe devralma teklifi: daha pahalı ama kabul eder */
export function friendlyBuy(s: GameState, compId: string): Result {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c || !canFriendlyBuy(s, compId)) return fail('Şu an satmaya niyetli değil.');
  const cost = friendlyBuyCost(s, compId);
  if (s.cash < cost) return fail(`${fmtTL(cost)} gerekli.`);
  // satın alma mantığı aynı: istekli satıcı gibi işle, aradaki farkı ayrıca öde
  const h = c.health;
  c.health = 40;
  const base = buyoutCompetitorCost(s, compId);
  const r = buyCompetitor(s, compId, true);
  if (!r.ok) {
    c.health = h;
    return r;
  }
  spend(s, Math.max(0, cost - base), 'investment');
  return ok(`${c.owner ?? c.name} dükkanını sana devretti. Hayırlı olsun!`);
}

// ---------- devralma teklifi: paran yetse de esnaf "satmam" diyebilir ----------
const PERSONA_SELL: Record<string, number> = { agresif: -0.22, kurnaz: -0.06, centilmen: 0, yorgun: 0.2, kurumsal: -1 };
/** Rakibin devralma teklifini kabul etme ihtimali */
export function sellChance(s: GameState, compId: string) {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c || c.isChain) return 0;
  let p = c.health <= 25 ? 0.8 : c.health <= 45 ? 0.6 : 0.5;
  p += ((c.rel ?? 50) - 50) / 150;
  p += PERSONA_SELL[c.persona ?? 'centilmen'] ?? 0;
  // yıllar geçtikçe ve sen büyüdükçe esnaf daha inatçı: "büyük patrona dükkan satmam"
  p -= Math.min(0.18, Math.floor(s.day / 365) * 0.03);
  if (s.shops.length >= 5) p -= 0.1;
  return clamp(p, 0.08, 0.92);
}
export const sellMood = (p: number) => (p >= 0.7 ? 'satmaya istekli görünüyor' : p >= 0.45 ? 'kararsız, reddedebilir' : 'satmaya pek yanaşmaz');
/** Son retten sonra kaç gün beklemek gerek (0: sorabilirsin) */
export const buyWait = (s: GameState, compId: string) => Math.max(0, ((s.flags[`buyNo-${compId}`] as number) ?? -1) - s.day);
/** Devralma teklifi edilebilir mi, kaça */
export function buyOffer(s: GameState, compId: string) {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c || c.isChain) return null;
  if (c.health <= 45) return { friendly: false, cost: buyoutCompetitorCost(s, compId) };
  if (canFriendlyBuy(s, compId)) return { friendly: true, cost: friendlyBuyCost(s, compId) };
  return null;
}
const REFUSE: Record<string, (o: string) => string> = {
  agresif: (o) => `${o}: "Sana mı satacağım? Bu dükkandan ancak benim cenazem çıkar!" Teklifini yüzüne kapattı.`,
  kurnaz: (o) => `${o} gülümseyip "Düşüneyim" dedi. Ertesi gün başka bir alıcıyla çay içtiği duyuldu. Teklifin reddedildi.`,
  centilmen: (o) => `${o}: "Para meselesi değil komşu, bu tezgah babamdan kaldı. Kusura bakma." Satmadı.`,
  yorgun: (o) => `${o} uzun uzun düşündü: "Daha değil. Çırağıma söz verdim, bir yıl daha dayanacağım." Şimdilik satmıyor.`,
};
/** Rakibe devralma teklif et: paran yetse de kişiliğine, aranıza ve duruma göre reddedebilir */
export function offerBuyout(s: GameState, compId: string): Result {
  const c = s.competitors.find((x) => x.id === compId);
  const offer = buyOffer(s, compId);
  if (!c || !offer) return fail('Şu an satmaya niyetli değil.');
  const who = c.owner ?? c.name;
  const wait = buyWait(s, compId);
  if (wait > 0) return fail(`${who} geçen sefer hayır dedi. ${wait} gün sonra tekrar sorabilirsin.`);
  if (s.cash < offer.cost) return fail(`${fmtTL(offer.cost)} gerekli.`);
  if (!chance(sellChance(s, compId))) {
    s.flags[`buyNo-${compId}`] = s.day + 60;
    relChange(c, -5);
    const text = (REFUSE[c.persona ?? 'centilmen'] ?? REFUSE.centilmen)(who);
    const mine = s.shops.find((x) => x.nbId === c.nbId && x.lineId === c.lineId);
    addLog(s, `🚫 ${text}`, 'bad', mine?.id);
    return fail(text);
  }
  return offer.friendly ? friendlyBuy(s, compId) : buyCompetitor(s, compId, true);
}
