// Mirasçı neden erken batıyor? variants.ts legacy ile aynı soyu kurup 2. kuşağın ilk aylarını yazar
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed, setCalendar } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { checkScenario } from '../src/game/engine/scenarios';
import { finishGame } from '../src/game/engine/endings';
import { defaultHeirShop, heirGame } from '../src/game/engine/legacy';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { staffCost } from '../src/game/engine/staff';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const seed = Number(process.argv[2] ?? 4);
const mode2 = process.argv[3] ?? 'tek';
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
function play(s: GameState, days: number, mode: string, log = false) {
  const stats = { events: 0, byTone: {} as Record<string, number> };
  let m = s.monthly.length;
  for (let d = 0; d < days && !s.ending; d++) {
    botEvents(s, stats);
    botDay(s, { expand: mode === 'buyu' });
    advanceDay(s);
    checkAchievements(s);
    if (!s.pendingEvents.length) checkScenario(s) ?? checkUnlocks(s);
    if (log && s.monthly.length > m) {
      m = s.monthly.length;
      const x = s.monthly[m - 1];
      const sh = s.shops[0];
      console.log(`ay ${m}: kâr ${Math.round(x.profit / 1000)}k gelir ${Math.round(x.revenue / 1000)}k maaş ${Math.round(x.wages / 1000)}k kira ${Math.round(x.rent / 1000)}k faiz ${Math.round((x as unknown as { interest: number }).interest / 1000)}k | kasa ${Math.round(s.cash / 1000)}k dükkan ${s.shops.length} ekip ${sh?.staff.length} müşteri ${Math.round((sh?.stats.slice(-30).reduce((a, y) => a + y.customers, 0) ?? 0) / 30)} itibar ${Math.round(sh?.reputation ?? 0)} stres ${Math.round(s.owner.stress)} borç ${s.loans.length}`);
    }
  }
}
setSeed(seed * 4421);
setCalendar(null);
const line = LINES[(seed * 5) % LINES.length];
const nbs = allNbs.filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= 900000);
const nb = nbs[(seed * 3) % nbs.length];
const s = newGame({ ownerName: 'Ali Yıldız', gender: 'erkek', backstoryId: 'kidem', difficulty: 'normal', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'Yıldız', decorStyle: 'klasik', companyName: 'Yıldız', sign: 'boya' });
const yrs = [3, 5, 8][(seed + 1) % 3];
play(s, yrs * 365, 'tek');
const sh = defaultHeirShop(s)!;
const p = s.econ.priceIndex;
console.log(`1. kuşak sonu: gün ${s.day} kasa ${Math.round(s.cash / p / 1000)}k(reel) dükkan ${s.shops.length} miras dükkan: ${sh.name} tier ${sh.tier} itibar ${Math.round(sh.reputation)} ekip ${sh.staff.length} son 3 ay kâr(reel) ${s.monthly.slice(-3).map((x) => Math.round(x.profit / p / 1000)).join('/')}k kira(reel) ${Math.round(sh.rent / p / 1000)}k maaş(reel) ${Math.round(sh.staff.reduce((a, x) => a + staffCost(x), 0) / p / 1000)}k`);
if (!s.ending) finishGame(s, 'emekli');
const g = heirGame(s, { childName: 'Elif', gender: 'kadin', shopId: sh.id });
const n = g.shops[0];
console.log(`2. kuşak başı: kasa ${Math.round(g.cash / 1000)}k tier ${n.tier} itibar ${Math.round(n.reputation)} ekip ${n.staff.length} kira ${Math.round(n.rent / 1000)}k maaş ${Math.round(n.staff.reduce((a, x) => a + staffCost(x), 0) / 1000)}k müdavim ${Math.round(n.regulars ?? 0)} bilinirlik ${Math.round(n.awareness)} borç ${g.loans.length}`);
play(g, 365 * 2, mode2, true);
console.log('son:', g.ending?.id ?? 'devam', 'gün', g.day);
