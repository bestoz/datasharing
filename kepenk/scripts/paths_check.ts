// Yol ayrımları: kararlar doğru zamanda geliyor mu, seçenekler birbirine göre dengeli mi?
// Aynı tohumlarla her yol ayrımında hep 1., hep 2., hep 3. seçeneği seçen üç oyuncuyu karşılaştırır.
// npx tsx scripts/paths_check.ts [aylar] [tohum]
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { netWorth } from '../src/game/engine/finance';
import { botDay, botEvents } from './bot';

const months = Number(process.argv[2] ?? 24);
const seeds = Number(process.argv[3] ?? 2);
const CASH = 850000;
const seedMath = (seed: number) => {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const when: Record<string, number[]> = {};
const res: Record<number, { nw: number[]; bust: number; shops: number[]; stress: number[]; regs: number[] }> = {};
for (const choice of [0, 1, 2]) {
  const r = (res[choice] = { nw: [] as number[], bust: 0, shops: [] as number[], stress: [] as number[], regs: [] as number[] });
  for (const line of LINES) {
    const nbs = CITIES.flatMap((c) => c.neighborhoods).filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= CASH);
    const pickNb = nbs.filter((_, i) => i % Math.max(1, Math.floor(nbs.length / 3)) === 0).slice(0, 3);
    for (const nb of pickNb) {
      for (let seed = 1; seed <= seeds; seed++) {
        setSeed(seed * 7919 + nb.id.length * 31);
        seedMath(seed * 104729 + nb.id.length);
        const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.id.split('-')[0], nbId: nb.id, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
        const stats = { events: 0, byTone: {} as Record<string, number> };
        for (let d = 0; d < months * 30 && !s.ending; d++) {
          advanceDay(s);
          for (const ev of [...s.pendingEvents]) {
            if (!ev.defId.startsWith('yol_') || ev.result) continue;
            if (choice === 0) (when[ev.defId] ??= []).push(s.day);
            resolveEvent(s, ev.uid, choice);
            dismissEvent(s, ev.uid);
          }
          botEvents(s, stats);
          botDay(s, { expand: true });
        }
        if (s.ending && !s.ending.good) r.bust++;
        else {
          r.nw.push(netWorth(s));
          r.shops.push(s.shops.length);
          r.stress.push(s.owner.stress);
          r.regs.push(s.shops.reduce((a, x) => a + (x.regulars ?? 0), 0) / Math.max(1, s.shops.length));
        }
      }
    }
  }
}
for (const [id, d] of Object.entries(when)) console.log(`${id.padEnd(12)} ${d.length} oyunda geldi, ortanca gün ${med(d)}, en erken ${Math.min(...d)}, en geç ${Math.max(...d)}`);
const names = ['1. seçenek (esnaf / şube / ben)', '2. seçenek (ucuz / büyüt / ekip)', '3. seçenek (kalite / sağlam / usta)'];
for (const c of [0, 1, 2]) {
  const r = res[c];
  console.log(`${names[c].padEnd(38)} ortanca servet ${Math.round(med(r.nw) / 1000)} bin, batan ${r.bust}, ortanca dükkan ${med(r.shops)}, stres ${Math.round(med(r.stress))}, müdavim ${Math.round(med(r.regs))}`);
}
