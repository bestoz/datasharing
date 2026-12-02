// Senaryolar: her biri botla süresi boyunca oynanır, sonuç ve hata kontrolü
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed } from '../src/game/engine/util';
import { SCENARIOS, checkScenario, scenarioStartCash } from '../src/game/engine/scenarios';
import { botDay, botEvents } from './bot';
for (const sc of SCENARIOS) {
  const res: string[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    setSeed(seed * 131 + sc.id.length);
    const s = newGame({ ownerName: 'Ayşe Demir', gender: 'kadin', backstoryId: sc.backstoryId, difficulty: sc.difficulty, startCash: scenarioStartCash(sc), startDebt: 0, cityId: sc.nbId.split('-')[0], nbId: sc.nbId, lineId: sc.lineId, shopName: sc.shopName, decorStyle: 'klasik', companyName: 'Demir Ticaret', sign: 'boya' } as never);
    sc.apply(s);
    s.flags.scenarioId = sc.id;
    s.flags.scenarioState = 'active';
    const cash0 = Math.round(s.cash);
    const st = { events: 0, byTone: {} as Record<string, number> };
    let note = '';
    for (let d = 0; d <= sc.deadline + 2 && !s.ending; d++) {
      botEvents(s, st);
      botDay(s, { expand: sc.id === 'zincir' });
      advanceDay(s);
      const n = checkScenario(s);
      if (n) {
        note = `${s.day}. gün ${n.title}`;
        break;
      }
    }
    res.push(`${s.flags.scenarioState}${s.ending ? '/' + (s.ending as { id: string }).id : ''} (${note || 'gün ' + s.day})`);
    if (seed === 1) console.log(`${sc.id}: başlangıç kasası ${cash0}`);
  }
  console.log(`  ${res.join(' | ')}`);
}
