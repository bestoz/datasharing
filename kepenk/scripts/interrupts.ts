// Oyuncuyu ne durduruyor? 1 yılda pencere sayısı kaynağa göre: genel olay, iş kolu (yan) olayı, zincir devamı, danışman kararı, bilgi penceresi
// npx tsx scripts/interrupts.ts [gün]
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent, EVENT_MAP } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import { LINES } from '../src/game/data/lines';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { botDay } from './bot';

const DAYS = Number(process.argv[2] ?? 365);
const ids: Record<string, number> = {};
const sample: Record<string, string> = {};
const cnt: Record<string, number> = { kucuk: 0, genel: 0, yan: 0, zincir: 0, danisman: 0, bilgi: 0 };
const words: Record<string, number[]> = { kucuk: [], genel: [], yan: [], zincir: [], danisman: [] };
const choices: Record<string, number[]> = { kucuk: [], genel: [], yan: [], zincir: [], danisman: [] };
let games = 0;
for (const line of LINES) {
  for (let seed = 0; seed < 4; seed++) {
    setSeed(900 + seed * 17 + line.id.length);
    const nbId = 'istanbul-bagcilar'; const nb = getNb(nbId);
    const s = newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: 1500000, startDebt: 0, cityId: nb.cityId, nbId, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
    games++;
    const seen = new Set<string>();
    const sched = new Set<string>();
    for (let d = 0; d < DAYS && !s.ending; d++) {
      for (const x of s.scheduled) if (x.day === s.day + 1) sched.add(x.defId);
      advanceDay(s);
      if (checkUnlocks(s)) cnt.bilgi++;
      for (const ev of [...s.pendingEvents]) {
        if (seen.has(ev.uid)) continue;
        seen.add(ev.uid);
        const def = EVENT_MAP[ev.defId];
        const k = ev.soft ? 'kucuk' : ev.defId.startsWith('dn_') ? 'danisman' : sched.has(ev.defId) || ev.defId.includes('_ch_') ? 'zincir' : def?.side ? 'yan' : 'genel';
        cnt[k]++;
        if (ev.choices.length === 1) { const kk = 'TEK ' + ev.defId; ids[kk] = (ids[kk] ?? 0) + 1; sample[kk] ??= `${ev.title} | ${ev.text.slice(0, 90)}`; }
        ids[k + ' ' + ev.defId] = (ids[k + ' ' + ev.defId] ?? 0) + 1;
        sample[k + ' ' + ev.defId] ??= `${ev.title} | ${ev.choices.map((c) => c.label).join(' / ')}`;
        words[k].push((ev.text ?? '').split(/\s+/).length + ev.choices.reduce((a, c) => a + (c.label + ' ' + (c.hint ?? '')).split(/\s+/).length, 0));
        choices[k].push(ev.choices.length);
        const ok = ev.choices.map((c, i) => ({ c, i })).filter((x) => !x.c.disabled);
        const pick = ok.find((x) => x.c.tone === 'good') ?? ok[0];
        if (!ev.result) resolveEvent(s, ev.uid, pick?.i ?? 0);
        dismissEvent(s, ev.uid);
      }
      botDay(s, { expand: false });
    }
  }
}
const tot = Object.values(cnt).reduce((a, b) => a + b, 0) / games;
const hard = (tot * games - cnt.kucuk - cnt.bilgi) / games; // bilgi notları artık oyunu durdurmuyor
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
console.log(`${games} oyun, ${DAYS} gün. oyun başına pencere: ${tot.toFixed(1)} (her ${(DAYS / tot).toFixed(1)} günde bir)`);
for (const [k, v] of Object.entries(cnt)) console.log(`  ${k.padEnd(9)} ${(v / games).toFixed(1).padStart(5)}  %${Math.round((100 * v) / games / tot)}${words[k] ? `   ortanca ${med(words[k])} kelime, ${med(choices[k])} seçenek` : ''}`);
console.log(`  oyunu durduran: ${hard.toFixed(1)} (her ${(DAYS / hard).toFixed(1)} günde bir)`);
const IV = (process.env.IV ?? '7000,3200,2000').split(',').map(Number);
for (const [sp, ms] of [['normal', IV[0]], ['hızlı', IV[1]], ['en hızlı', IV[2]]] as const) console.log(`  ${sp}: her ${((DAYS / hard) * ms / 1000).toFixed(0)} sn'de bir duran pencere`);
if (process.env.TOP) for (const [k, v] of Object.entries(ids).filter(([k]) => k.startsWith(process.env.TOP!)).sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(`${(v / games).toFixed(2).padStart(5)} ${k.padEnd(28)} ${EVENT_MAP[k.split(' ')[1]]?.minor ? 'K ' : '  '}${sample[k].slice(0, 150)}`);
