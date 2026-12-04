// Tek dükkanı olan oyuncuya "dükkanlar", "tüm dükkanlarda" gibi çoğul metin gösteriliyor mu?
// 1) her olayı tek dükkanla zorla, her seçeneği çöz  2) tek dükkanla gerçek oyunlar oyna, bütün olay ve günlük metinlerini tara
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { triggerEvent, resolveEvent, EVENT_MAP } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import { LINES } from '../src/game/data/lines';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const PLURAL = /dükkanlar|dükkânlar|şubeler|\b(tüm|bütün|diğer) dükkan/i;
// gerçekten çoğul olanlar: komşu esnaf, başka işletmeler
const OK = /komşu dükkanlar|başka dükkanlar/i;
const hits = new Map<string, string>();
const scan = (s: GameState, where: string, extra: string[] = []) => {
  if (s.shops.length !== 1) return;
  const texts: [string, string][] = [];
  for (const e of s.pendingEvents) {
    texts.push([`olay ${e.defId}`, e.title], [`olay ${e.defId}`, e.text], [`olay ${e.defId} sonuç`, e.result ?? '']);
    for (const c of e.choices) texts.push([`olay ${e.defId} seçenek`, `${c.label} ${c.hint ?? ''}`]);
  }
  for (const l of s.log.filter((x) => x.day >= s.day - 1)) texts.push(['günlük', l.text]);
  for (const t of extra) texts.push(['ek', t]);
  for (const [k, t] of texts) if (PLURAL.test(t) && !OK.test(t)) { const key = `${k}: ${t.replace(/\d[\d.,]*/g, '#').slice(0, 160)}`; if (!hits.has(key)) hits.set(key, where); }
};
const mk = (lineId: string, cash: number) => {
  const nbId = 'istanbul-bagcilar'; const nb = getNb(nbId);
  return newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: cash, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
};
let forced = 0;
for (const line of LINES) {
  setSeed(line.id.length * 17);
  const base = mk(line.id, 2000000);
  for (let i = 0; i < 120; i++) { botEvents(base, { events: 0, byTone: {} }); botDay(base, {}); advanceDay(base); }
  const snap = JSON.stringify(base);
  for (const id of Object.keys(EVENT_MAP)) {
    for (let ch = 0; ch < 4; ch++) {
      const s = JSON.parse(snap) as GameState;
      s.pendingEvents = [];
      try { if (!triggerEvent(s, id, s.shops[0], {}, true)) break; } catch { break; }
      const ev = s.pendingEvents[s.pendingEvents.length - 1];
      if (!ev) break;
      if (ch === 0) { forced++; scan(s, `${line.id} zorla`); }
      if (ch >= ev.choices.length) break;
      try { resolveEvent(s, ev.uid, ch); } catch { continue; }
      scan(s, `${line.id} zorla seçenek ${ch}`);
    }
  }
}
let days = 0;
for (let g = 0; g < 48; g++) {
  setSeed(5000 + g);
  const s = mk(LINES[g % LINES.length].id, 900000);
  for (let d = 0; d < 1100 && !s.ending && s.shops.length === 1; d++) { scan(s, `oyun ${g} ${s.shops[0].lineId} gün ${s.day}`); botEvents(s, { events: 0, byTone: {} }); scan(s, `oyun ${g} sonuç`); botDay(s, { expand: false }); advanceDay(s); days++; }
}
console.log('zorlanan olay', forced, 'oynanan gün', days, 'tek dükkanda çoğul metin', hits.size);
for (const [k, v] of hits) console.log(' ', k, '  ←', v);
