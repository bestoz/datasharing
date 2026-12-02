// Danışman kararları: ne sıklıkla çıkıyor, her seçenek hatasız çalışıyor mu?
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent, triggerEvent } from '../src/game/engine/events';
import { ADVICE_EVENTS } from '../src/game/engine/events_advice';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
const lines = ['bakkal', 'kahve', 'firin', 'kuafor', 'manav', 'doner', 'kasap', 'emlak'];
const nbs = ['istanbul-bagcilar', 'ankara-kizilay', 'izmir-bornova-kucukpark', 'eskisehir-iki-eylul-caddesi'];
const counts: Record<string, number> = {};
const buckets = [0, 0, 0, 0, 0, 0];
const adv = [0, 0, 0, 0, 0, 0];
let runs = 0;
let errors = 0;
const mode = process.argv[2] ?? 'first'; // first: ilk uygun seçenek, last: hep "bekle"
for (let k = 0; k < 32; k++) {
  setSeed(5000 + k);
  const lineId = lines[k % lines.length];
  const nbId = nbs[k % nbs.length];
  const nb = getNb(nbId);
  if (!nb) continue;
  const s = newGame({ ownerName: 'T', gender: 'erkek', backstoryId: 'kidem', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId, lineId, shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  for (let d = 0; d < 180 && !s.ending; d++) {
    for (const ev of [...s.pendingEvents]) {
      if (!ev.result) {
        const b = Math.min(5, Math.floor(s.day / 30));
        buckets[b]++;
        if (ev.defId.startsWith('dn_')) {
          adv[b]++;
          counts[ev.defId] = (counts[ev.defId] ?? 0) + 1;
        }
        const pick = mode === 'last' && ev.defId.startsWith('dn_') ? ev.choices.length - 1 : Math.max(0, ev.choices.findIndex((c) => !c.disabled));
        try {
          resolveEvent(s, ev.uid, pick);
        } catch (e) {
          errors++;
          console.log('HATA', ev.defId, e);
        }
      }
      dismissEvent(s, ev.uid);
    }
    try {
      advanceDay(s);
    } catch (e) {
      errors++;
      console.log('GÜN HATASI', e);
      break;
    }
  }
  // her kararın her seçeneğini zorla dene
  for (const def of ADVICE_EVENTS) {
    for (const sh of def.scope === 'global' ? [undefined] : s.shops) {
      const snap = JSON.stringify(s);
      const t = JSON.parse(snap);
      const shop = sh ? t.shops.find((x: { id: string }) => x.id === sh.id) : undefined;
      // koşulları zorla
      if (def.id === 'dn_stres') t.owner.stress = 85;
      if (shop) {
        if (def.id === 'dn_ariza') shop.equipment.broken = true;
        if (def.id === 'dn_skt') (shop.expiredRisk = 40), (shop.sktPolicy = 1);
        if (def.id === 'dn_bakim') shop.decor.condition = 30;
        if (def.id === 'dn_moral' && shop.staff[0]) shop.staff[0].morale = 20;
        if (def.id === 'dn_pahali') for (const p of Object.values(shop.products) as { priceMult: number }[]) p.priceMult = 1.8;
        if (def.id === 'dn_tanin') (shop.awareness = 10), (shop.campaigns = []);
        if (def.id === 'dn_stok') for (const p of Object.values(shop.products) as { stock: number; avgSales: number }[]) p.stock = p.avgSales * 0.1;
      }
      t.pendingEvents = [];
      if (!triggerEvent(t, def.id, shop, {}, true, true)) continue;
      const ev = t.pendingEvents[0];
      for (let i = 0; i < ev.choices.length; i++) {
        const u = JSON.parse(JSON.stringify(t));
        try {
          resolveEvent(u, ev.uid, i);
          const r = u.pendingEvents[0].result as string;
          if (!r || r.includes('undefined') || r.includes('NaN')) throw new Error('kötü sonuç: ' + r);
          counts[`zorla:${def.id}`] = (counts[`zorla:${def.id}`] ?? 0) + 1;
        } catch (e) {
          errors++;
          console.log('SEÇENEK HATASI', def.id, i, e);
        }
      }
      for (const c of ev.choices) if (c.label.includes('undefined') || (c.hint ?? '').includes('NaN') || ev.text.includes('undefined')) (errors++, console.log('METİN HATASI', def.id, ev.text, c));
    }
  }
  runs++;
}
console.log('mod', mode, 'oyun', runs, 'hata', errors);
console.log('30 günlük dilimlerde ort. karar (hepsi)', buckets.map((b) => (b / runs).toFixed(1)).join(' / '));
console.log('bunların danışman kararları          ', adv.map((b) => (b / runs).toFixed(1)).join(' / '));
console.log(JSON.stringify(counts));
