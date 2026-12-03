// Makul oyuncu botu: danışmanı dinleyen, aşırıya kaçmayan sıradan bir oyuncu gibi oynar.
// Denge ölçümleri için: npx tsx scripts/balance2.ts
import type { GameState, Shop } from '../src/game/types';
import { getNb, getCity, CITIES } from '../src/game/data/cities';
import { getLine } from '../src/game/data/lines';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { capacity, FAIR_PRICE, shopMix } from '../src/game/engine/demand';
import { staffing } from '../src/game/engine/hours';
import { campaignCost, canUpgradeTier, giveRaise, hire, jobAd, maintainDecor, openNewShop, repairEquipment, setPrice, startCampaign, takeVacation, tierUpgradeCost, upgradeTier, fire } from '../src/game/engine/actions';
import { openingCost } from '../src/game/engine/init';
import { expectedWage, staffCost } from '../src/game/engine/staff';
import { estimateShop } from '../src/game/engine/estimate';
import * as M from '../src/game/engine/midgame';

export interface BotOpts {
  expand?: boolean; // ikinci dükkan, büyütme
  careless?: boolean; // danışmana kulak asmayan oyuncu (karşılaştırma için)
  noMid?: boolean; // orta oyun araçlarını kullanmaz
}

const CAP_ROLE: Record<string, number> = { cirak: 0.5, personel: 1, usta: 1.15 };

/** Olay seçimi: iyi seçenek, parası yetiyorsa; riskten ve kötüden kaçın */
export function botEvents(s: GameState, stats: { events: number; byTone: Record<string, number> }, careless = false) {
  for (const ev of [...s.pendingEvents]) {
    if (!ev.result) {
      const ok = ev.choices.map((c, i) => ({ c, i })).filter((x) => !x.c.disabled);
      const pick = ok.find((x) => x.c.tone === 'good') ?? ok.find((x) => !x.c.tone || x.c.tone === 'neutral') ?? ok.find((x) => x.c.tone !== 'bad') ?? ok[0];
      // dikkatsiz oyuncu okumadan rastgele seçer
      const rnd = ok[Math.floor(Math.random() * ok.length)];
      const i = ev.defId === 'icra' ? ev.choices.length - 1 : careless ? rnd?.i ?? 0 : pick?.i ?? 0;
      stats.events++;
      const t = ev.choices[i]?.tone ?? 'neutral';
      stats.byTone[t] = (stats.byTone[t] ?? 0) + 1;
      resolveEvent(s, ev.uid, i);
    }
    dismissEvent(s, ev.uid);
  }
}

function weekStats(sh: Shop) {
  const st = sh.stats.slice(-7);
  const n = Math.max(1, st.length);
  return { cust: st.reduce((a, x) => a + x.customers, 0) / n, turned: st.reduce((a, x) => a + x.turned, 0) / n };
}

function bestCandidate(sh: Shop) {
  const pool = sh.candidates.filter((x) => CAP_ROLE[x.role]);
  const power = (x: (typeof pool)[number]) => CAP_ROLE[x.role] * (0.62 + 0.12 * x.skill);
  return pool.sort((a, b) => power(b) / b.wage - power(a) / a.wage)[0];
}

function monthlyCosts(s: GameState) {
  return s.shops.reduce((a, sh) => a + sh.rent + sh.staff.reduce((b, st) => b + staffCost(st), 0), 0);
}

/** Her gün (olaylardan sonra) çağrılır; çoğu karar haftada bir */
export function botDay(s: GameState, opt: BotOpts = {}) {
  const o = s.owner;
  // stres: yüksekse dinlen (dikkatsiz oyuncu dinlenmez)
  if (!opt.careless && o.awayUntil <= s.day) {
    if (o.stress > 72) takeVacation(s, 7);
    else if (o.stress > 62 && s.day % 7 === 3) takeVacation(s, 3);
  }
  if (s.day % 7 !== 0) return;
  for (const sh of s.shops) {
    const { cust, turned } = weekStats(sh);
    const demand = cust + turned;
    const maxStaff = [4, 8, 16][sh.tier];
    const workers = sh.staff.filter((x) => CAP_ROLE[x.role]).length;
    const ownerHere = o.shopId === sh.id;
    // kimse yoksa mutlaka birini al
    if (!ownerHere && workers === 0) {
      if (!sh.candidates.length) jobAd(s, sh.id, 'personel', 1);
      const c = bestCandidate(sh);
      if (c) hire(s, sh.id, c.id, c.wage, true);
    }
    // dikkatsiz oyuncu sadece önüne gelen pencerelere tepki verir
    if (opt.careless) continue;
    // sıra uzuyorsa eleman al (bütçe uygunsa)
    const st = staffing(s, sh);
    const short = demand > 5 && turned > demand * 0.08;
    if ((short || st.uncovered > 0.5) && sh.staff.length < maxStaff && s.cash > monthlyCosts(s) * 1.5) {
      if (!sh.candidates.some((x) => CAP_ROLE[x.role])) jobAd(s, sh.id, 'personel', 1);
      const c = bestCandidate(sh);
      if (c) hire(s, sh.id, c.id, c.wage, true);
    }
    // çok boşsa bir kişi çıkar (dikkatli oyuncu)
    if (!opt.careless && workers >= 2 && s.day > 60) {
      const cap = capacity(s, sh);
      if (demand < cap * 0.62 && turned < demand * 0.03 && st.uncovered === 0 && o.awayUntil <= s.day) {
        const weakest = [...sh.staff].filter((x) => CAP_ROLE[x.role]).sort((a, b) => a.wage - b.wage)[0];
        if (weakest && staffing(s, sh).need <= (workers - 1) * 9 + (ownerHere ? 6 : 0)) fire(s, sh.id, weakest.id);
      }
    }
    if (opt.careless) continue;
    // fiyat: semtin adil fiyatına yaklaş, kuyruk varsa biraz yukarı
    const nb = getNb(sh.nbId);
    const mix = shopMix(s, sh);
    let target = FAIR_PRICE[nb.pp];
    if (turned > demand * 0.2) target += 0.06;
    const f = Math.abs(mix.price - target) > 0.03 ? (mix.price < target ? 1.03 : 0.97) : 1;
    if (f !== 1) for (const [id, p] of Object.entries(sh.products)) setPrice(s, sh.id, id, p.priceMult * f);
    // moral
    for (const x of sh.staff) if (x.morale < 40 && x.wage < expectedWage(s, x.role, x.skill, sh.cityId) * 1.1) giveRaise(s, sh.id, x.id, 0.1);
    // bakım
    if (sh.equipment.broken) repairEquipment(s, sh.id);
    if (sh.decor.condition < 50) maintainDecor(s, sh.id);
    // tanıtım
    if (s.day > 20 && sh.awareness < 40 && !sh.campaigns.length && s.cash > campaignCost(s, 'ilan', sh) * 4) startCampaign(s, 'ilan', sh.id);
    // orta oyun araçları
    if (!opt.noMid) {
      if (s.cash > M.regularsNightCost(s, sh) * 8) M.regularsNight(s, sh.id);
      if (s.day - sh.openedDay > 600 && M.conceptReady(s, sh) && s.cash > M.conceptCost(s, sh) * 2.5) M.refreshConcept(s, sh.id);
      for (const c of s.competitors.filter((x) => x.nbId === sh.nbId && x.lineId === sh.lineId)) if (M.canPropose(s, c.id)) M.proposePact(s, c.id);
    }
    // büyütme
    if (opt.expand && canUpgradeTier(s, sh).ok && turned > demand * 0.12 && s.cash > tierUpgradeCost(s, sh) * 1.6) upgradeTier(s, sh.id);
  }
  // yeni dükkan: kasada açılışın 1,8 katı varsa ve son 3 ay kârdaysa
  if (opt.expand && s.day % 30 === 0 && s.shops.length < 12) {
    const last3 = s.monthly.slice(-3);
    if (last3.length === 3 && last3.every((m) => m.profit > 0)) {
      const first = s.shops[0];
      if (!first) return;
      const line = first.lineId;
      const city = getCity(first.cityId);
      const taken = new Set(s.shops.map((x) => x.nbId + x.lineId));
      const opts = (city.neighborhoods.length >= 4 ? city.neighborhoods : CITIES.flatMap((c) => c.neighborhoods))
        .filter((n) => !taken.has(n.id + line))
        .map((n) => ({ n, cost: openingCost(s, line, n.id, 'klasik').total }))
        .filter((x) => s.cash > x.cost * 1.8)
        .map((x) => ({ ...x, est: estimateShop(line, x.n.id, 'klasik', 'boya', { comps: s.competitors.filter((c) => c.nbId === x.n.id && c.lineId === line).length || undefined }) }))
        .filter((x) => x.est.stars >= 4)
        .sort((a, b) => b.est.roi - a.est.roi);
      const pick = opts[0];
      if (pick) {
        const r = openNewShop(s, line, pick.n.id, `${getLine(line).short} ${s.shops.length + 1}`, 'klasik');
        if (r.ok) {
          const sh = s.shops[s.shops.length - 1];
          if (!sh.candidates.length) jobAd(s, sh.id, 'personel', 1);
          const c = bestCandidate(sh);
          if (c) hire(s, sh.id, c.id, c.wage, true);
        }
      }
    }
  }
}
