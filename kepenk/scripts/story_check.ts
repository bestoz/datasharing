// İlk eleman hikâyesinin üç perdesini her seçenekle dener
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent, triggerEvent } from '../src/game/engine/events';
import { hire } from '../src/game/engine/actions';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import type { GameState } from '../src/game/types';
setSeed(77);
const nb = getNb('istanbul-bagcilar');
const base = newGame({ ownerName: 'T', gender: 'kadin', backstoryId: 'kidem', startCash: 3000000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: 'bakkal', shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
const c = base.shops[0].candidates[0];
console.log('işe alım:', hire(base, base.shops[0].id, c.id, c.wage * 1.05, true).msg, '| hikâye:', JSON.stringify(base.flags.story1));
let errors = 0;
for (const [id, stage] of [['hk_ogrenmek', 0], ['hk_teklif', 1], ['hk_kendi_dukkani', 2]] as const) {
  for (let ch = 0; ch < 3; ch++) {
    const s = JSON.parse(JSON.stringify(base)) as GameState;
    (s.flags.story1 as { stage: number }).stage = stage;
    try {
      const ok = triggerEvent(s, id, undefined, {}, true);
      const ev = s.pendingEvents[s.pendingEvents.length - 1];
      if (!ok || !ev || ch >= ev.choices.length) continue;
      resolveEvent(s, ev.uid, ch);
      const done = s.pendingEvents.find((e) => e.uid === ev.uid);
      console.log(id, ch, '→', (done?.result ?? '').slice(0, 70), '| sonraki aşama', (s.flags.story1 as { stage: number }).stage);
      dismissEvent(s, ev.uid);
      for (let d = 0; d < 35; d++) advanceDay(s);
    } catch (e) {
      errors++;
      console.log('HATA', id, ch, (e as Error).message);
    }
  }
}
console.log('hata', errors);
