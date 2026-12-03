// İş kolu olay dalgalarının cömertliği: botun seçeceği ("iyi") seçeneğin beklenen etkisi
import type { LEv, LOut } from '../src/game/engine/lineEvents/kit';
import { FOOD_EVENTS } from '../src/game/engine/lineEvents/food';
import { FOOD_EVENTS_2 } from '../src/game/engine/lineEvents/food2';
import { FOOD_EVENTS_3 } from '../src/game/engine/lineEvents/food3';
import { FOOD_EVENTS_4 } from '../src/game/engine/lineEvents/food4';
import { MARKET_EVENTS } from '../src/game/engine/lineEvents/market';
import { MARKET_EVENTS_2 } from '../src/game/engine/lineEvents/market2';
import { MARKET_EVENTS_3 } from '../src/game/engine/lineEvents/market3';
import { RETAIL_EVENTS } from '../src/game/engine/lineEvents/retail';
import { RETAIL_EVENTS_2 } from '../src/game/engine/lineEvents/retail2';
import { RETAIL_EVENTS_3 } from '../src/game/engine/lineEvents/retail3';
import { RETAIL_EVENTS_4 } from '../src/game/engine/lineEvents/retail4';
import { SERVICE_EVENTS } from '../src/game/engine/lineEvents/service';
import { SERVICE_EVENTS_2 } from '../src/game/engine/lineEvents/service2';
import { SERVICE_EVENTS_3 } from '../src/game/engine/lineEvents/service3';
import { SERVICE_EVENTS_4 } from '../src/game/engine/lineEvents/service4';

const ev = (out: LOut | LOut[], k: keyof LOut) => {
  const l = Array.isArray(out) ? out : [out];
  const tot = l.reduce((a, o) => a + (o.p ?? 1), 0);
  return l.reduce((a, o) => a + ((o[k] as number) ?? 0) * (o.p ?? 1), 0) / tot;
};
function stats(name: string, arr: LEv[]) {
  let cash = 0, rep = 0, reg = 0, aw = 0, boostD = 0, allCash = 0;
  for (const e of arr) {
    const c = e.ch.find((x) => x.tone === 'good') ?? e.ch.find((x) => !x.tone || x.tone === 'neutral') ?? e.ch[0];
    cash += ev(c.out, 'cash') - (c.cost ?? 0);
    rep += ev(c.out, 'rep'); reg += ev(c.out, 'reg'); aw += ev(c.out, 'aw');
    const l = Array.isArray(c.out) ? c.out : [c.out];
    const tot = l.reduce((a, o) => a + (o.p ?? 1), 0);
    boostD += l.reduce((a, o) => a + (o.boost ?? 0) * (o.days ?? 30) * (o.p ?? 1), 0) / tot;
    allCash += e.ch.reduce((a, x) => a + ev(x.out, 'cash') - (x.cost ?? 0), 0) / e.ch.length;
  }
  const n = arr.length;
  console.log(name.padEnd(12), String(n).padStart(4), 'iyi seçim nakit', (cash / n).toFixed(0).padStart(6), 'itibar', (rep / n).toFixed(2), 'müdavim', (reg / n).toFixed(2), 'bilinirlik', (aw / n).toFixed(2), 'talep×gün', (boostD / n).toFixed(2), '| tüm seçenek ort. nakit', (allCash / n).toFixed(0));
}
stats('food', FOOD_EVENTS); stats('food2', FOOD_EVENTS_2); stats('food3', FOOD_EVENTS_3); stats('food4', FOOD_EVENTS_4);
stats('market', MARKET_EVENTS); stats('market2', MARKET_EVENTS_2); stats('market3', MARKET_EVENTS_3);
stats('retail', RETAIL_EVENTS); stats('retail2', RETAIL_EVENTS_2); stats('retail3', RETAIL_EVENTS_3); stats('retail4', RETAIL_EVENTS_4);
stats('service', SERVICE_EVENTS); stats('service2', SERVICE_EVENTS_2); stats('service3', SERVICE_EVENTS_3); stats('service4', SERVICE_EVENTS_4);
