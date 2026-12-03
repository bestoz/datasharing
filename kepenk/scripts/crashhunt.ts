// Uzun oyunlarda motor hatası avı: her iş kolu, birkaç semt, 20 yıl. Hata olursa yığını yazar.
// npx tsx scripts/crashhunt.ts <lines|all> <years> <mode: tek|buyu|dikkatsiz>
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { checkScenario } from '../src/game/engine/scenarios';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';

const [linesArg = 'all', yearsArg = '20', mode = 'tek'] = process.argv.slice(2);
const lines = linesArg === 'all' ? LINES.map((l) => l.id) : linesArg.split(',');
const CASH = 850000;
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
let games = 0, errors = 0;
const seen = new Map<string, number>();
const ends: Record<string, number> = {};
let maxSave = 0, maxTick = 0;
for (const lineId of lines) {
  const nbs = allNbs.filter((n) => openingCost(null, lineId, n.id, 'klasik').total <= CASH);
  const pick = [nbs[0], nbs[Math.floor(nbs.length / 3)], nbs[Math.floor((2 * nbs.length) / 3)], nbs[nbs.length - 1]].filter(Boolean);
  for (const [k, nb] of pick.entries()) {
    setSeed(k * 7919 + nb.id.length * 31 + lineId.length * 13);
    const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' } as never);
    const stats = { events: 0, byTone: {} as Record<string, number> };
    games++;
    try {
      for (let d = 0; d < Number(yearsArg) * 365 && !s.ending; d++) {
        botEvents(s, stats, mode === 'dikkatsiz');
        botDay(s, { expand: mode === 'buyu', careless: mode === 'dikkatsiz' });
        const t0 = performance.now();
        advanceDay(s);
        checkAchievements(s);
        if (!s.pendingEvents.length) checkScenario(s) ?? checkUnlocks(s);
        maxTick = Math.max(maxTick, performance.now() - t0);
        if (s.day % 365 === 0) maxSave = Math.max(maxSave, JSON.stringify(s).length);
      }
      maxSave = Math.max(maxSave, JSON.stringify(s).length);
      const e = s.ending ? ((s.ending as { id?: string }).id ?? String(s.ending)) : 'devam';
      ends[e] = (ends[e] ?? 0) + 1;
    } catch (e) {
      errors++;
      const msg = String((e as Error).stack ?? e).split('\n').slice(0, 3).join(' | ');
      seen.set(msg, (seen.get(msg) ?? 0) + 1);
      console.log(`HATA ${lineId} ${nb.id} gün ${s.day}: ${msg}`);
    }
  }
}
console.log(JSON.stringify({ mode, games, errors, ends, maxSaveKB: Math.round(maxSave / 1024), maxTickMs: Math.round(maxTick) }));
