// Tarayıcı testi için holding kaydı: geç oyun kaydını şirketleştirir, marka, fabrika, franchise, yurt dışı, ortak, kredi ekler
// npx tsx scripts/makecorp.ts <in.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import type { GameState } from '../src/game/types';
import { advanceDay } from '../src/game/engine/tick';
import { setSeed, setCalendar } from '../src/game/engine/util';
import { checkAchievements } from '../src/game/engine/achievements';
import { checkUnlocks } from '../src/game/engine/unlocks';
import * as C from '../src/game/engine/company';
import { openAbroad } from '../src/game/engine/abroad';
import { openNewShop } from '../src/game/engine/actions';
import { loanOffers, takeLoan } from '../src/game/engine/finance';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { botDay, botEvents } from './bot';

const [inp, out] = process.argv.slice(2);
const s = JSON.parse(readFileSync(inp, 'utf8')).game as GameState;
setCalendar(s);
setSeed(99);
const log = (n: string, r: { ok: boolean; msg: string }) => console.log(`${r.ok ? 'tamam' : 'OLMADI'} ${n}: ${r.msg}`);
log('limited', C.upgradeLegal(s));
log('marka', C.registerBrand(s, 'Arslan', '#c0392b'));
for (const sh of s.shops) C.rebrandShop(s, sh.id);
log('A.Ş.', C.upgradeLegal(s));
// ikinci iş kolu: holding şartı
const city = CITIES.find((c) => c.id === s.shops[0].cityId)!;
const nb = city.neighborhoods.find((n) => !s.shops.some((x) => x.nbId === n.id && x.lineId === 'kahve'))!;
log('kahve dükkanı', openNewShop(s, 'kahve', nb.id, 'Arslan Kahve', 'modern'));
log('holding', C.upgradeLegal(s));
const cat = LINES.find((l) => l.id === 'bakkal')!.categories[0];
log('kendi ürünü', C.createPrivateLabel(s, 'bakkal', cat.id, 'Arslan Çay', 4));
const cat2 = LINES.find((l) => l.id === 'bakkal')!.categories[1];
log('kendi ürünü 2', C.createPrivateLabel(s, 'bakkal', cat2.id, 'Arslan Bisküvi', 3));
for (let i = 0; i < 3; i++) log('fabrika', C.upgradeProduction(s));
log('ithalat', C.buyImportLicense(s));
s.company.brand.national = 40; // test kısayolu: franchise ve yurt dışı şartı
log('franchise 1', C.grantFranchise(s, 'ankara', 'bakkal'));
log('franchise 2', C.grantFranchise(s, 'izmir', 'bakkal'));
s.cash += 500_000_000 * s.econ.priceIndex; // test kısayolu: döviz bazlı yurt dışı açılışı
log('yurt dışı', openAbroad(s, 'amsterdam', 'bakkal'));
const offers = C.partnerOffers(s);
if (offers[0]) log('ortak', C.acceptPartner(s, offers[0]));
const lo = loanOffers(s)[0];
if (lo) { takeLoan(s, lo, Math.min(lo.max, 5_000_000 * s.econ.priceIndex), 24); console.log('kredi alındı', lo.name); }
const stats = { events: 0, byTone: {} as Record<string, number> };
for (let d = 0; d < 120 && !s.ending; d++) {
  botEvents(s, stats);
  botDay(s, {});
  if (d === 40) for (const c of [...s.company.execCandidates].slice(0, 3)) log('yönetici ' + c.role, C.hireExec(s, c.id));
  advanceDay(s);
  checkAchievements(s);
  if (!s.pendingEvents.length) checkUnlocks(s);
}
s.pendingEvents = [];
writeFileSync(out, JSON.stringify({ meta: { label: 'holding', day: s.day, owner: s.owner.name, company: s.company.name, savedAt: Date.now() }, game: s }));
console.log(JSON.stringify({ day: s.day, ending: s.ending?.id, shops: s.shops.length, form: s.company.legalForm, fr: s.company.franchises.length, abroad: s.company.abroad.length, execs: s.company.execs.length, partners: s.partners.length, loans: s.loans.length, pl: s.company.privateLabels.length, kb: Math.round(JSON.stringify(s).length / 1024) }));
