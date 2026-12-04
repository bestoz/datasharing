// Oyuncuya ne sıklıkla pencere açılıyor? İlk 180 günde olay, danışman kararı ve bilgi penceresi sayısı, kötü haber oranı
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent, EVENT_MAP } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';
import { LINES } from '../src/game/data/lines';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { botDay } from './bot';

const PER = [[1, 30], [31, 90], [91, 180]] as const;
const win = PER.map(() => ({ ev: 0, bad: 0, cost: 0, notice: 0, games: 0 }));
const freq: Record<string, number> = {};
const lineWin: Record<string, number> = {};
let games = 0;
const only = process.argv[2];
for (const line of LINES.filter((l) => !only || l.id === only)) {
  for (let seed = 0; seed < (only ? 30 : 6); seed++) {
    setSeed(700 + seed * 13 + line.id.length);
    const nbId = 'istanbul-bagcilar'; const nb = getNb(nbId);
    const s = newGame({ ownerName: 'Test', gender: 'kadin', backstoryId: 'kidem', startCash: 1500000, startDebt: 0, cityId: nb.cityId, nbId, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
    games++;
    PER.forEach((_, i) => win[i].games++);
    const seen = new Set<string>();
    for (let d = 0; d < 180 && !s.ending; d++) {
      advanceDay(s);
      const pi = PER.findIndex(([a, b]) => s.day >= a && s.day <= b);
      if (checkUnlocks(s) && pi >= 0) win[pi].notice++;
      for (const ev of [...s.pendingEvents]) {
        if (seen.has(ev.uid)) continue;
        seen.add(ev.uid);
        if (pi >= 0) {
          win[pi].ev++;
          if (ev.choices.some((c) => /\(\d[\d.]*\s?₺\)|₺\)/.test(c.label))) win[pi].cost++;
          if (s.day <= 90) { freq[ev.defId] = (freq[ev.defId] ?? 0) + 1; lineWin[line.id] = (lineWin[line.id] ?? 0) + 1; }
        }
        const ok = ev.choices.map((c, i) => ({ c, i })).filter((x) => !x.c.disabled);
        const pick = ok.find((x) => x.c.tone === 'good') ?? ok.find((x) => !x.c.tone || x.c.tone === 'neutral') ?? ok[0];
        if (!ev.result) resolveEvent(s, ev.uid, pick?.i ?? 0);
        const r = s.pendingEvents.find((e) => e.uid === ev.uid);
        if (r?.resultTone === 'bad' && pi >= 0) win[pi].bad++;
        dismissEvent(s, ev.uid);
      }
      botDay(s, { expand: false });
    }
  }
}
console.log(`oyun ${games}`);
PER.forEach(([a, b], i) => {
  const w = win[i]; const days = b - a + 1;
  console.log(`gün ${a}-${b}: oyun başına ${(w.ev / w.games).toFixed(1)} olay penceresi (her ${(days / (w.ev / w.games)).toFixed(1)} günde bir = normal hızda ${(days * 7 / (w.ev / w.games)).toFixed(0)} sn), kötü sonuç %${Math.round(100 * w.bad / Math.max(1, w.ev))}, para isteyen %${Math.round(100 * w.cost / Math.max(1, w.ev))}, bilgi penceresi ${(w.notice / w.games).toFixed(1)}`);
});
console.log('ilk 90 günde en sık olaylar (oyun başına):');
for (const [k, v] of Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${(v / games).toFixed(2)}  ${k}  ${EVENT_MAP[k]?.minor ? '(küçük)' : ''}`);
