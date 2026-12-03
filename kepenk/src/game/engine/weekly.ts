// Haftalık özet: Son olaylar'a tek satır
import { getLine } from '../data/lines';
import type { GameState } from '../types';
import { marketPrice } from './demand';
import { dateOf, fmtNum, fmtTL, uid } from './util';

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

export function weeklySummary(s: GameState) {
  if (s.day < 7 || s.day % 7 !== 0 || !s.shops.length) return;
  const from = s.day - 7;
  let customers = 0,
    revenue = 0,
    turned = 0,
    prevRevenue = 0;
  const byDay: Record<number, number> = {};
  for (const sh of s.shops) {
    for (const st of sh.stats) {
      if (st.day > from && st.day <= s.day) {
        customers += st.customers;
        revenue += st.revenue;
        turned += st.turned;
        const wd = dateOf(st.day).getUTCDay();
        byDay[wd] = (byDay[wd] ?? 0) + st.customers;
      } else if (st.day > from - 7 && st.day <= from) prevRevenue += st.revenue;
    }
  }
  if (customers <= 0) return;
  const bestDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
  // en çok satan ürün grubu (tüm dükkanlar)
  let top = '';
  let topVal = 0;
  for (const sh of s.shops) {
    for (const c of getLine(sh.lineId).categories) {
      const p = sh.products[c.id];
      if (!p?.enabled) continue;
      const v = p.avgSales * marketPrice(s, c) * p.priceMult;
      if (v > topVal) {
        topVal = v;
        top = c.name;
      }
    }
  }
  const deltas: { label: string; text: string; good: boolean }[] = [];
  if (prevRevenue > 0) {
    const pct = Math.round(((revenue - prevRevenue) / prevRevenue) * 100);
    deltas.push({ label: 'Ciro geçen haftaya göre', text: `${pct >= 0 ? '+' : '−'}%${Math.abs(pct)}`, good: pct >= 0 });
  }
  // haftalık toplam ("2.973 kişi") yeni oyuncuyu ürkütüyordu: günlük ortalama ve talebin payı daha anlaşılır
  const lostPct = Math.round((turned / Math.max(1, customers + turned)) * 100);
  if (turned >= 5 && lostPct >= 3) deltas.push({ label: 'Sıra yüzünden kaçan', text: `günde ~${fmtNum(Math.round(turned / 7))} kişi (%${lostPct})`, good: false });
  s.log.unshift({
    id: uid(s, 'w'),
    day: s.day,
    title: 'Haftanın özeti',
    text: `${fmtNum(customers)} müşteri, ${fmtTL(revenue)} ciro. En kalabalık gün ${GUN[Number(bestDay[0])]}${top ? `, en çok satan ${top.toLocaleLowerCase('tr-TR')}` : ''}.`,
    type: 'info',
    shopId: s.shops.length === 1 ? s.shops[0].id : undefined,
    deltas,
  });
  if (s.log.length > 250) s.log.length = 250;
}
