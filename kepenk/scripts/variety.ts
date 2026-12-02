// Aynı semt ve iş kolunda farklı oyunlar ne kadar farklı geçiyor?
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import { traitsOf } from '../src/game/engine/traits';
const nbId = 'istanbul-bagcilar';
const nb = getNb(nbId);
for (const seed of [11, 222, 3333]) {
  setSeed(seed);
  const s = newGame({ ownerName: 'T', gender: 'kadin', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId: 'bakkal', shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  const seen: string[] = [];
  for (let d = 0; d < 180 && !s.ending; d++) {
    for (const ev of [...s.pendingEvents]) {
      if (!ev.result) { seen.push(ev.title); resolveEvent(s, ev.uid, Math.max(0, ev.choices.findIndex((c) => !c.disabled))); }
      dismissEvent(s, ev.uid);
    }
    advanceDay(s);
  }
  console.log(`oyun ${seed}: semt karakteri = ${traitsOf(s, nbId).map((t) => t.name).join(', ')}`);
  console.log('  ilk 6 ayın olayları:', seen.join(' · '));
}
