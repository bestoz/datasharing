// İlk 30 günde hangi olaylar çıkıyor?
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
const count: Record<string, number> = {};
for (let k = 0; k < 40; k++) {
  setSeed(500 + k);
  const nbId = ['istanbul-bagcilar', 'ankara-kizilay', 'eskisehir-iki-eylul-caddesi'][k % 3];
  const nb = getNb(nbId);
  const s = newGame({ ownerName: 'T', gender: 'erkek', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId: ['bakkal', 'kahve', 'firin', 'kuafor'][k % 4], shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  for (let d = 0; d < 30; d++) {
    for (const ev of [...s.pendingEvents]) { if (!ev.result) { count[ev.title] = (count[ev.title] ?? 0) + 1; resolveEvent(s, ev.uid, 0); } dismissEvent(s, ev.uid); }
    advanceDay(s);
  }
}
console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ×${n}`).join(' · '));
