// Yatırım motoru testi: bot boştaki parayı rastgele araçlara yatırır, ara sıra satar.
// NaN, eksi adet, kaybolan para, icra öncesi bozdurma ve eski kayıt (invest/goldUsd/bist yok) denetlenir.
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { netWorth, overdraftLimit } from '../src/game/engine/finance';
import { ASSETS, buyAsset, holdingValue, portfolioValue, sellAsset } from '../src/game/engine/invest';
import { rand, setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import { LINES } from '../src/game/data/lines';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const errs: string[] = [];
let liquidations = 0, trades = 0, icra = 0, endings: Record<string, number> = {};
const bad = (s: GameState, where: string, msg: string) => { if (errs.length < 30) errs.push(`${where} gün ${s.day}: ${msg}`); };
for (let g = 0; g < 72; g++) {
  setSeed(7100 + g);
  const lineId = LINES[g % LINES.length].id;
  const nb = getNb(g % 2 ? 'istanbul-bagcilar' : 'ankara-kizilay');
  const s = newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  // üçte biri eski kayıt gibi: yatırım ve piyasa alanları yok
  if (g % 3 === 0) { delete (s as any).invest; delete (s.econ as any).goldUsd; delete (s.econ as any).bist; }
  const greedy = g % 4 === 1; // parasının çoğunu yatırıma gömen oyuncu
  for (let d = 0; d < 1500 && !s.ending; d++) {
    const where = `oyun ${g} ${lineId}`;
    if (d % 9 === 0 && s.cash > 60000) {
      const a = ASSETS[Math.floor(rand() * ASSETS.length)].id;
      const tl = Math.floor(s.cash * (greedy ? 0.85 : 0.3));
      const c0 = s.cash, v0 = portfolioValue(s);
      const r = buyAsset(s, a, tl);
      if (r.ok) { trades++; if (Math.abs(c0 - s.cash - tl) > 0.5) bad(s, where, 'alışta kasa yanlış düştü'); if (portfolioValue(s) - v0 > tl + 1) bad(s, where, 'alışta değer arttı (makas yok)'); }
    }
    if (d % 23 === 0 && rand() < 0.5) {
      const a = ASSETS[Math.floor(rand() * ASSETS.length)].id;
      const v = holdingValue(s, a);
      if (v > 0) { const c0 = s.cash; const part = rand() < 0.5 ? undefined : v * rand(); const r = sellAsset(s, a, part); if (r.ok) { trades++; if (s.cash < c0) bad(s, where, 'satışta kasa azaldı'); } }
    }
    const pv = portfolioValue(s);
    const ev0 = s.pendingEvents.length;
    botEvents(s, { events: 0, byTone: {} }, true);
    botDay(s, { careless: true, expand: g % 2 === 0 });
    const lim = -overdraftLimit(s);
    const cBefore = s.cash;
    advanceDay(s);
    if (portfolioValue(s) < pv * 0.6 && pv > 1000 && s.cash > cBefore) liquidations++;
    if (s.pendingEvents.some((e) => e.defId === 'icra') && ev0 === 0) { icra++; if (portfolioValue(s) > 1000 && s.cash < lim) bad(s, where, `icra geldi ama ${Math.round(portfolioValue(s))} TL yatırım bozdurulmamış`); }
    for (const a of ASSETS) {
      const h = s.invest?.[a.id];
      if (h && (!Number.isFinite(h.units) || h.units < -1e-9 || !Number.isFinite(h.cost) || h.cost < -1)) bad(s, where, `${a.id} bozuk: ${JSON.stringify(h)}`);
    }
    if (!Number.isFinite(s.cash) || !Number.isFinite(netWorth(s))) { bad(s, where, `NaN kasa/servet ${s.cash} ${netWorth(s)}`); break; }
    if (!Number.isFinite(s.econ.goldUsd ?? 0) || !Number.isFinite(s.econ.bist ?? 0)) bad(s, where, 'piyasa NaN');
  }
  endings[s.ending?.id ?? 'sürüyor'] = (endings[s.ending?.id ?? 'sürüyor'] ?? 0) + 1;
}
console.log('işlem', trades, 'bozdurma', liquidations, 'icra', icra, 'sonlar', JSON.stringify(endings));
console.log('hata', errs.length);
for (const e of errs) console.log(' ', e);
