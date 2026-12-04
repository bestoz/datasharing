import { getCity, getNb, CITIES } from '../data/cities';
import { LEGAL_FORMS } from '../data/decor';
import { getLine } from '../data/lines';
import { FEMALE_NAMES, MALE_NAMES, SURNAMES } from '../data/names';
import type { GameState, Partner } from '../types';
import { netWorth, totalDebt, shopValue } from './finance';
import { addLog, chance, clamp, fmtTL, P, pick, randInt, randRange, spend, uid, ek, numEk } from './util';

export type Result = { ok: boolean; msg: string };
const ok = (msg: string): Result => ({ ok: true, msg });
const fail = (msg: string): Result => ({ ok: false, msg });

// ---------- Şirket türü ----------
export function legalUpgradeInfo(s: GameState) {
  const order = ['sahis', 'limited', 'anonim', 'holding'] as const;
  const idx = order.indexOf(s.company.legalForm);
  const next = order[idx + 1];
  if (!next) return null;
  const lastRev = s.monthly.slice(-12).reduce((a, m) => a + m.revenue, 0);
  const lines = new Set(s.shops.map((x) => x.lineId));
  let req = '';
  let can = false;
  if (next === 'limited') {
    req = '2 dükkan ya da yıllık 4 Mn₺ (reel) ciro';
    can = s.shops.length >= 2 || lastRev / s.econ.priceIndex >= 4000000;
  } else if (next === 'anonim') {
    req = '5 dükkan ve marka tescili';
    can = s.shops.length >= 5 && s.company.brand.registered;
  } else {
    req = '12 dükkan ve en az 2 farklı iş kolu (ya da fabrika)';
    can = s.shops.length >= 12 && (lines.size >= 2 || s.company.production >= 3);
  }
  return { next, name: LEGAL_FORMS[next].name, cost: P(s, LEGAL_FORMS[next].cost), req, can };
}

export function upgradeLegal(s: GameState): Result {
  const info = legalUpgradeInfo(s);
  if (!info) return fail('Zaten en üst yapıdasın.');
  if (!info.can) return fail(`Şart: ${info.req}`);
  if (s.cash < info.cost) return fail('Nakit yetmiyor.');
  spend(s, info.cost, 'other');
  s.company.legalForm = info.next;
  s.company.creditScore = Math.min(100, s.company.creditScore + 5);
  addLog(s, `🏛️ Şirketin artık bir ${info.name}! ${s.company.name} yeni bir döneme girdi.`, 'good');
  return ok(`${info.name} kuruldu.`);
}

// ---------- Marka ----------
export function registerBrand(s: GameState, name: string, color: string): Result {
  if (s.company.brand.registered) return fail('Marka zaten tescilli.');
  if (!name.trim()) return fail('Bir marka adı yaz.');
  const cost = P(s, 75000);
  if (s.cash < cost) return fail('Nakit yetmiyor.');
  spend(s, cost, 'marketing');
  s.company.brand.registered = true;
  s.company.brand.name = name.trim();
  s.company.brand.color = color;
  addLog(s, `®️ "${name}" markası Türk Patent'te tescillendi!`, 'good');
  return ok('Marka tescil edildi. Dükkanlarını markaya geçirebilirsin.');
}

export function rebrandShop(s: GameState, shopId: string): Result {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh || !s.company.brand.registered) return fail('Önce marka tescili gerekli.');
  if (sh.usesBrand) return fail('Zaten markalı.');
  const cost = P(s, 40000) * (1 + sh.tier);
  if (s.cash < cost) return fail('Tabela ve tasarım için nakit yok.');
  spend(s, cost, 'marketing');
  sh.usesBrand = true;
  const old = sh.name;
  sh.name = `${s.company.brand.name} ${getNb(sh.nbId).name}`;
  sh.awareness *= 0.85;
  addLog(s, `🔁 ${old} artık "${sh.name}".`, 'info', sh.id);
  return ok('Dükkan markaya geçti.');
}

// ---------- Kendi markan ----------
export function privateLabelCost(s: GameState) {
  return P(s, 150000);
}

export function createPrivateLabel(s: GameState, lineId: string, categoryId: string, name: string, quality: number): Result {
  if (!s.company.brand.registered) return fail('Kendi ürününü üretmek için önce marka tescil etmelisin.');
  if (s.company.privateLabels.some((p) => p.lineId === lineId && p.categoryId === categoryId)) return fail('Bu kategoride zaten ürünün var.');
  const max = s.company.production >= 3 ? 12 : s.company.production >= 2 ? 6 : 3;
  if (s.company.privateLabels.length >= max) return fail(`Mevcut üretim düzeyinde en fazla ${max} ürün. Üretimi büyüt.`);
  const cost = privateLabelCost(s) * (quality >= 4 ? 1.6 : 1);
  if (s.cash < cost) return fail('Ar-Ge ve ambalaj için nakit yetmiyor.');
  spend(s, cost, 'investment');
  if (s.company.production === 0) s.company.production = 1;
  s.company.privateLabels.push({ id: uid(s, 'pl'), lineId, categoryId, name: name || `${s.company.brand.name} ${getLine(lineId).categories.find((c) => c.id === categoryId)?.name}`, quality, launchedDay: s.day });
  addLog(s, `🏷️ Kendi markan rafta: "${name}"! Fason üretimle başladı.`, 'good');
  return ok('Ürün piyasaya çıktı.');
}

export function productionUpgradeInfo(s: GameState) {
  const p = s.company.production;
  if (p >= 3) return null;
  if (p <= 1)
    return { next: 2 as const, name: 'Kendi Atölyen', cost: P(s, 2500000), can: s.company.legalForm !== 'sahis' && s.company.privateLabels.length > 0, req: 'Limited şirket ve en az 1 kendi ürünün' };
  return { next: 3 as const, name: 'Fabrika', cost: P(s, 18000000), can: (s.company.legalForm === 'anonim' || s.company.legalForm === 'holding') && s.company.privateLabels.length >= 2, req: 'A.Ş. ve en az 2 kendi ürünün' };
}

export function upgradeProduction(s: GameState): Result {
  const info = productionUpgradeInfo(s);
  if (!info) return fail('Üretim zaten en üst düzeyde.');
  if (!info.can) return fail(`Şart: ${info.req}`);
  if (s.cash < info.cost) return fail('Nakit yetmiyor. Yatırım kredisi düşünebilirsin.');
  spend(s, info.cost, 'investment');
  s.company.production = info.next;
  addLog(s, info.next === 3 ? '🏭 Fabrikan açıldı! Artık başka marketlere de satış yapıyorsun.' : '🛠️ Kendi üretim atölyeni kurdun. Maliyetler düştü.', 'good');
  return ok(`${info.name} kuruldu.`);
}

// ---------- İthalat ----------
export function buyImportLicense(s: GameState): Result {
  if (s.company.importLicense) return fail('Zaten ithalat yetkin var.');
  if (s.company.legalForm === 'sahis') return fail('İthalat için en az Limited şirket olmalısın.');
  const cost = P(s, 120000);
  if (s.cash < cost) return fail('Nakit yetmiyor.');
  spend(s, cost, 'other');
  s.company.importLicense = true;
  addLog(s, '🚢 İthalat yetki belgesi alındı. İthal ürün kategorileri açıldı (kur riskine dikkat!).', 'good');
  return ok('İthal ürünler açıldı.');
}

// ---------- Franchise ----------
export function franchiseInfo(s: GameState) {
  const b = s.company.brand;
  const corp = s.company.legalForm === 'anonim' || s.company.legalForm === 'holding';
  const branded = s.shops.filter((x) => x.usesBrand).length;
  const base = b.registered && corp && branded >= 5 && b.national >= 18;
  // franchise alacak girişimci her gün kapıda değil: iki franchise arasında en az 60 gün,
  // toplamda markalı dükkan sayısının iki katından fazlası olmaz
  const wait = Math.max(0, ((s.flags.frNext as number) ?? 0) - s.day);
  const max = branded * 2;
  const full = s.company.franchises.length >= max;
  const can = base && !wait && !full;
  const req = !base
    ? 'Şart: Marka + A.Ş. + 5 markalı dükkan + %18 ulusal bilinirlik'
    : full
      ? `Markalı dükkan başına en fazla 2 franchise verebilirsin (${max}). Önce kendi şubelerini çoğalt.`
      : `Yeni bir girişimci başvurusu ${wait} gün sonra gelir.`;
  return { can, req, fee: P(s, 1200000) * (1 + b.national / 40) };
}

export function grantFranchise(s: GameState, cityId: string, lineId: string): Result {
  const info = franchiseInfo(s);
  if (!info.can) return fail(info.req);
  const city = getCity(cityId);
  const nb = pick(city.neighborhoods);
  const quality = randRange(40, 90);
  const line = getLine(lineId);
  const royalty = Math.round(line.potential * 0.18 * 150 * 30 * 0.05 * city.demand);
  s.company.franchises.push({ id: uid(s, 'fr'), lineId, cityId, nbName: nb.name, quality, royalty, openedDay: s.day });
  s.cash += info.fee;
  s.month.income += info.fee;
  s.flags.frNext = s.day + 60;
  addLog(s, `🤝 ${city.name} ${ek(nb.name, 'de')} franchise şube açıldı! Giriş bedeli ${fmtTL(info.fee)}.`, 'good');
  return ok('Franchise verildi.');
}

export function revokeFranchise(s: GameState, id: string): Result {
  const f = s.company.franchises.find((x) => x.id === id);
  if (!f) return fail('Bulunamadı.');
  s.company.franchises = s.company.franchises.filter((x) => x.id !== id);
  spend(s, P(s, 150000), 'fines');
  addLog(s, `✂️ ${getCity(f.cityId).name} franchise sözleşmesi feshedildi.`, 'info');
  return ok('Sözleşme feshedildi (cayma bedeli ödendi).');
}

// ---------- Ortaklar ----------
export function companyValuation(s: GameState) {
  const own = s.company.ownership || 1;
  const nw = netWorth(s) / own; // %100 değer
  const earnings = s.monthly.slice(-6).reduce((a, m) => a + m.profit, 0) / Math.max(1, Math.min(6, s.monthly.length));
  return Math.max(P(s, 400000), nw * 0.7 + Math.max(0, earnings) * 24);
}

const PERSONAS: Record<Partner['kind'], string[]> = {
  aile: ['Amcan Rıza', 'Kayınpederin Hikmet Bey', 'Eniştem Cemal', 'Teyzenin oğlu Serdar'],
  mahalle: ['Hacı Kemal Abi', 'Kuyumcu Selahattin', 'Emlakçı Nevzat', 'Toptancı Rüstem'],
  melek: ['Melek Yatırımcı Defne Aksoy', 'Girişimci Arda Tunç', 'İş insanı Leyla Karaman'],
  fon: ['Boğaziçi Büyüme Fonu', 'Anadolu Girişim Sermayesi', 'Global Retail Partners'],
};

export interface PartnerOffer {
  kind: Partner['kind'];
  name: string;
  share: number;
  amount: number;
  desc: string;
  available: boolean;
  reason?: string;
}

export function partnerOffers(s: GameState): PartnerOffer[] {
  const val = companyValuation(s);
  const own = s.company.ownership;
  const desperate = s.cash < 0 || s.overdraftStrikes > 0;
  const corp = s.company.legalForm === 'anonim' || s.company.legalForm === 'holding';
  const res: PartnerOffer[] = [
    { kind: 'aile', name: pick(PERSONAS.aile), share: 0.2, amount: val * 0.2 * (desperate ? 0.6 : 0.8), desc: 'Aileden destek. Ucuz değil: her bayramda işe karışır.', available: own > 0.5, reason: own <= 0.5 ? 'Çoğunluk payını korumalısın.' : undefined },
    { kind: 'mahalle', name: pick(PERSONAS.mahalle), share: 0.25, amount: val * 0.25 * (desperate ? 0.55 : 0.85), desc: 'Mahallenin parası. Kâr payını her ay ister, sabırsızdır.', available: own > 0.5, reason: own <= 0.5 ? 'Çoğunluk payını korumalısın.' : undefined },
    { kind: 'melek', name: pick(PERSONAS.melek), share: 0.15, amount: val * 0.15 * 1.15, desc: 'Akıllı para: deneyim ve ağ getirir. Büyüme bekler.', available: s.shops.length >= 3 && s.company.legalForm !== 'sahis' && own > 0.4, reason: 'Ltd.+ ve 3+ dükkan gerekli.' },
    { kind: 'fon', name: pick(PERSONAS.fon), share: 0.25, amount: val * 0.25 * 1.3, desc: 'Kurumsal fon: büyük para, büyük beklenti. Yönetimde söz hakkı ister.', available: corp && s.shops.length >= 8 && own > 0.4, reason: 'A.Ş. ve 8+ dükkan gerekli.' },
  ];
  return res.map((o) => ({ ...o, amount: Math.round(o.amount) }));
}

export function acceptPartner(s: GameState, offer: PartnerOffer): Result {
  if (!offer.available) return fail(offer.reason ?? 'Uygun değil.');
  if (s.company.ownership - offer.share < 0.3) return fail('Bu kadar pay devredersen kontrolü kaybedersin.');
  const p: Partner = { id: uid(s, 'pt'), name: offer.name, kind: offer.kind, share: offer.share, invested: offer.amount, mood: 70, persona: offer.desc, joinedDay: s.day, lastDemand: s.day };
  s.partners.push(p);
  s.company.ownership = clamp(s.company.ownership - offer.share, 0, 1);
  s.cash += offer.amount;
  addLog(s, `🤝 ${offer.name} %${Math.round(offer.share * 100)} payla ortak oldu. Kasaya ${fmtTL(offer.amount)} girdi.`, 'good');
  if (offer.kind === 'fon' || offer.kind === 'melek') s.company.creditScore = Math.min(100, s.company.creditScore + 5);
  return ok('Ortaklık imzalandı.');
}

export function buyoutPrice(s: GameState, partnerId: string) {
  const p = s.partners.find((x) => x.id === partnerId);
  if (!p) return 0;
  const val = companyValuation(s);
  const premium = p.mood < 30 ? 1.05 : p.kind === 'fon' ? 1.35 : 1.15;
  return Math.round(Math.max(p.invested * 1.1, val * p.share * premium));
}

export function buyoutPartner(s: GameState, partnerId: string): Result {
  const p = s.partners.find((x) => x.id === partnerId);
  if (!p) return fail('Ortak bulunamadı.');
  const price = buyoutPrice(s, partnerId);
  if (s.cash < price) return fail(`Payı almak için ${fmtTL(price)} gerekli.`);
  s.cash -= price;
  s.month.investment += price;
  s.partners = s.partners.filter((x) => x.id !== partnerId);
  s.company.ownership = clamp(s.company.ownership + p.share, 0, 1);
  addLog(s, `🖊️ ${ek(p.name, 'in')} payını ${fmtTL(price)}'ye satın aldın. Artık şirketin %${numEk(Math.round(s.company.ownership * 100), 'i')} senin.`, 'good');
  return ok('Pay satın alındı.');
}

export function sellOwnShare(s: GameState, share: number): Result {
  if (s.company.ownership - share < 0.3) return fail('En az %30 payı tutmalısın.');
  const p = s.partners[0];
  if (!p) return fail('Payını satabileceğin bir ortağın yok. Ortak ara.');
  const price = Math.round(companyValuation(s) * share * 0.9);
  p.share += share;
  p.invested += price;
  p.mood = Math.min(100, p.mood + 10);
  s.company.ownership -= share;
  s.cash += price;
  addLog(s, `💼 Payının %${Math.round(share * 100)}'ini ${ek(p.name, 'e')} ${fmtTL(price)}'ye sattın.`, 'money');
  return ok('Pay satıldı.');
}

export function monthlyPartners(s: GameState, netProfit: number) {
  if (!s.partners.length) return;
  for (const p of s.partners) {
    const payout = netProfit > 0 ? netProfit * p.share * (p.kind === 'fon' ? 0.2 : 0.35) : 0;
    if (payout > 0) {
      s.cash -= payout;
      s.month.other += 0; // kâr payı gider değil
      s.flags.dividends = ((s.flags.dividends as number) ?? 0) + payout;
    }
    let d = netProfit > 0 ? 2 : -5;
    if (s.cash < 0) d -= 4;
    if (p.kind === 'fon' && s.shops.length < (s.flags[`fonTarget-${p.id}`] ?? 0)) d -= 3;
    if (p.kind === 'aile' && s.owner.stress > 70) d -= 1;
    p.mood = clamp(p.mood + d + randRange(-3, 3), 0, 100);
  }
  const angry = s.partners.find((p) => p.mood < 35 && s.day - p.lastDemand > 60);
  if (angry && chance(0.5)) {
    angry.lastDemand = s.day;
    s.scheduled.push({ day: s.day + 1, defId: 'ortak_kavga', ctx: { partnerId: angry.id } });
  }
}

// ---------- Yöneticiler ----------
export function hireExec(s: GameState, execId: string): Result {
  const c = s.company.execCandidates.find((x) => x.id === execId);
  if (!c) return fail('Aday bulunamadı.');
  if (s.company.execs.some((e) => e.role === c.role)) return fail('Bu pozisyon dolu.');
  s.company.execs.push({ ...c, hiredDay: s.day });
  s.company.execCandidates = s.company.execCandidates.filter((x) => x.id !== execId);
  addLog(s, `👔 ${c.name} genel merkeze katıldı.`, 'good');
  return ok('Yönetici işe alındı.');
}

export function fireExec(s: GameState, execId: string): Result {
  const e = s.company.execs.find((x) => x.id === execId);
  if (!e) return fail('Bulunamadı.');
  spend(s, e.wage * 2, 'wages');
  s.company.execs = s.company.execs.filter((x) => x.id !== execId);
  return ok('Yönetici ayrıldı (2 maaş tazminat).');
}

// ---------- Büyük hamleler (son) ----------
export function ipoInfo(s: GameState) {
  const real = netWorth(s) / s.econ.priceIndex;
  const can = s.company.legalForm === 'holding' && real >= 250000000 && s.shops.length >= 15;
  return { can, req: 'Holding + 15 dükkan + 250 Mn₺ (bugünün parasıyla) net değer', real };
}


export function citiesWithShops(s: GameState) {
  return CITIES.filter((c) => s.shops.some((x) => x.cityId === c.id));
}

export function debtRatio(s: GameState) {
  const assets = s.shops.reduce((a, sh) => a + shopValue(s, sh), 0) + Math.max(0, s.cash);
  return assets > 0 ? totalDebt(s) / assets : 1;
}

export function randomPerson() {
  const female = chance(0.5);
  return `${pick(female ? FEMALE_NAMES : MALE_NAMES)} ${pick(SURNAMES)}`;
}
void randInt;
