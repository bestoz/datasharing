// İş koluna özel olay havuzu: kısa veriyle tanımlanan olaylar burada gerçek olaya çevrilir.
// Her olayın birkaç metin varyantı, rastgele isim/ürün yuvaları ve olasılıklı sonuçları vardır;
// aynı olay her oyunda başka bir yüzle gelir.
import { getNb, getCity } from '../../data/cities';
import { getLine } from '../../data/lines';
import { FEMALE_NAMES, MALE_NAMES, SURNAMES } from '../../data/names';
import type { EventChoiceView, GameState, Shop } from '../../types';
import type { EventDef } from '../events';
import { dayCtx, type DayCtx } from '../economy';
import { rivalsOf } from '../demand';
import { shopHours } from '../hours';
import { eventMix, hasTrait } from '../traits';
import { chance, clamp, earn, ek, fmtTL, P, pick, rand, spend } from '../util';

export type Tone = 'good' | 'bad' | 'neutral' | 'risky';

/** Bir sonucun etkileri. Para P() ile enflasyona, dükkan büyüklüğüne göre ölçeklenir. */
export interface LOut {
  /** olasılık ağırlığı (varsayılan 1) */
  p?: number;
  /** sonuç metni: {g} kazanç/kayıp tutarı, diğer yuvalar olay metniyle aynı */
  t: string;
  tone?: 'good' | 'bad' | 'neutral';
  /** + satış/gelir, - masraf (taban tutar, TL) */
  cash?: number;
  rep?: number;
  aw?: number;
  /** müdavim oranı */
  reg?: number;
  /** talep çarpanı: 0.1 = %10 daha çok müşteri, days gün boyunca */
  boost?: number;
  days?: number;
  stress?: number;
  morale?: number;
  equip?: number;
  decor?: number;
  /** SKT riski */
  risk?: number;
  /** komşu esnafla ilişki */
  nbr?: number;
  /** dükkan kaç gün kapalı */
  close?: number;
  /** zincir: bu sonuçtan sonra haftalar içinde gelecek devam olayının kimliği (o olay chain: true olmalı) */
  then?: string;
  /** devam olayı kaç gün sonra gelsin [en az, en çok] (varsayılan 14-35) */
  in?: [number, number];
  /** {eleman} işi bırakır */
  leave?: boolean;
}

export interface LCh {
  l: string;
  h?: string;
  tone?: Tone;
  /** seçince peşin ödenen taban tutar ({c} ile etikette gösterilir) */
  cost?: number;
  /** bu seçenek ancak bu koşulda görünür */
  if?: Cond;
  out: LOut | LOut[];
}

export type Cond = (s: GameState, sh: Shop, d?: DayCtx) => boolean;

export interface LEv {
  id: string;
  lines: string[];
  title: string;
  icon: string;
  /** bir dizi verilirse her seferinde biri seçilir */
  text: string | string[];
  ch: LCh[];
  /** göreli sıklık (varsayılan 1) */
  w?: number;
  /** aynı dükkanda tekrar için en az gün (varsayılan 160) */
  cd?: number;
  when?: Cond;
  /** ilk ay gelmez */
  harsh?: boolean;
  /** zincirin devamı: kendiliğinden gelmez, yalnızca önceki olayın sonucu zamanlar.
   *  Önceki olaydaki isimler aynen gelir; {onceki} önceki seçimde ödenen/kazanılan tutar. */
  chain?: boolean;
}

// ---------------- yuvalar ----------------
const name = (female?: boolean) => pick(female ?? chance(0.5) ? FEMALE_NAMES : MALE_NAMES);
const surname = () => pick(SURNAMES);
const ELDERS = ['Teyze', 'Amca', 'Hanım Teyze', 'Dede', 'Nine'];

/** Olay metinlerindeki {yuva}lar için o ana özel değerler */
function slots(s: GameState, sh: Shop): Record<string, string> {
  const line = getLine(sh.lineId);
  const cats = line.categories.filter((c) => !c.minTier || c.minTier <= sh.tier);
  const cat = pick(cats.length ? cats : line.categories);
  const cat2 = pick(line.categories.filter((c) => c.id !== cat.id).length ? line.categories.filter((c) => c.id !== cat.id) : line.categories);
  const fem = chance(0.5);
  const elderF = chance(0.5);
  const staff = sh.staff.length ? pick(sh.staff) : null;
  const rv = rivalsOf(s, sh);
  return {
    shop: sh.name,
    nb: getNb(sh.nbId).name,
    city: getCity(sh.cityId).name,
    ad: name(fem),
    adF: name(true),
    adM: name(false),
    soyad: surname(),
    tam: `${name(fem)} ${surname()}`,
    yasli: `${name(elderF)} ${elderF ? pick(['Teyze', 'Hanım', 'Nine']) : pick(['Amca', 'Bey', 'Dede'])}`,
    buyuk: pick(ELDERS),
    urun: cat.name,
    urun2: cat2.name,
    birim: cat.unit ?? 'adet',
    eleman: staff?.name.split(' ')[0] ?? 'çırağın',
    elemanId: staff?.id ?? '',
    rakip: rv.length ? pick(rv).name : 'karşıdaki dükkan',
    sahip: s.owner.name.split(' ')[0],
    hitap: s.owner.gender === 'kadin' ? 'abla' : 'abi',
    usta: s.owner.gender === 'kadin' ? 'usta hanım' : 'usta',
  };
}

function fill(t: string, sl: Record<string, string>) {
  return t.replace(/\{(\w+)(?::(\w+))?\}/g, (m, k: string, suf?: string) => {
    const v = sl[k];
    if (v === undefined) return m;
    return suf ? ek(v, suf as Parameters<typeof ek>[1]) : v;
  });
}

/** Para ölçeği: enflasyon + dükkan büyüklüğü */
const money = (s: GameState, sh: Shop, base: number) => Math.round(P(s, base) * (1 + sh.tier * 0.5));

function applyOut(s: GameState, sh: Shop, o: LOut): number {
  let amt = 0;
  if (o.cash) {
    amt = money(s, sh, Math.abs(o.cash));
    if (o.cash > 0) earn(s, amt, 'revenue');
    else spend(s, amt, o.equip || o.decor ? 'repairs' : 'other');
  }
  const soft = (v: number) => (v > 0 ? v * SOFT : v);
  if (o.rep) sh.reputation = clamp(sh.reputation + soft(o.rep), 0, 100);
  if (o.aw) sh.awareness = clamp(sh.awareness + soft(o.aw), 0, 100);
  if (o.reg) sh.regulars = clamp((sh.regulars ?? 0) + soft(o.reg), 0, 100);
  if (o.boost) sh.campaigns.push({ id: `lev${s.day}-${Math.floor(rand() * 1e6)}`, kind: 'olay', until: s.day + (o.days ?? 30), boost: 1 + soft(o.boost), discount: 0 });
  if (o.stress) s.owner.stress = clamp(s.owner.stress + o.stress, 0, 100);
  if (o.morale) sh.staff.forEach((x) => (x.morale = clamp(x.morale + o.morale!, 0, 100)));
  if (o.equip) sh.equipment.condition = clamp(sh.equipment.condition + o.equip, 0, 100);
  if (o.decor) sh.decor.condition = clamp(sh.decor.condition + o.decor, 0, 100);
  if (o.risk) sh.expiredRisk = clamp(sh.expiredRisk + o.risk, 0, 100);
  if (o.nbr) sh.neighbors.forEach((n) => (n.relation = clamp(n.relation + o.nbr!, 0, 100)));
  if (o.close) {
    sh.closedUntil = Math.max(sh.closedUntil, s.day + 1 + o.close);
    sh.closedReason = 'KAPALI';
  }
  return amt;
}

function pickOut(out: LOut | LOut[]): LOut {
  const list = Array.isArray(out) ? out : [out];
  const tot = list.reduce((a, o) => a + (o.p ?? 1), 0);
  let r = rand() * tot;
  for (const o of list) {
    r -= o.p ?? 1;
    if (r <= 0) return o;
  }
  return list[list.length - 1];
}

/** denge betikleri için ortam değişkeniyle ayar (tarayıcıda process yok) */
const tune = (k: string, def: number) => {
  const v = typeof process !== 'undefined' ? process.env?.[k] : undefined;
  return v ? Number(v) : def;
};
/** Bir iş kolu olayının ortalama günlük ihtimali (havuzdaki ağırlık 1 için).
 *  İş kolu olayları genel olayların yerini almaz, boş günleri doldurur (events.ts rollSide).
 *  Ölçüm (scripts/line_balance.ts 24 8 ve line_variety.ts, 715 olay): oyun-yılında ~11 iş kolu olayı, tekrar ~%11;
 *  bir oyun havuzun ~%55'ini görür, iki oyunun olaylarının ~%43'ü ortak. Servet farkı olayları boş sonuçla
 *  oynatan kontrolle (+%8,6, tohum gürültüsü) aynı bantta (+%10-11): asıl etki ~%2. İyi oyuncu biraz daha az batar. */
export const BASE_CHANCE = tune('LINE_BASE', 0.011);
/** Olumlu itibar/bilinirlik/müdavim/talep etkilerinin çarpanı: olayların asıl etkisi paradan değil bu birikimden geliyor. */
const SOFT = tune('LINE_SOFT', 0.5);
/** daha önce gelmiş olayın her tekrarında ihtimal çarpanı */
const NOVELTY = tune('LINE_NOV', 0.1);
/** havuzun bu oyunda uykuda kalan payı */
const DORMANT = tune('LINE_DORMANT', 0.4);

/** Her oyunun kendi iş kolu karışımı: havuzun bir kısmı o oyunda neredeyse hiç gelmez (LINE_DORMANT),
 *  bir kısmı sık gelir. Her oyun havuzdan rastgele bir dilim görür; aynı iş kolunu yeniden oynayan başka olaylarla karşılaşır. */
export function lineMix(s: GameState, id: string) {
  let h = (((s.flags.mixSeed as number) ?? 0) ^ 0x9e3779b9) >>> 0;
  if (!s.flags.mixSeed) return 1;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 0x01000193) ^ id.charCodeAt(i)) >>> 0;
  const x = (h % 1000) / 1000;
  return x < DORMANT ? 0.06 : x > 1 - (1 - DORMANT) / 2 ? 1.7 : 1;
}

/** Para istemeyen, dükkanı kapatmayan, eleman kaybettirmeyen, zincir başlatmayan ve küçük tutarlı olay küçük andır: oyunu durdurmaz */
function lowStakes(e: LEv) {
  if (e.harsh || e.chain || e.ch.some((c) => c.cost)) return false;
  const outs = e.ch.flatMap((c) => (Array.isArray(c.out) ? c.out : [c.out]));
  return !outs.some((o) => o.close || o.leave || o.then || Math.abs(o.cash ?? 0) > 3000);
}

export function buildLineEvent(e: LEv): EventDef {
  const lines = new Set(e.lines);
  const usesStaff = JSON.stringify(e).includes('{eleman');
  return {
    id: e.id,
    scope: 'shop',
    side: true,
    soft: lowStakes(e),
    cooldown: e.cd ?? tune('LINE_CD', 300),
    chance: (s, sh, d) => {
      if (e.chain || !sh || !lines.has(sh.lineId)) return 0;
      if (e.harsh && s.day < 30) return 0;
      if (s.day < 10) return 0;
      if (e.when && !e.when(s, sh, d)) return 0;
      // bu oyunda daha önce geldiyse her gelişte çok seyrekleşir: önce görülmemiş olaylar gelir
      const seen = (s.flags.lvSeen as Record<string, number> | undefined)?.[e.id] ?? 0;
      return (BASE_CHANCE * (e.w ?? 1) * lineMix(s, e.id) * Math.pow(NOVELTY, seen)) / eventMix(s, e.id);
    },
    prepare: (s, sh, ctx) => {
      if (!sh) return null;
      const texts = Array.isArray(e.text) ? e.text : [e.text];
      const choices = e.ch.map((c, i) => ({ c, i })).filter(({ c }) => !c.if || c.if(s, sh));
      if (!choices.length) return null;
      // hiçbir seçeneğe para yetmiyorsa olay gelmez (bütün düğmeler kapalı kalır, oyuncu pencereden çıkamaz)
      if (choices.every(({ c }) => c.cost && money(s, sh, c.cost) > s.cash)) return null;
      const seen = (s.flags.lvSeen ??= {}) as Record<string, number>;
      seen[e.id] = (seen[e.id] ?? 0) + 1;
      // zincirin devamında önceki olayın isimleri korunur (aynı eleman, aynı tedarikçi)
      const prev = ctx?.sl as Record<string, string> | undefined;
      // aradan geçen haftalarda o eleman ayrıldıysa devam olayı anlamsız kalır
      if (prev?.elemanId && usesStaff && !sh.staff.some((x) => x.id === prev.elemanId)) return null;
      return { sl: prev ? { ...slots(s, sh), ...prev } : slots(s, sh), ti: Math.floor(rand() * texts.length), idx: choices.map((x) => x.i) };
    },
    build: (s, ctx, sh) => {
      const texts = Array.isArray(e.text) ? e.text : [e.text];
      const sl = ctx.sl as Record<string, string>;
      const choices: EventChoiceView[] = (ctx.idx as number[]).map((i) => {
        const c = e.ch[i];
        const cost = c.cost ? money(s, sh!, c.cost) : 0;
        const label = fill(c.l, sl).replace('{c}', fmtTL(cost));
        return { label: c.cost && !c.l.includes('{c}') ? `${label} (${fmtTL(cost)})` : label, hint: c.h ? fill(c.h, sl) : undefined, tone: c.tone, disabled: cost > 0 && s.cash < cost };
      });
      return { title: fill(e.title, sl), icon: e.icon, text: fill(texts[ctx.ti as number] ?? texts[0], sl), choices };
    },
    resolve: (s, ctx, choice, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      const c = e.ch[(ctx.idx as number[])[choice] ?? 0];
      if (c.cost) spend(s, money(s, sh, c.cost), 'other');
      const o = pickOut(c.out);
      const amt = applyOut(s, sh, o);
      const sl: Record<string, string> = { ...(ctx.sl as Record<string, string>), g: fmtTL(amt) };
      if (o.leave && sl.elemanId) sh.staff = sh.staff.filter((x) => x.id !== sl.elemanId);
      if (o.then) {
        const [a, b] = o.in ?? [14, 35];
        const paid = c.cost ? money(s, sh, c.cost) : Math.abs(amt);
        s.scheduled.push({ day: s.day + a + Math.floor(rand() * (b - a + 1)), defId: o.then, shopId: sh.id, ctx: { sl: { ...(ctx.sl as Record<string, string>), onceki: fmtTL(paid) }, from: fill(e.title, sl) } });
      }
      return [fill(o.t, sl), o.tone ?? (o.cash && o.cash < 0 ? 'bad' : 'neutral')];
    },
  };
}

// ---------------- sık kullanılan koşullar ----------------
export const W = {
  kis: ((s, sh, d) => (d ? d.month === 11 || d.month <= 1 : true)) as Cond,
  yaz: ((s, sh, d) => (d ? d.month >= 5 && d.month <= 7 : true)) as Cond,
  bahar: ((s, sh, d) => (d ? d.month >= 2 && d.month <= 4 : true)) as Cond,
  sonbahar: ((s, sh, d) => (d ? d.month >= 8 && d.month <= 10 : true)) as Cond,
  haftasonu: ((s, sh, d) => (d ? d.weekend : true)) as Cond,
  ramazan: ((s, sh, d) => (d ? d.special.includes('ramazan') : true)) as Cond,
  okul: ((s, sh, d) => (d ? d.month >= 8 || d.month <= 4 : true)) as Cond,
  yagmur: ((s, sh) => ['yagmur', 'saganak'].includes(s.econ.weather[sh.cityId])) as Cond,
  sicak: ((s, sh) => s.econ.weather[sh.cityId] === 'sicak') as Cond,
  kar: ((s, sh) => s.econ.weather[sh.cityId] === 'kar') as Cond,
  zengin: ((s, sh) => getNb(sh.nbId).pp >= 4) as Cond,
  fakir: ((s, sh) => getNb(sh.nbId).pp <= 2) as Cond,
  tehlikeli: ((s, sh) => getNb(sh.nbId).crime >= 3) as Cond,
  ogrenci: ((s, sh) => (getNb(sh.nbId).students ?? 0) > 0 || hasTrait(s, sh.nbId, 'yurt')) as Cond,
  turist: ((s, sh) => (getNb(sh.nbId).tourism ?? 0) > 0) as Cond,
  eleman: ((s, sh) => sh.staff.length > 0) as Cond,
  rakip: ((s, sh) => rivalsOf(s, sh).length > 0) as Cond,
  gece: ((s, sh) => shopHours(sh).close >= 22) as Cond,
  buyuk: ((s, sh) => sh.tier >= 1) as Cond,
  kucuk: ((s, sh) => sh.tier === 0) as Cond,
  /** kasa rahat */
  nakit: ((s) => s.cash > 0) as Cond,
};
/** bugün takvimde name var (hamsi, avyasagi, yilbasi…) */
export const gun =
  (name: string): Cond =>
  (s, sh, d) =>
    d ? d.special.includes(name) : true;
/** name özel günü bugün ya da en geç within gün sonra */
export const soon =
  (name: string, within: number): Cond =>
  (s, sh, d) => {
    if (!d) return true;
    for (let i = 0; i <= within; i++) if (dayCtx(d.day + i).special.includes(name)) return true;
    return false;
  };
export const and =
  (...cs: Cond[]): Cond =>
  (s, sh, d) =>
    cs.every((c) => c(s, sh, d));
export const or =
  (...cs: Cond[]): Cond =>
  (s, sh, d) =>
    cs.some((c) => c(s, sh, d));
/** name özel günü bitmiş, en fazla within gün önce sona ermiş (bayram ertesi gibi) */
export const after =
  (name: string, within: number): Cond =>
  (s, sh, d) => {
    if (!d) return true;
    if (d.special.includes(name)) return false;
    for (let i = 1; i <= within; i++) if (dayCtx(d.day - i).special.includes(name)) return true;
    return false;
  };
