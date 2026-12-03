// Başlangıç seçeneklerinin hepsiyle uzun oyun hata avı: geçmiş x zorluk x açılış kredisi, senaryolar, nesil devri zinciri
// npx tsx scripts/variants.ts <part: setup|scenario|legacy> [years]
import { newGame, openingCost, rollStartCash } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed, setCalendar } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import { checkScenario, SCENARIOS, scenarioStartCash } from '../src/game/engine/scenarios';
import { finishGame } from '../src/game/engine/endings';
import { canHandOver, defaultHeirShop, heirGame } from '../src/game/engine/legacy';
import { BACKSTORIES } from '../src/game/data/decor';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';
import type { GameState } from '../src/game/types';

const [part = 'setup', yearsArg = '10'] = process.argv.slice(2);
const YEARS = Number(yearsArg);
const allNbs = CITIES.flatMap((c) => c.neighborhoods.map((n) => ({ ...n, cityId: c.id })));
const MODES = ['tek', 'buyu', 'dikkatsiz'] as const;
let games = 0, errors = 0;
const ends: Record<string, number> = {};
const errs = new Map<string, number>();
let maxSave = 0;

function play(s: GameState, days: number, mode: (typeof MODES)[number], tag: string) {
  const stats = { events: 0, byTone: {} as Record<string, number> };
  try {
    for (let d = 0; d < days && !s.ending; d++) {
      botEvents(s, stats, mode === 'dikkatsiz');
      botDay(s, { expand: mode === 'buyu', careless: mode === 'dikkatsiz' });
      advanceDay(s);
      checkAchievements(s);
      if (!s.pendingEvents.length) checkScenario(s) ?? checkUnlocks(s);
      // senaryo/oyuncu nesneleri bozulmasın: sayısal alanlarda NaN avı
      if (s.day % 90 === 0) {
        const bad = ['cash', 'day'].filter((k) => !Number.isFinite((s as unknown as Record<string, number>)[k]));
        for (const sh of s.shops) for (const k of ['reputation', 'awareness', 'rent', 'regulars'] as const) if (!Number.isFinite(sh[k] as number)) bad.push(`${sh.lineId}.${k}`);
        if (!Number.isFinite(s.owner.stress)) bad.push('stress');
        if (bad.length) throw new Error(`NaN: ${bad.join(',')}`);
      }
    }
    maxSave = Math.max(maxSave, JSON.stringify(s).length);
    return true;
  } catch (e) {
    errors++;
    const msg = String((e as Error).stack ?? e).split('\n').slice(0, 3).join(' | ');
    errs.set(msg, (errs.get(msg) ?? 0) + 1);
    console.log(`HATA ${tag} gün ${s.day}: ${msg}`);
    return false;
  }
}
const endOf = (s: GameState) => (s.ending ? s.ending.id : 'devam');

if (part === 'setup') {
  let k = 0;
  for (const b of BACKSTORIES) for (const difficulty of ['kolay', 'normal', 'zor'] as const) for (const loan of [0, 250000, 500000]) {
    k++;
    setSeed(k * 977);
    const line = LINES[k % LINES.length];
    const cash = rollStartCash(b.id);
    const total = cash + b.debt + loan;
    const nbs = allNbs.filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= total);
    if (!nbs.length) continue;
    const nb = nbs[(k * 7) % nbs.length];
    const mode = MODES[k % 3];
    const s = newGame({ ownerName: 'Deniz Kaya', gender: k % 2 ? 'kadin' : 'erkek', backstoryId: b.id, difficulty, startCash: total, startDebt: b.debt, startLoan: loan, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' });
    games++;
    if (play(s, YEARS * 365, mode, `${b.id}/${difficulty}/kredi${loan}/${line.id}/${nb.id}/${mode}`)) ends[endOf(s)] = (ends[endOf(s)] ?? 0) + 1;
  }
}
if (part === 'scenario') {
  for (const sc of SCENARIOS) for (let seed = 1; seed <= 6; seed++) {
    setSeed(seed * 131 + sc.id.length * 7);
    const s = newGame({ ownerName: 'Ayşe Demir', gender: 'kadin', backstoryId: sc.backstoryId, difficulty: sc.difficulty, startCash: scenarioStartCash(sc), startDebt: 0, cityId: sc.nbId.split('-')[0], nbId: sc.nbId, lineId: sc.lineId, shopName: sc.shopName, decorStyle: 'klasik', companyName: 'Demir Ticaret', sign: 'boya' } as never);
    sc.apply(s);
    s.flags.scenarioId = sc.id;
    s.flags.scenarioState = 'active';
    games++;
    if (play(s, YEARS * 365, MODES[seed % 3], `${sc.id}/${seed}`)) ends[`${sc.id}:${s.flags.scenarioState}:${endOf(s)}`] = (ends[`${sc.id}:${s.flags.scenarioState}:${endOf(s)}`] ?? 0) + 1;
  }
}
if (part === 'legacy') {
  // her kuşak birkaç yıl oynar, sonra emekli olur ve dükkanı çocuğuna devreder
  for (let seed = 1; seed <= 12; seed++) {
    setSeed(seed * 4421);
    setCalendar(null);
    const line = LINES[(seed * 5) % LINES.length];
    const nbs = allNbs.filter((n) => openingCost(null, line.id, n.id, 'klasik').total <= 900000);
    const nb = nbs[(seed * 3) % nbs.length];
    let s = newGame({ ownerName: 'Ali Yıldız', gender: 'erkek', backstoryId: 'kidem', difficulty: 'normal', startCash: 900000, startDebt: 0, cityId: nb.cityId, nbId: nb.id, lineId: line.id, shopName: 'Yıldız', decorStyle: 'klasik', companyName: 'Yıldız', sign: 'boya' });
    const chain: string[] = [];
    for (let gen = 1; gen <= 3; gen++) {
      games++;
      const yrs = [3, 5, 8][(seed + gen) % 3];
      if (!play(s, yrs * 365, gen === 2 ? 'buyu' : 'tek', `soy${seed}/kuşak${gen}/${s.shops[0]?.lineId}`)) break;
      if (!s.ending) finishGame(s, seed % 2 ? 'emekli' : 'zaman');
      chain.push(`${gen}:${endOf(s)}@${Math.round(s.day / 365)}y`);
      if (!canHandOver(s)) break;
      const sh = defaultHeirShop(s)!;
      try {
        s = heirGame(s, { childName: gen % 2 ? 'Elif' : 'Kerem', gender: gen % 2 ? 'kadin' : 'erkek', shopId: sh.id });
      } catch (e) {
        errors++;
        console.log(`HATA devir soy${seed} kuşak${gen}: ${String((e as Error).stack).split('\n').slice(0, 3).join(' | ')}`);
        break;
      }
      const leg = s.flags.legacy as { gen?: number } | undefined;
      if (leg?.gen !== gen + 1) console.log(`UYARI soy${seed}: kuşak sayısı ${leg?.gen} beklenen ${gen + 1}`);
    }
    console.log(`soy${seed} ${line.id}: ${chain.join(' → ')}`);
    ends[chain.length + ' kuşak'] = (ends[chain.length + ' kuşak'] ?? 0) + 1;
  }
}
console.log(JSON.stringify({ part, games, errors, ends, maxSaveKB: Math.round(maxSave / 1024) }));
