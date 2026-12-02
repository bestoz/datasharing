import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
const line = process.argv[2] ?? 'balikci';
const nbId = process.argv[3] ?? 'eskisehir-batikent';
for (const pol of [0, 1, 2]) {
  const res: string[] = [];
  for (let seed = 0; seed < 6; seed++) {
    setSeed(100 + seed);
    const nb = getNb(nbId);
    const s = newGame({ ownerName: 'T', gender: 'erkek', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId: line, shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
    const sh = s.shops[0];
    sh.stockPolicy = pol as 0 | 1 | 2;
    let waste = 0, rev = 0;
    for (let d = 0; d < 150 && !s.ending; d++) {
      for (const ev of [...s.pendingEvents]) {
        if (!ev.result) resolveEvent(s, ev.uid, Math.max(0, ev.choices.length - 1));
        dismissEvent(s, ev.uid);
      }
      sh.stockPolicy = pol as 0 | 1 | 2;
      advanceDay(s);
    }
    res.push(s.monthly.map((m) => Math.round(m.profit / 1000)).join(','));
    void waste; void rev;
  }
  console.log('stok politikası', pol, res.join(' | '));
}
const s = (globalThis as any);
void s;
