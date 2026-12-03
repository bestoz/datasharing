// Maaşlar uzun vadede nereden şişiyor? Kaynağa göre reel maaş artışı
// npx tsx scripts/wagediag.ts <lines|all> <years>
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { expectedWage } from '../src/game/engine/staff';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const [linesArg = 'all', yearsArg = '12'] = process.argv.slice(2);
const lines = linesArg === 'all' ? LINES.map((l) => l.id) : linesArg.split(',');
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
const bySrc: Record<string, number> = {};
const hires: number[] = [];
const hireRole: Record<string, number> = {};
const endRatio: number[] = [];
const snapW = (s: GameState) => new Map(s.shops.flatMap((sh) => sh.staff.map((x) => [x.id, x.wage / s.econ.minWage] as const)));
const add = (k: string, a: Map<string, number>, b: Map<string, number>) => {
  for (const [id, w] of b) {
    const p = a.get(id);
    if (p === undefined) continue;
    if (Math.abs(w - p) > 1e-6) bySrc[k] = (bySrc[k] ?? 0) + (w - p);
  }
};
for (const lineId of lines) {
  const nbs = allNbs.filter((n) => openingCost(null, lineId, n.id, 'klasik').total <= 850000);
  for (const [k, nb] of [nbs[Math.floor(nbs.length / 4)], nbs[Math.floor((3 * nbs.length) / 4)]].filter(Boolean).entries()) {
    setSeed(k * 7919 + nb.id.length * 31 + lineId.length * 13);
    const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' } as never);
    const stats = { events: 0, byTone: {} as Record<string, number> };
    for (let d = 0; d < Number(yearsArg) * 365 && !s.ending; d++) {
      const evs = s.pendingEvents.filter((e) => !e.result).map((e) => e.defId).join('+') || 'olay?';
      const w0 = snapW(s);
      botEvents(s, stats);
      const w1 = snapW(s);
      add('olay:' + evs, w0, w1);
      const ids = new Set(s.shops.flatMap((sh) => sh.staff.map((x) => x.id)));
      botDay(s, {});
      const w2 = snapW(s);
      add('bot', w1, w2);
      for (const sh of s.shops) for (const x of sh.staff) if (!ids.has(x.id)) { hires.push(x.wage / s.econ.minWage); hireRole[`${x.role}${x.skill}`] = (hireRole[`${x.role}${x.skill}`] ?? 0) + 1; }
      const mw = s.econ.minWage;
      advanceDay(s);
      checkAchievements(s);
      const w3 = new Map([...snapW(s)].map(([id, r]) => [id, (r * s.econ.minWage) / mw] as const));
      add('tick(asgari bump vb.)', w2, w3);
      // asgari ücret artışı oranı düşürür: bunu ayrı say
      const w4 = snapW(s);
      add('asgari artışıyla oran düşüşü', w3, w4);
    }
    for (const sh of s.shops) for (const x of sh.staff) endRatio.push(x.wage / expectedWage(s, x.role, x.skill, sh.cityId));
  }
}
const agg: Record<string, number> = {};
for (const [k, v] of Object.entries(bySrc)) {
  const key = k.startsWith('olay:') ? 'olay:' + k.slice(5).split('+').filter((x) => /zam|asgari|moral|ucret|maas|transfer|calisan|staff|rakip/.test(x)).join('+') || 'olay:diğer' : k;
  agg[key] = (agg[key] ?? 0) + v;
}
console.log(Object.entries(agg).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 20).map(([k, v]) => `${k.padEnd(40)} ${v.toFixed(2)}`).join('\n'));
const med = (v: number[]) => { const x = [...v].sort((p, q) => p - q); return x[Math.floor(x.length / 2)]; };
console.log('işe alım maaşı / asgari (medyan):', med(hires).toFixed(2), 'adet', hires.length);
console.log('işe alım rol+yetenek:', JSON.stringify(Object.entries(hireRole).sort((a, b) => b[1] - a[1]).slice(0, 10)));
console.log('son: maaş / piyasa (medyan):', med(endRatio).toFixed(2), 'n', endRatio.length);
