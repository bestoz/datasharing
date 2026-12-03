// Zaman dengesi: uzun oyunda kararların ve bildirimlerin sıklığı, sessiz geçen süreler
// npx tsx scripts/pacing.ts <mode: buyu|tek> <seeds> <years> [lines]
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { checkScenario } from '../src/game/engine/scenarios';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';

const [mode = 'buyu', seedsArg = '2', yearsArg = '20', linesArg = 'bakkal,kahve,kuafor,doner,firin,emlak,butik,oto'] = process.argv.slice(2);
const YEARS = Number(yearsArg);
const CASH = 850000;
type Y = { dec: number; single: number; notices: number; shops: number; maxGap: number; maxWeek: number; quietWeeks: number };
const per: Y[][] = Array.from({ length: YEARS }, () => []);
const ends: Record<string, number[]> = {};
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
for (const lineId of linesArg.split(',')) {
  const nbs = allNbs.filter((n) => openingCost(null, lineId, n.id, 'klasik').total <= CASH);
  const pick = [nbs[0], nbs[Math.floor(nbs.length / 2)], nbs[nbs.length - 1]].filter(Boolean);
  for (const nb of pick) for (let seed = 1; seed <= Number(seedsArg); seed++) {
    setSeed(seed * 7919 + nb.id.length * 31);
    const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' } as never);
    const stats = { events: 0, byTone: {} as Record<string, number> };
    let lastDec = 0;
    let week = 0;
    let y: Y = { dec: 0, single: 0, notices: 0, shops: 0, maxGap: 0, maxWeek: 0, quietWeeks: 0 };
    for (let d = 0; d < YEARS * 365 && !s.ending; d++) {
      for (const ev of s.pendingEvents) if (!ev.result) {
        y.dec++;
        week++;
        if (ev.choices.length < 2) y.single++;
        y.maxGap = Math.max(y.maxGap, s.day - lastDec);
        lastDec = s.day;
      }
      botEvents(s, stats);
      botDay(s, { expand: mode === 'buyu' });
      const before = s.day;
      advanceDay(s);
      checkAchievements(s);
      const lastEv = Math.max((s.flags.lastEventDay as number) ?? -99, (s.flags.lastSideDay as number) ?? -99);
      if (s.day !== before && !s.pendingEvents.length && s.day - lastEv >= 2 && (checkScenario(s) || checkUnlocks(s))) y.notices++;
      if (s.day % 7 === 0) { y.maxWeek = Math.max(y.maxWeek, week); if (week === 0) y.quietWeeks++; week = 0; }
      if (s.day % 365 === 0) {
        const yi = s.day / 365 - 1;
        y.shops = s.shops.length;
        if (yi < YEARS) per[yi].push(y);
        y = { dec: 0, single: 0, notices: 0, shops: 0, maxGap: 0, maxWeek: 0, quietWeeks: 0 };
      }
    }
    const k = s.ending ? ((s.ending as { id?: string }).id ?? String(s.ending)) : 'devam';
    (ends[k] ??= []).push(Math.round(s.day / 365 * 10) / 10);
  }
}
const avg = (a: number[]) => (a.length ? a.reduce((x, v) => x + v, 0) / a.length : 0);
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
console.log('sonlar (yıl):', JSON.stringify(ends));
console.log('yıl | oyun | karar/ay | tek seçenekli/ay | bildirim/yıl | dükkan(med) | en uzun kararsız gün(med) | en yoğun hafta(med) | kararsız hafta/yıl');
for (let i = 0; i < YEARS; i++) {
  const r = per[i];
  if (!r.length) continue;
  console.log(`${i + 1} | ${r.length} | ${(avg(r.map((x) => x.dec)) / 12).toFixed(1)} | ${(avg(r.map((x) => x.single)) / 12).toFixed(1)} | ${avg(r.map((x) => x.notices)).toFixed(1)} | ${med(r.map((x) => x.shops))} | ${med(r.map((x) => x.maxGap))} | ${med(r.map((x) => x.maxWeek))} | ${avg(r.map((x) => x.quietWeeks)).toFixed(1)}`);
}
