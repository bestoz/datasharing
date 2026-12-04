// Yatırım araçlarının uzun vadeli getirisi: enflasyona göre reel yıllık getiri dağılımı
import { newGame } from '../src/game/engine/init';
import { monthlyEconomy } from '../src/game/engine/economy';
import { ASSETS, buyAsset, holdingValue } from '../src/game/engine/invest';
import { setSeed } from '../src/game/engine/util';
import { getNb } from '../src/game/data/cities';

const YEARS = Number(process.argv[2] ?? 10);
const N = 300;
const res: Record<string, number[]> = { nakit: [] };
for (const a of ASSETS) res[a.id] = [];
for (let g = 0; g < N; g++) {
  setSeed(5000 + g);
  const nb = getNb('istanbul-bagcilar');
  const s = newGame({ ownerName: 'T', gender: 'kadin', backstoryId: 'kidem', startCash: 10_000_000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: 'bakkal', shopName: 'T', decorStyle: 'klasik', companyName: 'T', sign: 'boya' });
  for (const a of ASSETS) buyAsset(s, a.id, 1_000_000);
  const p0 = s.econ.priceIndex;
  for (let m = 0; m < YEARS * 12; m++) { s.day += 30; monthlyEconomy(s); }
  const infl = s.econ.priceIndex / p0;
  const ann = (v: number) => Math.pow(v / infl, 1 / YEARS) - 1;
  res.nakit.push(ann(1));
  for (const a of ASSETS) res[a.id].push(ann(holdingValue(s, a.id) / 1_000_000));
}
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const pct = (v: number) => `${(v * 100).toFixed(1).padStart(6)}%`;
console.log(`${YEARS} yıl, ${N} ekonomi, enflasyondan arındırılmış yıllık getiri`);
console.log('araç        p10      medyan   p90     kayıp(<0) oranı');
for (const [k, v] of Object.entries(res)) console.log(k.padEnd(9), pct(q(v, 0.1)), pct(q(v, 0.5)), pct(q(v, 0.9)), `   ${Math.round((v.filter((x) => x < 0).length / v.length) * 100)}%`);
