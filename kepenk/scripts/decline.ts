// Uzun vadeli erimenin kaynağı: 2. yıl ile son yıl arasında çekicilik çarpanları ve maliyetler
// npx tsx scripts/decline.ts <lines|all> <years>
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { attractiveness, competitorAttract, rivalsOf } from '../src/game/engine/demand';
import { botDay, botEvents } from './bot';

const [linesArg = 'all', yearsArg = '15'] = process.argv.slice(2);
const lines = linesArg === 'all' ? LINES.map((l) => l.id) : linesArg.split(',');
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
type Snap = Record<string, number>;
const snap = (s: ReturnType<typeof newGame>): Snap | null => {
  const sh = s.shops[0];
  if (!sh) return null;
  const A = attractiveness(s, sh);
  const rv = rivalsOf(s, sh);
  const pi = s.econ.priceIndex;
  const y = s.monthly.slice(-12);
  const sum = (k: string) => y.reduce((q, m) => q + (m as unknown as Record<string, number>)[k], 0) / pi;
  const st = sh.stats.slice(-60);
  return {
    A: A.A, priceF: A.priceF, qualityF: A.qualityF, repF: A.repF, decorF: A.decorF, awF: A.awF, condF: A.condF, otherF: A.otherF,
    rivals: rv.length, rivalA: rv.reduce((a, c) => a + competitorAttract(s, c), 0), rivalPrice: rv.length ? rv.reduce((a, c) => a + c.priceLevel, 0) / rv.length : 1,
    myPrice: A.price, myQual: A.quality, share: st.reduce((a, x) => a + x.share, 0) / Math.max(1, st.length), cust: st.reduce((a, x) => a + x.customers, 0) / Math.max(1, st.length),
    rev: sum('revenue'), wages: sum('wages'), rent: sum('rent'), cogs: sum('cogs'), profit: y.reduce((q, m) => q + m.profit, 0) / pi, staff: sh.staff.length, tier: sh.tier,
    wagePer: sh.staff.length ? sh.staff.reduce((a, x) => a + x.wage, 0) / sh.staff.length / s.econ.minWage : 0, demand: s.econ.demand,
  };
};
const rows: { a: Snap; b: Snap; end: string; yrs: number }[] = [];
for (const lineId of lines) {
  const nbs = allNbs.filter((n) => openingCost(null, lineId, n.id, 'klasik').total <= 850000);
  for (const [k, nb] of [nbs[Math.floor(nbs.length / 4)], nbs[Math.floor((3 * nbs.length) / 4)]].filter(Boolean).entries()) {
    setSeed(k * 7919 + nb.id.length * 31 + lineId.length * 13);
    const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' } as never);
    const stats = { events: 0, byTone: {} as Record<string, number> };
    let a: Snap | null = null, b: Snap | null = null;
    for (let d = 0; d < Number(yearsArg) * 365 && !s.ending; d++) {
      botEvents(s, stats);
      botDay(s, {});
      advanceDay(s);
      checkAchievements(s);
      if (s.day === 730) a = snap(s);
      if (s.day > 730 && s.day % 91 === 0) b = snap(s) ?? b;
    }
    const end = s.ending ? ((s.ending as { id?: string }).id ?? '?') : 'devam';
    if (a && b) rows.push({ a, b, end, yrs: Math.round(s.day / 36.5) / 10 });
  }
}
const med = (v: number[]) => { const x = [...v].sort((p, q) => p - q); return x[Math.floor(x.length / 2)]; };
for (const grp of ['iflas', 'hepsi']) {
  const R = rows.filter((r) => grp === 'hepsi' || r.end === grp);
  console.log(`== ${grp} (${R.length} oyun) 2. yıl -> son ölçüm, medyan oran`);
  for (const k of Object.keys(R[0]?.a ?? {})) {
    const ratio = med(R.map((r) => (r.a[k] ? r.b[k] / r.a[k] : 1)));
    console.log(`  ${k.padEnd(11)} y2=${med(R.map((r) => r.a[k])).toFixed(2).padStart(12)}  son=${med(R.map((r) => r.b[k])).toFixed(2).padStart(12)}  oran=${ratio.toFixed(2)}`);
  }
}
