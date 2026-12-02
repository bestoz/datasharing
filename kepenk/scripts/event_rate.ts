// İlk 120 günde kaç seçimli olay çıkıyor?
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
const lines = ['bakkal', 'kahve', 'firin', 'kuafor', 'manav', 'doner'];
const nbs = ['istanbul-bagcilar', 'ankara-kizilay', 'izmir-bornova-kucukpark', 'eskisehir-iki-eylul-caddesi'];
const buckets = [0, 0, 0, 0];
const firsts: number[] = [];
let runs = 0;
for (let k = 0; k < 24; k++) {
  setSeed(1000 + k);
  const lineId = lines[k % lines.length];
  const nbId = nbs[k % nbs.length];
  const nb = getNb(nbId);
  if (!nb) continue;
  const s = newGame({ ownerName: 'T', gender: 'erkek', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  let first = -1;
  for (let d = 0; d < 120 && !s.ending; d++) {
    for (const ev of [...s.pendingEvents]) {
      if (!ev.result) {
        if (first < 0) first = s.day;
        buckets[Math.min(3, Math.floor(s.day / 30))]++;
        resolveEvent(s, ev.uid, Math.max(0, ev.choices.findIndex((c) => !c.disabled)));
      }
      dismissEvent(s, ev.uid);
    }
    advanceDay(s);
  }
  firsts.push(first);
  runs++;
}
console.log('oyun', runs, '| ilk olay günü ort.', (firsts.reduce((a, b) => a + b, 0) / firsts.length).toFixed(1), '| 30 günlük dilimlerde ort. olay', buckets.map((b) => (b / runs).toFixed(1)).join(' / '));
