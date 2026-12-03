// "Kâr neden değişti" açıklamaları tutarlı mı: her not, çubuğun yönüyle uyuşmalı
// npx tsx scripts/monthwhy_check.ts <years>
import { newGame, openingCost } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import type { MonthWhy } from '../src/game/engine/monthwhy';
import { botDay, botEvents } from './bot';

const years = Number(process.argv[2] ?? 4);
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
const UP = /yeni eleman|zamlar|kira zammı|açıldı|fire arttı|kapalı kaldı/;
const DOWN = /ayrıldı|kapandı|kapalıydı/;
let n = 0, bad = 0;
const samples: string[] = [];
for (const [i, line] of LINES.entries()) {
  const nbs = allNbs.filter((x) => openingCost(null, line.id, x.id, 'klasik').total <= 850000);
  const nb = nbs[(i * 5) % nbs.length];
  setSeed(i * 313 + 7);
  const s = newGame({ ownerName: 'T', gender: 'erkek', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  const st = { events: 0, byTone: {} as Record<string, number> };
  let last: unknown = null;
  for (let d = 0; d < years * 365 && !s.ending; d++) {
    botEvents(s, st);
    botDay(s, { expand: i % 2 === 0 });
    advanceDay(s);
    const w = s.flags.monthWhy as MonthWhy | undefined;
    if (w && w !== last) {
      last = w;
      n++;
      for (const x of w.items) {
        if (!x.note) continue;
        const isCost = x.label !== 'Satış' && x.label !== 'Diğer gelir';
        // gider kalemi: "arttı" notu kâra eksi etki ister; satış kalemi: olumsuz not satış düşüşü ister
        const neg = UP.test(x.note) && !/müşteri \+|ekonomi canlı/.test(x.note);
        const pos = DOWN.test(x.note);
        const wrong = (isCost && neg && x.amount > 0) || (isCost && pos && x.amount < 0) || (!isCost && /açıldı|kapalı kaldı|fire arttı/.test(x.note) && x.amount > 0) || (!isCost && /kapandı|kapalıydı/.test(x.note) && x.amount < 0) || (!isCost && /müşteri \+/.test(x.note) && x.amount < 0 && !/müşteri −/.test(x.note));
        if (wrong) { bad++; if (samples.length < 8) samples.push(`${line.id} ${w.label}: ${x.label} ${Math.round(x.amount)} (${x.note})`); }
      }
    }
  }
}
console.log(JSON.stringify({ aciklama: n, celiskili_not: bad }));
console.log(samples.join('\n'));
