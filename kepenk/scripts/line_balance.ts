// İş kolu olay havuzunun dengeye etkisi: aynı tohumlarla havuz açık/kapalı oynatıp karşılaştırır.
// npx tsx scripts/line_balance.ts [aylar] [tohum] [mod: iyi|dikkatsiz]
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { netWorth } from '../src/game/engine/finance';
import { EVENTS } from '../src/game/engine/events';
import { botDay, botEvents } from './bot';

const [monthsArg = '24', seedsArg = '2', mode = 'iyi'] = process.argv.slice(2);
const months = Number(monthsArg);
const seeds = Number(seedsArg);
const CASH = 850000;
const ALL = [...EVENTS];
const isLine = (id: string) => id.startsWith('lv_');
// motorun bazı yerleri Math.random kullanıyor: karşılaştırma gürültüsüz olsun diye onu da tohumla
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

function run(withLine: boolean) {
  EVENTS.length = 0;
  EVENTS.push(...ALL.filter((e) => withLine || !isLine(e.id)));
  const per: Record<string, { nw: number[]; bust: number; ev: number; lv: number; lvIds: Set<string>; rep: number; runs: number }> = {};
  for (const line of LINES) {
    const nbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id }))).filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= CASH);
    const pickNb = nbs.filter((_, i) => i % Math.max(1, Math.floor(nbs.length / 4)) === 0).slice(0, 4);
    const r = (per[line.id] = { nw: [] as number[], bust: 0, ev: 0, lv: 0, lvIds: new Set<string>(), rep: 0, runs: 0 });
    for (const nb of pickNb) {
      for (let seed = 1; seed <= seeds; seed++) {
        setSeed(seed * 7919 + nb.id.length * 31);
        seedMath(seed * 104729 + nb.id.length * 17);
        const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: CASH, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya', difficulty: 'normal' } as never);
        const stats = { events: 0, byTone: {} as Record<string, number> };
        const seen = new Map<string, number>();
        r.runs++;
        for (let d = 0; d < months * 30.4 && !s.ending; d++) {
          for (const ev of s.pendingEvents) if (!ev.result) {
            r.ev++;
            if (isLine(ev.defId)) {
              r.lv++;
              r.lvIds.add(ev.defId);
              seen.set(ev.defId, (seen.get(ev.defId) ?? 0) + 1);
              if (seen.get(ev.defId)! > 1) r.rep++;
            }
          }
          botEvents(s, stats, mode === 'dikkatsiz');
          botDay(s, {});
          advanceDay(s);
        }
        if (s.ending && !s.ending.good) r.bust++;
        r.nw.push(netWorth(s));
      }
    }
  }
  return per;
}
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const off = run(false);
const on = run(true);
let tOff = 0, tOn = 0, bOff = 0, bOn = 0, evOn = 0, lvOn = 0, evOff = 0, repOn = 0, runs = 0;
console.log('iş kolu    servet(kapalı)  servet(açık)   fark   iflas k/a  olay k/a  iş kolu olayı (farklı)');
for (const l of LINES) {
  const a = off[l.id], b = on[l.id];
  const ma = med(a.nw), mb = med(b.nw);
  repOn += b.rep; runs += b.runs;
  tOff += ma; tOn += mb; bOff += a.bust; bOn += b.bust; evOn += b.ev; lvOn += b.lv; evOff += a.ev;
  console.log(l.id.padEnd(10), String(Math.round(ma / 1000)).padStart(10) + 'k', String(Math.round(mb / 1000)).padStart(12) + 'k', ((mb / ma - 1) * 100).toFixed(1).padStart(6) + '%', `${a.bust}/${b.bust}`.padStart(8), `${a.ev}/${b.ev}`.padStart(9), `${b.lv} (${b.lvIds.size})`.padStart(10));
}
console.log('TOPLAM servet farkı', ((tOn / tOff - 1) * 100).toFixed(1) + '%', 'iflas', bOff, '->', bOn, 'olay', evOff, '->', evOn, 'iş kolu olayı payı', ((lvOn / Math.max(1, evOn)) * 100).toFixed(0) + '%', 'oyun-yılı başına iş kolu olayı', (lvOn / runs / (months / 12)).toFixed(1), 'tekrar oranı', ((repOn / Math.max(1, lvOn)) * 100).toFixed(0) + '%');
