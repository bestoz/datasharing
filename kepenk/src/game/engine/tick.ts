import { CITIES, getNb } from '../data/cities';
import { ADDON_MAP, SIGN_MAP } from '../data/decor';
import { getLine } from '../data/lines';
import { SUPPLIER_MAP } from '../data/suppliers';
import type { GameState, Order, Shop } from '../types';
import {
  activeCategories,
  attractiveness,
  capacity,
  categoryDemandPerCustomer,
  categoryQuality,
  FAIR_PRICE,
  hasRole,
  isWorking,
  marketShare,
  neighborAvg,
  ownerPresent,
  potential,
  QUALITY_EXPECT,
  rivalsOf,
  competitorAttract,
  shopMix,
  shopPrice,
  unitCost,
  FAMILY_END,
  FAMILY_FULL,
  discoverCap,
} from './demand';
import { dailyMacro, dayCtx, monthlyEconomy, updateWeather, type DayCtx } from './economy';
import { checkEndings } from './endings';
import { dailyReviews } from './reviews';
import { complianceMonthly } from './compliance';
import { hoursUtility, ownerHoursStress, staffing } from './hours';
import { ensureTraits } from './traits';
import { rivalsDaily } from './rivals';
import { castDaily, ensureCast } from './cast';
import { weeklySummary } from './weekly';
import { explainMonth, snapMonth, type MonthSnap } from './monthwhy';
import { pactsDaily, regularsDaily } from './midgame';
import { monthlyAbroad } from './abroad';
import { socialMonthly, weeklySocial } from './social';
import { dailyB2B, monthlyB2B, platformDemand, platformMonthly } from './b2b';
import { rollEvents, processScheduled, triggerEvent, checkDeadlines, blockingEvent, expireSoft } from './events';
import { adviceDecisions } from './events_advice';
import { monthlyFixedCosts, netWorth, overdraftLimit, shopValue } from './finance';
import { addCompetitor } from './init';
import { monthlyPartners } from './company';
import { expectedWage, refreshWalkIns, staffCost, makeExec, execAvailable, EXEC_INFO } from './staff';
import { addLog, chance, clamp, dateOf, emptyMonth, fmtMonth, fmtTL, gauss, P, rand, randInt, randRange, spend, earn, uid, ek } from './util';
import { lt } from './lineText';
import { liquidateFor } from './invest';
import { pathRegulars, pathSkill, pathStress } from './paths';
import { pressure, PRESSURE_NOTES } from './pressure';

export function advanceDay(s: GameState) {
  if (s.ending) return;
  if (blockingEvent(s)) return;
  s.pendingEvents = s.pendingEvents.filter((e) => !e.result);
  s.day += 1;
  expireSoft(s);
  if (s.day % 365 === 0 && PRESSURE_NOTES[s.day / 365]) addLog(s, PRESSURE_NOTES[s.day / 365], 'info');
  const ctx = dayCtx(s.day);
  if (dateOf(s.day).getUTCDate() === 1) monthlyUpdate(s);
  updateWeather(s, ctx);
  dailyMacro(s);
  rivalsDaily(s);
  pactsDaily(s);
  castDaily(s, (a) => earn(s, a, 'income'), (t, id) => addLog(s, t, 'good', id));
  for (const shop of [...s.shops]) simulateShop(s, shop, ctx);
  familyDaily(s);
  ownerDaily(s, ctx);
  brandDaily(s);
  weeklySummary(s);
  processScheduled(s);
  checkDeadlines(s);
  adviceDecisions(s, (id, sh) => triggerEvent(s, id, sh));
  rollEvents(s, ctx);
  const nw = netWorth(s);
  s.peakNetWorth = Math.max(s.peakNetWorth, nw / s.econ.priceIndex);
  const todayRev = s.shops.reduce((a, sh) => a + (sh.stats[sh.stats.length - 1]?.day === s.day ? sh.stats[sh.stats.length - 1].revenue : 0), 0);
  s.history.push({ day: s.day, cash: Math.round(s.cash), netWorth: Math.round(nw), revenue: Math.round(todayRev) });
  // en zor an: kasanın (bugünün parasıyla) en dibe vurduğu gün
  const realCash = s.cash / s.econ.priceIndex;
  const mc = s.flags.minCash as { v: number; day: number } | undefined;
  if (s.day > 3 && (!mc || realCash < mc.v)) s.flags.minCash = { v: Math.round(realCash), day: s.day };
  if (s.history.length > 730) s.history.shift();
  checkEndings(s);
}

function accrue(s: GameState, key: keyof GameState['payables'], amount: number, monthCat: 'rent' | 'wages' | 'utilities' | 'other') {
  s.payables[key] += amount;
  s.month[monthCat] += amount;
}

function receiveOrders(s: GameState, shop: Shop) {
  const arrived: Order[] = [];
  shop.orders = shop.orders.filter((o) => {
    if (o.arriveDay <= s.day) {
      arrived.push(o);
      return false;
    }
    return true;
  });
  for (const o of arrived) {
    for (const [cid, it] of Object.entries(o.items)) {
      const p = shop.products[cid];
      if (!p) continue;
      const total = p.stock * p.avgCost + it.qty * it.unitCost;
      p.stock += it.qty;
      p.avgCost = p.stock > 0 ? total / p.stock : it.unitCost;
    }
  }
}

function simulateShop(s: GameState, shop: Shop, ctx: DayCtx) {
  ensureTraits(s, shop.nbId);
  ensureCast(s, shop.nbId);
  const line = getLine(shop.lineId);
  const nb = getNb(shop.nbId);
  const sup = SUPPLIER_MAP[shop.supplierId];
  const staffNow = staffing(s, shop);

  // ---- sabit gider tahakkuku
  accrue(s, 'rent', shop.rent / 30, 'rent');
  let wageDay = 0;
  for (const st of shop.staff) wageDay += staffCost(st) / 30;
  accrue(s, 'wages', wageDay + staffNow.otCostDay, 'wages');
  const util = (line.utilities * [1, 1.8, 3][shop.tier] * s.econ.costIndex * hoursUtility(shop) * ((s.flags.utilMult as number) ?? 1) * (s.flags[`solar-${shop.id}`] ? 0.75 : 1)) / 30;
  accrue(s, 'utilities', util, 'utilities');
  let addonDay = 0;
  for (const a of shop.addons) {
    const def = ADDON_MAP[a];
    if (!def) continue;
    addonDay += (def.monthly * s.econ.priceIndex * (a === 'sigorta' ? 1 + shop.tier * 0.8 : 1)) / 30;
  }
  addonDay += ((SIGN_MAP[shop.sign]?.monthly ?? 0) * s.econ.priceIndex) / 30;
  addonDay += platformMonthly(s, shop) / 30;
  addonDay += complianceMonthly(s, shop) / 30;
  addonDay += socialMonthly(s, shop) / 30;
  addonDay += (shop.depts.length * line.utilities * 0.08 * s.econ.costIndex) / 30;
  accrue(s, 'other', addonDay, 'other');

  receiveOrders(s, shop);
  shop.campaigns = shop.campaigns.filter((c) => c.until > s.day);
  if (shop.equipment.broken && shop.equipment.brokenUntil <= s.day && shop.equipment.brokenUntil > 0) {
    shop.equipment.broken = false;
    shop.equipment.condition = Math.max(shop.equipment.condition, 55);
    addLog(s, `🔧 ${shop.name}: ${line.equipment} tamir edildi.`, 'info', shop.id);
  }
  if (shop.flooded > 0) shop.flooded -= 1;
  if (shop.priceShock > 0) shop.priceShock = Math.max(0, shop.priceShock - 0.004);

  const sunday = ctx.weekday === 0;
  const closedToday = shop.closedUntil > s.day || (sunday && !shop.sundayOpen);
  const present = ownerPresent(s, shop);
  const workers = shop.staff.filter((st) => isWorking(st, s.day) && st.role !== 'guvenlik' && st.role !== 'temizlik');
  const nobody = workers.length === 0 && !present;

  let revenue = 0,
    cogs = 0,
    waste = 0,
    theft = 0,
    customers = 0,
    turned = 0,
    pot = 0,
    share = 0;

  if (!closedToday && !nobody) {
    pot = potential(s, shop, ctx);
    const att = attractiveness(s, shop);
    share = marketShare(s, shop, att.A);
    const cap = capacity(s, shop);
    const demandCust = Math.min(Math.max(0, pot * share * gauss(1, 0.07)), cap * discoverCap(s, shop));
    customers = Math.min(demandCust, cap);
    turned = Math.max(0, demandCust - customers);
    const plat = platformDemand(s, shop, pot * share, cap);
    const online = plat.extra;
    const total = customers + online;
    const mix = shopMix(s, shop);
    let demandValue = 0,
      lostValue = 0;
    for (const c of activeCategories(s, shop)) {
      const prod = shop.products[c.id];
      const dem = total * categoryDemandPerCustomer(s, shop, c, mix.price);
      const price = shopPrice(s, shop, c);
      let sold: number;
      if (c.service) {
        sold = dem;
        if (c.deal) {
          const whole = Math.floor(dem);
          sold = whole + (chance(dem - whole) ? 1 : 0);
          if (sold >= 1 && c.price >= 50000) addLog(s, `${shop.name}: ${c.name.toLocaleLowerCase('tr-TR')} işlemi kapandı! Komisyon ${fmtTL(sold * shopPrice(s, shop, c))}.`, 'money', shop.id);
        }
        const uc = unitCost(s, shop, c);
        cogs += sold * uc;
        s.cash -= sold * uc; // sarf malzeme anında
      } else {
        sold = Math.min(dem, prod.stock);
        prod.stock -= sold;
        cogs += sold * prod.avgCost;
      }
      prod.soldToday = sold;
      prod.lostToday = dem - sold;
      prod.avgSales = prod.avgSales * 0.86 + dem * 0.14;
      revenue += sold * price;
      demandValue += dem * price;
      lostValue += (dem - sold) * price;
    }
    // komisyonlar & veresiye
    if (online > 0 && total > 0) spend(s, revenue * (online / total) * plat.commission, 'other');
    if (shop.addons.includes('sadakat')) revenue *= 0.98;
    if (shop.veresiye) {
      const bad = revenue * (nb.pp <= 2 ? 0.025 : 0.01);
      revenue -= bad;
      s.month.theft += bad;
    }
    if (shop.askidaEkmek) spend(s, P(s, 150), 'other');

    const b2b = dailyB2B(s, shop);
    revenue += b2b.revenue;
    cogs += b2b.cogs;
    s.cash -= b2b.cogs;
    if (b2b.cost) spend(s, b2b.cost, 'other');
    s.cash += revenue;
    s.month.revenue += revenue;
    s.month.cogs += cogs;
    s.stats.totalRevenue += revenue;
    shop.register = revenue * 0.35;

    // çalışan kaçağı
    const managed = present || hasRole(s, shop, 'mudur');
    if (!managed) {
      for (const st of shop.staff) {
        if (st.honesty >= 45 || !isWorking(st, s.day)) continue;
        const skim = revenue * ((45 - st.honesty) / 45) * 0.035 * (shop.addons.includes('pos') ? 0.35 : 1) * (shop.addons.includes('kamera') ? 0.7 : 1);
        s.cash -= skim;
        s.month.theft += skim;
        shop.hiddenLoss += skim;
        theft += skim;
      }
    }

    // itibar hedefi
    const stockout = demandValue > 0 ? lostValue / demandValue : 0;
    const turnedRatio = demandCust > 0 ? turned / demandCust : 0;
    const q = mix.quality;
    let target = 55;
    target += clamp((q - QUALITY_EXPECT[nb.pp]) * 6, -14, 12);
    target += clamp((FAIR_PRICE[nb.pp] - mix.price) * 40, -22, 14);
    target -= turnedRatio * 28 + stockout * 30;
    const avgSkill = workers.length ? workers.reduce((a, w) => a + w.skill, 0) / workers.length : 3;
    target += (avgSkill - 3) * 3;
    if (present) target += 4;
    if (hasRole(s, shop, 'usta')) target += 4;
    if (hasRole(s, shop, 'temizlik')) target += 3;
    if (shop.addons.includes('sadakat')) target += 4;
    if (shop.askidaEkmek) target += 3;
    target += (shop.decor.condition - 60) / 8;
    if (shop.equipment.broken) target -= 8;
    if (shop.windowsBroken) target -= 6;
    if (staffNow.uncovered > 0) target -= (staffNow.uncovered / staffNow.need) * 18;
    target -= shop.expiredRisk * 0.12;
    target = clamp(target, 5, 98);
    shop.reputation = clamp(shop.reputation + (target - shop.reputation) * 0.025 + gauss(0, 0.15), 0, 100);
    dailyReviews(s, shop, { customers, stockout, turned: turnedRatio, priceGap: FAIR_PRICE[nb.pp] - mix.price, qualityGap: q - QUALITY_EXPECT[nb.pp] });
    regularsDaily(shop, { customers, turnedRatio, stockout }, pathRegulars(s));
  }

  // ---- bozulma (SKT)
  const heat = s.econ.weather[shop.cityId] === 'sicak' && !shop.addons.includes('klima') ? 1.4 : 1;
  const fridgeBroken = shop.equipment.broken ? 2.5 : 1;
  const condF = 1 + (100 - shop.equipment.condition) / 250;
  let keptValue = 0;
  for (const c of activeCategories(s, shop)) {
    if (c.service || c.perish <= 0) continue;
    const prod = shop.products[c.id];
    if (prod.stock <= 0) continue;
    const rate = Math.min(0.95, c.perish * (sup?.freshness ?? 1) * heat * fridgeBroken * condF);
    const spoiled = prod.stock * rate;
    const removeFrac = [1, 0.85, 0.4][shop.sktPolicy];
    const removed = spoiled * removeFrac;
    prod.stock -= removed;
    waste += removed * prod.avgCost;
    keptValue += (spoiled - removed) * prod.avgCost;
  }
  s.month.waste += waste;
  const dailyRevRef = Math.max(P(s, 2000), revenue);
  shop.expiredRisk = clamp(shop.expiredRisk * [0.85, 0.93, 0.975][shop.sktPolicy] + (keptValue / dailyRevRef) * 35, 0, 100);

  // ---- raf hırsızlığı
  if (!closedToday) {
    const neighF = neighborAvg(shop) > 70 ? 0.85 : 1;
    const frac =
      0.0011 * nb.crime * (shop.addons.includes('kamera') ? 0.5 : 1) * (present ? 0.75 : 1) * (hasRole(s, shop, 'guvenlik') ? 0.4 : 1) * neighF * (s.flags[`thiefFree-${shop.id}`] > s.day ? 1.5 : 1) * (s.flags[`thiefDeter-${shop.id}`] > s.day ? 0.6 : 1);
    for (const c of activeCategories(s, shop)) {
      if (c.service) continue;
      const prod = shop.products[c.id];
      const lost = prod.stock * frac;
      prod.stock -= lost;
      theft += lost * prod.avgCost;
      s.month.theft += lost * prod.avgCost;
    }
  }

  // ---- yıpranma
  const util2 = customers / Math.max(1, line.tiers[shop.tier].capacity);
  shop.equipment.condition = clamp(shop.equipment.condition - line.wearRate * (0.6 + util2) * [1, 0.72, 0.5][shop.equipment.level], 0, 100);
  shop.decor.condition = clamp(shop.decor.condition - 0.045 * (hasRole(s, shop, 'temizlik') ? 0.55 : 1) * (s.econ.weather[shop.cityId] === 'saganak' ? 1.5 : 1), 0, 100);

  // ---- bilinirlik
  const tabela = SIGN_MAP[shop.sign]?.aw ?? 0;
  const gain = (0.2 + 0.05 * nb.traffic + tabela * 1.5 + (neighborAvg(shop) / 100) * 0.15) * (1 - shop.awareness / 100) * (shop.reputation > 40 ? 1 : 0.5);
  shop.awareness = clamp(shop.awareness + (closedToday ? 0 : gain) - (shop.reputation < 35 ? 0.06 : 0.008), 0, 100);

  // ---- mesai ve eksik personel haberleri
  if (staffNow.uncovered > 0.5 && chance(0.025)) addLog(s, `${shop.name}: bazı saatlerde tezgahta kimse yok, müşteri kapıdan dönüyor. Bir eleman daha al ya da çalışma saatlerini kısalt.`, 'bad', shop.id);
  else if (staffNow.otPerHead >= 1.5 && chance(0.02)) addLog(s, `${shop.name}: çalışanlar her gün ${staffNow.otPerHead.toFixed(1).replace('.', ',')} saat fazla mesai yapıyor. Yorgunlar, moral düşüyor.`, 'bad', shop.id);

  // ---- personel
  const loadRatio = customers / Math.max(1, capacity(s, shop));
  const ik = s.company.execs.some((e) => e.role === 'ik') ? 8 : 0;
  for (const st of shop.staff) {
    const exp = expectedWage(s, st.role, st.skill, shop.cityId);
    let tgt = 55 + clamp((st.wage / exp - 1) * 90, -35, 25) + (present ? 5 : 0) + (hasRole(s, shop, 'mudur') && st.role !== 'mudur' ? 4 : 0) + ik;
    if (loadRatio > 0.97) tgt -= 12;
    if (!st.insured) tgt -= 6;
    if (s.owner.stress > 80 && present) tgt -= 6;
    tgt -= staffNow.otPerHead * 7;
    st.morale = clamp(st.morale + (tgt - st.morale) * 0.03, 0, 100);
    if (isWorking(st, s.day)) {
      const sickP = 0.0018 + (s.econ.pandemicStage === 1 ? 0.008 : 0) + (ctx.month === 0 || ctx.month === 1 ? 0.0015 : 0);
      if (chance(sickP)) {
        st.sickUntil = s.day + randInt(2, 5);
        if (!triggerEvent(s, 'calisan_hasta', shop, { staffId: st.id })) addLog(s, `🤒 ${shop.name}: ${st.name} hastalandı, birkaç gün yok.`, 'bad', shop.id);
      }
    }
  }

  // ---- sosyal medya (haftalık)
  if (shop.social.manager && (s.day - shop.social.since) % 7 === 0) weeklySocial(s, shop);

  // ---- aday havuzu
  if (s.day - shop.candidatesDay >= 7) refreshWalkIns(s, shop);

  // ---- otomatik sipariş
  if (shop.autoOrder && shop.closedUntil <= s.day + 1) autoOrder(s, shop);

  const profit = revenue - cogs - waste - theft - shop.rent / 30 - wageDay - util - addonDay;
  shop.month.revenue += revenue;
  shop.month.cogs += cogs;
  shop.month.customers += customers;
  shop.month.profit += profit;
  shop.stats.push({ day: s.day, customers: Math.round(customers), revenue: Math.round(revenue), profit: Math.round(profit), turned: Math.round(turned), potential: Math.round(pot), share });
  if (shop.stats.length > 90) shop.stats.shift();
}

export function autoOrder(s: GameState, shop: Shop) {
  const sup = SUPPLIER_MAP[shop.supplierId];
  if (!sup) return;
  const lead = sup.lead;
  const pol = [0.6, 1, 1.6][shop.stockPolicy];
  const items: Order['items'] = {};
  let total = 0;
  for (const c of activeCategories(s, shop)) {
    if (c.service) continue;
    const p = shop.products[c.id];
    const onOrder = shop.orders.reduce((a, o) => a + (o.items[c.id]?.qty ?? 0), 0);
    const target = p.avgSales * (p.targetDays * pol + lead);
    const have = p.stock + onOrder;
    if (have < target && target - have >= p.avgSales * 0.25) {
      const qty = target - have;
      const uc = unitCost(s, shop, c);
      items[c.id] = { qty, unitCost: uc };
      total += qty * uc;
    }
  }
  if (total <= 0) return;
  const limit = overdraftLimit(s);
  const room = s.cash + limit * 0.6;
  if (room <= 0) {
    if (!s.flags[`noCash-${shop.id}`] || s.flags[`noCash-${shop.id}`] < s.day - 7) {
      addLog(s, `⚠️ ${shop.name}: Nakit yok, tedarikçiye sipariş verilemedi! ${lt(shop.lineId).goods === 'malzeme' ? 'Malzeme azalıyor.' : 'Raflar boşalıyor.'}`, 'bad', shop.id);
      s.flags[`noCash-${shop.id}`] = s.day;
    }
    return;
  }
  const scale = Math.min(1, room / total);
  for (const k of Object.keys(items)) items[k].qty *= scale;
  total *= scale;
  const rel = s.suppliers[sup.id];
  let delay = 0;
  const reliability = sup.reliability + (rel ? (rel.relation - 50) / 500 : 0) - (rel && rel.angryUntil > s.day ? 0.15 : 0);
  if (chance((1 - reliability) * 0.2)) delay = randInt(1, 3);
  const order: Order = { id: uid(s, 'or'), arriveDay: s.day + lead + delay, items, supplierId: sup.id, delayed: delay > 0 };
  shop.orders.push(order);
  spend(s, total, 'investment');
  // stok alımı yatırım değil; maliyet satışta yazılır. Rapor için geri al:
  s.month.investment -= total;
  if (delay > 0) {
    // ilk ay yeni oyuncuyu küçük aksiliklerle boğma: gecikme yalnızca haberlere düşer
    if (s.day < 30) addLog(s, `🚚 ${sup.name} aradı: sipariş ${delay} gün gecikecek.`, 'info', shop.id);
    else triggerEvent(s, 'sevkiyat_gecikme', shop, { orderId: order.id, delay, value: Math.round(total) });
  }
}

function ownerDaily(s: GameState, ctx: DayCtx) {
  const o = s.owner;
  const shop = s.shops.find((sh) => sh.id === o.shopId);
  const present = shop && o.awayUntil <= s.day;
  let d = 0;
  if (o.awayUntil > s.day) {
    d -= o.awayReason === 'tatil' ? 2.4 : o.awayReason === 'hastane' ? 1.2 : 0.3;
  } else if (present && shop) {
    o.experience += 1;
    if (ctx.weekday === 0 && !shop.sundayOpen) d -= 0.7;
    else d += 0.12 * ownerHoursStress(s, shop);
  } else d -= 0.25;
  const unmanaged = s.shops.filter((sh) => sh.id !== o.shopId && !sh.staff.some((st) => st.role === 'mudur')).length;
  d += 0.035 * unmanaged;
  d += 0.008 * Math.max(0, s.shops.length - 3);
  if (s.company.execs.some((e) => e.role === 'bolge')) d -= 0.03 * Math.min(10, s.shops.length);
  if (s.cash < 0) d += 0.22;
  if (s.loans.some((l) => l.kind === 'tefeci')) d += 0.12;
  if (s.partners.some((p) => p.mood < 30)) d += 0.06;
  d += pathStress(s);
  o.stress = clamp(o.stress + d, 0, 100);
  // tek başına her gün uzun saat: önce uyarılar gelir, dinlenmezsen kalp krizi
  if (o.stress >= 88 && o.awayUntil <= s.day && chance(0.02)) triggerEvent(s, 'hastane', undefined, {}, true);
}

function brandDaily(s: GameState) {
  const b = s.company.brand;
  if (!b.registered) return;
  const byCity: Record<string, Shop[]> = {};
  for (const sh of s.shops) if (sh.usesBrand) (byCity[sh.cityId] ??= []).push(sh);
  const pazarlama = s.company.execs.some((e) => e.role === 'pazarlama') ? 1.3 : 1;
  for (const city of CITIES) {
    const list = byCity[city.id] ?? [];
    const cur = b.awareness[city.id] ?? 0;
    const avgRep = list.length ? list.reduce((a, x) => a + x.reputation, 0) / list.length : 0;
    const target = list.length ? Math.min(95, 12 + 11 * list.length + avgRep * 0.3) : b.national * 0.6;
    b.awareness[city.id] = clamp(cur + (target - cur) * (target > cur ? 0.008 * pazarlama : 0.004), 0, 100);
  }
  const cities = Object.keys(byCity).length;
  const branded = s.shops.filter((x) => x.usesBrand).length + s.company.franchises.length;
  const ntarget = Math.min(92, cities * 5 + branded * 1.6 + s.company.privateLabels.length * 2 + (s.company.production >= 3 ? 10 : 0));
  b.national = clamp(b.national + (ntarget - b.national) * (ntarget > b.national ? 0.004 * pazarlama : 0.002), 0, 100);
}

// ======================= AYLIK =======================
export function monthlyUpdate(s: GameState) {
  const story = s.flags.story1 as { partnerIncome?: number; name?: string } | undefined;
  if (story?.partnerIncome) {
    earn(s, P(s, story.partnerIncome), 'income');
  }
  const prevMonthDay = s.day - 1;
  // 1. tahakkuk eden giderleri öde
  const pay = s.payables;
  s.cash -= pay.rent + pay.wages + pay.utilities + pay.other;
  s.payables = { rent: 0, wages: 0, utilities: 0, other: 0 };

  // 2. şirket sabit giderleri
  const fixed = monthlyFixedCosts(s);
  spend(s, fixed.accountant + fixed.bagkur + fixed.oda, 'other');
  spend(s, fixed.execs, 'wages');

  // 3. krediler
  const limit = overdraftLimit(s);
  let missedAny = false;
  for (const loan of [...s.loans]) {
    const interest = loan.balance * loan.monthlyRate;
    if (s.cash - loan.installment < -limit && loan.kind !== 'akraba') {
      loan.missed += 1;
      missedAny = true;
      loan.balance += interest + loan.installment * 0.05;
      s.company.creditScore = Math.max(0, s.company.creditScore - 8);
      addLog(s, `❌ ${loan.name} taksiti ödenemedi! Gecikme faizi işledi, kredi notun düştü.`, 'bad');
      if (loan.kind === 'tefeci') triggerEvent(s, 'tefeci_tehdit', undefined, { loanId: loan.id }, true);
      else if (loan.missed >= 3) triggerEvent(s, 'haciz', undefined, { loanId: loan.id }, true);
      continue;
    }
    const pay = Math.min(loan.installment, loan.balance + interest);
    s.cash -= pay;
    s.month.interest += interest;
    loan.balance = Math.max(0, loan.balance + interest - pay);
    loan.monthsLeft -= 1;
    if (loan.monthsLeft <= 0 || loan.balance < 1) {
      s.loans = s.loans.filter((l) => l.id !== loan.id);
      addLog(s, `✅ ${loan.name} tamamen ödendi.`, 'good');
      s.company.creditScore = Math.min(100, s.company.creditScore + 4);
    }
  }

  // 4. eksi bakiye faizi
  if (s.cash < 0) spend(s, -s.cash * (s.econ.rate / 12) * 1.6, 'interest');

  // 5. franchise & kendi markan gelirleri
  for (const f of s.company.franchises) {
    f.quality = clamp(f.quality + randRange(-6, 5), 5, 100);
    earn(s, f.royalty * s.econ.priceIndex * (0.5 + f.quality / 100), 'income');
  }
  if (s.company.production >= 2 && s.company.privateLabels.length) {
    const per = s.company.production === 3 ? 70000 : 15000;
    const b2b = s.company.privateLabels.reduce((a, pl) => a + P(s, per) * (0.4 + s.company.brand.national / 50) * (0.6 + pl.quality / 8), 0);
    earn(s, b2b, 'income');
    s.flags.lastB2B = b2b;
  }
  if (s.company.production === 3) spend(s, P(s, 250000), 'utilities');
  else if (s.company.production === 2) spend(s, P(s, 60000), 'utilities');

  monthlyAbroad(s);

  // 6. vergiler
  const m = s.month;
  const gross = m.revenue - m.cogs - m.waste;
  const costs = m.rent + m.wages + m.utilities + m.marketing + m.repairs + m.fines + m.interest + m.other + m.theft;
  const preTax = gross + m.income - costs;
  const kdv = Math.max(0, gross) * 0.07;
  let income = 0;
  if (preTax > 0) {
    if (s.company.legalForm === 'sahis') income = preTax * clamp(0.15 + preTax / P(s, 3000000), 0.15, 0.4);
    else income = preTax * 0.25;
  }
  let tax = (kdv + income) * (s.company.execs.some((e) => e.role === 'finans') ? 0.94 : 1);
  const u = [0, 0.25, 0.55][s.taxPolicy];
  const evaded = tax * u;
  tax -= evaded;
  s.evadedTax += evaded;
  spend(s, tax, 'tax');

  // 7. ortaklar (kâr payı)
  monthlyPartners(s, preTax - tax);

  // 8. rapor
  const profit = m.revenue + m.income - (m.cogs + m.waste + m.theft + m.rent + m.wages + m.utilities + m.marketing + m.repairs + m.fines + m.interest + m.tax + m.other);
  const nw = netWorth(s);
  s.monthly.push({ day: prevMonthDay, label: fmtMonth(prevMonthDay), ...m, profit, cashEnd: s.cash, netWorth: nw });
  if (s.monthly.length > 240) s.monthly.shift();
  s.month = emptyMonth();
  for (const sh of s.shops) {
    sh.lastMonth = { ...sh.month };
    sh.month = { revenue: 0, cogs: 0, customers: 0, profit: 0 };
  }
  {
    const prev = s.monthly[s.monthly.length - 2];
    const deltas: { label: string; text: string; good: boolean }[] = [];
    if (prev) {
      if (prev.revenue > 0) {
        const pct = Math.round(((m.revenue - prev.revenue) / prev.revenue) * 100);
        deltas.push({ label: 'Ciro', text: `${pct >= 0 ? '+' : '−'}%${Math.abs(pct)}`, good: pct >= 0 });
      }
      const dp = profit - prev.profit;
      deltas.push({ label: 'Kâr geçen aya göre', text: `${dp >= 0 ? '+' : '−'}${fmtTL(Math.abs(dp))}`, good: dp >= 0 });
    }
    // kâr neden değişti?
    const snapNow = snapMonth(s, s.day - 31);
    const why = prev ? explainMonth(s, s.monthly[s.monthly.length - 1], prev, snapNow, s.flags.monthSnap as MonthSnap | undefined) : null;
    s.flags.monthSnap = snapNow;
    s.flags.monthWhy = why;
    const base = `Ciro ${fmtTL(m.revenue)}, net ${profit >= 0 ? 'kâr' : 'zarar'} ${fmtTL(Math.abs(profit))}.`;
    s.log.unshift({ id: uid(s, 'm'), day: s.day, title: `${fmtMonth(prevMonthDay)} kapandı`, text: why ? `${base} ${why.sentence}${why.advice ? ` ${why.advice.text}` : ''}` : base, type: profit >= 0 ? 'money' : 'bad', deltas, tab: why?.advice?.tab, shopId: why?.advice?.tab ? why.advice.shopId : undefined });
    if (s.log.length > 250) s.log.length = 250;
  }

  // 9. ekonomi
  for (const n of monthlyEconomy(s)) addLog(s, n, 'news');
  if (s.flags.kurSoku === s.day) triggerEvent(s, 'kur_soku', undefined, {}, true);
  if (s.econ.pandemicStage === 1 && s.flags.pandemicStart === s.day) triggerEvent(s, 'salgin', undefined, {}, true);
  if (s.flags.minWageHike?.day === s.day && s.shops.some((x) => x.staff.length)) triggerEvent(s, 'asgari_ucret', undefined, { hike: s.flags.minWageHike.hike }, true);

  // deprem
  for (const city of CITIES) {
    if (city.quake > 0 && chance(0.0007 * city.quake)) {
      s.flags.quakeCity = city.id;
      s.econ.quakeUntil = s.day + 30;
      triggerEvent(s, 'deprem', undefined, { cityId: city.id, mine: s.shops.some((x) => x.cityId === city.id) }, true);
      break;
    }
  }

  // 10. rakipler
  monthlyCompetitors(s);

  // 11. kira artışları & personel
  for (const sh of s.shops) {
    // kira altı ayda bir güncellenir: ev sahibi TÜFE kadar ister, yılda bir fazlasını da isteyebilir
    const half = sh.rentAnniversary - 182;
    if (s.day >= half && !sh.flagsHalf) {
      sh.flagsHalf = true;
      const infl = s.econ.history.slice(-6).reduce((a, h) => a * (1 + h.inflation), 1) - 1;
      if (infl > 0.02) triggerEvent(s, 'kira_artisi', sh, { infl }, true);
    }
    if (s.day >= sh.rentAnniversary) {
      sh.rentAnniversary += 365;
      sh.flagsHalf = false;
      const infl = s.econ.history.slice(-6).reduce((a, h) => a * (1 + h.inflation), 1) - 1;
      if (chance(0.18 + (60 - sh.landlordMood) / 300)) triggerEvent(s, 'ev_sahibi_zam', sh, { infl }, true); // ilk altı ayın TÜFE'si ara artışta zaten kiraya eklendi
      else triggerEvent(s, 'kira_artisi', sh, { infl }, true);
    }
    for (const st of [...sh.staff]) {
      // yasal asgari ücret
      if (st.insured && st.role !== 'cirak' && st.wage < s.econ.minWage) {
        st.wage = s.econ.minWage;
        addLog(s, `⚖️ ${st.name} asgari ücrete yükseltildi (yasal zorunluluk).`, 'info', sh.id);
      }
      if (st.morale < 22 && chance(0.35)) {
        sh.staff = sh.staff.filter((x) => x.id !== st.id);
        addLog(s, `🚪 ${sh.name}: ${st.name} morali dibe vurdu ve işi bıraktı.`, 'bad', sh.id);
      } else if (st.skill < 5 && chance((0.012 + (st.trainingUntil > 0 ? 0.01 : 0)) * pathSkill(s))) {
        st.skill += 1;
        addLog(s, `⭐ ${st.name} işinde ustalaştı (yetenek ${st.skill}).`, 'good', sh.id);
      }
    }
    // toptan dağıtım
    const mb = monthlyB2B(s, sh);
    if (mb.lateClient) triggerEvent(s, 'b2b_odeme', sh, { cid: mb.lateClient.id }, true);
    // kentsel dönüşüm
    const nb = getNb(sh.nbId);
    if (nb.renewal > 0 && !sh.relocateDeadline && chance(nb.renewal * 0.0035)) triggerEvent(s, 'kentsel_donusum', sh, {}, true);
  }

  // 12. kredi notu
  if (!missedAny) s.company.creditScore = clamp(s.company.creditScore + (s.cash > 0 ? 1 : -2), 0, 100);
  if (s.taxPolicy > 0) s.company.creditScore = clamp(s.company.creditScore - 0.5, 0, 100);

  // 13. icra / iflas sinyali: önce yatırımlar bozdurulur
  if (s.cash < -overdraftLimit(s)) liquidateFor(s, -s.cash);
  if (s.cash < -overdraftLimit(s)) {
    s.overdraftStrikes += 1;
    triggerEvent(s, 'icra', undefined, { strike: s.overdraftStrikes }, true);
  } else if (s.cash >= 0) {
    if (s.overdraftStrikes > 0) s.flags.comeback = true;
    s.overdraftStrikes = 0;
  }

  // 14. vergi denetimi riski
  const auditP = 0.004 + u * 0.05 + Math.min(0.08, s.evadedTax / P(s, 3000000) * 0.02);
  if (s.evadedTax > 0 && chance(auditP)) triggerEvent(s, 'vergi_denetim', s.shops[0], {}, true);

  // 15. yönetici adayları
  s.company.execCandidates = (['bolge', 'satinalma', 'pazarlama', 'finans', 'ik'] as const).filter((r) => execAvailable(s, r) && !s.company.execs.some((e) => e.role === r)).map((r) => makeExec(s, r));
  void EXEC_INFO;
  s.flags.autosave = true;
}

function monthlyCompetitors(s: GameState) {
  const pr = pressure(s);
  for (const c of [...s.competitors]) {
    const myShop = s.shops.find((sh) => sh.nbId === c.nbId && sh.lineId === c.lineId);
    if (!myShop) continue;
    const A = competitorAttract(s, c);
    const others = rivalsOf(s, myShop).reduce((a, x) => a + competitorAttract(s, x), 0) - A;
    const mine = s.shops.filter((sh) => sh.nbId === c.nbId && sh.lineId === c.lineId).reduce((a, sh) => a + attractiveness(s, sh).A, 0);
    c.share = A / (A + others + mine + 0.35);
    if (c.share < 0.08) c.health -= randRange(8, 16);
    else if (c.share < 0.14) c.health -= randRange(2, 6);
    else c.health = Math.min(100, c.health + randRange(2, 6));
    c.reputation = clamp(c.reputation + randRange(-2, 2), 20, 95);
    const pact = !!c.pactUntil && c.pactUntil > s.day;
    // yıllar geçtikçe sağlam rakipler dükkanını yeniler
    if (!c.isChain && c.health >= 50 && c.quality < 4.2 && chance(0.03 * pr)) {
      c.quality = Math.min(4.2, c.quality + 0.25);
      c.reputation = clamp(c.reputation + 3, 20, 90);
      addLog(s, `🛠️ Rakip ${c.name} dükkanını yeniledi, daha iddialı.`, 'bad', myShop.id);
    }
    if (!pact && c.health < 45 && chance(0.25 + 0.1 * pr) && c.priceLevel > 0.84) {
      c.priceLevel -= 0.05;
      addLog(s, `🏷️ Rakip ${c.name} (${getNb(c.nbId).name}) fiyat kırdı!`, 'bad', myShop.id);
      if (chance(0.5)) triggerEvent(s, 'rakip_fiyat', myShop, { compId: c.id });
    }
    const myShare = myShop.stats.length ? myShop.stats[myShop.stats.length - 1].share : 0;
    if (!pact && myShare > 0.3 && chance(0.12 + 0.06 * pr)) {
      c.campaignUntil = s.day + 20;
      addLog(s, `📣 Rakip ${c.name} büyük bir kampanya başlattı.`, 'bad', myShop.id);
    }
    if (c.health < 22 && chance(0.3) && !s.flags[`offered-${c.id}`]) {
      s.flags[`offered-${c.id}`] = true;
      triggerEvent(s, 'rakip_devren', myShop, { compId: c.id });
    }
    // yıllar içinde bazı rakipler emekli olur, devreder
    if (c.health < 60 && chance(0.006)) c.health = 0;
    if (c.health <= 0) {
      s.competitors = s.competitors.filter((x) => x.id !== c.id);
      s.flags.rivalsClosed = ((s.flags.rivalsClosed as number) ?? 0) + 1;
      addLog(s, `🔒 Rakip ${c.name} kepenk indirdi! Müşterileri ortada kaldı.`, 'good', myShop.id);
      myShop.awareness = Math.min(100, myShop.awareness + 5);
    }
  }
  // yeni giriş
  const seen = new Set<string>();
  for (const sh of s.shops) {
    const key = `${sh.nbId}-${sh.lineId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const nb = getNb(sh.nbId);
    const count = s.competitors.filter((c) => c.nbId === sh.nbId && c.lineId === sh.lineId).length;
    const myShare = sh.stats.length ? sh.stats[sh.stats.length - 1].share : 0;
    if (count < nb.competition + (pr >= 0.75 ? 1 : 0) && chance((0.008 + myShare * 0.025) * (1 + pr))) {
      const chain = nb.pp <= 4 && chance(0.3);
      const c = addCompetitor(s, sh.lineId, sh.nbId, chain);
      // geç gelen rakip daha hazırlıklı gelir
      c.quality = Math.min(4.8, c.quality + 0.25 * pr);
      c.reputation = clamp(c.reputation + 5 * pr, 20, 95);
      if (chain) triggerEvent(s, 'zincir_acildi', sh, { compId: c.id }, true);
      else addLog(s, `🆕 ${ek(nb.name, 'de')} yeni rakip açıldı: ${c.name}.`, 'bad', sh.id);
    }
  }
}

export function shopIsOpen(s: GameState, shop: Shop) {
  return shop.closedUntil <= s.day;
}
void rand;
void categoryQuality;
void shopValue;

/** açılış ayları bitince ailenin tezgahtan çekildiğini haber ver */
function familyDaily(s: GameState) {
  const sh = s.shops[0];
  if (!sh || s.flags.familyDone || sh.openedDay > 5) return;
  if (s.day - sh.openedDay === FAMILY_FULL) addLog(s, `👪 Ailen yavaş yavaş kendi işine dönüyor. Birkaç hafta içinde tezgahta yalnız kalacaksın; sıra uzarsa eleman almayı düşün.`, 'info', sh.id);
  if (s.day - sh.openedDay >= FAMILY_END) {
    s.flags.familyDone = true;
    addLog(s, `👪 Açılış ayları bitti, ailen artık tezgahta değil. Bundan sonrası sana ve ekibine kalmış.`, 'info', sh.id);
  }
}
