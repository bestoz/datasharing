// Yeni olayların her seçeneğini zorla tetikleyip çözer, hata arar
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent, triggerEvent } from '../src/game/engine/events';
import { MORE_EVENTS } from '../src/game/engine/events_more';
import { RIVAL_EVENTS } from '../src/game/engine/events_rivals';
import { CAST_EVENTS } from '../src/game/engine/events_cast';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import type { GameState } from '../src/game/types';

const lines = ['bakkal', 'firin', 'kahve', 'ayakkabi', 'emlak'];
let fails = 0;
let runs = 0;
for (const lineId of lines) {
  setSeed(101);
  const nbId = 'istanbul-bagcilar';
  const nb = getNb(nbId);
  const base = newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: 2000000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  for (let i = 0; i < 70; i++) {
    for (const ev of [...base.pendingEvents]) { if (!ev.result) resolveEvent(base, ev.uid, Math.max(0, ev.choices.findIndex((c) => !c.disabled))); dismissEvent(base, ev.uid); }
    advanceDay(base);
  }
  const snap = JSON.stringify(base);
  for (const def of [...MORE_EVENTS, ...RIVAL_EVENTS, ...CAST_EVENTS]) {
    for (let choice = 0; choice < 4; choice++) {
      const s = JSON.parse(snap) as GameState;
      s.pendingEvents = [];
      const sh = s.shops[0];
      sh.close = 24;
      sh.platforms = sh.platforms.length ? sh.platforms : ['kuryekusu'];
      try {
        const ok = triggerEvent(s, def.id, def.scope === 'shop' ? sh : undefined, {}, true);
        const ev = s.pendingEvents[s.pendingEvents.length - 1];
        if (!ok || !ev) continue;
        if (choice >= ev.choices.length) continue;
        runs++;
        resolveEvent(s, ev.uid, choice);
        if (!ev.result && !s.pendingEvents.find((e) => e.uid === ev.uid)?.result) throw new Error('sonuç yok');
        for (let k = 0; k < 3; k++) advanceDay(s);
        if (!isFinite(s.cash)) throw new Error('nakit NaN');
      } catch (e) {
        fails++;
        console.log('HATA', lineId, def.id, choice, (e as Error).message);
      }
    }
  }
}
console.log('çalıştırılan', runs, 'hata', fails);
