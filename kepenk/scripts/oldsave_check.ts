// npx tsx scripts/oldsave_check.ts <kayıt klasörü> [gün]
// Eski kayıtları güncel motorda aç ve oynat
import { readFileSync, readdirSync } from 'node:fs';
import { advanceDay } from '../src/game/engine/tick';
import { setCalendar } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { newGame } from '../src/game/engine/init';
import { setSeed } from '../src/game/engine/util';
import { botDay, botEvents } from './bot';
import { CITIES } from '../src/game/data/cities';

const dir = process.argv[2];
const days = Number(process.argv[3] ?? 365);
const fresh: any = (() => { setSeed(1); const s: any = newGame({ ownerName: 'A B', gender: 'kadin', backstoryId: 'kidem', startCash: 850000, startDebt: 0, cityId: CITIES[0].id, nbId: CITIES[0].neighborhoods[0].id, lineId: 'bakkal', shopName: 'X', decorStyle: 'klasik', companyName: 'X', sign: 'boya' } as any); for (let i = 0; i < 40; i++) advanceDay(s); return s; })();
const missing = (a: any, b: any, path: string, outArr: string[]) => {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return;
  for (const k of Object.keys(a)) {
    if (!(k in (b ?? {}))) outArr.push(path + k);
    else if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && path.split('.').length < 3) missing(a[k], b[k], path + k + '.', outArr);
  }
};
const missShop = (a: any, b: any, outArr: string[]) => missing(a, b, 'shop.', outArr);
const byErr: Record<string, string[]> = {};
const missAll: Record<string, number> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const g: any = JSON.parse(readFileSync(dir + '/' + f, 'utf8')).game;
  const m: string[] = [];
  missing(fresh, g, '', m);
  if (g.shops[0]) missShop(fresh.shops[0], g.shops[0], m);
  for (const k of m) missAll[k] = (missAll[k] ?? 0) + 1;
  let err = '';
  try {
    setCalendar(g);
    for (let d = 0; d < days && !g.ending; d++) {
      botEvents(g, { events: 0, byTone: {} });
      botDay(g, { expand: true });
      advanceDay(g);
      checkAchievements(g);
      if (!g.pendingEvents.length) checkUnlocks(g);
      JSON.stringify(g).length; // kaydedilebilir mi
    }
  } catch (e: any) {
    err = String(e?.stack ?? e).split('\n').slice(0, 3).map((x) => x.trim()).join(' | ');
  }
  const nan = JSON.stringify(g).includes('null,') && Number.isNaN(g.cash) ? 'cash NaN' : Number.isFinite(g.cash) ? '' : 'cash bozuk';
  const key = err || nan || 'ok';
  (byErr[key] ??= []).push(f.replace('.json', ''));
}
console.log('EKSİK ALANLAR (kaç kayıtta):');
for (const [k, v] of Object.entries(missAll).sort((a, b) => b[1] - a[1])) console.log('  ', k, v);
console.log('SONUÇ:');
for (const [k, v] of Object.entries(byErr)) console.log(v.length, k, '\n     ', v.slice(0, 8).join(' '), v.length > 8 ? '…' : '');
