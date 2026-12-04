import { getCity, getNb } from '../data/cities';
import { ADDON_MAP, CAMPAIGN_MAP, DECOR_MAP, SIGN_MAP } from '../data/decor';
import { getLine } from '../data/lines';
import { SUPPLIER_MAP } from '../data/suppliers';
import type { GameState, Shop, StaffRole } from '../types';
import { activeCategories, unitCost, needsDept } from './demand';
import { shopValue } from './finance';
import { createShop, openingCost, initProducts, ensureCompetitors } from './init';
import { postJobAd, severance, ROLE_INFO } from './staff';
import { HOURS_UNLOCK_DAY, hoursUnlocked } from './hours';
import { addLog, chance, clamp, fmtTL, P, pick, randInt, randRange, spend, uid, hitap, ek, numEk, pl } from './util';
import { askidaName, hasVeresiye } from './lineText';
import { pathUpgrade, usePathDiscount } from './paths';

export type Result = { ok: boolean; msg: string };
const ok = (msg: string): Result => ({ ok: true, msg });
const fail = (msg: string): Result => ({ ok: false, msg });

export const findShop = (s: GameState, id: string) => s.shops.find((x) => x.id === id);

function need(s: GameState, cost: number): boolean {
  return s.cash >= cost;
}

// ---------- Patron ----------
export function setOwnerShop(s: GameState, shopId: string | null): Result {
  s.owner.shopId = shopId;
  const sh = shopId ? findShop(s, shopId) : null;
  return ok(sh ? `Artık ${ek(sh.name, 'de')} tezgahın başındasın.` : 'Artık dükkanlarda çalışmıyorsun. İşleri uzaktan yönetiyorsun.');
}

export function takeVacation(s: GameState, days: number): Result {
  if (s.owner.awayUntil > s.day) return fail('Zaten uzaktasın.');
  const cost = P(s, days <= 3 ? 12000 : 35000);
  if (!need(s, cost)) return fail('Tatile gidecek paran yok.');
  spend(s, cost, 'other');
  s.owner.awayUntil = s.day + days;
  s.owner.awayReason = 'tatil';
  s.flags.vacations = ((s.flags.vacations as number) ?? 0) + 1;
  addLog(s, `🏖️ ${days} günlük tatile çıktın. ${pl(s, 'Dükkanlar', 'Dükkan')} bir süre sensiz.`, 'info');
  return ok('İyi tatiller! Stresin düşecek.');
}

// ---------- Fiyat & ürün ----------
export function setPrice(s: GameState, shopId: string, catId: string, mult: number): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  const p = sh.products[catId];
  if (!p) return fail('Ürün yok');
  const old = p.priceMult;
  p.priceMult = clamp(Math.round(mult * 100) / 100, 0.6, 2.5);
  // ani büyük zam müşteride algı bırakır
  if (p.priceMult - old > 0.15) sh.priceShock = clamp(sh.priceShock + (p.priceMult - old) * 0.1, 0, 0.15);
  return ok('Fiyat güncellendi.');
}

export function setAllPrices(s: GameState, shopId: string, mult: number): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  for (const id of Object.keys(sh.products)) setPrice(s, shopId, id, mult);
  return ok(`Tüm fiyatlar piyasanın ${Math.round(mult * 100)}%'i yapıldı.`);
}

export function toggleCategory(s: GameState, shopId: string, catId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  sh.products[catId].enabled = !sh.products[catId].enabled;
  return ok(sh.products[catId].enabled ? 'Satışa açıldı.' : 'Satıştan kaldırıldı.');
}

export function setShopHours(s: GameState, shopId: string, open: number, close: number): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  if (!hoursUnlocked(s)) return fail(`Çalışma saatlerini ${HOURS_UNLOCK_DAY}. günden sonra değiştirebilirsin.`);
  open = Math.round(clamp(open, 0, 23));
  close = Math.round(clamp(close, open + 6, 24));
  if (close - open < 6) return fail('Dükkan en az 6 saat açık kalmalı.');
  sh.open = open;
  sh.close = close;
  const len = close - open;
  sh.hours = len <= 11 ? 0 : len <= 15 ? 1 : 2;
  return ok('Çalışma saatleri güncellendi.');
}

export function setShopSetting<K extends 'hours' | 'sundayOpen' | 'sktPolicy' | 'stockPolicy' | 'autoOrder' | 'veresiye' | 'askidaEkmek'>(s: GameState, shopId: string, key: K, value: Shop[K]): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  // iş koluna uymayan politika açılmaz (çiçekçide askıda, emlakçıda veresiye olmaz); kapatmak her zaman serbest
  if (key === 'askidaEkmek' && value && !askidaName(sh.lineId)) return fail('Bu iş kolunda askıda uygulaması olmaz.');
  if (key === 'veresiye' && value && !hasVeresiye(sh.lineId)) return fail('Bu iş kolunda veresiye yazılmaz.');
  sh[key] = value;
  if (key === 'veresiye' && value) addLog(s, `📒 ${ek(sh.name, 'de')} veresiye defteri açıldı. Mahalle memnun, tahsilat riskli.`, 'info', sh.id);
  if (key === 'askidaEkmek' && value) addLog(s, `🍞 ${ek(sh.name, 'de')} “${askidaName(sh.lineId)!.toLocaleLowerCase('tr')}” uygulaması başladı. Mahallede adın hayırla anılıyor.`, 'good', sh.id);
  return ok('Ayar kaydedildi.');
}

export function renameCost(s: GameState, sh: Shop) {
  const legal = { sahis: 1, limited: 2.5, anonim: 5, holding: 8 }[s.company.legalForm];
  return Math.round(P(s, 12000) * (1 + sh.tier * 1.5) * legal + signCost(s, sh, sh.sign));
}

export function renameShop(s: GameState, shopId: string, name: string): Result {
  const sh = findShop(s, shopId);
  if (!sh || !name.trim()) return fail('Geçersiz ad.');
  const cost = renameCost(s, sh);
  if (!need(s, cost)) return fail('Yeni tabela için para yok.');
  spend(s, cost, 'marketing');
  sh.name = name.trim().slice(0, 32);
  sh.awareness *= 0.85;
  return ok('Ticaret sicili, vergi dairesi ve belediye işlemleri tamam; yeni tabela asıldı. Bazı müşteriler yeni adı tanımayacak.');
}

// ---------- Tedarik ----------
export function setSupplier(s: GameState, shopId: string, supId: string): Result {
  const sh = findShop(s, shopId);
  const sup = SUPPLIER_MAP[supId];
  if (!sh || !sup) return fail('Geçersiz.');
  if (sup.requires === 'multi' && s.shops.length < 3 && s.company.legalForm === 'sahis') return fail(`${sup.name} küçük esnafla çalışmıyor (3+ dükkan ya da şirket gerekli).`);
  const cutLeft = ((s.flags[`supCut-${sh.id}-${supId}`] as number) ?? -1) - s.day;
  if (cutLeft > 0) return fail(`${sup.name} kötü yorumlar yüzünden seninle çalışmak istemiyor. ${cutLeft} gün sonra tekrar dene.`);
  sh.supplierId = supId;
  if (!s.suppliers[supId]) s.suppliers[supId] = { relation: 45, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 };
  return ok(`Tedarikçi: ${sup.name}`);
}

export function expressOrder(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  const items: Record<string, { qty: number; unitCost: number }> = {};
  let total = 0;
  for (const c of activeCategories(s, sh)) {
    if (c.service) continue;
    const p = sh.products[c.id];
    const onOrder = sh.orders.reduce((a, o) => a + (o.items[c.id]?.qty ?? 0), 0);
    const qty = p.avgSales * (p.targetDays + 1) - p.stock - onOrder;
    if (qty > 0) {
      const uc = unitCost(s, sh, c) * 1.15;
      items[c.id] = { qty, unitCost: uc };
      total += qty * uc;
    }
  }
  if (total <= 0) return fail('Stoklar zaten yeterli.');
  if (!need(s, total)) return fail(`Acil sipariş için ${fmtTL(total)} gerekli.`);
  s.cash -= total;
  sh.orders.push({ id: uid(s, 'or'), arriveDay: s.day + 1, items, supplierId: sh.supplierId });
  return ok(`Acil sipariş verildi (${fmtTL(total)}), yarın sabah gelir.`);
}

// ---------- Pazarlık ----------
export interface NegoSession {
  supId: string;
  patience: number;
  discount: number;
  lines: { who: 'sen' | 'o'; text: string }[];
  done: boolean;
  /** bu görüşmede hangi taktik kaç kez kullanıldı: çay, peşin ve hacim bir kez işe yarar */
  used?: Record<string, number>;
}

/** Aynı pazarlıkta yalnızca bir kez işe yarayan taktikler */
export const ONCE_TACTICS = ['cay', 'nakit', 'hacim'];

export function startNegotiation(s: GameState, supId: string): NegoSession | string {
  const sup = SUPPLIER_MAP[supId];
  const rel = (s.suppliers[supId] ??= { relation: 45, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 });
  if (s.day - rel.lastNegotiation < 60) return `${sup.contact} daha yeni pazarlık ettiğinizi hatırlatıyor. (${60 - (s.day - rel.lastNegotiation)} gün sonra)`;
  if (rel.angryUntil > s.day) return `${sup.contact} telefonlarına çıkmıyor. Aranız bozuk.`;
  const patience = Math.round(2 + rel.relation / 30 + (sup.persona === 'samimi' ? 1 : 0));
  const greet: Record<string, string> = {
    sert: `"Buyur, işim başımdan aşkın. Ne istiyorsun?"`,
    samimi: `"Hoş geldin kardeşim! Otur bir çay iç, nasıl gidiyor işler?"`,
    kurumsal: `"Merhaba, fiyat listemiz güncel. Hangi konuda görüşmek istersiniz?"`,
    kurnaz: `"Ooo patron! Sana özel fiyatlarım var, ama önce sen söyle."`,
  };
  rel.lastNegotiation = s.day;
  return { supId, patience, discount: 0, lines: [{ who: 'o', text: greet[sup.persona] }], done: false, used: {} };
}

export const TACTICS = [
  { id: 'cay', label: '🍵 Çay söyle, hal hatır sor', hint: 'Sabrını artırır, ilişkiyi ısıtır. Bir kez.' },
  { id: 'nakit', label: '💵 “Peşin öderim, iskonto yap”', hint: 'Güvenli, küçük indirim. Bir kez.' },
  { id: 'hacim', label: '📦 “Tüm şubelerin malını senden alırım”', hint: 'Çok dükkanın varsa etkili. Bir kez.' },
  { id: 'blof', label: '🃏 “Rakibin daha ucuza veriyor”', hint: 'Blöf: tutarsa iyi indirim, tutmazsa ters teper. Tekrarı zor yutar.' },
  { id: 'sert', label: '😠 “Bu fiyatla çalışamam!”', hint: 'Yüksek risk, yüksek ödül.' },
  { id: 'anlas', label: '🤝 Anlaş, el sıkış', hint: 'Mevcut indirimi 6 ay için kilitle.' },
] as const;

export function negotiate(s: GameState, session: NegoSession, tactic: string): NegoSession {
  const sup = SUPPLIER_MAP[session.supId];
  const rel = s.suppliers[session.supId];
  const ses: NegoSession = { ...session, lines: [...session.lines], used: { ...(session.used ?? {}) } };
  const say = (who: 'sen' | 'o', text: string) => ses.lines.push({ who, text });
  if (ses.done) return ses;
  const times = (ses.used![tactic] ?? 0) + 1;
  ses.used![tactic] = times;
  const cap = sup.maxDiscount + (rel.relation - 50) / 1000;
  const finish = (msg?: string) => {
    if (msg) say('o', msg);
    rel.discount = Math.max(0, Math.min(ses.discount, cap));
    rel.discountUntil = s.day + 180;
    ses.done = true;
    if (rel.discount > 0) addLog(s, `🤝 ${sup.name} ile %${(rel.discount * 100).toFixed(1)} indirimde anlaşıldı (6 ay).`, 'good');
  };
  const t = TACTICS.find((x) => x.id === tactic);
  if (t) say('sen', t.label.replace(/^\S+\s/, ''));
  // aynı lafı ikinci kez etmek işe yaramaz, sabrı tüketir
  if (times > 1 && ONCE_TACTICS.includes(tactic)) {
    ses.patience -= 1;
    say('o', tactic === 'cay' ? pick(['"Kardeşim çaydan şiştim, fiyatı konuşalım."', '"Üçüncü bardak mı? Beni oyalıyorsun sen."']) : '"Onu az önce konuştuk ya, başka bir şey söyle."');
    if (ses.patience <= 0) finish('"Benim de işim var, son söz bu."');
    return ses;
  }
  switch (tactic) {
    case 'cay':
      ses.patience += 1;
      rel.relation = clamp(rel.relation + 4, 0, 100);
      say('o', pick([`"Eksik olma. Bu aralar mazot fiyatları beni de bitiriyor…"`, `"Valla çocuklar okula başladı, masraf çok. Neyse, sen ne diyorsun?"`, `"Sağ ol. Senin gibi esnaf kalmadı artık."`]));
      break;
    case 'nakit':
      ses.patience -= 1;
      if (rel.relation >= 25 && chance(0.85)) {
        ses.discount += randRange(0.02, 0.035);
        say('o', `"Peşin dediğin için %${numEk((ses.discount * 100).toFixed(1), 'e')} kadar inerim."`);
      } else say('o', '"Herkes peşin diyor, sonra çek yazıyor. Olmaz."');
      break;
    case 'hacim': {
      ses.patience -= 1;
      const n = s.shops.length;
      if (n >= 2) {
        ses.discount += 0.008 * Math.min(n, 8) + 0.01;
        say('o', `"${n} dükkan mı? Hmm… O zaman konuşuruz. %${(ses.discount * 100).toFixed(1)}."`);
      } else {
        rel.relation = clamp(rel.relation - 3, 0, 100);
        say('o', '"Abi tek dükkanla ne hacmi? Güldürme beni."');
      }
      break;
    }
    case 'blof':
      ses.patience -= 1;
      // ikinci blöfü daha zor yutar
      if (chance((sup.persona === 'kurnaz' ? 0.35 : 0.5) / times)) {
        ses.discount += randRange(0.03, 0.05);
        say('o', `"Kim o? … Neyse, seni kaybetmeyeyim. %${(ses.discount * 100).toFixed(1)} olsun."`);
      } else {
        ses.patience -= 1;
        rel.relation = clamp(rel.relation - 10, 0, 100);
        say('o', '"Git o zaman ondan al! Ben öyle fiyat bilmem."');
      }
      break;
    case 'sert': {
      const p = { sert: 0.55, kurnaz: 0.4, samimi: 0.3, kurumsal: 0.2 }[sup.persona];
      if (chance(p)) {
        ses.discount += randRange(0.05, 0.08);
        say('o', `"Tamam tamam, sakin ol! %${(ses.discount * 100).toFixed(1)} son sözüm."`);
        finish();
        return ses;
      }
      rel.relation = clamp(rel.relation - 20, 0, 100);
      rel.angryUntil = s.day + 30;
      ses.discount = 0;
      say('o', '"Bana bu tonda konuşamazsın! Kapı orada."');
      ses.done = true;
      addLog(s, `😤 ${sup.name} ile pazarlık kavgayla bitti. Teslimatlar aksayabilir.`, 'bad');
      return ses;
    }
    case 'anlas':
      finish(ses.discount > 0 ? `"Hayırlı olsun! %${(Math.min(ses.discount, cap) * 100).toFixed(1)} indirim, 6 ay geçerli."` : '"Fiyat listesi neyse o, hayırlı işler."');
      return ses;
  }
  if (ses.discount > cap) {
    ses.discount = cap;
    finish(`"Daha fazlası zarar. %${(cap * 100).toFixed(1)}, al ya da bırak." — ve anlaştınız.`);
  } else if (ses.patience <= 0) finish('"Benim de işim var, son söz bu."');
  return ses;
}

// ---------- Personel ----------
export function hire(s: GameState, shopId: string, candId: string, wage: number, insured: boolean): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  const c = sh.candidates.find((x) => x.id === candId);
  if (!c) return fail('Aday bulunamadı');
  const maxStaff = [4, 8, 16][sh.tier];
  if (sh.staff.length >= maxStaff) return fail(`Bu büyüklükte en fazla ${maxStaff} kişi çalışabilir.`);
  if (c.role === 'mudur' && sh.staff.some((x) => x.role === 'mudur')) return fail('Bu dükkanın zaten müdürü var.');
  const ratio = wage / c.wage;
  if (ratio < 0.85) {
    sh.candidates = sh.candidates.filter((x) => x.id !== candId);
    return fail(`${c.name} teklifi küçümsedi ve başka işe gitti.`);
  }
  if (ratio < 0.97 && chance(0.5)) {
    return fail(`${c.name}: "Bu maaşa olmaz ${hitap(s, 'abi')}, biraz daha."`);
  }
  if (!insured && !c.student && chance(0.3)) return fail(`${c.name} sigortasız çalışmayı kabul etmedi.`);
  const st = { ...c, wage: Math.round(wage), insured, hiredDay: s.day, morale: clamp(60 + (ratio - 1) * 80, 30, 95) };
  sh.staff.push(st);
  if (!s.flags.story1) s.flags.story1 = { id: st.id, shopId: sh.id, day: s.day, stage: 0 };
  if (!s.flags.firstHireName) s.flags.firstHireName = st.name;
  s.flags.hires = ((s.flags.hires as number) ?? 0) + 1;
  sh.candidates = sh.candidates.filter((x) => x.id !== candId);
  addLog(s, `🤝 ${sh.name}: ${st.name} işe başladı (${ROLE_INFO[st.role].name}${insured ? '' : ', sigortasız'}).`, 'info', sh.id);
  return ok(`${st.name} ekibe katıldı.`);
}

export function fire(s: GameState, shopId: string, staffId: string): Result {
  const sh = findShop(s, shopId);
  const st = sh?.staff.find((x) => x.id === staffId);
  if (!sh || !st) return fail('Bulunamadı');
  const sev = severance(s, st);
  spend(s, sev, 'wages');
  sh.staff = sh.staff.filter((x) => x.id !== staffId);
  for (const o of sh.staff) o.morale = clamp(o.morale - 5, 0, 100);
  if (!st.insured && chance(0.25)) {
    s.scheduled.push({ day: s.day + randInt(10, 40), defId: 'sikayet_sgk', shopId, ctx: { name: st.name } });
  }
  addLog(s, `👋 ${sh.name}: ${st.name} işten çıkarıldı${sev ? ` (kıdem tazminatı ${fmtTL(sev)})` : ''}.`, 'info', sh.id);
  return ok('İşten çıkarıldı.');
}

export function giveRaise(s: GameState, shopId: string, staffId: string, pct: number): Result {
  const st = findShop(s, shopId)?.staff.find((x) => x.id === staffId);
  if (!st) return fail('Bulunamadı');
  st.wage = Math.round(st.wage * (1 + pct));
  st.morale = clamp(st.morale + pct * 120, 0, 100);
  return ok(`${ek(st.name, 'e')} %${Math.round(pct * 100)} zam yapıldı.`);
}

export function toggleInsured(s: GameState, shopId: string, staffId: string): Result {
  const st = findShop(s, shopId)?.staff.find((x) => x.id === staffId);
  if (!st) return fail('Bulunamadı');
  st.insured = !st.insured;
  st.morale = clamp(st.morale + (st.insured ? 10 : -12), 0, 100);
  return ok(st.insured ? `${st.name} SGK'lı yapıldı.` : `${st.name} artık sigortasız. Denetimde yakalanırsan ceza büyük.`);
}

export function trainStaff(s: GameState, shopId: string, staffId: string): Result {
  const st = findShop(s, shopId)?.staff.find((x) => x.id === staffId);
  if (!st) return fail('Bulunamadı');
  if (st.skill >= 5) return fail('Zaten usta.');
  const cost = P(s, 6000 * st.skill);
  if (!need(s, cost)) return fail('Kurs ücreti için para yok.');
  spend(s, cost, 'wages');
  st.skill += 1;
  st.trainingUntil = s.day + 5;
  st.morale = clamp(st.morale + 8, 0, 100);
  return ok(`${st.name} 5 günlük kursa gitti. Dönüşte yetenek ${st.skill}.`);
}

export function jobAd(s: GameState, shopId: string, role: StaffRole, level: 0 | 1 | 2 | 3): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Dükkan yok');
  const cost = P(s, 1500 + level * 2500);
  if (!need(s, cost)) return fail('İlan parası yok.');
  spend(s, cost, 'marketing');
  postJobAd(s, sh, role, level);
  return ok('İlan yayınlandı, başvurular geldi.');
}

// ---------- Ekipman & dekor ----------
export function buyAddon(s: GameState, shopId: string, addonId: string): Result {
  const sh = findShop(s, shopId);
  const a = ADDON_MAP[addonId];
  if (!sh || !a) return fail('Geçersiz');
  if (sh.addons.includes(addonId)) return fail('Zaten var.');
  const cost = P(s, a.cost) * (1 + sh.tier * 0.5);
  if (!need(s, cost)) return fail('Nakit yetmiyor.');
  spend(s, cost, 'investment');
  sh.invested += cost * 0.6;
  sh.addons.push(addonId);
  if (addonId === 'tekel') initProducts(s, sh);
  return ok(`${a.name} eklendi.`);
}

export function removeAddon(s: GameState, shopId: string, addonId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  sh.addons = sh.addons.filter((x) => x !== addonId);
  return ok('Kaldırıldı.');
}

export function repairCost(s: GameState, sh: Shop) {
  const line = getLine(sh.lineId);
  return Math.round(P(s, line.tiers[sh.tier].cost * 0.12) * ((100 - sh.equipment.condition) / 100 + (sh.equipment.broken ? 0.3 : 0)));
}

export function repairEquipment(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const cost = repairCost(s, sh);
  if (cost <= 0) return fail('Ekipman zaten iyi durumda.');
  if (!need(s, cost)) return fail('Tamir parası yok.');
  spend(s, cost, 'repairs');
  sh.equipment.condition = 100;
  sh.equipment.broken = false;
  sh.equipment.brokenUntil = 0;
  return ok('Bakım yapıldı, ekipman tıkır tıkır.');
}

export function equipmentUpgradeCost(s: GameState, sh: Shop) {
  return Math.round(P(s, getLine(sh.lineId).tiers[sh.tier].cost * 0.45) * (sh.equipment.level + 1));
}

export function upgradeEquipment(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  if (sh.equipment.level >= 2) return fail('En iyi ekipman zaten sende.');
  const cost = equipmentUpgradeCost(s, sh);
  if (!need(s, cost)) return fail('Nakit yetmiyor.');
  spend(s, cost, 'investment');
  sh.invested += cost * 0.8;
  sh.equipment.level += 1;
  sh.equipment.condition = 100;
  sh.equipment.broken = false;
  return ok('Yeni nesil ekipman kuruldu: daha az arıza, daha uzun ömür.');
}

export function maintainCost(s: GameState, sh: Shop) {
  return Math.round(P(s, (DECOR_MAP[sh.decor.style]?.cost ?? 60000) * 0.25) * ((100 - sh.decor.condition) / 100) * (1 + sh.tier * 0.6));
}

export function maintainDecor(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const cost = maintainCost(s, sh);
  if (cost <= 0) return fail('Dükkan zaten pırıl pırıl.');
  if (!need(s, cost)) return fail('Boya badana parası yok.');
  spend(s, cost, 'repairs');
  sh.decor.condition = 100;
  sh.windowsBroken = false;
  if (sh.graffiti?.kind === 'tag') sh.graffiti = undefined;
  return ok('Boya badana yapıldı, dükkan yeni gibi.');
}

export function restyleCost(s: GameState, sh: Shop, styleId: string) {
  return Math.round(P(s, DECOR_MAP[styleId].cost) * (1 + sh.tier * 0.8) * (0.8 + 0.2 * getCity(sh.cityId).cost));
}

export function restyle(s: GameState, shopId: string, styleId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh || !DECOR_MAP[styleId]) return fail('Geçersiz');
  if (sh.decor.style === styleId) return fail('Zaten bu tarzda.');
  const cost = restyleCost(s, sh, styleId);
  if (!need(s, cost)) return fail('Nakit yetmiyor.');
  spend(s, cost, 'investment');
  sh.invested += cost * 0.7;
  sh.decor = { style: styleId, condition: 100 };
  sh.graffiti = undefined;
  sh.closedUntil = s.day + 5;
  sh.closedReason = 'Dekorasyon yenileniyor';
  sh.windowsBroken = false;
  addLog(s, `🎨 ${sh.name} ${DECOR_MAP[styleId].name} tarzında yenileniyor (5 gün kapalı).`, 'info', sh.id);
  return ok('Tadilat başladı.');
}

// ---------- Reyonlar & tabela ----------
export function deptCost(s: GameState, sh: Shop, catId: string) {
  const line = getLine(sh.lineId);
  const c = line.categories.find((x) => x.id === catId);
  if (!c) return 0;
  const base = line.tiers[1].cost * ((c.minTier ?? 0) >= 2 ? 0.25 : 0.15) * (c.imported ? 0.8 : 1);
  return Math.round(P(s, base) * (0.75 + 0.25 * getCity(sh.cityId).cost));
}

export function buyDept(s: GameState, shopId: string, catId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const c = getLine(sh.lineId).categories.find((x) => x.id === catId);
  if (!c || !needsDept(c)) return fail('Bu bölüm için kurulum gerekmiyor.');
  if (sh.depts.includes(catId)) return fail('Bu reyon zaten var.');
  if ((c.minTier ?? 0) > sh.tier) return fail(`Bu reyon için dükkanın en az “${getLine(sh.lineId).tiers[c.minTier ?? 0].name}” olmalı.`);
  if (c.imported && !s.company.importLicense) return fail('İthal ürünler için önce ithalat yetki belgesi al (Şirket sekmesi).');
  if (c.tekel && !sh.addons.includes('tekel')) return fail('Önce tekel belgesi gerekli.');
  const cost = deptCost(s, sh, catId);
  if (!need(s, cost)) return fail(`Reyon kurulumu için ${fmtTL(cost)} gerekli.`);
  spend(s, cost, 'investment');
  sh.invested += cost * 0.7;
  sh.depts.push(catId);
  initProducts(s, sh);
  addLog(s, `🧺 ${sh.name}: “${c.name}” açıldı!`, 'good', sh.id);
  return ok(`${c.name} kuruldu.`);
}

export function signCost(s: GameState, sh: Shop, signId: string) {
  return Math.round(P(s, SIGN_MAP[signId]?.cost ?? 0) * (1 + sh.tier * 0.6));
}

export function setSignStyle(s: GameState, shopId: string, font: string, fg: string, bg: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const cost = Math.round(P(s, 5000) * (1 + sh.tier * 0.6));
  if (!need(s, cost)) return fail('Tabelacıya verecek para yok.');
  spend(s, cost, 'marketing');
  sh.signFont = font;
  sh.signFg = fg;
  sh.signBg = bg;
  return ok('Tabelacı yeni tasarımı boyadı.');
}

export function setSign(s: GameState, shopId: string, signId: string): Result {
  const sh = findShop(s, shopId);
  const sg = SIGN_MAP[signId];
  if (!sh || !sg) return fail('Geçersiz');
  if (sh.sign === signId) return fail('Zaten bu tabela var.');
  const cost = signCost(s, sh, signId);
  if (!need(s, cost)) return fail('Nakit yetmiyor.');
  spend(s, cost, 'marketing');
  sh.invested += cost * 0.5;
  sh.sign = signId;
  return ok(`Yeni tabela asıldı: ${sg.name}.`);
}

// ---------- Büyüme / küçülme ----------
export function tierUpgradeCost(s: GameState, sh: Shop) {
  const line = getLine(sh.lineId);
  const next = line.tiers[sh.tier + 1];
  if (!next) return 0;
  const disc = (s.flags[`upgDiscount-${sh.id}`] ?? -1) > s.day ? 0.6 : 1;
  return Math.round(P(s, next.cost) * (0.75 + 0.25 * getCity(sh.cityId).cost) * Math.min(disc, pathUpgrade(s)));
}

export function canUpgradeTier(s: GameState, sh: Shop): Result {
  const line = getLine(sh.lineId);
  const next = line.tiers[sh.tier + 1];
  if (!next) return fail('En büyük seviyedesin.');
  if (sh.reputation < next.minRep) return fail(`İtibar en az ${next.minRep} olmalı.`);
  if (s.day - sh.openedDay < 90) return fail('Dükkan en az 3 aylık olmalı.');
  if ((s.flags[`upg-${sh.id}`] ?? -999) > s.day - 120) return fail('Son tadilattan beri 4 ay geçmeli.');
  return ok('');
}

export function upgradeTier(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const c = canUpgradeTier(s, sh);
  if (!c.ok) return c;
  const line = getLine(sh.lineId);
  const cost = tierUpgradeCost(s, sh);
  if (!need(s, cost)) return fail(`Büyüme için ${fmtTL(cost)} gerekli. Kredi düşünebilirsin.`);
  spend(s, cost, 'investment');
  sh.invested += cost;
  if (pathUpgrade(s) < 1 && (s.flags[`upgDiscount-${sh.id}`] ?? -1) <= s.day) usePathDiscount(s, 'buyut');
  const from = line.tiers[sh.tier];
  const to = line.tiers[sh.tier + 1];
  sh.rent = Math.round((sh.rent * to.rentMult) / from.rentMult);
  s.flags.deposits = ((s.flags.deposits as number) ?? 0) + sh.rent;
  sh.tier += 1;
  sh.closedUntil = s.day + 7;
  sh.closedReason = `${to.name} için tadilat`;
  sh.decor.condition = 100;
  sh.awareness = Math.min(100, sh.awareness + 8);
  s.flags[`upg-${sh.id}`] = s.day;
  if (!sh.usesBrand && sh.name.toLowerCase().includes(from.name.split(' ')[0].toLowerCase())) sh.name = sh.name.replace(new RegExp(from.name.split(' ')[0], 'i'), to.name.split(' ')[0]);
  initProducts(s, sh);
  addLog(s, `🏗️ ${sh.name} büyüyor: artık bir ${to.name}! (7 gün tadilat)`, 'good', sh.id);
  return ok(`${to.name} seviyesine geçildi.`);
}

export function downgradeTier(s: GameState, shopId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  if (sh.tier === 0) return fail('Daha fazla küçülemezsin. Kapatmayı düşünebilirsin.');
  const line = getLine(sh.lineId);
  const from = line.tiers[sh.tier];
  const to = line.tiers[sh.tier - 1];
  const refund = Math.round(P(s, from.cost) * 0.25);
  s.cash += refund; // sermaye geri dönüşü: kazanç değil, vergiye girmez
  sh.rent = Math.round((sh.rent * to.rentMult) / from.rentMult);
  sh.tier -= 1;
  sh.invested = Math.max(0, sh.invested - P(s, from.cost) * 0.6);
  sh.closedUntil = s.day + 3;
  sh.closedReason = 'Küçülme tadilatı';
  sh.reputation = Math.max(0, sh.reputation - 5);
  const maxStaff = [4, 8, 16][sh.tier];
  while (sh.staff.length > maxStaff) {
    const st = sh.staff[sh.staff.length - 1];
    spend(s, severance(s, st), 'wages');
    sh.staff.pop();
  }
  sh.staff = sh.staff.filter((st) => (st.role === 'guvenlik' || st.role === 'temizlik' ? sh.tier >= 1 : true));
  addLog(s, `📉 ${sh.name} küçüldü: ${to.name}. Ekipman satışından ${fmtTL(refund)} geldi, kira düştü.`, 'info', sh.id);
  return ok('Küçülme tamamlandı.');
}

export function openNewShop(s: GameState, lineId: string, nbId: string, name: string, decorStyle: string, sign = 'boya'): Result {
  const cost = openingCost(s, lineId, nbId, decorStyle, sign);
  if (s.shops.length >= 60) return fail('Yönetebileceğin dükkan sınırına ulaştın.');
  if (!need(s, cost.total)) return fail(`Açılış için ${fmtTL(cost.total)} gerekli.`);
  s.cash -= cost.total;
  s.month.investment += cost.equipment + cost.decor + cost.permits + cost.keyMoney;
  s.flags.deposits = ((s.flags.deposits as number) ?? 0) + cost.deposit;
  const sh = createShop(s, { lineId, nbId, name, decorStyle, sign, keyMoney: cost.keyMoney });
  usePathDiscount(s, 'sube');
  const nb = getNb(nbId);
  addLog(s, `🎉 Yeni dükkan: ${sh.name} (${nb.name}, ${getCity(nb.cityId).name}) açıldı!`, 'good', sh.id);
  return ok(`${sh.name} açıldı.`);
}

export function sellValue(s: GameState, sh: Shop) {
  return Math.round(shopValue(s, sh) * 0.6);
}

export function closeShop(s: GameState, shopId: string, reason = 'Devredildi'): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const value = sellValue(s, sh);
  let sev = 0;
  for (const st of sh.staff) sev += severance(s, st);
  s.cash += value - sev;
  // Devir bedelinin dükkana konan sermayeyi aşan kısmı kazançtır, vergiye o girer;
  // gerisi sermayenin geri dönüşü (yoksa satışın %40'ı gelir vergisine gidiyordu).
  s.month.income += Math.max(0, value - sh.invested);
  s.month.wages += sev;
  const dep = Math.round(sh.rent * 2);
  s.flags.deposits = Math.max(0, ((s.flags.deposits as number) ?? 0) - dep);
  s.cash += dep;
  s.shops = s.shops.filter((x) => x.id !== shopId);
  s.closedShops.push({ name: sh.name, lineId: sh.lineId, day: s.day, reason });
  s.stats.shopsClosed += 1;
  if (s.owner.shopId === shopId) s.owner.shopId = s.shops[0]?.id ?? null;
  addLog(s, `🔻 ${sh.name} ${reason.toLowerCase()}. Devir bedeli ${fmtTL(value)}${sev ? `, tazminatlar ${fmtTL(sev)}` : ''}.`, 'bad');
  return ok('Dükkan kapandı.');
}

export function relocateShop(s: GameState, shopId: string, nbId: string): Result {
  const sh = findShop(s, shopId);
  if (!sh) return fail('Geçersiz');
  const nb = getNb(nbId);
  const line = getLine(sh.lineId);
  const cost = Math.round(P(s, line.tiers[sh.tier].cost * 0.35) + nb.rent * s.econ.priceIndex * 2);
  if (!need(s, cost)) return fail(`Taşınma için ${fmtTL(cost)} gerekli.`);
  spend(s, cost, 'investment');
  sh.nbId = nbId;
  sh.cityId = nb.cityId;
  sh.rent = Math.round(nb.rent * s.econ.priceIndex * line.tiers[sh.tier].rentMult);
  sh.rentAnniversary = s.day + 365;
  sh.awareness *= sh.nbId === nbId ? 0.6 : 0.35;
  sh.closedUntil = s.day + 10;
  sh.closedReason = 'Taşınma';
  sh.relocateDeadline = 0;
  sh.landlordMood = randInt(40, 70);
  sh.decor.condition = 100;
  if (sh.usesBrand && s.company.brand.registered) sh.name = `${s.company.brand.name} ${nb.name}`;
  ensureCompetitors(s, sh.lineId, nbId);
  addLog(s, `🚚 ${sh.name} ${ek(nb.name, 'e')} taşınıyor (10 gün).`, 'info', sh.id);
  return ok('Taşınma başladı.');
}

// ---------- Kampanya ----------
export function campaignCost(s: GameState, campId: string, shop?: Shop) {
  const c = CAMPAIGN_MAP[campId];
  const cityF = shop ? 0.7 + 0.3 * getCity(shop.cityId).cost : 1;
  return Math.round(P(s, c.cost) * cityF * (shop ? 1 + shop.tier * 0.4 : 1));
}

export function startCampaign(s: GameState, campId: string, shopId?: string, cityId?: string): Result {
  const c = CAMPAIGN_MAP[campId];
  if (!c) return fail('Geçersiz');
  const pazarlama = s.company.execs.some((e) => e.role === 'pazarlama') ? 1.3 : 1;
  if (c.scope === 'brand') {
    if (!s.company.brand.registered) return fail('Önce marka tescili gerekli.');
    if (c.requires === 'anonim' && !(s.company.legalForm === 'anonim' || s.company.legalForm === 'holding')) return fail('Ulusal reklam için A.Ş. olmalısın.');
    const cost = campaignCost(s, campId);
    if (!need(s, cost)) return fail('Nakit yetmiyor.');
    spend(s, cost, 'marketing');
    if (campId === 'tv') {
      s.company.brand.national = clamp(s.company.brand.national + c.awareness * pazarlama, 0, 100);
      for (const k of Object.keys(s.company.brand.awareness)) s.company.brand.awareness[k] = clamp(s.company.brand.awareness[k] + 8 * pazarlama, 0, 100);
      for (const sh of s.shops.filter((x) => x.usesBrand)) sh.campaigns.push({ id: uid(s, 'cm'), kind: campId, until: s.day + c.days, boost: c.boost, discount: 0 });
    } else {
      const city = cityId ?? s.shops[0]?.cityId;
      if (!city) return fail('Şehir seç.');
      s.company.brand.awareness[city] = clamp((s.company.brand.awareness[city] ?? 0) + c.awareness * pazarlama, 0, 100);
      for (const sh of s.shops.filter((x) => x.usesBrand && x.cityId === city)) sh.campaigns.push({ id: uid(s, 'cm'), kind: campId, until: s.day + c.days, boost: c.boost, discount: 0 });
    }
    addLog(s, `${c.icon} ${c.name} başladı.`, 'info');
    return ok('Reklam yayında.');
  }
  const sh = shopId ? findShop(s, shopId) : undefined;
  if (!sh) return fail('Dükkan seç.');
  if (sh.campaigns.some((x) => x.kind === campId)) return fail('Bu kampanya zaten sürüyor.');
  const cost = campaignCost(s, campId, sh);
  if (!need(s, cost)) return fail('Nakit yetmiyor.');
  spend(s, cost, 'marketing');
  let aw = c.awareness * pazarlama;
  let boost = c.boost;
  const nb = getNb(sh.nbId);
  if (campId === 'sosyal') aw *= 0.7 + nb.pp * 0.1 + (nb.students ?? 0) * 0.5;
  if (campId === 'indirim' || campId === 'birealana') boost = 1 + (boost - 1) * (1.3 - nb.pp * 0.1);
  let msg = `${c.icon} ${c.name} başladı.`;
  if (c.risky) {
    const r = Math.random();
    if (r < 0.2) {
      aw *= 2.2;
      boost += 0.15;
      msg = `🔥 Influencer paylaşımı patladı! ${sh.name} herkesin dilinde.`;
    } else if (r < 0.45) {
      aw *= 0.3;
      boost = 1.02;
      msg = '😐 Influencer paylaşımı pek ilgi görmedi…';
    }
  }
  sh.awareness = clamp(sh.awareness + aw, 0, 100);
  if (c.neighbors) for (const n of sh.neighbors) n.relation = clamp(n.relation + c.neighbors, 0, 100);
  sh.campaigns.push({ id: uid(s, 'cm'), kind: campId, until: s.day + c.days, boost, discount: c.discount });
  addLog(s, `${msg} (${sh.name})`, 'info', sh.id);
  return ok(msg);
}

// ---------- Komşular ----------
export const NEIGHBOR_ACTIONS = [
  { id: 'cay', label: '🍵 Çay ısmarla', cost: 300, rel: 5, needOwner: false },
  { id: 'tavla', label: '🎲 Tavla at', cost: 0, rel: 6, needOwner: true },
  { id: 'hediye', label: '🍬 Tatlı / hediye götür', cost: 2500, rel: 10, needOwner: false },
  { id: 'yardim', label: '🧰 İşine yardım et', cost: 0, rel: 12, needOwner: true },
] as const;

export function neighborAction(s: GameState, shopId: string, nId: string, actId: string): Result {
  const sh = findShop(s, shopId);
  const n = sh?.neighbors.find((x) => x.id === nId);
  const a = NEIGHBOR_ACTIONS.find((x) => x.id === actId);
  if (!sh || !n || !a) return fail('Geçersiz');
  if (s.day - n.lastAction < 7) return fail(`${n.name} ile bu hafta zaten ilgilendin.`);
  if (a.needOwner && s.owner.shopId !== shopId) return fail('Bunun için o dükkanda bizzat bulunmalısın.');
  const cost = P(s, a.cost);
  if (!need(s, cost)) return fail('Para yok.');
  spend(s, cost, 'other');
  n.relation = clamp(n.relation + a.rel + randInt(-2, 2), 0, 100);
  n.lastAction = s.day;
  if (actId === 'tavla') s.owner.stress = clamp(s.owner.stress - 3, 0, 100);
  if (actId === 'yardim') s.owner.stress = clamp(s.owner.stress + 2, 0, 100);
  const lines = [`${n.name}: "Eksik olma komşu!"`, `${n.name}: "Sen ${hitap(s, 'adam')}, belli."`, `${n.name}: "Bir ihtiyacın olursa söyle."`];
  return ok(pick(lines));
}

// ---------- Rakipler ----------
export function inspectCompetitor(s: GameState, compId: string): Result {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c) return fail('Bulunamadı');
  const cost = P(s, 4000);
  if (!need(s, cost)) return fail('Para yok.');
  spend(s, cost, 'marketing');
  c.inspected = true;
  return ok(`${c.name} incelendi: fiyatları ve kalitesi artık görünüyor.`);
}

export function buyoutCompetitorCost(s: GameState, compId: string) {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c) return 0;
  return Math.round(P(s, getLine(c.lineId).tiers[0].cost) * (0.7 + c.health / 100) * (c.isChain ? 4 : 1));
}

export function buyCompetitor(s: GameState, compId: string, keepAsShop: boolean): Result {
  const c = s.competitors.find((x) => x.id === compId);
  if (!c) return fail('Bulunamadı');
  if (c.isChain) return fail('Zincir şubeleri satılık değil.');
  if (c.health > 45) return fail(`${c.name} satmaya hiç niyetli değil.`);
  const cost = buyoutCompetitorCost(s, compId);
  if (!need(s, cost)) return fail(`${fmtTL(cost)} gerekli.`);
  spend(s, cost, 'investment');
  s.competitors = s.competitors.filter((x) => x.id !== compId);
  s.flags.rivalsBought = ((s.flags.rivalsBought as number) ?? 0) + 1;
  if (keepAsShop) {
    const nb = getNb(c.nbId);
    const sh = createShop(s, { lineId: c.lineId, nbId: c.nbId, name: c.name, decorStyle: 'klasik', awareness: 55, reputation: c.reputation });
    sh.rent = Math.round(nb.rent * s.econ.priceIndex);
    addLog(s, `🏪 Rakip ${c.name} devralındı. Artık senin şuben!`, 'good', sh.id);
  } else {
    const mine = s.shops.find((x) => x.nbId === c.nbId && x.lineId === c.lineId);
    if (mine) mine.awareness = clamp(mine.awareness + 12, 0, 100);
    addLog(s, `🔒 Rakip ${c.name} satın alınıp kapatıldı. Müşterileri sana yöneliyor.`, 'good');
  }
  return ok('Rakip devralındı.');
}

// ---------- Politika ----------
export function setTaxPolicy(s: GameState, p: 0 | 1 | 2): Result {
  s.taxPolicy = p;
  return ok(['Her satışa fiş/fatura: dürüst esnaf.', 'Bazı satışlar kayıt dışı. Denetim riski var.', 'Çoğu satış kayıt dışı. Yakalanırsan ağır ceza ve hapis riski!'][p]);
}

export function joinEsnafOdasi(s: GameState): Result {
  if (s.company.esnafOdasi) return fail('Zaten üyesin.');
  const cost = P(s, 3000);
  if (!need(s, cost)) return fail('Para yok.');
  spend(s, cost, 'other');
  s.company.esnafOdasi = true;
  return ok('Esnaf odasına üye oldun: hukuki destek ve dayanışma.');
}

export function allowedSuppliers(s: GameState, lineId: string) {
  return Object.values(SUPPLIER_MAP).filter((x) => x.lineId === lineId);
}

void randRange;
