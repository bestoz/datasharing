// Danışmanın kararları: önemli bir sorun çıkınca uzun öneri listesi yerine
// kısa bir karar penceresi açılır. Seçenek tek dokunuşla uygulanır.
import { getNb } from '../data/cities';
import { getLine } from '../data/lines';
import type { EventChoiceView, GameState, Shop } from '../types';
import { activeCategories, campaignDiscount, capacity, FAIR_PRICE, shopMix, unitCost, upgradeFits } from './demand';
import { canUpgradeTier, campaignCost, expressOrder, fire, giveRaise, hire, jobAd, toggleInsured, maintainCost, maintainDecor, repairCost, repairEquipment, setPrice, startCampaign, takeVacation, tierUpgradeCost, upgradeTier } from './actions';
import type { EventDef } from './events';
import { hoursPhysical, staffing } from './hours';
import { expectedWage, ROLE_INFO, severance } from './staff';
import { clamp, ek, fmtTL, numEk, P, spend } from './util';
import { lt, wiltLine } from './lineText';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
const SERVICE = ['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'];
const CAP_ROLE: Record<string, number> = { cirak: 0.5, personel: 1, usta: 1.15 };
/** ipucu satırı gri yazıldığı için dolu ve boş yıldız ayırt edilmiyor: sadece dolu yıldızları yaz */
const stars = (n: number) => `yetenek ${'★'.repeat(Math.max(1, Math.round(n)))}`;
const week = (sh: Shop) => {
  const st = sh.stats.slice(-7);
  const n = Math.max(1, st.length);
  return { cust: st.reduce((a, x) => a + x.customers, 0) / n, turned: st.reduce((a, x) => a + x.turned, 0) / n };
};

/** Acil siparişin tutarı (expressOrder ile aynı hesap) */
function expressCost(s: GameState, sh: Shop) {
  let total = 0;
  for (const c of activeCategories(s, sh)) {
    if (c.service) continue;
    const p = sh.products[c.id];
    const onOrder = sh.orders.reduce((a, o) => a + (o.items[c.id]?.qty ?? 0), 0);
    const qty = p.avgSales * (p.targetDays + 1) - p.stock - onOrder;
    if (qty > 0) total += qty * unitCost(s, sh, c) * 1.15;
  }
  return Math.round(total);
}

/** Oyuncu "hayır" dedikçe aynı konuyu daha seyrek sor */
function declined(s: GameState, id: string, base: number, sh?: Shop) {
  const k = `nag-${id}${sh ? '-' + sh.id : ''}`;
  const n = ((s.flags[k] as number) ?? 0) + 1;
  s.flags[k] = n;
  s.cooldowns[`${id}${sh ? '-' + sh.id : ''}`] = s.day + Math.min(90, base * (1 + n));
}

const res = (r: { ok: boolean; msg: string }, good: string): [string, 'good' | 'neutral'] => (r.ok ? [good || r.msg, 'good'] : [r.msg, 'neutral']);

/** Eylemin kendi haber satırını yazma: sonuç zaten "Son olaylar"a düşüyor */
function quiet<T>(s: GameState, fn: () => T): T {
  const top = s.log[0];
  const out = fn();
  const i = top ? s.log.indexOf(top) : s.log.length;
  if (i > 0) s.log.splice(0, i);
  return out;
}

type MoralKey = 'zam' | 'yemek' | 'al' | 'ilan' | 'sigorta' | 'yok';
function moralOpts(c: Record<string, unknown>): MoralKey[] {
  if (c.cause === 'maas') return ['zam', 'yemek', 'yok'];
  if (c.cause === 'mesai' || c.cause === 'yogun') return [...(c.cand ? (['al'] as const) : c.room ? (['ilan'] as const) : []), 'yemek', 'zam', 'yok'];
  if (c.cause === 'sigorta') return ['sigorta', 'yemek', 'zam', 'yok'];
  return ['yemek', 'zam', 'yok'];
}
function moralChoice(s: GameState, c: Record<string, unknown>, sh: Shop | undefined, k: MoralKey): EventChoiceView {
  if (k === 'zam') return c.cause === 'maas' ? C('%10 zam yap', `Ayda +${fmtTL(c.raise as number)}`, 'good') : C('%10 zam yap', `Maaşı zaten piyasanın %${c.over} üstünde, derdi bu değil`, 'neutral');
  if (k === 'yemek') return C('Bir akşam yemeğe çıkar', `${fmtTL(c.dinner as number)} · moral biraz düzelir`, 'good', s.cash < (c.dinner as number));
  if (k === 'al') {
    const x = sh?.candidates.find((y) => y.id === c.cand);
    return C(`İşe al: ${x?.name ?? 'aday'}`, x ? `${ROLE_INFO[x.role].name} · ${stars(x.skill)} · ayda ${fmtTL(x.wage)}` : '', 'good', !x);
  }
  if (k === 'ilan') return C('Eleman ilanı ver', `${fmtTL(c.ad as number)} · yük hafifler`, 'good', s.cash < (c.ad as number));
  if (k === 'sigorta') return C('Sigortalı yap', 'Maliyet biraz artar, içi rahatlar', 'good');
  return C('Böyle kalsın', 'İstifa riski', 'bad');
}

export const ADVICE_EVENTS: EventDef[] = [
  // ---------- patronun stresi ----------
  {
    id: 'dn_stres',
    scope: 'global',
    cooldown: 15,
    prepare: (s) => (s.owner.stress > 75 && s.owner.awayUntil <= s.day ? { stress: Math.round(s.owner.stress), c3: P(s, 12000), c7: P(s, 35000) } : null),
    build: (s, c) => ({
      title: 'Yoruldun',
      icon: '😮‍💨',
      text: `Stresin ${numEk(c.stress, 'e')} çıktı. Böyle devam edersen hastalanabilirsin. Biraz dinlenmeye ne dersin?`,
      choices: [
        C('3 gün mola ver', `${fmtTL(c.c3 as number)} · stres biraz düşer`, 'good', s.cash < (c.c3 as number)),
        C('1 hafta tatile çık', `${fmtTL(c.c7 as number)} · stres çok düşer`, 'good', s.cash < (c.c7 as number)),
        C('Devam et', 'Hastalanma riski artar', 'bad'),
      ],
    }),
    resolve: (s, _c, i) => {
      if (i === 2) {
        declined(s, 'dn_stres', 15);
        s.owner.stress = clamp(s.owner.stress + 2, 0, 100);
        return ['Dişini sıktın, işin başında kaldın. Ama vücudun bunu unutmayacak.', 'bad'];
      }
      const r = quiet(s, () => takeVacation(s, i === 0 ? 3 : 7));
      return res(r, i === 0 ? 'Üç gün telefonu kapattın. Dükkan ilk gün aklındaydı, sonra unuttun.' : 'Bir hafta tatile çıktın. Dönünce her şeye yeniden bakacak gücün olacak.');
    },
  },
  // ---------- raf boşalıyor ----------
  {
    id: 'dn_stok',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 10,
    prepare: (s, sh) => {
      if (!sh || SERVICE.includes(sh.lineId)) return null;
      const soon = (id: string) => sh.orders.some((o) => o.arriveDay <= s.day + 1 && (o.items[id]?.qty ?? 0) > 0);
      const empty = activeCategories(s, sh).filter((c) => !c.service && sh.products[c.id].avgSales > 1 && sh.products[c.id].stock < sh.products[c.id].avgSales * 0.3 && !soon(c.id));
      if (!empty.length) return null;
      const cost = expressCost(s, sh);
      if (cost <= 0 || s.cash < cost) return null;
      const next = sh.orders.filter((o) => o.arriveDay > s.day).reduce((a, o) => Math.min(a, o.arriveDay - s.day), 99);
      // çabuk bozulan mal (balık, et, sebze) bol tutulursa fire artar: o zaman bol stok önerme
      const perish = Math.max(...empty.map((c) => c.perish));
      const extra = !sh.autoOrder ? 'auto' : sh.stockPolicy < 2 && perish < 0.03 ? 'bol' : '';
      return { names: empty.slice(0, 2).map((c) => c.name.toLowerCase()).join(' ve '), cost, next: next < 99 ? next : 0, extra };
    },
    build: (s, c, sh) => {
      const choices = [C('Acil sipariş ver', `${fmtTL(c.cost as number)} · yarın sabah gelir`, 'good')];
      if (c.extra === 'auto') choices.push(C('Acil sipariş ver, otomatik siparişi aç', 'Bir daha raf boşalmasın', 'good'));
      else if (c.extra === 'bol') choices.push(C('Acil sipariş ver, stoğu hep bol tut', 'Otomatik sipariş bundan sonra daha çok alır', 'good'));
      choices.push(C('Bekle', c.next ? `Normal sipariş ${c.next} gün sonra gelir` : 'Biraz satış kaçar', 'neutral'));
      return {
        title: sh && lt(sh.lineId).goods === 'malzeme' ? 'Malzeme bitiyor' : 'Raf boşalıyor',
        icon: '📦',
        text: sh && lt(sh.lineId).goods === 'malzeme' ? `${ek(sh.name, 'de')} ${c.names} için malzeme bitmek üzere. Müşteri eli boş dönüyor.` : `${ek(sh?.name ?? '', 'de')} ${c.names} rafı boşalmak üzere. Müşteri eli boş dönüyor.`,
        choices,
      };
    },
    resolve: (s, c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      const last = c.extra ? 2 : 1;
      if (i >= last) return declined(s, 'dn_stok', 10, sh), [`Beklemeye karar verdin. ${lt(sh.lineId).goods === 'malzeme' ? 'Malzeme bir süre eksik kaldı' : 'Raflar bir süre boş kaldı'}, birkaç müşteri eli boş döndü.`, 'neutral'];
      if (i === 1) {
        if (c.extra === 'auto') sh.autoOrder = true;
        else sh.stockPolicy = Math.min(2, sh.stockPolicy + 1) as 0 | 1 | 2;
      }
      const r = quiet(s, () => expressOrder(s, sh.id));
      return res(r, `Acil sipariş verildi (${fmtTL(c.cost as number)}), yarın sabah ${lt(sh.lineId).goods === 'malzeme' ? 'dolaplar' : 'raflar'} dolu.${i === 1 ? ' Bundan sonra stok daha bol tutulacak.' : ''}`);
    },
  },
  // ---------- arıza ----------
  {
    id: 'dn_ariza',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 10,
    prepare: (s, sh) => {
      if (!sh || !sh.equipment.broken) return null;
      const cost = repairCost(s, sh);
      return cost > 0 && s.cash >= cost ? { cost, eq: getLine(sh.lineId).equipment.toLowerCase() } : null;
    },
    build: (_s, c, sh) => ({
      title: 'Ekipman bozuk',
      icon: '🔧',
      text: `${ek(sh?.name ?? '', 'de')} ${c.eq} hâlâ bozuk. Müşteriye yetişemiyorsun, satışlar düşüyor.`,
      choices: [C('Tamir ettir', `${fmtTL(c.cost as number)}`, 'good'), C('Biraz daha idare et', 'Satış kaybı sürer', 'neutral')],
    }),
    resolve: (s, _c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 1) return declined(s, 'dn_ariza', 10, sh), ['İdare etmeye karar verdin. Usta gelene kadar işler ağır.', 'neutral'];
      return res(quiet(s, () => repairEquipment(s, sh.id)), 'Usta geldi, tamir etti. Her şey tıkır tıkır.');
    },
  },
  // ---------- sıra uzuyor ----------
  {
    id: 'dn_kuyruk',
    scope: 'shop',
    cooldown: 18,
    prepare: (s, sh) => {
      if (!sh) return null;
      const { cust, turned } = week(sh);
      if (cust <= 5 || turned <= cust * 0.15) return null;
      const line = getLine(sh.lineId);
      const physical = line.tiers[sh.tier].capacity * hoursPhysical(sh) * (sh.addons.includes('oturma') ? 1.15 : 1);
      // dükkan fiziksel olarak dolu: eleman değil, büyüme gerekir
      if (capacity(s, sh) >= physical * 0.97) {
        if (!canUpgradeTier(s, sh).ok || !upgradeFits(sh.lineId, sh.tier, sh.nbId)) return null;
        return { mode: 'buyut', turned: Math.round(turned), cost: tierUpgradeCost(s, sh) };
      }
      const maxStaff = [4, 8, 16][sh.tier];
      if (sh.staff.length >= maxStaff) return null;
      const pool = sh.candidates.filter((x) => CAP_ROLE[x.role]);
      if (!pool.length) return null;
      const power = (x: (typeof pool)[number]) => CAP_ROLE[x.role] * (0.62 + 0.12 * x.skill);
      const value = [...pool].sort((a, b) => power(b) / b.wage - power(a) / a.wage)[0];
      const strong = [...pool].filter((x) => x.id !== value.id).sort((a, b) => power(b) - power(a))[0];
      return { mode: 'al', turned: Math.round(turned), ids: [value.id, ...(strong ? [strong.id] : [])] };
    },
    build: (s, c, sh) => {
      if (c.mode === 'buyut') {
        return {
          title: 'Dükkan dar geliyor',
          icon: '🏗️',
          text: `${ek(sh?.name ?? '', 'de')} içerisi tıklım tıklım, günde ~${c.turned} kişi sığamadan gidiyor. Daha büyük bir dükkana geçme zamanı gelmiş olabilir.`,
          choices: [C('Dükkanı büyüt', fmtTL(c.cost as number), 'good', s.cash < (c.cost as number)), C('Şimdilik böyle kalsın', 'Müşteri kaçmaya devam eder', 'neutral')],
        };
      }
      const ids = c.ids as string[];
      const cands = ids.map((id) => sh?.candidates.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x);
      return {
        title: 'Sıra uzuyor',
        icon: '🧍',
        text: `${ek(sh?.name ?? '', 'de')} müşteriler sıra beklemekten sıkılıp gidiyor, günde ~${c.turned} kişi. Bir kişi daha alalım mı?`,
        choices: [
          ...cands.map((x) => C(`İşe al: ${x.name}`, `${ROLE_INFO[x.role].name} · ${stars(x.skill)} · ayda ${fmtTL(x.wage)}`, 'good')),
          C('Şimdilik gerek yok', 'Müşteri kaçmaya devam eder', 'neutral'),
        ],
      };
    },
    resolve: (s, c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (c.mode === 'buyut') {
        if (i === 1) return declined(s, 'dn_kuyruk', 18, sh), ['Şimdilik büyümemeye karar verdin.', 'neutral'];
        return res(quiet(s, () => upgradeTier(s, sh.id)), '');
      }
      const ids = c.ids as string[];
      if (i >= ids.length) return declined(s, 'dn_kuyruk', 18, sh), ['Şimdilik kimseyi almadın. Sıra uzamaya devam ediyor.', 'neutral'];
      const cand = sh.candidates.find((x) => x.id === ids[i]);
      if (!cand) return ['Aday bu arada başka bir işe girmiş.', 'neutral'];
      return res(quiet(s, () => hire(s, sh.id, cand.id, cand.wage, true)), `${cand.name} yarından itibaren tezgahta. Sıra artık daha hızlı ilerler.`);
    },
  },
  // ---------- fiyat semte göre pahalı ----------
  {
    id: 'dn_pahali',
    scope: 'shop',
    cooldown: 30,
    prepare: (s, sh) => {
      if (!sh) return null;
      const fair = FAIR_PRICE[getNb(sh.nbId).pp];
      const mix = shopMix(s, sh);
      if (mix.price <= fair + 0.15) return null;
      const f = (fair + 0.04) / mix.price;
      return { pct: Math.round((1 - f) * 100), f, nb: getNb(sh.nbId).name };
    },
    build: (_s, c, sh) => ({
      title: 'Fiyatlar yüksek kaldı',
      icon: '🏷️',
      text: `${sh?.name}, ${c.nb} için pahalı bulunuyor. Müşteri fiyata bakıp geri dönüyor.`,
      choices: [C(`Fiyatları %${c.pct} indir`, 'Semte uygun fiyat, daha çok müşteri', 'good'), C('Böyle kalsın', 'Az müşteri, yüksek kâr payı', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 1) return declined(s, 'dn_pahali', 30, sh), ['Fiyatlara dokunmadın.', 'neutral'];
      for (const [id, p] of Object.entries(sh.products)) setPrice(s, sh.id, id, p.priceMult * (c.f as number));
      return [`Fiyatları %${c.pct} indirdin. Mahalle bunu kısa sürede fark eder.`, 'good'];
    },
  },
  // ---------- dolu ve ucuz ----------
  {
    id: 'dn_ucuz',
    scope: 'shop',
    cooldown: 35,
    prepare: (s, sh) => {
      if (!sh || campaignDiscount(sh, s.day) > 0) return null;
      const { cust } = week(sh);
      const mix = shopMix(s, sh);
      return mix.price < 0.97 && sh.reputation > 60 && cust > capacity(s, sh) * 0.8 ? {} : null;
    },
    build: (_s, _c, sh) => ({
      title: 'Fiyatlar çok uygun',
      icon: '📈',
      text: `${sh?.name} dolu ve seviliyor ama fiyatların piyasanın altında. Biraz artırsan müşteri kaçmaz, kâr artar.`,
      choices: [C('Fiyatları %5 artır', 'Daha yüksek kâr', 'good'), C('Böyle kalsın', 'Müşteri memnun, kâr az', 'neutral')],
    }),
    resolve: (s, _c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 1) return declined(s, 'dn_ucuz', 35, sh), ['Ucuz kalmaya devam. Mahalle seni bunun için de seviyor.', 'neutral'];
      for (const [id, p] of Object.entries(sh.products)) setPrice(s, sh.id, id, p.priceMult * 1.05);
      return ['Fiyatları %5 artırdın. Kimse pek fark etmedi, kasa fark etti.', 'good'];
    },
  },
  // ---------- tarihi geçen ürün ----------
  {
    id: 'dn_skt',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 30,
    prepare: (_s, sh) => (sh && sh.expiredRisk > 25 && sh.sktPolicy !== 0 ? {} : null),
    build: (_s, _c, sh) =>
      sh && wiltLine(sh.lineId)
        ? {
            title: 'Vitrinde solmuş çiçek',
            icon: '🥀',
            text: `${ek(sh.name, 'de')} solmaya başlamış çiçekler kovalarda kalıyor. Müşteri görünce dükkanın itibarı düşer.`,
            choices: [C('Solanı her sabah ayıkla', 'Biraz daha fire, vitrin hep taze', 'good'), C('Böyle kalsın', 'İtibar yavaş yavaş düşer', 'bad')],
          }
        : {
            title: sh && lt(sh.lineId).food ? 'Dolapta tarihi geçmiş ürün' : 'Rafta tarihi geçmiş ürün',
            icon: '🗓️',
            text: `${ek(sh?.name ?? '', 'de')} tarihi geçmiş ürünler birikiyor. Denetim gelirse ceza yersin.`,
            choices: [C('SKT kontrolünü sıkılaştır', 'Biraz daha fire, ceza riski yok', 'good'), C('Böyle kalsın', 'Denetimde ceza riski', 'bad')],
          },
    resolve: (s, _c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (wiltLine(sh.lineId)) {
        if (i === 1) return declined(s, 'dn_skt', 30, sh), ['Kovalara dokunmadın. Solgun çiçekler vitrinde kaldı.', 'neutral'];
        sh.sktPolicy = 0;
        return ['Her sabah kovalar tek tek elden geçiyor. Solmaya başlayan çiçek ayrılıyor.', 'good'];
      }
      if (i === 1) return declined(s, 'dn_skt', 30, sh), [lt(sh.lineId).food ? 'Dolaplara dokunmadın. Umarım denetim bu ara uğramaz.' : 'Raflara dokunmadın. Umarım denetim bu ara uğramaz.', 'neutral'];
      sh.sktPolicy = 0;
      return [`Her sabah ${lt(sh.lineId).food ? 'dolaplar' : 'raflar'} tek tek kontrol ediliyor. Tarihi yaklaşan ürün kenara ayrılıyor.`, 'good'];
    },
  },
  // ---------- morali bozuk çalışan ----------
  // Önce nedene bak: maaşı piyasanın gerisindeyse zam, yük ağırsa eleman. Piyasanın üstünde
  // ödenen birine zam önermek moral derdini çözmez, sadece maaş bordrosunu şişirir.
  {
    id: 'dn_moral',
    scope: 'shop',
    cooldown: 20,
    prepare: (s, sh) => {
      if (!sh) return null;
      const st = [...sh.staff].filter((x) => x.morale < 35).sort((a, b) => a.morale - b.morale)[0];
      if (!st) return null;
      const paid = st.wage / expectedWage(s, st.role, st.skill, sh.cityId);
      const ot = staffing(s, sh).otPerHead;
      const busy = week(sh).cust / Math.max(1, capacity(s, sh));
      const cause = paid < 1.1 ? 'maas' : ot >= 1 ? 'mesai' : busy > 0.95 ? 'yogun' : !st.insured ? 'sigorta' : 'genel';
      let cand: string | undefined;
      if ((cause === 'mesai' || cause === 'yogun') && sh.staff.length < [4, 8, 16][sh.tier]) {
        const pool = sh.candidates.filter((x) => CAP_ROLE[x.role]);
        const power = (x: (typeof pool)[number]) => CAP_ROLE[x.role] * (0.62 + 0.12 * x.skill);
        cand = [...pool].sort((a, b) => power(b) / b.wage - power(a) / a.wage)[0]?.id;
      }
      return { id: st.id, name: st.name.split(' ')[0], raise: Math.round(st.wage * 0.1), dinner: P(s, 2500), cause, over: Math.round((paid - 1) * 100), ot: Math.round(ot * 10) / 10, cand, ad: P(s, 4000), room: sh.staff.length < [4, 8, 16][sh.tier] };
    },
    build: (s, c, sh) => {
      const who = `${ek(sh?.name ?? '', 'de')} çalışan ${c.name} son günlerde isteksiz.`;
      const why: Record<string, string> = {
        maas: 'Maaşı piyasanın gerisinde kaldı; böyle giderse başka yere bakar.',
        mesai: `Maaşı piyasanın üstünde ama ekip her gün ~${String(c.ot).replace('.', ',')} saat fazla mesai yapıyor. Zam bunu çözmez, yük hafiflemeli.`,
        yogun: 'Maaşı iyi ama dükkan kaldırabileceğinden kalabalık, tezgahta nefes alacak vakit yok. Zam bunu çözmez, bir kişi daha lazım.',
        sigorta: 'Maaşı iyi ama sigortasız çalışmaktan tedirgin.',
        genel: 'Maaşı piyasanın üstünde; zamdan çok biraz ilgi iyi gelir.',
      };
      return { title: `${c.name} mutsuz`, icon: '😞', text: `${who} ${why[c.cause as string]}`, choices: moralOpts(c).map((k) => moralChoice(s, c, sh, k)) };
    },
    resolve: (s, c, i, sh) => {
      const st = sh?.staff.find((x) => x.id === c.id);
      if (!sh || !st) return [`${c.name} bu arada işten ayrılmış.`, 'neutral'];
      const k = moralOpts(c)[i];
      if (k === 'zam') return res(quiet(s, () => giveRaise(s, sh.id, st.id, 0.1)), `${ek(c.name as string, 'e')} %10 zam yaptın. Yüzü güldü, işe daha hevesli sarıldı.`);
      if (k === 'yemek') {
        spend(s, c.dinner as number, 'wages');
        st.morale = clamp(st.morale + 14, 0, 100);
        for (const o of sh.staff) if (o.id !== st.id) o.morale = clamp(o.morale + 3, 0, 100);
        return [`${c.name} ile bir akşam yemek yediniz, uzun uzun konuştunuz. Ertesi gün daha güler yüzlüydü.`, 'good'];
      }
      if (k === 'al') {
        const cand = sh.candidates.find((x) => x.id === c.cand);
        if (!cand) return ['Aday bu arada başka bir işe girmiş.', 'neutral'];
        const r = quiet(s, () => hire(s, sh.id, cand.id, cand.wage, true));
        if (r.ok) for (const o of sh.staff) o.morale = clamp(o.morale + 6, 0, 100);
        return res(r, `${cand.name} ekibe katıldı. Yük paylaşılınca ${c.name} de rahatladı.`);
      }
      if (k === 'ilan') {
        const r = quiet(s, () => jobAd(s, sh.id, 'personel', 1));
        if (r.ok) st.morale = clamp(st.morale + 5, 0, 100);
        return res(r, `İlan verdin, başvurular geldi. Adaylar dükkanın Ekip sekmesinde; birini alınca yük hafifler.`);
      }
      if (k === 'sigorta') return res(quiet(s, () => toggleInsured(s, sh.id, st.id)), `${c.name} artık sigortalı. İçi rahatladı.`);
      declined(s, 'dn_moral', 20, sh);
      st.morale = clamp(st.morale - 4, 0, 100);
      return ['Bir şey yapmadın. Sessizlik de bir cevaptır, o da öyle anladı.', 'neutral'];
    },
  },
  // ---------- zarar ederken fazla eleman ----------
  {
    id: 'dn_fazla',
    scope: 'shop',
    cooldown: 30,
    prepare: (s, sh) => {
      if (!sh) return null;
      const last = sh.lastMonth;
      if (!last || last.profit >= 0 || s.day - sh.openedDay < 60) return null;
      const { cust, turned } = week(sh);
      const crew = sh.staff.filter((x) => CAP_ROLE[x.role]);
      if (crew.length < 2 || turned > cust * 0.05 || cust > capacity(s, sh) * 0.6) return null;
      // en az katkı veren: kapasitesine göre en pahalı olan
      const st = [...crew].sort((a, b) => b.wage / (CAP_ROLE[b.role] * (0.62 + 0.12 * b.skill)) - a.wage / (CAP_ROLE[a.role] * (0.62 + 0.12 * a.skill)))[0];
      return { id: st.id, name: st.name, wage: Math.round(st.wage), sev: Math.round(severance(s, st)), loss: Math.round(-last.profit) };
    },
    build: (_s, c, sh) => ({
      title: 'Dükkan sakin, maaşlar ağır',
      icon: '📉',
      text: `${sh?.name} geçen ay ${fmtTL(c.loss as number)} zarar etti. Müşteri az, ekip boş duruyor. Bir kişiyle yollarını ayırmak ister misin?`,
      choices: [
        C(`${c.name} ile vedalaş`, `Ayda ${fmtTL(c.wage as number)} tasarruf${(c.sev as number) > 0 ? ` · tazminat ${fmtTL(c.sev as number)}` : ''}`, 'good'),
        C('Ekip kalsın', 'Yoğunluk dönerse hazır olursun', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 1) return declined(s, 'dn_fazla', 30, sh), ['Ekibi bozmadın. Umarım müşteri yakında artar.', 'neutral'];
      const st = sh.staff.find((x) => x.id === c.id);
      if (!st) return ['O zaten ayrılmış.', 'neutral'];
      return res(quiet(s, () => fire(s, sh.id, st.id)), `${c.name} ile helalleşip vedalaştınız. Maaş yükü hafifledi.`);
    },
  },
  // ---------- kimse bilmiyor ----------
  {
    id: 'dn_tanin',
    scope: 'shop',
    cooldown: 30,
    prepare: (s, sh) => {
      if (!sh || s.day - sh.openedDay <= 30 || sh.awareness >= 35 || sh.campaigns.some((c) => c.until > s.day)) return null;
      // sıradan müşteri kaçıyorsa daha çok müşteri çağırmanın anlamı yok
      const st = sh.stats.slice(-7);
      const cust = st.reduce((a, x) => a + x.customers, 0);
      if (st.reduce((a, x) => a + x.turned, 0) > cust * 0.1) return null;
      const cost = campaignCost(s, 'ilan', sh);
      return s.cash >= cost ? { cost } : null;
    },
    build: (_s, c, sh) => ({
      title: 'Dükkanı bilen az',
      icon: '📄',
      text: `${ek(sh?.name ?? '', 'i')} mahallede pek bilen yok. Önünden geçen bile içeri girmiyor.`,
      choices: [C('El ilanı dağıt', `${fmtTL(c.cost as number)} · iki hafta sürer`, 'good'), C('Sonra bakarım', '', 'neutral')],
    }),
    resolve: (s, _c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 1) return declined(s, 'dn_tanin', 30, sh), ['Şimdilik reklama para ayırmadın.', 'neutral'];
      return res(quiet(s, () => startCampaign(s, 'ilan', sh.id)), 'Mahallenin kapılarına ilanlar asıldı. Yeni yüzler gelmeye başlayacak.');
    },
  },
  // ---------- bakımsız ----------
  {
    id: 'dn_bakim',
    scope: 'shop',
    cooldown: 25,
    prepare: (s, sh) => {
      if (!sh || sh.decor.condition >= 45) return null;
      const cost = maintainCost(s, sh);
      return cost > 0 && s.cash >= cost ? { cost } : null;
    },
    build: (_s, c, sh) => ({
      title: 'Dükkan yıprandı',
      icon: '🖌️',
      text: `${sh?.name} bakımsız görünmeye başladı. Boyası dökülen dükkana müşteri daha az giriyor.`,
      choices: [C('Boya badana yaptır', fmtTL(c.cost as number), 'good'), C('Sonra', '', 'neutral')],
    }),
    resolve: (s, _c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 1) return declined(s, 'dn_bakim', 25, sh), ['Bakımı erteledin.', 'neutral'];
      return res(quiet(s, () => maintainDecor(s, sh.id)), 'Boya badana bitti, dükkan yeni açılmış gibi.');
    },
  },
];

/** Öncelik sırası: en acil sorun önce */
const ORDER = ['dn_stres', 'dn_stok', 'dn_ariza', 'dn_fazla', 'dn_kuyruk', 'dn_pahali', 'dn_skt', 'dn_moral', 'dn_tanin', 'dn_bakim', 'dn_ucuz'];
export const ADVICE_GAP = 5;

/** Günlük: önemli bir sorun varsa danışman karar penceresi açar. Rastgele olaylarla aynı tempoya uyar. */
export function adviceDecisions(s: GameState, trigger: (id: string, sh?: Shop) => boolean) {
  if (s.ending || s.day < 8 || s.pendingEvents.some((e) => !e.soft)) return;
  if (s.day - ((s.flags.lastAdviceDay as number) ?? -99) < ADVICE_GAP) return;
  for (const id of ORDER) {
    const def = ADVICE_EVENTS.find((d) => d.id === id)!;
    const shops = def.scope === 'global' ? [undefined] : s.shops.filter((sh) => sh.closedUntil <= s.day);
    for (const sh of shops) {
      if (trigger(id, sh)) {
        s.flags.lastAdviceDay = s.day;
        return;
      }
    }
  }
}
