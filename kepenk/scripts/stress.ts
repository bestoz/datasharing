// Uzun süreli çökme/NaN testi: rastgele kararlarla 12 yıl
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { resolveEvent, dismissEvent } from '../src/game/engine/events';
import { setSeed, fmtTL } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import * as A from '../src/game/engine/actions';
import * as Co from '../src/game/engine/company';
import { loanOffers, takeLoan, netWorth } from '../src/game/engine/finance';
import { buyVan, acceptB2B, joinPlatform, PLATFORMS } from '../src/game/engine/b2b';
import { setSocial } from '../src/game/engine/social';

const endings: Record<string, number> = {};
let crashes = 0;
for (let seed = 1; seed <= Number(process.argv[2] ?? 24); seed++) {
  setSeed(seed * 104729);
  const line = LINES[seed % LINES.length];
  const city = CITIES[seed % CITIES.length];
  const nb = city.neighborhoods[seed % city.neighborhoods.length];
  const s = newGame({ ownerName: 'X', gender: seed % 2 ? 'kadin' : 'erkek', backstoryId: 'miras', startCash: 1500000, startDebt: 0, cityId: city.id, nbId: nb.id, lineId: line.id, shopName: 'Test', decorStyle: 'modern', companyName: 'T', sign: 'kutu' });
  try {
    for (let d = 0; d < 365 * 12 && !s.ending; d++) {
      for (const ev of [...s.pendingEvents]) {
        if (!ev.result) {
          const opts = ev.choices.map((c, i) => (c.disabled ? -1 : i)).filter((i) => i >= 0 && !(ev.defId === 'icra' && i === 3));
          resolveEvent(s, ev.uid, opts.length ? opts[Math.floor(Math.random() * opts.length)] : 0);
        }
        dismissEvent(s, ev.uid);
      }
      advanceDay(s);
      if (d % 30 === 0) {
        // aktif oyuncu davranışı
        for (const sh of s.shops) {
          A.upgradeTier(s, sh.id);
          for (const c of LINES.find((l) => l.id === sh.lineId)!.categories) A.buyDept(s, sh.id, c.id);
          if (sh.staff.length < 2 && sh.candidates[0]) A.hire(s, sh.id, sh.candidates[0].id, sh.candidates[0].wage * 1.05, true);
          if (!sh.social.manager) setSocial(s, sh.id, 'cocuk');
          for (const p of PLATFORMS) joinPlatform(s, sh.id, p.id);
          if (sh.equipment.condition < 50) A.repairEquipment(s, sh.id);
          if (sh.decor.condition < 50) A.maintainDecor(s, sh.id);
          if (s.cash > 3e6 && sh.b2b.vans === 0) buyVan(s, sh.id);
          for (const o of [...sh.b2b.offers]) acceptB2B(s, sh.id, o.id);
        }
        if (s.cash > 2.5e6 * s.econ.priceIndex) {
          const sh = s.shops[0];
          if (sh) A.openNewShop(s, sh.lineId, city.neighborhoods[(s.shops.length * 3) % city.neighborhoods.length].id, `Şube ${s.shops.length + 1}`, 'modern', 'kutu');
        }
        Co.upgradeLegal(s);
        if (!s.company.brand.registered) Co.registerBrand(s, 'Marka', '#c0392b');
        if (s.cash < 0 && s.loans.length < 2) {
          const o = loanOffers(s).find((x) => x.available && x.kind !== 'tefeci');
          if (o) takeLoan(s, o, o.max * 0.5, o.terms[1] ?? o.terms[0]);
        }
      }
      if (!isFinite(s.cash) || !isFinite(netWorth(s))) throw new Error(`NaN at day ${d}`);
    }
  } catch (e) {
    crashes++;
    console.log('CRASH seed', seed, line.id, (e as Error).stack?.split('\n').slice(0, 4).join(' | '));
  }
  const id = s.ending?.id ?? 'devam';
  endings[id] = (endings[id] ?? 0) + 1;
  console.log(`${seed} ${line.id.padEnd(10)} ${nb.name.padEnd(20)} gün=${s.day} son=${id.padEnd(12)} dükkan=${s.shops.length} peak=${s.peakShops} form=${s.company.legalForm} nw(real)=${fmtTL(netWorth(s) / s.econ.priceIndex)} events=${s.stats.eventsSeen} reviews=${s.shops[0]?.reviewCount ?? 0}`);
}
console.log('ENDINGS', endings, 'crashes', crashes);
