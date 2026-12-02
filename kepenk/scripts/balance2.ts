// Makul oyuncu botuyla denge ölçümü. Çıktı: her oyun için bir JSON satırı.
// npx tsx scripts/balance2.ts <lines|all> <months> <seeds> <mode: tek|buyu|dikkatsiz> [nbFilter] [difficulty]
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { netWorth } from '../src/game/engine/finance';
import { checkAchievements } from '../src/game/engine/achievements';
import { botDay, botEvents } from './bot';

// Ayar denemesi: TUNE={"bakkal":{"pot":1.1,"margin":1.15}} ve PERISH=0.5 gibi
if (process.env.TUNE || process.env.PERISH) {
  const tune = JSON.parse(process.env.TUNE ?? '{}') as Record<string, { pot?: number; margin?: number; perish?: number; staff?: number }>;
  const gp = Number(process.env.PERISH ?? 1);
  for (const l of LINES) {
    const t = tune[l.id] ?? {};
    if (t.pot) l.potential *= t.pot;
    if (t.staff) l.perStaff *= t.staff;
    for (const c of l.categories) {
      if (t.margin) c.cost = 1 - (1 - c.cost) * t.margin;
      const pf = (t.perish ?? 1) * (c.perish >= 0.03 ? gp : 1);
      c.perish *= pf;
    }
  }
}
const [linesArg = 'all', monthsArg = '24', seedsArg = '2', mode = 'tek', nbFilter = '', difficulty = 'normal'] = process.argv.slice(2);
const lines = linesArg === 'all' ? LINES.map((l) => l.id) : linesArg.split(',');
const months = Number(monthsArg);
const seeds = Number(seedsArg);
const CASH = 850000;

for (const lineId of lines) {
  // oyuncunun gerçekten seçebileceği semtler: bütçeye uyanlar
  const step = Number(process.env.NBSTEP ?? 1);
  const nbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id }))).filter((_, i) => i % step === 0).filter((n) => openingCost(null, lineId, n.id, 'klasik').total <= CASH && (!nbFilter || n.id.includes(nbFilter)));
  for (const nb of nbs) {
    for (let seed = 1; seed <= seeds; seed++) {
      setSeed(seed * 7919 + nb.id.length * 31);
      const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya', difficulty: difficulty as 'normal' } as never);
      const open = CASH - s.cash;
      const stats = { events: 0, byTone: {} as Record<string, number> };
      (globalThis as unknown as { _shops: number[] })._shops = [];
      const peakStress: number[] = [];
      let vac = 0;
      let secondShop = -1;
      let minCash = s.cash;
      const pi: number[] = [];
      for (let d = 0; d < months * 30.4 && !s.ending; d++) {
        botEvents(s, stats, mode === 'dikkatsiz');
        const away = s.owner.awayUntil;
        botDay(s, { expand: mode === 'buyu', careless: mode === 'dikkatsiz', noMid: mode === 'eski' });
        if (s.owner.awayUntil > away && s.owner.awayReason === 'tatil') vac++;
        advanceDay(s);
        checkAchievements(s);
        if (secondShop < 0 && s.shops.length > 1) secondShop = s.day;
        if (s.day === 365 || s.day === 730 || s.day === 1095) (globalThis as unknown as { _shops: number[] })._shops = [...((globalThis as unknown as { _shops?: number[] })._shops ?? []), s.shops.length];
        minCash = Math.min(minCash, s.cash / s.econ.priceIndex);
        if (s.day % 30 === 0) peakStress.push(Math.round(s.owner.stress));
        while (pi.length < s.monthly.length) pi.push(s.econ.priceIndex);
      }
      const real = (v: number) => Math.round(v / s.econ.priceIndex);
      const mp = s.monthly.map((m, i) => Math.round(m.profit / (pi[i] ?? s.econ.priceIndex)));
      let cum = -open;
      let payback = -1;
      s.monthly.forEach((m, i) => {
        cum += m.profit;
        if (payback < 0 && cum >= 0) payback = i + 1;
      });
      const sh = s.shops[0];
      const st = sh?.stats.slice(-30) ?? [];
      const avg = (f: (x: (typeof st)[number]) => number) => (st.length ? st.reduce((a, x) => a + f(x), 0) / st.length : 0);
      console.log(
        JSON.stringify({
          line: lineId,
          nb: nb.id,
          pp: nb.pp,
          traffic: nb.traffic,
          city: nb.cityId,
          seed,
          mode,
          open: Math.round(open),
          ending: s.ending ? (s.ending as { id: string }).id ?? s.ending : null,
          endDay: s.ending ? s.day : null,
          months: s.monthly.length,
          profit: mp,
          payback,
          nwReal: real(netWorth(s)),
          cashReal: real(s.cash),
          minCash: Math.round(minCash),
          shops: s.shops.length,
          secondShop,
          shopsByYear: (globalThis as unknown as { _shops: number[] })._shops,
          form: s.company.legalForm,
          staff: sh?.staff.length ?? 0,
          tier: sh?.tier ?? 0,
          rep: Math.round(sh?.reputation ?? 0),
          aw: Math.round(sh?.awareness ?? 0),
          cust: Math.round(avg((x) => x.customers)),
          turned: Math.round(avg((x) => x.turned)),
          share: Math.round(avg((x) => x.share) * 100),
          comps: s.competitors.filter((c) => c.nbId === nb.id && c.lineId === lineId).length,
          stress: peakStress,
          vac,
          hosp: s.owner.hospitalizations,
          events: stats.events,
          badges: Object.keys((s.flags.ach as object) ?? {}).length,
          series: (() => { const keys = ['revenue', 'cogs', 'waste', 'theft', 'rent', 'wages', 'utilities', 'other', 'tax', 'marketing', 'repairs', 'fines', 'income', 'interest'] as const; const out: Record<string, number[]> = {}; for (const key of keys) out[key] = s.monthly.map((m, i) => Math.round((m as unknown as Record<string, number>)[key] / (pi[i] ?? 1))); return out; })(),
          custSeries: (() => { const out: number[] = []; const sh0 = s.shops[0]; if (!sh0) return out; return out; })(),
          lastMonth: s.monthly.length ? (() => { const m = s.monthly[s.monthly.length - 1]; const k = (v: number) => Math.round(v / s.econ.priceIndex); return { rev: k(m.revenue), cogs: k(m.cogs), waste: k(m.waste), theft: k(m.theft), rent: k(m.rent), wages: k(m.wages), util: k(m.utilities), other: k(m.other), tax: k(m.tax), mkt: k(m.marketing), rep: k(m.repairs), fines: k(m.fines), income: k(m.income) }; })() : null,
        }),
      );
    }
  }
}
