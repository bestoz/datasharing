// İş kolu olaylarının her seçeneğini kendi iş kollarında tetikleyip çözer:
// hata, boş sonuç, doldurulmamış {yuva}, NaN nakit ve bilinmeyen yuva adı arar.
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, triggerEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { CITIES } from '../src/game/data/cities';
import { LINE_EVENT_DATA } from '../src/game/engine/lineEvents';
import type { GameState } from '../src/game/types';

const SLOTS = new Set(['shop', 'nb', 'city', 'ad', 'adF', 'adM', 'soyad', 'tam', 'yasli', 'buyuk', 'urun', 'urun2', 'birim', 'eleman', 'rakip', 'sahip', 'hitap', 'usta', 'g', 'c']);
let fails = 0;
let runs = 0;
// statik: bilinmeyen yuva adları
for (const e of LINE_EVENT_DATA) {
  const all = [e.title, ...(Array.isArray(e.text) ? e.text : [e.text]), ...e.ch.flatMap((c) => [c.l, c.h ?? '', ...(Array.isArray(c.out) ? c.out : [c.out]).map((o) => o.t)])];
  for (const t of all) for (const m of t.matchAll(/\{(\w+)(?::(\w+))?\}/g)) if (!SLOTS.has(m[1])) { fails++; console.log('YUVA', e.id, m[0]); }
  for (const c of e.ch) for (const o of Array.isArray(c.out) ? c.out : [c.out]) if (o.t.includes('{g}') && !o.cash) { fails++; console.log('TUTARSIZ {g}', e.id, o.t.slice(0, 50)); }
}
const nb = CITIES[0].neighborhoods.find((n) => n.pp === 3)!;
const bases: Record<string, string> = {};
const baseFor = (lineId: string) => {
  if (bases[lineId]) return bases[lineId];
  setSeed(11);
  const s = newGame({ ownerName: 'Test Kişi', gender: 'erkek', backstoryId: 'kidem', startCash: 3e6, startDebt: 0, cityId: CITIES[0].id, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' } as never);
  for (let d = 0; d < 60; d++) { s.pendingEvents = []; advanceDay(s); }
  s.pendingEvents = [];
  return (bases[lineId] = JSON.stringify(s));
};
for (const e of LINE_EVENT_DATA) {
  for (const lineId of e.lines) {
    for (let ci = 0; ci < e.ch.length; ci++) {
      for (let rep = 0; rep < 3; rep++) {
        const s = JSON.parse(baseFor(lineId)) as GameState;
        setSeed(rep * 31 + ci * 7 + e.id.length);
        const sh = s.shops[0];
        try {
          if (!triggerEvent(s, e.id, sh, {}, true, true)) continue;
          const ev = s.pendingEvents[s.pendingEvents.length - 1];
          if (!ev || ci >= ev.choices.length) continue;
          runs++;
          const view = [ev.title, ev.text, ...ev.choices.map((c) => c.label + (c.hint ?? ''))].join(' ');
          if (/\{\w+(:\w+)?\}/.test(view)) throw new Error('doldurulmamış yuva: ' + view.match(/\{\w+(:\w+)?\}/)![0]);
          resolveEvent(s, ev.uid, ci);
          const res = s.pendingEvents.find((x) => x.uid === ev.uid)?.result ?? ev.result;
          if (!res) throw new Error('sonuç yok');
          if (/\{\w+(:\w+)?\}/.test(res)) throw new Error('sonuçta yuva: ' + res);
          for (let k = 0; k < 2; k++) advanceDay(s);
          if (!isFinite(s.cash)) throw new Error('nakit NaN');
        } catch (err) {
          fails++;
          console.log('HATA', lineId, e.id, ci, (err as Error).message);
        }
      }
    }
  }
}
console.log('iş kolu olayı çözümü', runs, 'hata', fails);
