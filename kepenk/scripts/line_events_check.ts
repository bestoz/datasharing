// İş kolu olaylarının her seçeneğini kendi iş kollarında tetikleyip çözer:
// hata, boş sonuç, doldurulmamış {yuva}, NaN nakit ve bilinmeyen yuva adı arar.
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, triggerEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { CITIES } from '../src/game/data/cities';
import { LINE_EVENT_DATA } from '../src/game/engine/lineEvents';
import type { GameState } from '../src/game/types';

const SLOTS = new Set(['shop', 'nb', 'city', 'ad', 'adF', 'adM', 'soyad', 'tam', 'yasli', 'buyuk', 'urun', 'urun2', 'birim', 'eleman', 'rakip', 'sahip', 'hitap', 'usta', 'g', 'c', 'onceki']);
let fails = 0;
let runs = 0;
// statik: bilinmeyen yuva adları
for (const e of LINE_EVENT_DATA) {
  const all = [e.title, ...(Array.isArray(e.text) ? e.text : [e.text]), ...e.ch.flatMap((c) => [c.l, c.h ?? '', ...(Array.isArray(c.out) ? c.out : [c.out]).map((o) => o.t)])];
  for (const t of all) for (const m of t.matchAll(/\{(\w+)(?::(\w+))?\}/g)) if (!SLOTS.has(m[1])) { fails++; console.log('YUVA', e.id, m[0]); }
  for (const c of e.ch) for (const o of Array.isArray(c.out) ? c.out : [c.out]) if (o.t.includes('{g}') && !o.cash) { fails++; console.log('TUTARSIZ {g}', e.id, o.t.slice(0, 50)); }
}
// zincir: her `then` var olan bir chain olayına gider, her chain olayı bir yerden çağrılır, iş kolları kapsanır
{
  const byId = new Map(LINE_EVENT_DATA.map((e) => [e.id, e]));
  const called = new Set<string>();
  for (const e of LINE_EVENT_DATA)
    for (const c of e.ch)
      for (const o of Array.isArray(c.out) ? c.out : [c.out]) {
        if (!o.then) continue;
        called.add(o.then);
        const t = byId.get(o.then);
        if (!t) { fails++; console.log('ZİNCİR YOK', e.id, '->', o.then); continue; }
        if (!t.chain) { fails++; console.log('ZİNCİR chain:true değil', o.then); }
        const miss = e.lines.filter((l) => !t.lines.includes(l));
        if (miss.length) { fails++; console.log('ZİNCİR iş kolu eksik', e.id, '->', o.then, miss.join(',')); }
        if (o.in && (o.in[0] < 1 || o.in[1] < o.in[0])) { fails++; console.log('ZİNCİR süre', e.id, o.in); }
      }
  for (const e of LINE_EVENT_DATA) if (e.chain && !called.has(e.id)) { fails++; console.log('ZİNCİR çağrılmıyor', e.id); }
  for (const e of LINE_EVENT_DATA) if (!e.chain && JSON.stringify(e).includes('{onceki}')) { fails++; console.log('{onceki} zincir dışında', e.id); }
}
const byIdChain = new Map(LINE_EVENT_DATA.filter((e) => e.chain).map((e) => [e.id, e]));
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
          if (!triggerEvent(s, e.id, sh, e.chain ? { sl: { onceki: '5.000 ₺' }, from: 'Önceki olay' } : {}, true, true)) continue;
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
// zincir uçtan uca: başlangıcı çöz, zamanlanan devam gelsin, aynı isimler ve "Devamı" etiketi taşınsın
let chainRuns = 0;
const reached = new Set<string>();
for (const e of LINE_EVENT_DATA) {
  if (e.chain || !e.ch.some((c) => (Array.isArray(c.out) ? c.out : [c.out]).some((o) => o.then))) continue;
  for (const lineId of e.lines.slice(0, 3)) {
    for (let ci = 0; ci < e.ch.length; ci++) {
      for (let rep = 0; rep < 6; rep++) {
        const s = JSON.parse(baseFor(lineId)) as GameState;
        setSeed(rep * 17 + ci * 5 + 3);
        const sh = s.shops[0];
        try {
          if (!triggerEvent(s, e.id, sh, {}, true, true)) continue;
          const ev = s.pendingEvents[s.pendingEvents.length - 1];
          if (ci >= ev.choices.length || ev.choices[ci].disabled) continue;
          const before = s.scheduled.length;
          resolveEvent(s, ev.uid, ci);
          const sc = s.scheduled.slice(before).find((x) => byIdChain.has(x.defId));
          if (!sc) continue;
          chainRuns++;
          s.pendingEvents = [];
          while (s.day < sc.day) { advanceDay(s); s.pendingEvents = s.pendingEvents.filter((x) => x.defId === sc.defId); }
          const fol = s.pendingEvents.find((x) => x.defId === sc.defId);
          if (!fol) {
            // eleman ayrıldıysa devam düşer; başka sebeple düşmemeli
            const t = byIdChain.get(sc.defId)!;
            const el = (sc.ctx as { sl: Record<string, string> }).sl.elemanId;
            if (el && JSON.stringify(t).includes('{eleman') && !s.shops[0].staff.some((x) => x.id === el)) continue;
            throw new Error('devam gelmedi: ' + sc.defId);
          }
          reached.add(sc.defId);
          const prevSl = (sc.ctx as { sl: Record<string, string> }).sl;
          const view = [fol.title, fol.text, ...fol.choices.map((c) => c.label)].join(' ');
          if (/\{\w+(:\w+)?\}/.test(view)) throw new Error('devamda yuva: ' + view);
          for (const k of ['ad', 'adM', 'adF', 'tam', 'eleman']) {
            const t = byIdChain.get(sc.defId)!;
            const re = new RegExp('\\{' + k + '[:}]');
            if (re.test(t.title + JSON.stringify(t.text)) && !view.includes(prevSl[k].split(' ')[0])) throw new Error(`isim taşınmadı ${k}=${prevSl[k]}: ` + view.slice(0, 80));
          }
          if (fol.ctx?.from !== ev.title) throw new Error('Devamı etiketi yok');
          for (let c2 = 0; c2 < fol.choices.length; c2++) {
            const s2 = JSON.parse(JSON.stringify(s)) as GameState;
            const f2 = s2.pendingEvents.find((x) => x.uid === fol.uid)!;
            if (f2.choices[c2].disabled) continue;
            resolveEvent(s2, f2.uid, c2);
            const res = s2.pendingEvents.find((x) => x.uid === f2.uid)?.result;
            if (!res || /\{\w+(:\w+)?\}/.test(res)) throw new Error('devam sonucu: ' + res);
          }
        } catch (err) {
          fails++;
          console.log('ZİNCİR HATA', lineId, e.id, ci, (err as Error).message);
        }
      }
    }
  }
}
const unreached = LINE_EVENT_DATA.filter((e) => e.chain && !reached.has(e.id)).map((e) => e.id);
if (unreached.length) console.log('uçtan uca ulaşılamayan devamlar (olasılık):', unreached.join(' '));
console.log('iş kolu olayı çözümü', runs, 'zincir', chainRuns, 'hata', fails);
