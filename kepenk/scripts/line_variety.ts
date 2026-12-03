// Aynı iş kolunu tekrar oynayan oyuncu ne kadar farklı olay görüyor?
// npx tsx scripts/line_variety.ts [aylar] [oyun]
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { LINE_EVENT_DATA } from '../src/game/engine/lineEvents';
import { botDay, botEvents } from './bot';

const [monthsArg = '24', gamesArg = '6'] = process.argv.slice(2);
const months = Number(monthsArg);
const games = Number(gamesArg);
const CASH = 850000;
let tSeen = 0, tPool = 0, tJac = 0, tPairs = 0, tN = 0, tRep = 0;
console.log('iş kolu   havuz  oyun başına farklı  havuzun %  iki oyun ortak %  tekrar');
for (const line of LINES) {
  const pool = LINE_EVENT_DATA.filter((e) => e.lines.includes(line.id)).length;
  const nbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id }))).filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= CASH);
  const sets: Set<string>[] = [];
  let n = 0, rep = 0;
  for (let g = 0; g < games; g++) {
    const nb = nbs[(g * 7) % nbs.length];
    setSeed(g * 7919 + 13);
    const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya', difficulty: 'normal' } as never);
    const seen = new Set<string>();
    const stats = { events: 0, byTone: {} as Record<string, number> };
    for (let d = 0; d < months * 30.4 && !s.ending; d++) {
      for (const ev of s.pendingEvents) if (!ev.result && ev.defId.startsWith('lv_')) {
        n++;
        if (seen.has(ev.defId)) rep++;
        seen.add(ev.defId);
      }
      botEvents(s, stats);
      botDay(s, {});
      advanceDay(s);
    }
    sets.push(seen);
  }
  let jac = 0, pairs = 0;
  for (let i = 0; i < sets.length; i++)
    for (let j = i + 1; j < sets.length; j++) {
      const inter = [...sets[i]].filter((x) => sets[j].has(x)).length;
      const uni = new Set([...sets[i], ...sets[j]]).size;
      jac += uni ? inter / uni : 0;
      pairs++;
    }
  const avg = sets.reduce((a, x) => a + x.size, 0) / sets.length;
  tSeen += avg; tPool += pool; tJac += jac; tPairs += pairs; tN += n; tRep += rep;
  console.log(line.id.padEnd(9), String(pool).padStart(5), avg.toFixed(1).padStart(19), ((avg / pool) * 100).toFixed(0).padStart(10) + '%', ((jac / pairs) * 100).toFixed(0).padStart(17) + '%', ((rep / Math.max(1, n)) * 100).toFixed(0).padStart(7) + '%');
}
console.log('TOPLAM oyun başına farklı olay', (tSeen / LINES.length).toFixed(1), 'havuzun', ((tSeen / tPool) * 100).toFixed(0) + '%', 'iki oyunun ortak olay oranı', ((tJac / tPairs) * 100).toFixed(0) + '%', 'tekrar', ((tRep / tN) * 100).toFixed(0) + '%', 'oyun-yılı başına', (tN / (LINES.length * games) / (months / 12)).toFixed(1));
