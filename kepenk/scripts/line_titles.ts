// İş koluna göre olay başlıkları (yeni olay yazarken tekrarı önlemek için)
import { LINE_EVENT_DATA } from '../src/game/engine/lineEvents';
import { LINES } from '../src/game/data/lines';
for (const l of LINES) {
  const t = LINE_EVENT_DATA.filter((e) => e.lines.includes(l.id)).map((e) => e.title);
  console.log(`${l.id} (${l.name}): ${t.join(' | ')}`);
}
