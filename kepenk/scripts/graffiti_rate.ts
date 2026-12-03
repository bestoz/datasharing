// Grafiti sıklığı: suç seviyesine göre oyun-yılı başına kaç kez kepenge yazı yazılıyor.
// npx tsx scripts/graffiti_rate.ts [aylar] [tohum]
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';

const [monthsArg = '24', seedsArg = '2'] = process.argv.slice(2);
const months = Number(monthsArg);
const seeds = Number(seedsArg);
const CASH = 850000;
const byCrime: Record<number, { gf: number; runs: number; tagDays: number; days: number; mural: number }> = {};
const lines = LINES.filter((_, i) => i % 3 === 0);
for (const line of lines) {
  const nbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id }))).filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= CASH);
  for (const crime of [1, 2, 3, 4, 5]) {
    const nb = nbs.find((n) => n.crime === crime);
    if (!nb) continue;
    const r = (byCrime[crime] ??= { gf: 0, runs: 0, tagDays: 0, days: 0, mural: 0 });
    for (let seed = 1; seed <= seeds; seed++) {
      setSeed(seed * 104729 + crime * 13 + line.id.length);
      const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya', difficulty: 'normal' } as never);
      r.runs++;
      for (let d = 0; d < months * 30.4 && !s.ending; d++) {
        for (const ev of s.pendingEvents) if (!ev.result && ev.defId === 'grafiti') r.gf++;
        botEvents(s, { events: 0, byTone: {} }, false);
        botDay(s, {});
        advanceDay(s);
        r.days++;
        if (s.shops.some((sh) => sh.graffiti?.kind === 'tag')) r.tagDays++;
      }
      if (s.shops.some((sh) => sh.graffiti?.kind === 'mural')) r.mural++;
    }
  }
}
console.log('suç  oyun  grafiti/oyun-yılı  yazılı gün oranı  sonunda resimli');
for (const [c, r] of Object.entries(byCrime)) console.log(c.padStart(3), String(r.runs).padStart(5), (r.gf / r.runs / (months / 12)).toFixed(2).padStart(12), ((r.tagDays / r.days) * 100).toFixed(1).padStart(14) + '%', String(r.mural).padStart(12));
