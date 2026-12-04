import { getLine } from '../data/lines';
import type { GameState, Loan, Shop } from '../types';
import { activeCategories } from './demand';
import { P, clamp, uid, addLog, diff } from './util';
import { hoursUtility } from './hours';
import { portfolioValue } from './invest';
import { pathOverdraft } from './paths';

export function overdraftLimit(s: GameState) {
  return Math.round(P(s, 120000) * (0.4 + s.company.creditScore / 50) * (1 + s.shops.length * 0.3) * diff(s).overdraft * pathOverdraft(s));
}

export function avgMonthlyRevenue(s: GameState, months = 3) {
  const m = s.monthly.slice(-months);
  if (!m.length) return s.month.revenue;
  return m.reduce((a, r) => a + r.revenue, 0) / m.length;
}

/** Bankanın gördüğü (beyan edilen) ciro */
export function declaredRevenue(s: GameState) {
  const u = [0, 0.25, 0.55][s.taxPolicy];
  return avgMonthlyRevenue(s) * (1 - u);
}

export function stockValue(shop: Shop) {
  return Object.values(shop.products).reduce((a, p) => a + p.stock * p.avgCost, 0);
}

export function shopValue(s: GameState, shop: Shop) {
  const ageYears = (s.day - shop.openedDay) / 365;
  const depreciated = shop.invested * Math.max(0.25, 1 - ageYears * 0.12) * (0.6 + 0.4 * shop.equipment.condition / 100);
  const goodwill = Math.max(0, shop.lastMonth.profit) * 8 * (shop.reputation / 70);
  return depreciated + goodwill + stockValue(shop);
}

export function totalDebt(s: GameState) {
  return s.loans.reduce((a, l) => a + l.balance, 0);
}

export function netWorth(s: GameState) {
  const shops = s.shops.reduce((a, sh) => a + shopValue(s, sh), 0);
  const brand = s.company.brand.registered ? P(s, 200000) * (1 + s.company.brand.national / 10) : 0;
  const factory = [0, 0, P(s, 1500000), P(s, 10000000)][s.company.production];
  const franchise = s.company.franchises.reduce((a, f) => a + f.royalty * s.econ.priceIndex * 12, 0);
  const deposits = (s.flags.deposits as number) ?? 0;
  const abroad = s.company.abroad.reduce((a, x) => a + Math.max(0, x.lastProfitUsd) * 12 * s.econ.usd + 400000 * s.econ.usd, 0);
  const gross = s.cash + shops + brand + factory + franchise + deposits + abroad + portfolioValue(s) - totalDebt(s);
  return gross * (gross > 0 ? s.company.ownership : 1);
}

export const realValue = (s: GameState, v: number) => v / s.econ.priceIndex;

// ---------- Krediler ----------
export interface LoanOffer {
  kind: Loan['kind'];
  name: string;
  desc: string;
  monthlyRate: number;
  max: number;
  terms: number[];
  available: boolean;
  reason?: string;
}

export function loanOffers(s: GameState): LoanOffer[] {
  const rev = declaredRevenue(s);
  const cs = s.company.creditScore;
  const finans = s.company.execs.some((e) => e.role === 'finans') ? 0.9 : 1;
  const base = s.econ.rate / 12;
  const debt = totalDebt(s);
  const ltd = s.company.legalForm !== 'sahis';
  const offers: LoanOffer[] = [];
  const esnafUsed = s.loans.some((l) => l.kind === 'esnaf') || s.flags.esnafLoanUsed;
  offers.push({
    kind: 'esnaf',
    name: 'Esnaf Destek Kredisi',
    desc: 'Devlet destekli, düşük faizli. Sadece şahıs işletmelerine ve bir kez.',
    monthlyRate: Math.max(0.012, base * 0.55),
    max: Math.round(P(s, 600000) * (0.6 + cs / 100)),
    terms: [12, 24, 36],
    available: !esnafUsed && s.company.legalForm === 'sahis' && cs >= 30,
    reason: esnafUsed ? 'Bu destekten zaten yararlandın.' : s.company.legalForm !== 'sahis' ? 'Sadece şahıs işletmeleri.' : cs < 30 ? 'Kredi notun çok düşük.' : undefined,
  });
  const tMax = Math.max(P(s, 250000), rev * (1.5 + cs / 25)) - debt * 0.5;
  offers.push({
    kind: 'ticari',
    name: 'Ticari Kredi',
    desc: 'Bankadan klasik işletme kredisi. Limit beyan ettiğin ciroya ve kredi notuna bağlı.',
    monthlyRate: (base + 0.012 + (60 - cs) * 0.0002) * finans,
    max: Math.round(Math.max(0, tMax)),
    terms: [6, 12, 24, 36],
    available: cs >= 25 && tMax > P(s, 50000),
    reason: cs < 25 ? 'Kredi notun bankaları ürkütüyor.' : tMax <= P(s, 50000) ? 'Mevcut borcun limiti doldurmuş.' : undefined,
  });
  const yMax = rev * (4 + cs / 15) - debt * 0.5;
  offers.push({
    kind: 'yatirim',
    name: 'Yatırım Kredisi',
    desc: 'Şube açma, fabrika, büyüme için uzun vadeli kredi. Şirketleşmiş olmalısın.',
    monthlyRate: (base + 0.006 + (60 - cs) * 0.00015) * finans,
    max: Math.round(Math.max(0, yMax)),
    terms: [24, 36, 48, 60],
    available: ltd && cs >= 40 && yMax > P(s, 500000),
    reason: !ltd ? 'Limited veya Anonim şirket olmalısın.' : cs < 40 ? 'Kredi notun en az 40 olmalı.' : 'Ciro ve borç durumun yetersiz.',
  });
  offers.push({
    kind: 'tefeci',
    name: 'Mahalledeki “Tanıdık” (Tefeci)',
    desc: 'Soru sormaz, evrak istemez. Aylık %12 faiz. Ödeyemezsen… kapına gelirler.',
    monthlyRate: 0.12,
    max: Math.round(P(s, 400000) + rev * 0.5),
    terms: [3, 6],
    available: true,
  });
  return offers;
}

export function installmentFor(amount: number, r: number, months: number) {
  if (r <= 0) return amount / months;
  return (amount * r) / (1 - Math.pow(1 + r, -months));
}

export function takeLoan(s: GameState, offer: LoanOffer, amount: number, months: number) {
  const amt = Math.round(clamp(amount, 0, offer.max));
  if (amt <= 0) return false;
  const inst = Math.round(installmentFor(amt, offer.monthlyRate, months));
  const loan: Loan = {
    id: uid(s, 'ln'),
    kind: offer.kind,
    name: offer.name,
    principal: amt,
    balance: amt,
    monthlyRate: offer.monthlyRate,
    monthsLeft: months,
    installment: inst,
    missed: 0,
    takenDay: s.day,
  };
  s.loans.push(loan);
  s.cash += amt;
  if (offer.kind === 'esnaf') s.flags.esnafLoanUsed = true;
  if (offer.kind === 'tefeci') {
    s.company.creditScore = Math.max(0, s.company.creditScore - 3);
    s.flags.tefeciTaken = (s.flags.tefeciTaken ?? 0) + 1;
  }
  addLog(s, `💳 ${offer.name}: ${amt.toLocaleString('tr-TR')} ₺ çekildi (${months} ay, taksit ${inst.toLocaleString('tr-TR')} ₺).`, 'money');
  return true;
}

export function prepayLoan(s: GameState, loanId: string) {
  const loan = s.loans.find((l) => l.id === loanId);
  if (!loan) return false;
  const fee = loan.kind === 'tefeci' ? 0 : loan.balance * 0.02;
  const total = loan.balance + fee;
  if (s.cash < total) return false;
  s.cash -= total;
  s.month.interest += fee;
  s.loans = s.loans.filter((l) => l.id !== loanId);
  // kredi notu ancak bir süre düzenli ödenmiş krediyi kapatınca yükselir (çek-kapat döngüsüyle not şişirilemesin)
  const seasoned = s.day - loan.takenDay >= 90;
  if (seasoned) s.company.creditScore = Math.min(100, s.company.creditScore + 2);
  addLog(s, `✅ ${loan.name} erken kapatıldı${seasoned ? '' : '. Kısa sürede kapandığı için kredi notuna etkisi olmadı'}.`, 'good');
  return true;
}

export function monthlyFixedCosts(s: GameState) {
  const forms = { sahis: 6000, limited: 15000, anonim: 45000, holding: 150000 };
  const accountant = P(s, forms[s.company.legalForm]);
  const bagkur = s.company.legalForm === 'sahis' ? P(s, 9000) : P(s, 4000);
  const execs = s.company.execs.reduce((a, e) => a + e.wage, 0);
  const oda = s.company.esnafOdasi ? P(s, 600) : 0;
  return { accountant, bagkur, execs, oda, total: accountant + bagkur + execs + oda };
}

export function shopMonthlyRunning(s: GameState, shop: Shop) {
  const line = getLine(shop.lineId);
  const util = line.utilities * [1, 1.8, 3][shop.tier] * s.econ.costIndex * hoursUtility(shop);
  return { util, rent: shop.rent };
}

export function lowStockCount(s: GameState, shop: Shop) {
  return activeCategories(s, shop).filter((c) => !c.service && shop.products[c.id].stock < shop.products[c.id].avgSales * 0.5).length;
}
