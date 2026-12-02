// Toptan dağıtım / kurumsal sözleşmeler ve paket servis platformları
import { getNb } from '../data/cities';
import { getLine } from '../data/lines';
import type { B2BContract, GameState, Shop } from '../types';
import { addLog, chance, clamp, fmtTL, P, pick, randInt, randRange, spend, uid, ek } from './util';

export interface B2BDef {
  label: string;
  verb: string;
  minTier: number;
  base: number;
  cost: number;
  clients: string[];
}

export const B2B: Record<string, B2BDef> = {
  firin: { label: 'Marketlere ekmek dağıtımı', verb: 'her sabah sıcak ekmek ve simit', minTier: 0, base: 90000, cost: 0.6, clients: ['Yıldız Market', 'Köşe Bakkalı', 'Can Market', 'Bereket Gıda', 'Okul Kantini', 'Hastane Kafeteryası', 'Fabrika Yemekhanesi', 'Otel Kahvaltı Salonu'] },
  manav: { label: 'Restoranlara sebze-meyve tedariki', verb: 'günlük taze sebze-meyve', minTier: 1, base: 120000, cost: 0.74, clients: ['Kebapçı Halil', 'Sahil Restoran', 'Otel Mutfağı', 'Esnaf Lokantası', 'Kreş Yemekhanesi'] },
  kasap: { label: 'Lokantalara et tedariki', verb: 'kıyma, kuşbaşı ve köftelik', minTier: 1, base: 250000, cost: 0.8, clients: ['Usta Kebap', 'Köfteci Ramiz', 'Otel Mutfağı', 'Mangal Evi', 'Catering Firması'] },
  kuruyemis: { label: 'Marketlere paketli kuruyemiş', verb: 'kendi paketlediğin kuruyemiş', minTier: 1, base: 80000, cost: 0.68, clients: ['Mahalle Marketi', 'Benzin İstasyonu Marketi', 'Otobüs Terminali Büfesi', 'Sinema Kantini'] },
  lokanta: { label: 'Toplu yemek (catering)', verb: 'öğle yemeği', minTier: 1, base: 200000, cost: 0.64, clients: ['Tekstil Atölyesi', 'İnşaat Şantiyesi', 'Özel Okul', 'Çağrı Merkezi', 'Belediye Birimi'] },
  kahve: { label: 'Ofislere kahve servisi', verb: 'ofis kahvesi ve çay', minTier: 1, base: 60000, cost: 0.45, clients: ['Yazılım Şirketi', 'Avukatlık Bürosu', 'Reklam Ajansı', 'Muhasebe Ofisi'] },
  cicekci: { label: 'Otel ve ofislere haftalık çiçek', verb: 'lobi aranjmanı', minTier: 1, base: 50000, cost: 0.5, clients: ['Butik Otel', 'Plaza Resepsiyonu', 'Düğün Salonu', 'Özel Hastane'] },
  balikci: { label: 'Restoranlara balık tedariki', verb: 'günlük taze balık', minTier: 1, base: 150000, cost: 0.76, clients: ['Meyhane Deniz', 'Balık Restoranı', 'Otel Mutfağı', 'Sahil Lokantası'] },
  cigkofte: { label: 'Marketlere paket çiğ köfte', verb: 'paketli çiğ köfte', minTier: 1, base: 70000, cost: 0.55, clients: ['Zincir Market Şubesi', 'Mahalle Marketi', 'Yurt Kantini', 'Benzinlik Marketi'] },
  doner: { label: 'Şirketlere toplu döner', verb: 'öğle yemeği dürümü', minTier: 1, base: 120000, cost: 0.62, clients: ['Lojistik Deposu', 'Fabrika', 'Kargo Merkezi', 'Spor Kulübü'] },
  kirtasiye: { label: 'Okul ve ofislere kırtasiye tedariki', verb: 'kırtasiye ve sarf malzemesi', minTier: 1, base: 70000, cost: 0.75, clients: ['Özel Okul', 'Dershane', 'Muhasebe Bürosu', 'Hastane İdaresi'] },
  baklava: { label: 'Şirketlere bayram & ikram kutusu', verb: 'baklava kutusu', minTier: 1, base: 90000, cost: 0.55, clients: ['Holding Merkezi', 'Otel Restoranı', 'Banka Şubesi', 'Düğün Salonu'] },
  pide: { label: 'Okul ve fabrikalara toplu pide', verb: 'öğle pidesi', minTier: 1, base: 100000, cost: 0.6, clients: ['Fabrika Yemekhanesi', 'Özel Okul', 'Şantiye', 'Çağrı Merkezi'] },
  nalbur: { label: 'İnşaat firmalarına malzeme', verb: 'hırdavat ve yapı malzemesi', minTier: 1, base: 200000, cost: 0.82, clients: ['Müteahhit Firma', 'Tadilat Ekibi', 'Site Yönetimi', 'Belediye Fen İşleri'] },
  kuru: { label: 'Otellere çarşaf & havlu yıkama', verb: 'çamaşır ve ütü', minTier: 1, base: 100000, cost: 0.5, clients: ['Butik Otel', 'Pansiyon', 'Spor Salonu', 'Kuaför Zinciri'] },
  petshop: { label: 'Veteriner kliniklerine mama', verb: 'mama ve kum', minTier: 1, base: 60000, cost: 0.78, clients: ['Veteriner Kliniği', 'Hayvan Barınağı', 'Pet Otel'] },
  waffle: { label: 'Kafelere hazır waffle hamuru & sos', verb: 'hazır karışım ve sos', minTier: 1, base: 50000, cost: 0.55, clients: ['Sahil Kafe', 'Kampüs Kafe', 'AVM Büfesi', 'Sinema Kafesi'] },
};

export const VAN_PER = 4;
export const vanCost = (s: GameState) => P(s, 900000);
export const vanMonthly = (s: GameState) => P(s, 45000);

export function b2bAvailable(s: GameState, shop: Shop) {
  const d = B2B[shop.lineId];
  return !!d && shop.tier >= d.minTier;
}

export function refreshB2BOffers(s: GameState, shop: Shop) {
  const d = B2B[shop.lineId];
  if (!d || !b2bAvailable(s, shop)) return;
  const used = new Set(shop.b2b.contracts.map((c) => c.client));
  const pool = d.clients.filter((c) => !used.has(c));
  const n = Math.min(pool.length, randInt(1, 3));
  const pp = getNb(shop.nbId).pp;
  shop.b2b.offers = Array.from({ length: n }, () => {
    const client = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const big = chance(0.2);
    return {
      id: uid(s, 'bc'),
      client: big ? `${client} (çok şubeli)` : client,
      value: Math.round(d.base * randRange(0.6, 1.4) * (big ? 2.2 : 1) * (0.85 + pp * 0.05) * (0.9 + shop.reputation / 250)),
      risk: clamp(randRange(0.02, 0.18) + (big ? -0.03 : 0), 0.01, 0.25),
      since: s.day,
      late: 0,
    };
  });
  shop.b2b.offersDay = s.day;
}

export function acceptB2B(s: GameState, shopId: string, offerId: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  const o = sh?.b2b.offers.find((x) => x.id === offerId);
  if (!sh || !o) return { ok: false, msg: 'Teklif bulunamadı.' };
  if (sh.b2b.contracts.length >= sh.b2b.vans * VAN_PER) return { ok: false, msg: 'Dağıtım aracın yetmiyor. Önce araç al.' };
  sh.b2b.contracts.push({ ...o, since: s.day });
  sh.b2b.offers = sh.b2b.offers.filter((x) => x.id !== offerId);
  addLog(s, `🚚 ${sh.name}: ${o.client} ile sözleşme imzalandı (aylık ~${fmtTL(o.value * s.econ.priceIndex)}).`, 'good', sh.id);
  return { ok: true, msg: `${o.client} artık müşterin.` };
}

export function cancelB2B(s: GameState, shopId: string, cid: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return { ok: false, msg: 'Yok' };
  sh.b2b.contracts = sh.b2b.contracts.filter((x) => x.id !== cid);
  return { ok: true, msg: 'Sözleşme sonlandırıldı.' };
}

export function buyVan(s: GameState, shopId: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return { ok: false, msg: 'Yok' };
  const cost = vanCost(s);
  if (s.cash < cost) return { ok: false, msg: `Araç için ${fmtTL(cost)} gerekli. (Kredi düşünebilirsin)` };
  spend(s, cost, 'investment');
  sh.invested += cost * 0.7;
  sh.b2b.vans += 1;
  if (!sh.b2b.offers.length) refreshB2BOffers(s, sh);
  return { ok: true, msg: 'Yeni dağıtım aracı ve şoför hazır! Sözleşme teklifleri geldi.' };
}

export function sellVan(s: GameState, shopId: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh || sh.b2b.vans <= 0) return { ok: false, msg: 'Aracın yok.' };
  if (sh.b2b.contracts.length > (sh.b2b.vans - 1) * VAN_PER) return { ok: false, msg: 'Önce bazı sözleşmeleri bitirmelisin.' };
  sh.b2b.vans -= 1;
  const v = vanCost(s) * 0.55;
  s.cash += v;
  s.month.income += v;
  return { ok: true, msg: `Araç ${fmtTL(v)}'ye satıldı.` };
}

/** Günlük dağıtım geliri; dükkan kalitesi/itibarı sözleşmeleri etkiler */
export function dailyB2B(s: GameState, shop: Shop) {
  const d = B2B[shop.lineId];
  if (!d) return { revenue: 0, cogs: 0, cost: 0 };
  let revenue = 0;
  for (const c of shop.b2b.contracts) revenue += (c.value * s.econ.priceIndex) / 30;
  const cogs = revenue * d.cost * (shop.equipment.broken ? 1.15 : 1);
  const cost = (shop.b2b.vans * vanMonthly(s)) / 30;
  return { revenue, cogs, cost };
}

/** Aylık: ödeme gecikmeleri, iptaller, yeni teklifler */
export function monthlyB2B(s: GameState, shop: Shop): { lateClient?: B2BContract } {
  if (!B2B[shop.lineId]) return {};
  if (b2bAvailable(s, shop) && s.day - shop.b2b.offersDay >= 30 && shop.b2b.vans > 0) refreshB2BOffers(s, shop);
  let lateClient: B2BContract | undefined;
  for (const c of [...shop.b2b.contracts]) {
    if (shop.reputation < 40 && chance(0.25)) {
      shop.b2b.contracts = shop.b2b.contracts.filter((x) => x.id !== c.id);
      addLog(s, `📉 ${c.client} kalite şikayetiyle sözleşmeyi bitirdi (${shop.name}).`, 'bad', shop.id);
      continue;
    }
    if (!lateClient && chance(c.risk * (s.econ.phase === 'kriz' ? 2 : 1))) lateClient = c;
  }
  return { lateClient };
}

// ---------- Paket servis platformları ----------
export interface PlatformDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  commission: number;
  monthly: number;
  setup: number;
  reach: number;
  lines: string[];
  minRating: number;
  minTier: number;
  minDays: number;
}

const FOOD = ['cigkofte', 'kahve', 'firin', 'doner', 'lokanta', 'waffle', 'balikci', 'pide', 'baklava'];
const MARKET = ['bakkal', 'manav', 'kasap', 'kuruyemis', 'cicekci', 'telefon', 'balikci', 'firin', 'petshop', 'kirtasiye', 'nalbur', 'butik'];

export const PLATFORMS: PlatformDef[] = [
  { id: 'tiklagelsin', name: 'Tıkla Gelsin', icon: '🛵', desc: 'Türkiye’nin en büyük yemek siparişi uygulaması. Görünürlük yüksek, komisyon da.', commission: 0.2, monthly: 3000, setup: 10000, reach: 0.16, lines: FOOD, minRating: 3.6, minTier: 0, minDays: 30 },
  { id: 'sepetgo', name: 'SepetGo', icon: '🛒', desc: 'Dakikalar içinde market teslimatı. Sadece büyümüş ve düzenli stoklu dükkanları kabul ediyor.', commission: 0.15, monthly: 4000, setup: 15000, reach: 0.14, lines: MARKET, minRating: 3.8, minTier: 1, minDays: 60 },
  { id: 'kuryekusu', name: 'Kurye Kuşu', icon: '🐦', desc: 'Yeni ve ucuz platform: komisyonu düşük, kullanıcısı az.', commission: 0.11, monthly: 1000, setup: 3000, reach: 0.06, lines: [...new Set([...FOOD, ...MARKET])], minRating: 0, minTier: 0, minDays: 0 },
  { id: 'randevucepte', name: 'Randevu Cepte', icon: '📅', desc: 'Online randevu uygulaması: boş koltuk kalmaz, yeni müşteri gelir.', commission: 0.08, monthly: 1500, setup: 2000, reach: 0.12, lines: ['kuafor', 'oto', 'kuru'], minRating: 3.5, minTier: 0, minDays: 14 },
  { id: 'evsepeti', name: 'Ev Sepeti', icon: '🏠', desc: 'Kiralık ve satılık ilan portalı. İlanların binlerce kişiye görünür, aylık paket ücreti var.', commission: 0.04, monthly: 6000, setup: 4000, reach: 0.25, lines: ['emlak'], minRating: 0, minTier: 0, minDays: 7 },
];
export const PLATFORM_MAP = Object.fromEntries(PLATFORMS.map((p) => [p.id, p]));

export function platformEligibility(s: GameState, shop: Shop, p: PlatformDef): string | null {
  if (!p.lines.includes(shop.lineId)) return `${getLine(shop.lineId).short} kabul etmiyor.`;
  if (shop.tier < p.minTier) return `Dükkan en az “${getLine(shop.lineId).tiers[p.minTier].name}” olmalı.`;
  if (s.day - shop.openedDay < p.minDays) return `En az ${p.minDays} günlük işletme olmalı.`;
  if (shop.reviewCount >= 5 && shop.rating < p.minRating) return `Puanın en az ${p.minRating.toFixed(1)} olmalı.`;
  if (p.minRating > 0 && shop.reviewCount < 5) return 'Önce en az 5 müşteri yorumu toplamalısın.';
  return null;
}

export function joinPlatform(s: GameState, shopId: string, pid: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  const p = PLATFORM_MAP[pid];
  if (!sh || !p) return { ok: false, msg: 'Geçersiz' };
  if (sh.platforms.includes(pid)) return { ok: false, msg: 'Zaten üyesin.' };
  const why = platformEligibility(s, sh, p);
  if (why) return { ok: false, msg: `${p.name} başvurunu reddetti: ${why}` };
  const cost = P(s, p.setup);
  if (s.cash < cost) return { ok: false, msg: 'Kurulum ücreti için para yok.' };
  spend(s, cost, 'marketing');
  sh.platforms.push(pid);
  addLog(s, `${p.icon} ${sh.name} artık ${ek(p.name, 'de')}! Paket siparişler başlıyor.`, 'good', sh.id);
  return { ok: true, msg: `${p.name} üyeliği aktif.` };
}

export function leavePlatform(s: GameState, shopId: string, pid: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return { ok: false, msg: 'Yok' };
  sh.platforms = sh.platforms.filter((x) => x !== pid);
  return { ok: true, msg: 'Platformdan ayrıldın.' };
}

/** Platformlardan gelen günlük ek müşteri ve ortalama komisyon */
export function platformDemand(s: GameState, shop: Shop, baseCustomers: number, cap: number) {
  if (!shop.platforms.length) return { extra: 0, commission: 0 };
  const w = s.econ.weather[shop.cityId];
  const weatherBoost = w === 'saganak' || w === 'kar' || w === 'firtina' ? 1.6 : w === 'yagmur' ? 1.3 : w === 'sicak' ? 1.15 : 1;
  const pand = s.econ.pandemicStage === 1 ? 2.2 : s.econ.pandemicStage === 2 ? 1.4 : 1;
  const ratingF = shop.reviewCount >= 5 ? clamp(0.4 + (shop.rating - 3) * 0.45, 0.2, 1.4) : 0.7;
  let extra = 0;
  let commW = 0;
  for (const id of shop.platforms) {
    const p = PLATFORM_MAP[id];
    if (!p) continue;
    const e = baseCustomers * p.reach * weatherBoost * pand * ratingF;
    extra += e;
    commW += e * p.commission;
  }
  extra = Math.min(extra, cap * 0.45);
  return { extra, commission: extra > 0 ? commW / Math.max(1e-9, extra) : 0 };
}

export const platformMonthly = (s: GameState, shop: Shop) => shop.platforms.reduce((a, id) => a + P(s, PLATFORM_MAP[id]?.monthly ?? 0), 0);
