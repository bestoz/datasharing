// Pasif oyuncu ile denge testi: npm run balance -- [lineId] [nbId] [months]
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed, fmtTL } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { getNb } from '../src/game/data/cities';
import { netWorth } from '../src/game/engine/finance';

const args = process.argv.slice(2);
const months = Number(args[2] ?? 24);
const lines = args[0] && args[0] !== 'all' ? [args[0]] : LINES.map((l) => l.id);
const nbs = args[1] && args[1] !== 'all' ? [args[1]] : ['istanbul-uskudar', 'istanbul-bagcilar', 'istanbul-nisantasi', 'ankara-kizilay', 'eskisehir-iki-eylul-caddesi'];

for (const lineId of lines) {
  for (const nbId of nbs) {
    const res: string[] = [];
    let sumProfit = 0, bankrupt = 0, endCash = 0;
    const seeds = [1, 2, 3, 4];
    for (const seed of seeds) {
      setSeed(seed * 7919);
      const nb = getNb(nbId);
      const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'Test Dükkan', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' });
      let day = 0;
      while (day < months * 30.4 && !s.ending) {
        for (const ev of [...s.pendingEvents]) {
          if (!ev.result) {
            const safe = ev.defId === 'icra' ? ev.choices.length - 1 : ev.choices.findIndex((c) => !c.disabled);
            resolveEvent(s, ev.uid, Math.max(0, safe));
          }
          dismissEvent(s, ev.uid);
        }
        advanceDay(s);
        day++;
      }
      const last = s.monthly.slice(-6);
      const avgP = last.reduce((a, m) => a + m.profit, 0) / Math.max(1, last.length);
      sumProfit += avgP / s.econ.priceIndex;
      if (s.ending) bankrupt++;
      endCash += s.cash / s.econ.priceIndex;
      if (seed === 1) {
        const sh = s.shops[0];
        const st = sh?.stats.slice(-30) ?? [];
        const cust = st.reduce((a, x) => a + x.customers, 0) / Math.max(1, st.length);
        const pot = st.reduce((a, x) => a + x.potential, 0) / Math.max(1, st.length);
        const share = st.reduce((a, x) => a + x.share, 0) / Math.max(1, st.length);
        res.push(`cust=${cust.toFixed(0)} pot=${pot.toFixed(0)} share=${(share*100).toFixed(0)}% aw=${sh?.awareness.toFixed(0)} rep=${sh?.reputation.toFixed(0)} rev/m=${fmtTL((s.monthly.slice(-1)[0]?.revenue ?? 0)/s.econ.priceIndex)} ending=${s.ending?.id ?? '-'} nw=${fmtTL(netWorth(s)/s.econ.priceIndex)} comps=${s.competitors.filter(c=>c.nbId===nbId).length}`);
      }
    }
    console.log(`${lineId.padEnd(10)} ${nbId.padEnd(30)} avgProfit(real,last6m)=${fmtTL(sumProfit / seeds.length).padStart(12)} endCash=${fmtTL(endCash / seeds.length).padStart(12)} bankrupt=${bankrupt}/${seeds.length} | ${res.join(' ')}`);
  }
}
