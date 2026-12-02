import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed, fmtTL, fmtDate } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
const [lineId = 'bakkal', nbId = 'istanbul-uskudar', months = '12'] = process.argv.slice(2);
setSeed(7919);
const nb = getNb(nbId);
const s = newGame({ ownerName: 'Test', gender: 'erkek', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
console.log('start cash', fmtTL(s.cash));
let d = 0;
while (d < Number(months) * 30.4 && !s.ending) {
  for (const ev of [...s.pendingEvents]) { if (!ev.result) { const safe = ev.defId === 'icra' ? ev.choices.length - 1 : ev.choices.findIndex((c) => !c.disabled); resolveEvent(s, ev.uid, Math.max(0, safe)); console.log(fmtDate(s.day), 'EVENT', ev.title, '->', ev.result?.slice(0, 80)); } dismissEvent(s, ev.uid); }
  advanceDay(s); d++;
  const sh = s.shops[0];
  if (sh && d % 30 === 0) { const st = sh.stats.slice(-30); const c = st.reduce((a,x)=>a+x.customers,0)/st.length; console.log(fmtDate(s.day), 'cash', fmtTL(s.cash), 'cust', c.toFixed(0), 'pot', (st.reduce((a,x)=>a+x.potential,0)/st.length).toFixed(0), 'share', (st.reduce((a,x)=>a+x.share,0)/st.length*100).toFixed(1), 'aw', sh.awareness.toFixed(0), 'rep', sh.reputation.toFixed(0), 'staff', sh.staff.length, 'stockval', fmtTL(Object.values(sh.products).reduce((a,p)=>a+p.stock*p.avgCost,0)), 'lost', Object.values(sh.products).reduce((a,p)=>a+p.lostToday,0).toFixed(0), 'exp', sh.expiredRisk.toFixed(0), 'turn', (st.reduce((a,x)=>a+x.turned,0)/st.length).toFixed(0)); }
}
for (const m of s.monthly) console.log(m.label, 'rev', fmtTL(m.revenue), 'cogs', fmtTL(m.cogs), 'waste', fmtTL(m.waste), 'theft', fmtTL(m.theft), 'rent', fmtTL(m.rent), 'wages', fmtTL(m.wages), 'util', fmtTL(m.utilities), 'other', fmtTL(m.other), 'tax', fmtTL(m.tax), 'mkt', fmtTL(m.marketing), 'rep', fmtTL(m.repairs), 'fines', fmtTL(m.fines), 'inc', fmtTL(m.income), '=> P', fmtTL(m.profit), 'cash', fmtTL(m.cashEnd));
console.log('ending', s.ending?.id, s.log.slice(0, 15).map(l => fmtDate(l.day) + ' ' + l.text).join('\n'));
