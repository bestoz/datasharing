// İş koluna özel olay havuzu: her iş kolunda kaç olay, kaç metin varyantı var; kimlik çakışması var mı
import { LINE_EVENT_DATA } from '../src/game/engine/lineEvents';
import { EVENTS } from '../src/game/engine/events';
import { LINES } from '../src/game/data/lines';
const ids = new Set<string>();
for (const d of EVENTS) {
  if (ids.has(d.id)) console.log('ÇAKIŞAN KİMLİK', d.id);
  ids.add(d.id);
}
let texts = 0, outs = 0;
for (const e of LINE_EVENT_DATA) {
  texts += Array.isArray(e.text) ? e.text.length : 1;
  for (const c of e.ch) outs += Array.isArray(c.out) ? c.out.length : 1;
  for (const l of e.lines) if (!LINES.find((x) => x.id === l)) console.log('BİLİNMEYEN İŞ KOLU', e.id, l);
}
console.log('olay:', LINE_EVENT_DATA.length, 'metin varyantı:', texts, 'sonuç:', outs);
for (const l of LINES) {
  const own = LINE_EVENT_DATA.filter((e) => e.lines.includes(l.id));
  console.log(l.id.padEnd(10), own.length, 'olay', own.filter((e) => e.lines.length === 1).length, 'yalnız bu kolda');
}
