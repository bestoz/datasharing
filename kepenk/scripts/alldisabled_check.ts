// Bütün seçenekleri kapalı gelen olay var mı? (oyuncu pencereden çıkamaz)
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { triggerEvent, EVENT_MAP } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import { LINES } from '../src/game/data/lines';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const hits: Record<string, string> = {};
const check = (s: GameState, where: string) => {
  for (const e of s.pendingEvents) if (!e.result && e.choices.length && e.choices.every((c) => c.disabled)) hits[(where.startsWith("oyun") ? "GERÇEK " : "") + e.defId] ??= `${where}: ${e.title} | ${e.choices.map((c) => c.label).join(' / ')}`;
};
// 1) her olayı zorla, farklı nakit seviyelerinde
let n = 0;
for (const lineId of LINES.map((l) => l.id)) {
  setSeed(lineId.length * 31);
  const nbId = 'istanbul-bagcilar';
  const nb = getNb(nbId);
  const base = newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  for (let i = 0; i < 120; i++) { botEvents(base, { events: 0, byTone: {} }); botDay(base, {}); advanceDay(base); }
  const snap = JSON.stringify(base);
  for (const cash of [0, 3000, -40000]) {
    for (const id of Object.keys(EVENT_MAP)) {
      const s = JSON.parse(snap) as GameState;
      s.pendingEvents = [];
      s.cash = cash;
      try { triggerEvent(s, id, s.shops[0], {}, true); n++; } catch { continue; }
      check(s, `${lineId} nakit ${cash}`);
    }
  }
}
// 2) gerçek oyunlar: dikkatsiz bot, nakit sıkıntısı
for (let g = 0; g < 60; g++) {
  setSeed(9000 + g);
  const lineId = LINES[g % LINES.length].id;
  const nbId = 'istanbul-bagcilar'; const nb = getNb(nbId);
  const s = newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: 600000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  for (let d = 0; d < 1100 && !s.ending; d++) { check(s, `oyun ${g} ${lineId} gün ${s.day}`); botEvents(s, { events: 0, byTone: {} }, true); botDay(s, { careless: true, expand: g % 2 === 0 }); advanceDay(s); }
}
console.log('zorlanan', n, 'hepsi kapalı olay', Object.keys(hits).length);
for (const [k, v] of Object.entries(hits)) console.log(' ', k, '→', v.slice(0, 220));
