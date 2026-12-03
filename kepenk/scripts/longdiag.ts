// Uzun vadede kâr neden eriyor? Yıllık dükkan durumu
// npx tsx scripts/longdiag.ts <line> <nbId> <years> [seed]
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';
import { staffing } from '../src/game/engine/hours';
import { expectedWage } from '../src/game/engine/staff';
import { capacity } from '../src/game/engine/demand';
import { attractiveness, competitorAttract, rivalsOf } from '../src/game/engine/demand';

const [lineId, nbId, yearsArg = '12', seedArg = '1'] = process.argv.slice(2);
const nb = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id }))).find((n) => n.id === nbId)!;
setSeed(Number(seedArg) * 7919 + nb.id.length * 31);
const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' } as never);
const stats = { events: 0, byTone: {} as Record<string, number> };
const row = () => {
  const sh = s.shops[0];
  if (!sh) return 'dükkan yok';
  const pi = s.econ.priceIndex;
  const st = sh.stats.slice(-60);
  const a = (f: (x: (typeof st)[number]) => number) => Math.round(st.reduce((q, x) => q + f(x), 0) / Math.max(1, st.length));
  const rivals = s.competitors.filter((c) => c.nbId === sh.nbId && c.lineId === sh.lineId);
  const lastY = s.monthly.slice(-12);
  const sum = (k: string) => Math.round(lastY.reduce((q, m) => q + (m as unknown as Record<string, number>)[k], 0) / pi / 1000);
  const A = attractiveness(s, sh);
  const f = (x: number) => x.toFixed(2);
  const ext = ` | A=${f(A.A)} price=${f(A.priceF)}(${f(A.price)}) qual=${f(A.qualityF)}(${f(A.quality)}) rep=${f(A.repF)} decor=${f(A.decorF)} aw=${f(A.awF)} tier=${f(A.tierF)} cond=${f(A.condF)} other=${f(A.otherF)} reg=${sh.regulars ?? 0} rivA=${rivalsOf(s, sh).map((c) => f(competitorAttract(s, c))).join('/')} rivP=${rivalsOf(s, sh).map((c) => f(c.priceLevel)+'q'+f(c.quality)+(c.isChain?'Z':'')).join('/')}`;
  const stf = staffing(s, sh);
  const crew = sh.staff.map((x) => `${x.role[0]}${x.skill}:${(x.wage / expectedWage(s, x.role, x.skill, sh.cityId)).toFixed(2)}/m${Math.round(x.morale)}`).join(' ');
  const load = (st.reduce((q, x) => q + x.customers, 0) / Math.max(1, st.length)) / Math.max(1, capacity(s, sh));
  return `   ekip[${crew}] ot=${stf.otPerHead.toFixed(1)} load=${load.toFixed(2)}\n` + `   y${(s.day / 365).toFixed(0)} cash=${Math.round(s.cash / pi / 1000)}k staff=${sh.staff.length} wage/kişi=${sh.staff.length ? Math.round(sh.staff.reduce((q, x) => q + x.wage, 0) / sh.staff.length / pi) : 0} minW=${Math.round(s.econ.minWage / pi)} cust=${a((x) => x.customers)} turned=${a((x) => x.turned)} share=${a((x) => x.share * 100)}% rep=${Math.round(sh.reputation)} aw=${Math.round(sh.awareness)} decor=${Math.round(sh.decor.condition)} eq=${Math.round(sh.equipment.condition)}/${sh.equipment.level} tier=${sh.tier} rivals=${rivals.length}(rep ${rivals.map((r) => Math.round(r.reputation)).join('/')}) price=${(sh as unknown as { priceLevel?: number }).priceLevel ?? '-'} rev=${sum('revenue')} wages=${sum('wages')} rent=${sum('rent')} profit=${Math.round(lastY.reduce((q, m) => q + m.profit, 0) / pi / 1000)} stress=${Math.round(s.owner.stress)} demand=${s.econ.demand.toFixed(2)} phase=${s.econ.phase}`;
};
for (let d = 0; d < Number(yearsArg) * 365 && !s.ending; d++) {
  botEvents(s, stats);
  botDay(s, {});
  advanceDay(s);
  checkAchievements(s);
  if (s.day % 365 === 0) console.log(row());
}
console.log('son:', s.ending ? (s.ending as { id?: string }).id : 'devam', 'gün', s.day);
