// Hazır başlangıç senaryoları: özel koşul, hedef ve süre
import type { Competitor, GameState } from '../types';
import { addCompetitor, openingCost } from './init';
import { makeStaff } from './staff';
import { rivalsOf } from './demand';
import { addLog, fmtTL, numEk } from './util';

export interface ScenarioStatus {
  state: 'active' | 'done' | 'failed';
  progress: string;
  pct?: number;
}

export interface Scenario {
  id: string;
  name: string;
  tagline: string;
  desc: string;
  goal: string;
  lineId: string;
  nbId: string;
  shopName: string;
  backstoryId: string;
  difficulty: 'kolay' | 'normal' | 'zor';
  /** açılıştan sonra kasada kalan para */
  cashLeft: number;
  deadline: number;
  apply: (s: GameState) => void;
  check: (s: GameState) => ScenarioStatus;
}

const DEBT = 'Babadan kalan borç';
const myShareAvg = (s: GameState) => {
  const sh = s.shops[0];
  const st = sh?.stats.slice(-30) ?? [];
  return st.length ? st.reduce((a, x) => a + x.share, 0) / st.length : 0;
};

export const SCENARIOS: Scenario[] = [
  {
    id: 'borclu_bakkal',
    name: 'Babadan kalan borçlu bakkal',
    tagline: 'Dükkan senin, borç da',
    desc: 'Rahmetli baban mahallenin eski bakkalını sana bıraktı. Raflar yorgun, dolap eskimiş, kasada üç kuruş var. Bir de bankaya borç: 400 bin lira, 24 ay taksit.',
    goal: 'Borcu 2 yıl içinde kapat, kepengi açık tut.',
    lineId: 'bakkal',
    nbId: 'istanbul-bagcilar',
    shopName: 'Yıldız Bakkal',
    backstoryId: 'miras',
    difficulty: 'zor',
    cashLeft: 140000,
    deadline: 730,
    apply: (s) => {
      const sh = s.shops[0];
      sh.reputation = 44;
      sh.awareness = 72;
      sh.decor.condition = 46;
      sh.equipment.condition = 42;
      sh.openedDay = -720;
      sh.regulars = 25;
      const st = makeStaff(s, 'usta', sh.cityId, 2.6);
      st.name = 'Rıza Usta';
      st.skill = 3;
      st.age = 58;
      st.morale = 48;
      st.insured = true;
      st.hiredDay = -900;
      sh.staff.push(st);
      const amount = 400000;
      const r = 0.025;
      s.loans.push({ id: 'ln-baba', kind: 'ticari', name: DEBT, principal: amount, balance: amount, monthlyRate: r, monthsLeft: 24, installment: Math.round((amount * r) / (1 - Math.pow(1 + r, -24))), missed: 0, takenDay: 0 });
    },
    check: (s) => {
      const loan = s.loans.find((l) => l.name === DEBT);
      if (!loan && s.shops.length) return { state: 'done', progress: 'Borç kapandı, dükkan ayakta.' , pct: 1 };
      if (s.day >= 730 || !s.shops.length) return { state: 'failed', progress: 'Borç süresinde kapanmadı.' };
      const paid = loan ? 1 - loan.balance / loan.principal : 1;
      return { state: 'active', progress: `Borcun ${fmtTL(loan?.balance ?? 0)} kaldı · ${730 - s.day} gün`, pct: Math.max(0, paid) };
    },
  },
  {
    id: 'kriz',
    name: 'Krizin ortasında açılış',
    tagline: 'Dolar uçtu, sen kepenk açtın',
    desc: 'Tam dükkanı açarken kur şoku geldi. Müşteri cebini kollayıp harcamıyor, maliyetler her ay artıyor. Herkes "şimdi mi açılır" diyor.',
    goal: 'İlk yılı ayakta bitir, son 6 ayın en az 5\'ini kârla kapat.',
    lineId: 'cigkofte',
    nbId: 'ankara-mamak',
    shopName: 'Acı Bey Çiğ Köfte',
    backstoryId: 'kidem',
    difficulty: 'zor',
    cashLeft: 160000,
    deadline: 365,
    apply: (s) => {
      const e = s.econ;
      e.phase = 'kriz';
      e.phaseMonths = -4; // kriz en az yarım yıl sürer
      e.inflation = 0.05;
      e.rate = 0.6;
      e.usd *= 1.25;
      e.usdLag = e.usd;
      e.demand = 0.8;
    },
    check: (s) => {
      const last6 = s.monthly.slice(-6);
      const good = last6.filter((m) => m.profit > 0).length;
      if (!s.shops.length) return { state: 'failed', progress: 'Dükkan kapandı.' };
      if (s.day >= 365) return good >= 5 ? { state: 'done', progress: `Krizi atlattın: son 6 ayın ${numEk(good, 'i')} kârlı.`, pct: 1 } : { state: 'failed', progress: `Son 6 ayın sadece ${numEk(good, 'i')} kârlı.` };
      return { state: 'active', progress: `${s.monthly.length}. ay · son 6 ayda ${good} kârlı ay · ${365 - s.day} gün`, pct: s.day / 365 };
    },
  },
  {
    id: 'rakip_dibi',
    name: 'Rakibin dibine dükkan',
    tagline: 'Karşında koca bir zincir var',
    desc: 'Bornova\'nın en işlek köşesinde ünlü bir döner zinciri var: ucuz, hızlı, her yerde reklamı. Sen tam karşısına, kendi tarifinle açıyorsun.',
    goal: '18 ay içinde pazar payında zinciri geç.',
    lineId: 'doner',
    nbId: 'izmir-bornova-kucukpark',
    shopName: 'Usta Dönerci',
    backstoryId: 'gurbet',
    difficulty: 'normal',
    cashLeft: 230000,
    deadline: 548,
    apply: (s) => {
      const sh = s.shops[0];
      s.competitors = s.competitors.filter((c) => !(c.nbId === sh.nbId && c.lineId === sh.lineId));
      const ch = addCompetitor(s, sh.lineId, sh.nbId, true) as Competitor;
      ch.name = 'Dönerland';
      ch.reputation = 72;
      ch.priceLevel = 0.9;
      ch.health = 95;
      ch.persona = 'kurumsal';
      ch.owner = 'Bölge müdürü Cem Bey';
      ch.met = true;
      addCompetitor(s, sh.lineId, sh.nbId, false);
      s.flags.scenarioRival = ch.id;
    },
    check: (s) => {
      const sh = s.shops[0];
      const ch = s.competitors.find((c) => c.id === s.flags.scenarioRival);
      const mine = myShareAvg(s);
      if (!sh) return { state: 'failed', progress: 'Dükkan kapandı.' };
      if (!ch) return { state: 'done', progress: 'Dönerland kepenk indirdi!', pct: 1 };
      const theirs = ch.share || rivalsOf(s, sh).find((c) => c.id === ch.id)?.share || 0;
      if (s.day >= 60 && theirs > 0 && mine > theirs) return { state: 'done', progress: `Pazar payında zinciri geçtin: sen %${Math.round(mine * 100)}, o %${Math.round(theirs * 100)}.`, pct: 1 };
      if (s.day >= 548) return { state: 'failed', progress: `Zincir önde kaldı: sen %${Math.round(mine * 100)}, o %${Math.round(theirs * 100)}.` };
      return { state: 'active', progress: `Sen %${Math.round(mine * 100)} · Dönerland %${Math.round(theirs * 100)} · ${548 - s.day} gün`, pct: theirs > 0 ? Math.min(0.99, mine / theirs) : 0 };
    },
  },
  {
    id: 'zincir',
    name: 'Sıfırdan zincire',
    tagline: 'Bir dükkan yetmez',
    desc: 'Üsküdar\'da küçük bir wafflecı açıyorsun ama hayalin büyük: şehrin dört bir yanında senin tabelan.',
    goal: '3 yıl içinde 5 dükkana ulaş.',
    lineId: 'waffle',
    nbId: 'istanbul-uskudar',
    shopName: 'Waffle Durağı',
    backstoryId: 'piyango',
    difficulty: 'normal',
    cashLeft: 320000,
    deadline: 1095,
    apply: () => {},
    check: (s) => {
      if (s.shops.length >= 5) return { state: 'done', progress: `${s.shops.length} dükkan: artık bir zincirsin!`, pct: 1 };
      if (s.day >= 1095) return { state: 'failed', progress: `3 yılda ${s.peakShops} dükkana ulaşabildin.` };
      return { state: 'active', progress: `${s.shops.length}/5 dükkan · ${Math.ceil((1095 - s.day) / 30)} ay`, pct: s.shops.length / 5 };
    },
  },
];

export const getScenario = (id?: string) => SCENARIOS.find((x) => x.id === id);

export const scenarioStartCash = (sc: Scenario) => openingCost(null, sc.lineId, sc.nbId, 'klasik').total + sc.cashLeft;

/** Günlük: senaryo hedefi tamamlandı mı, kaçtı mı? Durum değişince bildirim metni döner */
export function checkScenario(s: GameState): { title: string; text: string } | null {
  const sc = getScenario(s.flags.scenarioId as string | undefined);
  if (!sc || s.flags.scenarioState === 'done' || s.flags.scenarioState === 'failed') return null;
  const r = sc.check(s);
  if (r.state === 'active') return null;
  s.flags.scenarioState = r.state;
  if (r.state === 'done') {
    addLog(s, `Senaryo tamamlandı: ${sc.name}. ${r.progress}`, 'good');
    return { title: 'Senaryo tamamlandı!', text: `${r.progress} Hikâyene serbestçe devam edebilirsin.` };
  }
  addLog(s, `Senaryo hedefi kaçtı: ${sc.name}. ${r.progress}`, 'bad');
  return { title: 'Hedefe ulaşamadın', text: `${r.progress} Oyun bitmedi, istersen serbestçe devam edebilirsin.` };
}
