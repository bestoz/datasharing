// Tarayıcı testi için geç oyun kaydı üret: büyüyen bot, en çok dükkana ulaşan oyunu yazar
// npx tsx scripts/makesave.ts <years> <out.json> [lines]
import { writeFileSync } from 'node:fs';
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const [yearsArg = '8', out = 'late.json', linesArg = 'all'] = process.argv.slice(2);
const days = Math.round(Number(yearsArg) * 365);
const lines = linesArg === 'all' ? LINES.map((l) => l.id) : linesArg.split(',');
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
let best: GameState | null = null;
for (const lineId of lines) {
  const nbs = allNbs.filter((n) => openingCost(null, lineId, n.id, 'klasik').total <= 850000);
  for (const [k, nb] of [nbs[0], nbs[Math.floor(nbs.length / 2)]].filter(Boolean).entries()) {
    setSeed(k * 7919 + nb.id.length * 31 + lineId.length * 13);
    const s = newGame({ ownerName: 'Zeynep Arslan', gender: 'kadin', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Arslan', decorStyle: 'klasik', companyName: 'Arslan Ticaret', sign: 'boya' });
    const stats = { events: 0, byTone: {} as Record<string, number> };
    for (let d = 0; d < days && !s.ending; d++) {
      botEvents(s, stats);
      botDay(s, { expand: true });
      advanceDay(s);
      checkAchievements(s);
      if (!s.pendingEvents.length) checkUnlocks(s);
    }
    if (!s.ending && (!best || s.shops.length > best.shops.length)) best = JSON.parse(JSON.stringify(s));
  }
}
if (!best) throw new Error('hiç oyun hayatta kalmadı');
// bot olayları hep kapatıyor; tarayıcıda açılırken olay penceresi olmasın
best.pendingEvents = [];
writeFileSync(out, JSON.stringify({ meta: { label: 'test', day: best.day, owner: best.owner.name, company: best.company.name, savedAt: Date.now() }, game: best }));
console.log(JSON.stringify({ day: best.day, shops: best.shops.length, lines: [...new Set(best.shops.map((x) => x.lineId))], form: best.company.legalForm, cash: Math.round(best.cash), kb: Math.round(JSON.stringify(best).length / 1024) }));
