import { getCity, getNb } from '../data/cities';
import { ADDON_MAP } from '../data/decor';
import { getLine, hasGoods, isServiceLine } from '../data/lines';
import { lt, askidaName, hasVeresiye } from './lineText';
import { SUPPLIER_MAP, suppliersFor } from '../data/suppliers';
import type { EventChoiceView, EventInstance, GameState, Shop } from '../types';
import { buyCompetitor, buyoutCompetitorCost, closeShop, relocateShop, setAllPrices, setSupplier, buyAddon, upgradeTier, sellValue } from './actions';
import { acceptPartner, buyoutPartner, buyoutPrice, companyValuation, franchiseInfo, grantFranchise, partnerOffers } from './company';
import { activeCategories, capacity, hasRole, neighborAvg, ownerPresent, rivalsOf, unitCost, segments } from './demand';
import { upcomingSpecial, type DayCtx } from './economy';
import { finishGame } from './endings';
import { loanOffers, takeLoan, overdraftLimit, shopValue } from './finance';
import { expectedWage, makeStaff, severance } from './staff';
import { EXTRA_EVENTS } from './events_extra';
import { MORE_EVENTS } from './events_more';
import { RIVAL_EVENTS } from './events_rivals';
import { CAST_EVENTS } from './events_cast';
import { ADVICE_EVENTS } from './events_advice';
import { eventMix } from './traits';
import { COUNTER_EVENTS } from './events_counter';
import { COMPLIANCE_EVENTS } from './compliance';
import { LINE_EVENTS } from './lineEvents';
import { GRAFFITI_EVENTS } from './graffiti';
import { PATH_EVENTS, checkPaths } from './paths';
import { PLATFORMS, joinPlatform } from './b2b';
import { addLog, chance, clamp, fmtTL, P, pick, rand, randInt, randRange, spend, earn, uid, shuffle, hitap, diff, ek, pl } from './util';

type Ctx = Record<string, any>;
type View = { title: string; text: string; icon: string; choices: EventChoiceView[] };
type Out = [string, ('good' | 'bad' | 'neutral')?];

export interface EventDef {
  id: string;
  scope: 'shop' | 'global';
  minor?: boolean;
  /** iş kolu olayı: karar penceresini harcamaz, genel olayın gelmediği boş günleri doldurur */
  side?: boolean;
  /** küçük an: oyunu durdurmaz (tezgah sahneleri, mahalle karakterleri, düşük riskli iş kolu olayları) */
  soft?: boolean;
  auto?: number;
  silent?: boolean;
  cooldown?: number;
  chance?: (s: GameState, sh: Shop | undefined, d: DayCtx) => number;
  prepare?: (s: GameState, sh: Shop | undefined, ctx: Ctx) => Ctx | null;
  build: (s: GameState, ctx: Ctx, sh?: Shop) => View;
  resolve: (s: GameState, ctx: Ctx, choice: number, sh?: Shop) => Out;
}

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
const OK: EventChoiceView[] = [C('Tamam')];
/** Rakibin yaydığı dedikodu, iş koluna göre */
const GOSSIP: Record<string, string> = {
  oto: 'arabaları çiziyorlarmış, şampuan diye sulandırılmış deterjan kullanıyorlarmış',
  kuafor: 'makasları steril değilmiş, boyaları sahteymiş',
  kuru: 'kıyafetleri yakıyorlarmış, düğmeleri kaybediyorlarmış',
  ayakkabi: 'ucuz yapıştırıcı kullanıyorlarmış, tamir edilen ayakkabı bir haftada açılıyormuş',
  emlak: 'ilandaki daireler yokmuş, kaporayı alıp ortadan kayboluyorlarmış',
  telefon: 'çakma parça takıyorlarmış, ikinci eli sıfır diye satıyorlarmış',
  cicekci: 'dünkü çiçekleri boyayıp satıyorlarmış',
};
const goodsLine = (sh?: Shop) => !!sh && !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(sh.lineId);
const foodLine = (sh?: Shop) => !!sh && ['cigkofte', 'kahve', 'firin', 'doner', 'lokanta', 'kasap', 'manav', 'pide', 'baklava', 'waffle', 'balikci'].includes(sh.lineId);
const perishLine = (sh?: Shop) => !!sh && getLine(sh.lineId).categories.some((c) => c.perish >= 0.03 && !c.service);
/** son kullanma tarihi olan mal satan dükkan (çiçek solar ama SKT'si olmaz) */
const skLine = (sh?: Shop) => perishLine(sh) && sh!.lineId !== 'cicekci';
const insured = (sh?: Shop) => !!sh && sh.addons.includes('sigorta');
const relAll = (sh: Shop, d: number) => sh.neighbors.forEach((n) => (n.relation = clamp(n.relation + d, 0, 100)));
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));
const stress = (s: GameState, d: number) => (s.owner.stress = clamp(s.owner.stress + d, 0, 100));
const staffOf = (sh: Shop | undefined, id: string) => sh?.staff.find((x) => x.id === id);
const goodsValue = (sh: Shop) => Object.entries(sh.products).reduce((a, [, p]) => a + p.stock * p.avgCost, 0);
function lossGoods(sh: Shop, frac: number, filter?: (perish: number) => boolean) {
  let v = 0;
  const line = getLine(sh.lineId);
  for (const c of line.categories) {
    if (c.service) continue;
    if (filter && !filter(c.perish)) continue;
    const p = sh.products[c.id];
    if (!p) continue;
    const l = p.stock * frac;
    p.stock -= l;
    v += l * p.avgCost;
  }
  return v;
}
function insurePayout(s: GameState, sh: Shop | undefined, amount: number) {
  if (!insured(sh) || amount <= 0) return 0;
  const pay = Math.round(amount * 0.7);
  s.scheduled.push({ day: s.day + randInt(12, 25), defId: 'sigorta_odeme', shopId: sh!.id, ctx: { amount: pay } });
  return pay;
}
const bribeOk = () => chance(0.42);
const closeFor = (s: GameState, sh: Shop, days: number, reason: string) => {
  sh.closedUntil = Math.max(sh.closedUntil, s.day + 1 + days);
  sh.closedReason = reason;
};

// ======================================================================
export const EVENTS: EventDef[] = [
  // ------------------ HIRSIZLIK & GÜVENLİK ------------------
  {
    id: 'hirsiz_yakalandi',
    scope: 'shop',
    cooldown: 25,
    chance: (s, sh) => (goodsLine(sh) ? 0.0016 * getNb(sh!.nbId).crime * (ownerPresent(s, sh!) ? 1.3 : 0.6) : 0),
    prepare: (s) => ({ type: pick(['genc', 'cocuk', 'yasli', 'profesyonel', 'genc']), value: P(s, randInt(3, 30) * 100) }),
    build: (s, c, sh) => {
      const who = { genc: 'Kapüşonlu bir genç', cocuk: 'On iki yaşlarında bir çocuk', yasli: 'Yaşlı bir teyze', profesyonel: 'Daha önce de gördüğün tipli bir adam' }[c.type as string];
      const soft = c.type === 'cocuk' || c.type === 'yasli';
      return {
        title: 'Hırsız yakalandı!',
        icon: '🫣',
        text: `${who}, ${ek(sh!.name, 'de')} ${fmtTL(c.value)} değerinde ürünü montunun içine saklarken yakalandı. Dükkandakiler sana bakıyor. Ne yapacaksın?`,
        choices: [
          C('🚓 Polise ihbar et', 'Doğrusu bu. İfade için biraz vakit kaybedersin.', 'neutral'),
          C('🤝 Malı geri al, uyarıp salıver', soft ? 'Mahalle merhametini konuşur.' : 'Haber yayılırsa başkaları da dener.', 'neutral'),
          C('👊 Yaka paça dersini ver', 'Riskli: bıçak, şikayet, intikam…', 'risky'),
          ...(soft ? [C('💛 Acı, parasını sen öde, bir de karnını doyur', 'Mahalle seni sever.', 'good')] : []),
        ],
      };
    },
    resolve: (s, c, i, sh) => {
      s.stats.thievesCaught += 1;
      if (i === 0) {
        rep(sh!, 1);
        if (c.type === 'profesyonel' && chance(0.3)) {
          s.scheduled.push({ day: s.day + randInt(2, 6), defId: 'camlar_kirildi', shopId: sh!.id, ctx: { revenge: true } });
          return ['Polis geldi, tutanak tutuldu. Adam giderken sana pis pis baktı…', 'neutral'];
        }
        s.flags[`thiefDeter-${sh!.id}`] = s.day + 45;
        return ['Polis şüpheliyi götürdü. Mahallede “bu dükkana bulaşılmaz” lafı dolaşıyor.', 'good'];
      }
      if (i === 1) {
        if (c.type === 'cocuk' || c.type === 'yasli') {
          rep(sh!, 2);
          relAll(sh!, 2);
          return ['Mahcup bir şekilde özür diledi. Komşular olgunluğunu takdir etti.', 'good'];
        }
        s.flags[`thiefFree-${sh!.id}`] = s.day + 30;
        return [`Salıverdin. Ama “bu dükkandan yürütmek kolay” diye bir laf yayıldı. ${lt(sh!.lineId).food ? 'Hırsızlık' : 'Raf hırsızlığı'} artabilir.`, 'bad'];
      }
      if (i === 2) {
        const r = rand();
        if (r < 0.18) {
          if (ownerPresent(s, sh!)) {
            s.owner.awayUntil = s.day + randInt(10, 18);
            s.owner.awayReason = 'hastane';
            spend(s, P(s, 35000), 'other');
            stress(s, 25);
            return ['Arbede büyüdü, adam bıçak çekti! Kolundan yaralandın. Birkaç hafta hastanede ve evde dinleneceksin.', 'bad'];
          }
          const st = sh!.staff[0];
          if (st) {
            st.sickUntil = s.day + 20;
            st.morale = clamp(st.morale - 25, 0, 100);
          }
          spend(s, P(s, 25000), 'other');
          return [`Arbede büyüdü; ${st?.name ?? 'çalışanın'} bıçaklandı! Hastane masrafı senden, moral yerlerde.`, 'bad'];
        }
        if (r < 0.4) {
          spend(s, P(s, 25000), 'fines');
          s.owner.criminalRecord += 1;
          return ['Darp raporu aldı ve şikayetçi oldu. Avukat ve tazminat masrafı çıktı, sicile de işlendi.', 'bad'];
        }
        if (r < 0.7) {
          s.scheduled.push({ day: s.day + randInt(1, 5), defId: 'camlar_kirildi', shopId: sh!.id, ctx: { revenge: true } });
          return ['Kaçarken “Bunu ödeyeceksin!” diye bağırdı. Arkadaşları mahallede dolaşıyor…', 'bad'];
        }
        relAll(sh!, 6);
        s.flags[`thiefDeter-${sh!.id}`] = s.day + 60;
        return ['Bir daha bu sokaktan geçmez. Esnaf arkadaşların seni tebrik etti, kimse bulaşmayacak.', 'good'];
      }
      spend(s, c.value, 'other');
      rep(sh!, 4);
      relAll(sh!, 5);
      s.owner.reputation = clamp(s.owner.reputation + 3, 0, 100);
      return ['Gözleri doldu. Mahalle bu hikâyeyi yıllarca anlatacak.', 'good'];
    },
  },
  {
    id: 'camlar_kirildi',
    scope: 'shop',
    cooldown: 40,
    chance: (s, sh) => (sh ? 0.00035 * getNb(sh.nbId).crime : 0),
    prepare: (s, sh) => {
      const kepenk = sh!.addons.includes('kepenk');
      const cost = Math.round(P(s, randInt(12, 30) * 1000) * (1 + sh!.tier * 0.8) * (kepenk ? 0.35 : 1));
      sh!.windowsBroken = !kepenk;
      return { cost, kepenk };
    },
    build: (s, c, sh) => ({
      title: c.kepenk ? 'Gece kepenge saldırı' : 'Camlar kırıldı!',
      icon: '🪟',
      text: c.kepenk
        ? `Gece ${ek(sh!.name, 'in')} kepengine taşlarla saldırmışlar. Çelik kepenk dayandı ama tabela ve kilit hasarlı. Hasar: ${fmtTL(c.cost)}.`
        : `Sabah geldiğinde ${ek(sh!.name, 'in')} ${lt(sh!.lineId).svc ? 'ön camı' : 'vitrin camı'} paramparça. ${c.revenge ? 'Belli ki geçen günkü olayın intikamı.' : 'Kim yaptı bilinmiyor.'} Hasar: ${fmtTL(c.cost)}.`,
      choices: [
        C(`⚡ Camcıyı hemen çağır (${fmtTL(c.cost * 1.3)})`, 'Aynı gün biter.', 'neutral', s.cash < c.cost * 1.3),
        C(`🩹 Normal sıraya al (${fmtTL(c.cost)})`, lt(sh!.lineId).svc ? 'Birkaç gün bantlı cam: itibar düşer.' : 'Birkaç gün bantlı vitrin: itibar düşer.', 'neutral'),
        ...(sh!.addons.includes('kamera') ? [C('📹 Kamera kaydını polise ver', 'Yakalanırsa masrafı onlar öder.', 'good')] : []),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const covered = insurePayout(s, sh, c.cost);
      const tail = covered ? ` Sigorta ${fmtTL(covered)} ödeyecek.` : '';
      if (i === 0) {
        spend(s, c.cost * 1.3, 'repairs');
        sh!.windowsBroken = false;
        return [`Akşama yeni cam takıldı.${tail}`, 'neutral'];
      }
      spend(s, c.cost, 'repairs');
      if (i === 1) {
        s.scheduled.push({ day: s.day + 3, defId: 'cam_tamam', shopId: sh!.id, ctx: {} });
        return [`Usta üç gün sonra gelebilecek. O zamana kadar ${lt(sh!.lineId).svc ? 'cam' : 'vitrin'} bantlı.${tail}`, 'bad'];
      }
      sh!.windowsBroken = false;
      if (chance(0.5)) {
        earn(s, c.cost, 'income');
        return ['Kayıtlar sayesinde failler yakalandı, hasar onlardan tahsil edildi!', 'good'];
      }
      return [`Görüntüler bulanık çıktı, faili bulunamadı. Cam değişti.${tail}`, 'neutral'];
    },
  },
  {
    id: 'cam_tamam',
    scope: 'shop',
    silent: true,
    build: () => ({ title: '', text: '', icon: '', choices: OK }),
    resolve: (s, c, i, sh) => {
      if (sh) sh.windowsBroken = false;
      return [`${sh?.name}: ${sh && lt(sh.lineId).svc ? 'Ön cam' : 'Vitrin camı'} yenilendi.`, 'neutral'];
    },
  },
  {
    id: 'gece_hirsiz',
    scope: 'shop',
    cooldown: 60,
    chance: (s, sh, d) => {
      if (!sh) return 0;
      const nb = getNb(sh.nbId);
      const holiday = d.special.includes('bayram') || d.special.includes('kurban') || d.special.includes('yilbasi') ? 2.5 : 1;
      return holiday * 0.00035 * Math.pow(nb.crime, 1.5) * (sh.addons.includes('alarm') ? 0.3 : 1) * (sh.addons.includes('kepenk') ? 0.6 : 1) * (hasRole(s, sh, 'guvenlik') ? 0.5 : 1) * (neighborAvg(sh) > 70 ? 0.8 : 1) * (((s.flags[`bekci-${sh.id}`] as number) ?? 0) > s.day ? 0.5 : 1);
    },
    prepare: (s, sh) => {
      const cash = Math.round(sh!.register);
      s.cash -= cash;
      s.month.theft += cash;
      const goods = lossGoods(sh!, randRange(0.12, 0.3));
      s.month.theft += goods;
      const dmg = P(s, randInt(8, 25) * 1000);
      spend(s, dmg, 'repairs');
      return { cash, goods: Math.round(goods), dmg };
    },
    build: (s, c, sh) => ({
      title: 'Gece hırsız girdi!',
      icon: '🦹',
      text: `Sabaha karşı ${ek(sh!.name, 'in')} kilidini kırıp girmişler. Kasadan ${fmtTL(c.cash)}${c.goods >= 1 ? `, ${lt(sh!.lineId).svc || lt(sh!.lineId).food ? 'dolaplardan' : 'raflardan'} ${fmtTL(c.goods)} değerinde ${lt(sh!.lineId).goods}` : ''} gitti. Kapı ve kasa hasarı ${fmtTL(c.dmg)}.`,
      choices: [
        C('🚓 Polise bildir' + (insured(sh) ? ', sigortaya başvur' : ''), insured(sh) ? 'Sigorta zararın %70’ini öder.' : 'Sigortan yok…', 'neutral'),
        C('🕶️ Mahallenin “abisine” haber sal', c.goods >= 1 ? `${lt(sh!.lineId).goods === 'mal' ? 'Malın' : 'Malzemenin'} bir kısmı dönebilir.` : 'Paranın bir kısmı dönebilir.' + ' Karşılığında senden bir iyilik ister.', 'risky'),
        C(`🔒 Alarm + çelik kepenk taktır`, 'Bir daha olmasın.', 'good', s.cash < P(s, 53000) * (1 + sh!.tier * 0.5)),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        const cov = insurePayout(s, sh, c.cash + c.goods + c.dmg);
        return [cov ? `Tutanak tutuldu. Sigorta ${fmtTL(cov)} ödeyecek.` : 'Tutanak tutuldu ama failler bulunamadı. Bu dersin bedeli ağır oldu.', cov ? 'neutral' : 'bad'];
      }
      if (i === 1) {
        const r = rand();
        if (r < 0.4) {
          earn(s, Math.max(c.goods, c.cash) * 0.5, 'income');
          s.flags.abiFavor = s.day;
          return [`İki gün sonra ${c.goods >= 1 ? (lt(sh!.lineId).goods === 'mal' ? 'malların' : 'malzemelerin') : 'paranın'} yarısı bir çuvalla kapına bırakıldı. "Abi" bir gün bir iyilik isteyecek.`, 'neutral'];
        }
        if (r < 0.6) {
          s.owner.criminalRecord += 0.5;
          spend(s, P(s, 15000), 'other');
          return [`"Abi" ${c.goods >= 1 && lt(sh!.lineId).goods === 'mal' ? 'malları' : 'hırsızları'} bulamadı ama zahmet bedeli istedi. Bu adamlarla iş tutmak tehlikeli.`, 'bad'];
        }
        return ['Haber gelmedi. Giden gitti.', 'bad'];
      }
      buyAddon(s, sh!.id, 'alarm');
      buyAddon(s, sh!.id, 'kepenk');
      return ['Alarm ve çelik kepenk takıldı. Artık geceleri daha rahat uyuyacaksın.', 'good'];
    },
  },
  {
    id: 'kasa_acigi',
    scope: 'shop',
    cooldown: 45,
    chance: (s, sh) => {
      if (!sh || !sh.staff.length) return 0;
      const thr = Math.max(P(s, 8000), sh.lastMonth.revenue * 0.025);
      if (sh.hiddenLoss < thr) return 0;
      return 0.02 + (sh.addons.includes('pos') ? 0.05 : 0) + (sh.addons.includes('kamera') ? 0.03 : 0);
    },
    prepare: (s, sh) => {
      const cul = [...sh!.staff].sort((a, b) => a.honesty - b.honesty)[0];
      return cul ? { staffId: cul.id, name: cul.name, loss: Math.round(sh!.hiddenLoss) } : null;
    },
    build: (s, c, sh) => ({
      title: 'Kasa açığı: Emanete hıyanet!',
      icon: '🕵️',
      text: `Defterleri karşılaştırınca gerçek ortaya çıktı: Sen yokken dükkanı emanet ettiğin ${c.name}, aylardır kasadan para alıyormuş. Toplam açık: ${fmtTL(c.loss)}.`,
      choices: [
        C('🚓 İşten çıkar ve şikayetçi ol', 'Paranın bir kısmı dönebilir. Dava uzun sürer.', 'neutral'),
        C('🚪 Sessizce işten çıkar', 'Tazminatsız çıkış, kimse duymaz.', 'neutral'),
        C('🗣️ Son bir şans ver, maaşından kes', 'Belki adam olur… belki olmaz.', 'risky'),
        C('📹 Kamera + akıllı kasa taktır, kovma', 'Teknolojiyle önlem al.', 'good'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      sh!.hiddenLoss = 0;
      const st = staffOf(sh, c.staffId);
      if (i <= 1 && st) {
        sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
        if (i === 0 && chance(0.4)) {
          earn(s, c.loss * 0.5, 'income');
          return [`${c.name} mahkemede suçunu kabul etti. Paranın yarısı geri ödendi.`, 'good'];
        }
        return [`${c.name} işten çıkarıldı. Bir daha dükkanı kime emanet edeceğini iyi düşün.`, 'neutral'];
      }
      if (i === 2 && st) {
        earn(s, c.loss * 0.3, 'income');
        if (chance(0.5)) {
          st.honesty = 75;
          st.morale = clamp(st.morale + 10, 0, 100);
          return [`${c.name} ağlayarak özür diledi. Bu sefer gerçekten değişmiş gibi.`, 'good'];
        }
        st.morale = clamp(st.morale - 20, 0, 100);
        return [`${c.name} kesintiye razı oldu ama gözünü kaçırıyor…`, 'neutral'];
      }
      buyAddon(s, sh!.id, 'kamera');
      buyAddon(s, sh!.id, 'pos');
      if (st) st.honesty = clamp(st.honesty + 25, 0, 100);
      return ['Kamera ve akıllı kasa kuruldu. Artık her kuruş kayıtta.', 'good'];
    },
  },
  {
    id: 'dolandirici_telefon',
    scope: 'global',
    cooldown: 200,
    chance: (s) => (s.cash > P(s, 100000) ? 0.0007 : 0),
    prepare: (s) => ({ amount: Math.round(Math.min(s.cash * 0.5, P(s, randInt(50, 200) * 1000))) }),
    build: (s, c) => ({
      title: 'Şüpheli telefon',
      icon: '📞',
      text: `Telefondaki ses kendini savcı olarak tanıttı: "Adınız bir terör finansmanı soruşturmasına karıştı. Masumiyetinizi kanıtlamak için hesabınızdaki ${fmtTL(c.amount)}'yi devlet güvenli hesabına aktarın. Kimseye söylemeyin!"`,
      choices: [C('📵 Telefonu yüzüne kapat', 'Devlet telefonla para istemez.', 'good'), C('😰 Söyleneni yap', 'Ya gerçekse?', 'bad'), C('🚓 Polise ihbar et', 'Belki çeteyi yakalarlar.', 'good')],
    }),
    resolve: (s, c, i) => {
      if (i === 1) {
        spend(s, c.amount, 'theft');
        stress(s, 20);
        return [`Para gitti. Ertesi gün haberlerde aynı dolandırıcılığın onlarca esnafı soyduğunu gördün. ${fmtTL(c.amount)} buhar oldu.`, 'bad'];
      }
      if (i === 2 && chance(0.3)) {
        for (const sh of s.shops) aw(sh, 3);
        return ['İhbarın sayesinde çete çökertildi! Yerel gazete seni “uyanık esnaf” diye haber yaptı.', 'good'];
      }
      return ['Telefonu kapattın. Esnaf grubuna da yazıp herkesi uyardın.', 'good'];
    },
  },
  {
    id: 'sahte_para',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 30,
    chance: (s, sh) => (sh ? 0.0012 * (getNb(sh.nbId).traffic / 3) : 0),
    prepare: (s) => ({ amount: P(s, 200) * randInt(1, 5) }),
    build: (s, c, sh) => ({
      title: 'Sahte para',
      icon: '💸',
      text: `Akşam kasa sayımında ${fmtTL(c.amount)} tutarında sahte banknot çıktı. Kim verdi, hatırlamıyorsun.`,
      choices: [C('Zararı yaz, ders olsun'), C('Para üstü olarak başka müşteriye ver', 'Yakalanırsan rezil olursun.', 'risky'), C('Polise götür', 'Biraz vakit kaybı.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, c.amount, 'theft');
        return ['Kasa sayım cihazı almanın zamanı geldi.', 'neutral'];
      }
      if (i === 1) {
        if (chance(0.3)) {
          rep(sh!, -8);
          spend(s, c.amount, 'theft');
          return ['Müşteri sahte parayı fark etti ve dükkanda olay çıkardı. Videosu çekildi…', 'bad'];
        }
        return ['Kimse fark etmedi. Vicdanın biraz sızlıyor.', 'neutral'];
      }
      spend(s, c.amount, 'theft');
      rep(sh!, 1);
      return ['Tutanak tutuldu. Polis bölgede bir sahte para çetesinin olduğunu söyledi.', 'neutral'];
    },
  },
  {
    id: 'kayip_cuzdan',
    scope: 'shop',
    cooldown: 120,
    chance: () => 0.0008,
    prepare: (s) => ({ amount: P(s, randInt(5, 20) * 1000) }),
    build: (s, c) => ({
      title: 'Unutulan cüzdan',
      icon: '👛',
      text: `Bir müşteri tezgahta cüzdanını unutmuş. İçinde ${fmtTL(c.amount)} nakit ve kimlik var.`,
      choices: [C('🔎 Sahibini bul, teslim et', 'Dürüstlük kazandırır.', 'good'), C('🤐 Parayı al, cüzdanı çöpe at', 'Kamera var mıydı?', 'bad'), C('🚓 Karakola teslim et', 'Kuralına göre.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, 2);
        return ['Karakolda tutanak tutuldu. Sahibi cüzdanını alınca polislere "hangi dükkandı" diye sormuş; ertesi gün bir kutu lokumla geldi.', 'good'];
      }
      if (i === 0) {
        rep(sh!, 5);
        relAll(sh!, 3);
        aw(sh!, 3);
        s.owner.reputation = clamp(s.owner.reputation + 3, 0, 100);
        if (chance(0.4)) {
          earn(s, P(s, 2000), 'income');
          return ['Sahibi gözyaşlarıyla teşekkür etti, ısrarla bir bahşiş bıraktı. Hikâye mahalleye yayıldı.', 'good'];
        }
        return ['Sahibi çok mutlu oldu ve herkese anlattı. “Esnaf dediğin böyle olur.”', 'good'];
      }
      if (chance(0.3)) {
        rep(sh!, -20);
        aw(sh!, -10);
        return ['Kamera kaydı sosyal medyaya düştü: “Esnaf müşterinin cüzdanını cebe attı!” Rezil oldun.', 'bad'];
      }
      earn(s, c.amount, 'income');
      return ['Kimse görmedi. Ama içine bir kurt düştü.', 'neutral'];
    },
  },

  // ------------------ PERSONEL ------------------
  {
    id: 'calisan_hasta',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 10,
    build: (s, c, sh) => {
      const st = staffOf(sh, c.staffId);
      return {
        title: 'Çalışan hastalandı',
        icon: '🤒',
        text: `${st?.name ?? 'Çalışanın'} sabah ateşler içinde aradı. "${hitap(s, 'abi')[0].toUpperCase() + hitap(s, 'abi').slice(1)} bugün gelemeyeceğim galiba…"`,
        choices: [C('🛌 Ücretli izin ver, iyileşsin', 'Moral artar, kapasite düşer.', 'good'), C('💪 Gelsin, idare etsin', 'Bulaşabilir, hizmet kötüleşir.', 'risky'), C('🧑‍🍳 Tezgaha sen geç', 'Stresin artar ama dükkan aksamaz.', 'neutral')],
      };
    },
    resolve: (s, c, i, sh) => {
      const st = staffOf(sh, c.staffId);
      if (!st) return ['Çalışan artık burada değil.'];
      if (i === 0) {
        st.morale = clamp(st.morale + 8, 0, 100);
        return [`${st.name} dinlenip dönecek. Teşekkür mesajı attı.`, 'good'];
      }
      if (i === 1) {
        st.sickUntil = s.day;
        st.morale = clamp(st.morale - 15, 0, 100);
        if (chance(0.35)) {
          const other = sh!.staff.find((x) => x.id !== st.id);
          if (other) other.sickUntil = s.day + randInt(3, 5);
          if (foodLine(sh)) rep(sh!, -3);
          return [`${st.name} öksürerek çalıştı ve ${other?.name ?? 'bir müşteri'} de hastalandı. Müşteriler rahatsız oldu.`, 'bad'];
        }
        return [`${st.name} söylene söylene çalıştı.`, 'neutral'];
      }
      s.owner.shopId = sh!.id;
      stress(s, 4);
      return [`${ek(sh!.name, 'de')} tezgahın başına sen geçtin.`, 'neutral'];
    },
  },
  {
    id: 'calisan_zam',
    scope: 'shop',
    minor: true,
    auto: 1,
    cooldown: 90,
    // zam talebi piyasanın gerisinde kalan çalışandan gelir, aradaki farkı kapatacak kadar ister
    chance: (s, sh) => (sh && sh.staff.some((x) => x.morale < 55 && x.wage < expectedWage(s, x.role, x.skill, sh.cityId) * 1.02) ? 0.0025 : 0),
    prepare: (s, sh) => {
      const st = [...sh!.staff].filter((x) => x.wage < expectedWage(s, x.role, x.skill, sh!.cityId) * 1.02).sort((a, b) => a.morale - b.morale)[0];
      if (!st) return null;
      const gap = expectedWage(s, st.role, st.skill, sh!.cityId) / st.wage - 1;
      return { staffId: st.id, pct: Math.round(clamp(gap + randRange(0.03, 0.08), 0.05, 0.25) * 100) / 100 };
    },
    build: (s, c, sh) => {
      const st = staffOf(sh, c.staffId)!;
      return {
        title: 'Zam talebi',
        icon: '💬',
        text: `${st.name} kapıyı kapatıp konuşmak istedi: "Her şeye zam geldi, kira, market… %${Math.round(c.pct * 100)} zam istiyorum, yoksa başka yere bakacağım."`,
        choices: [C(`✅ Zam yap (%${Math.round(c.pct * 100)})`, 'Moral yükselir.', 'good'), C(`🤝 Yarısını ver (%${Math.round(c.pct * 50)})`, 'Orta yol.', 'neutral'), C('❌ Şu an olmaz', 'İstifa edebilir.', 'risky')],
      };
    },
    resolve: (s, c, i, sh) => {
      const st = staffOf(sh, c.staffId);
      if (!st) return ['…'];
      if (i === 0) {
        st.wage = Math.round(st.wage * (1 + c.pct));
        st.morale = clamp(st.morale + 25, 0, 100);
        return [`${st.name} çok mutlu, gayretle çalışıyor.`, 'good'];
      }
      if (i === 1) {
        st.wage = Math.round(st.wage * (1 + c.pct / 2));
        st.morale = clamp(st.morale + (chance(0.5) ? 12 : 2), 0, 100);
        return [`${st.name} "Peki" dedi ama tam ikna olmadı.`, 'neutral'];
      }
      st.morale = clamp(st.morale - 20, 0, 100);
      if (chance(0.4)) {
        sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
        return [`${st.name} ertesi gün işe gelmedi. Rakip dükkanda çalışmaya başlamış.`, 'bad'];
      }
      return [`${st.name} sustu ama yüzü asık.`, 'bad'];
    },
  },
  {
    id: 'calisan_transfer',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && sh.staff.some((x) => x.skill >= 4) && rivalsOf(s, sh).length ? 0.0012 : 0),
    prepare: (s, sh) => {
      const st = sh!.staff.filter((x) => x.skill >= 4)[0];
      const rv = rivalsOf(s, sh!)[0];
      return st && rv ? { staffId: st.id, rival: rv.name } : null;
    },
    build: (s, c, sh) => {
      const st = staffOf(sh, c.staffId)!;
      return {
        title: 'Rakip ustanı ayartıyor',
        icon: '🎣',
        text: `${c.rival}, en iyi elemanın ${ek(st.name, 'e')} %30 fazla maaş teklif etmiş. ${st.name} "Sana saygım var ama çoluk çocuk…" diyor.`,
        choices: [C('💰 Karşı teklif: %25 zam', 'Kalır, ama maliyet artar.', 'neutral'), C('👋 Hayırlı olsun de, bırak', 'Kapasite ve itibar düşer.', 'bad'), C('😤 Rakibe gidip hesap sor', 'Mahalle esnafı arasında olay olur.', 'risky')],
      };
    },
    resolve: (s, c, i, sh) => {
      const st = staffOf(sh, c.staffId);
      if (!st) return ['…'];
      if (i === 0) {
        st.wage = Math.round(st.wage * 1.25);
        st.morale = clamp(st.morale + 15, 0, 100);
        return [`${st.name} kaldı. "Ekmek yediğim yere ihanet etmem" dedi.`, 'good'];
      }
      if (i === 1) {
        sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
        const rv = rivalsOf(s, sh!).find((r) => r.name === c.rival);
        if (rv) rv.reputation = clamp(rv.reputation + 6, 0, 100);
        return [`${st.name} rakibe geçti. Bazı müdavimler de peşinden gitti.`, 'bad'];
      }
      relAll(sh!, -4);
      if (chance(0.5)) return [`Esnafın ortasında bağırış çağırış oldu. ${st.name} utandı ve kaldı ama komşular hoşnut değil.`, 'neutral'];
      sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
      return [`Kavga işe yaramadı; ${st.name} de “bu ortamda çalışamam” deyip gitti.`, 'bad'];
    },
  },
  {
    id: 'is_kazasi',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && sh.staff.length ? 0.0004 * sh.staff.length * (['kasap', 'firin', 'doner', 'lokanta'].includes(sh.lineId) ? 2 : 1) * (s.flags[`isg-${sh.id}`] ? 0.4 : 1) : 0),
    prepare: (s, sh) => {
      const st = pick(sh!.staff);
      st.sickUntil = s.day + randInt(7, 20);
      return { staffId: st.id, name: st.name, insured: st.insured };
    },
    build: (s, c, sh) => ({
      title: 'İş kazası!',
      icon: '🚑',
      text: c.insured
        ? `${c.name} çalışırken elini ciddi şekilde yaraladı. Neyse ki SGK'lı. Tedavi masrafını SGK karşılıyor.`
        : `${c.name} çalışırken ciddi şekilde yaralandı ve hastaneye kaldırıldı. Sorun şu: ${c.name} sigortasız çalışıyordu…`,
      choices: c.insured
        ? [C('💐 Ziyarete git, ikramiye ver', 'Moral ve sadakat.', 'good'), C('SGK halleder, normal devam', '', 'neutral'), C(`🦺 İş güvenliği eğitimi ve ekipmanı al (${fmtTL(P(s, 6000))})`, 'Bir daha olmasın; kaza riski azalır.', 'good')]
        : [
            C(`💵 Masrafları öde, sesini çıkarma (${fmtTL(P(s, 45000))})`, 'Riskli ama hızlı.', 'risky'),
            C(`📝 Geriye dönük sigortala (${fmtTL(P(s, 70000))})`, 'Ceza + prim. Temiz çözüm.', 'neutral'),
            C('🙈 Görmezden gel', 'Dava açabilir.', 'bad'),
          ],
    }),
    resolve: (s, c, i, sh) => {
      const st = staffOf(sh, c.staffId);
      if (c.insured) {
        if (i === 2) {
          spend(s, P(s, 6000), 'repairs');
          s.flags[`isg-${sh!.id}`] = true;
          for (const x of sh!.staff) x.morale = clamp(x.morale + 5, 0, 100);
          return ['Eldivenler, kaymaz paspaslar, ilk yardım dolabı geldi; bir uzman bütün ekibe eğitim verdi. Ekip "patron bizi düşünüyor" diyor.', 'good'];
        }
        if (i === 0 && st) {
          spend(s, P(s, 5000), 'wages');
          st.morale = clamp(st.morale + 20, 0, 100);
          return ['Çiçekle gittin, eline zarf sıkıştırdın. Bu jesti unutmayacak.', 'good'];
        }
        return ['SGK süreci başladı. Birkaç hafta eksik çalışacaksın.', 'neutral'];
      }
      if (i === 0) {
        spend(s, P(s, 45000), 'other');
        if (chance(0.25)) s.scheduled.push({ day: s.day + randInt(20, 60), defId: 'sikayet_sgk', shopId: sh!.id, ctx: { name: c.name } });
        return ['Masrafları ödedin. Şimdilik sessiz.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 70000), 'fines');
        if (st) {
          st.insured = true;
          st.morale = clamp(st.morale + 15, 0, 100);
        }
        return ['Ceza ve primler ödendi, artık sigortalı. Vicdanın rahat.', 'neutral'];
      }
      if (chance(0.6)) {
        spend(s, P(s, 180000), 'fines');
        rep(sh!, -10);
        if (st) sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
        return ['Avukat tuttu ve dava açtı. Mahkeme ağır tazminata hükmetti, mahalle de duydu.', 'bad'];
      }
      if (st) sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
      return ['İyileşince başka bir şehre taşındı. Şanslıydın.', 'neutral'];
    },
  },
  {
    id: 'sgk_denetim',
    scope: 'shop',
    cooldown: 180,
    chance: (s, sh) => (sh ? 0.0006 + 0.0025 * sh.staff.filter((x) => !x.insured).length : 0),
    prepare: (s, sh) => {
      const n = sh!.staff.filter((x) => !x.insured).length;
      return { n, fine: P(s, 48000) * n + sh!.staff.filter((x) => !x.insured).reduce((a, x) => a + x.wage * 0.25 * Math.min(12, (s.day - x.hiredDay) / 30), 0) };
    },
    build: (s, c, sh) =>
      c.n === 0
        ? { title: 'SGK denetimi', icon: '📋', text: `SGK müfettişleri ${ek(sh!.name, 'e')} geldi. Tüm çalışanların sigortalı. Denetim temiz çıktı.`, choices: OK }
        : {
            title: 'SGK denetimi: Kaçak işçi!',
            icon: '📋',
            text: `SGK müfettişleri ${ek(sh!.name, 'de')} ${c.n} sigortasız çalışan tespit etti. İdari para cezası ve geriye dönük primler: ${fmtTL(c.fine)}.`,
            choices: [
              C('💳 Cezayı öde, herkesi sigortala', '', 'neutral'),
              C('⚖️ Esnaf odasının avukatıyla itiraz et', s.company.esnafOdasi ? 'Ceza yarıya inebilir.' : 'Esnaf odası üyeliğin yok, şansın düşük.', 'risky'),
              C('🎁 Müfettişe “hediye” teklif et', 'Rüşvet: tutmazsa ceza katlanır ve sicile işlenir.', 'bad'),
            ],
          },
    resolve: (s, c, i, sh) => {
      if (c.n === 0) {
        rep(sh!, 1);
        return ['Temiz çıktı.', 'good'];
      }
      const ins = () => sh!.staff.forEach((x) => (x.insured = true));
      if (i === 0) {
        spend(s, c.fine, 'fines');
        ins();
        return ['Ceza ödendi, herkes sigortalı. Maliyetler arttı ama artık rahatsın.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 10000), 'fines');
        if (chance(s.company.esnafOdasi ? 0.6 : 0.2)) {
          spend(s, c.fine * 0.5, 'fines');
          ins();
          return ['İtiraz kısmen kabul edildi. Ceza yarıya indi.', 'good'];
        }
        spend(s, c.fine, 'fines');
        ins();
        return ['İtiraz reddedildi. Cezanın tamamı ve avukat masrafı ödendi.', 'bad'];
      }
      if (bribeOk()) {
        spend(s, P(s, 20000), 'other');
        s.owner.criminalRecord += 0.5;
        return ['Müfettiş zarfı aldı ve "eksik yok" yazdı. Ama bu iş bir gün patlayabilir.', 'neutral'];
      }
      spend(s, c.fine * 3, 'fines');
      ins();
      s.owner.criminalRecord += 1;
      rep(sh!, -8);
      return ['Müfettiş rüşvet teklifini tutanağa geçirdi! Ceza üç katına çıktı, hakkında dava açıldı.', 'bad'];
    },
  },
  {
    id: 'sikayet_sgk',
    scope: 'shop',
    prepare: (s) => ({ fine: P(s, 60000) }),
    build: (s, c) => ({
      title: 'Eski çalışan şikayetçi oldu',
      icon: '✉️',
      text: `Sigortasız çalıştırıp çıkardığın ${c.name}, SGK'ya ve iş mahkemesine başvurdu. Ceza ve alacakları: ${fmtTL(c.fine)}.`,
      choices: [C('Öde, kapat bu defteri'), C('Avukat tut, savaş', 'Kazanma şansı düşük.', 'risky')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        spend(s, c.fine, 'fines');
        return ['Ödendi. Sigortasız işçi çalıştırmanın bedeli ağır.', 'bad'];
      }
      spend(s, P(s, 20000), 'fines');
      if (chance(0.25)) return ['Tanıklar senin lehine konuştu, dava düştü.', 'good'];
      spend(s, c.fine * 1.4, 'fines');
      return ['Davayı kaybettin. Faiziyle ödedin.', 'bad'];
    },
  },
  {
    id: 'calisan_kaba',
    scope: 'shop',
    cooldown: 90,
    chance: (s, sh) => (sh && sh.staff.some((x) => x.morale < 40 || x.trait === 'Sinirli') ? 0.0012 : 0),
    prepare: (s, sh) => {
      const st = sh!.staff.find((x) => x.morale < 40 || x.trait === 'Sinirli');
      return st ? { staffId: st.id, name: st.name } : null;
    },
    build: (s, c, sh) => ({
      title: 'Video viral oldu (kötü anlamda)',
      icon: '📹',
      text: `Bir müşteri, ${ek(c.name, 'in')} kendisine bağırdığı anı kaydedip paylaştı. Video yayılıyor: “${ek(sh!.name, 'e')} gitmeyin!”`,
      choices: [C('🚪 Çalışanı işten çıkar, özür dile'), C('🎥 Özür videosu çek, çalışanı uyar', 'Samimi özür işe yarayabilir.', 'good'), C('🛡️ Çalışanının arkasında dur', 'Belki müşteri haksızdı?', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        sh!.staff = sh!.staff.filter((x) => x.id !== c.staffId);
        rep(sh!, -2);
        return ['Kamuoyu tepkisi yatıştı ama diğer çalışanlar tedirgin.', 'neutral'];
      }
      if (i === 1) {
        rep(sh!, -4);
        aw(sh!, 4);
        return ['Özür videon beğeni topladı; “esnaflık böyle olur” yorumları geldi.', 'neutral'];
      }
      const st = staffOf(sh, c.staffId);
      if (st) st.morale = clamp(st.morale + 15, 0, 100);
      if (chance(0.3)) {
        aw(sh!, 8);
        return ['Videonun tamamı çıktı: müşteri önce hakaret etmiş! Kamuoyu senden yana döndü.', 'good'];
      }
      rep(sh!, -10);
      return ['Tepki büyüdü. Yorumlar bir yıldızlarla doldu.', 'bad'];
    },
  },
  {
    id: 'akraba_is',
    scope: 'global',
    cooldown: 240,
    chance: () => 0.0006,
    prepare: (s) => (s.shops.length ? { shopId: pick(s.shops).id, who: pick(['Teyzenin oğlu', 'Kayınbiraderin', 'Amcanın kızı', 'Eniştenin yeğeni']) } : null),
    build: (s, c) => ({
      title: 'Akraba torpili',
      icon: '👨‍👩‍👦',
      text: `${c.who} işsizmiş. Annen aradı: "Bizim çocuğa bir iş ver, el kadar dükkanda ne olacak?" Çocuk iş hayatından pek hoşlanmıyor gibi…`,
      choices: [C('🤝 İşe al', 'Ailede huzur. Ama kovması zor olur.', 'neutral'), C('🙅 Kibarca reddet', 'Bayramda laf işitirsin.', 'neutral'), C('📞 Başka bir esnafa torpil yap', 'Arada kalmazsın ama borçlu olursun.', 'neutral')],
    }),
    resolve: (s, c, i) => {
      const sh = s.shops.find((x) => x.id === c.shopId) ?? s.shops[0];
      if (i === 0 && sh) {
        const st = makeStaff(s, 'personel', sh.cityId, 1.4, { honesty: randInt(30, 90), trait: 'Akraba', wage: Math.round(s.econ.minWage * 1.15) });
        sh.staff.push(st);
        stress(s, -3);
        return [`${st.name} ${ek(sh.name, 'de')} işe başladı. Annen çok mutlu.`, 'neutral'];
      }
      if (i === 1) {
        stress(s, 6);
        return ['Ailede soğuk rüzgarlar esiyor…', 'neutral'];
      }
      if (s.shops[0]) relAll(s.shops[0], -3);
      return ['Komşu esnaf çocuğu aldı. Sana bir iyilik borcun var.', 'neutral'];
    },
  },
  {
    id: 'cirak_basvuru',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh) => (sh && sh.staff.length < [4, 8, 16][sh.tier] ? 0.0009 : 0),
    prepare: (s, sh) => (sh!.neighbors.length ? { neighbor: pick(sh!.neighbors).name } : null),
    build: (s, c) => ({
      title: 'Çıraklık isteği',
      icon: '🧒',
      text: `${ek(c.neighbor, 'in')} oğlu yaz tatilinde/okul sonrası çalışmak istiyor. "Elinin altında yetişsin, meslek öğrensin" diyor.`,
      choices: [C('📝 Sigortalı çırak olarak al', 'Yasal ve güvenli.', 'good'), C('🤫 Sigortasız harçlıkla al', 'Ucuz. Denetimde ceza.', 'risky'), C('🙅 Şu an ihtiyacım yok', 'Komşu biraz bozulur.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        const n = sh!.neighbors.find((x) => x.name === c.neighbor);
        if (n) n.relation = clamp(n.relation - 6, 0, 100);
        return ['Komşu anlayışla karşıladı ama biraz kırıldı.', 'neutral'];
      }
      const st = makeStaff(s, 'cirak', sh!.cityId, 1.5, { student: true, insured: i === 0, honesty: randInt(60, 95), morale: 80 });
      sh!.staff.push(st);
      const n = sh!.neighbors.find((x) => x.name === c.neighbor);
      if (n) n.relation = clamp(n.relation + 12, 0, 100);
      return [`${st.name} çırak olarak başladı. Komşun sana minnettar.`, 'good'];
    },
  },
  {
    id: 'usta_transfer',
    scope: 'shop',
    cooldown: 200,
    chance: () => 0.0006,
    prepare: (s, sh) => {
      const st = makeStaff(s, 'usta', sh!.cityId, 4.8);
      st.skill = 5;
      st.wage = Math.round(st.wage * 1.35);
      return { st };
    },
    build: (s, c, sh) => ({
      title: 'Ünlü usta kapıda',
      icon: '⭐',
      text: `Şehrin bilinen ustalarından ${c.st.name} (${c.st.expYears} yıl tecrübe), eski işyeri kapanınca seninle çalışmak istiyor. Aylık ${fmtTL(c.st.wage)} istiyor.`,
      choices: [
        C('🤝 Hemen işe al', 'Kalite ve itibar zıplar.', 'good', sh!.staff.length >= [4, 8, 16][sh!.tier]),
        C('📝 Üç ay deneme, biraz daha düşük maaş öner', 'Ucuza gelir ya da kırılıp gider.', 'risky', sh!.staff.length >= [4, 8, 16][sh!.tier]),
        C('🙏 Teşekkür et, şimdilik değil'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        sh!.staff.push({ ...c.st, hiredDay: s.day });
        aw(sh!, 4);
        return [`${c.st.name} ekibine katıldı. Müdavimleri de peşinden geliyor!`, 'good'];
      }
      if (i === 1) {
        if (chance(0.5)) {
          sh!.staff.push({ ...c.st, wage: Math.round(c.st.wage * 0.85), morale: 60, hiredDay: s.day });
          aw(sh!, 3);
          return [`${c.st.name} biraz düşündü: "Kendimi gösteririm." Daha düşük maaşla başladı, ama gözü üstünde.`, 'good'];
        }
        return [`${c.st.name} kırıldı: "Ben deneme yaşını geçtim." Ertesi hafta rakiplerden birinde başladı.`, 'bad'];
      }
      return ['Usta rakiplerden birine geçti.', 'neutral'];
    },
  },
  {
    id: 'ise_gelmedi',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 60,
    chance: (s, sh) => (sh && sh.staff.length ? 0.0012 : 0),
    prepare: (s, sh) => {
      const st = pick(sh!.staff);
      st.sickUntil = s.day + 1;
      return { staffId: st.id, name: st.name, reason: pick(['dün geceki maçın kutlamasından', 'kayınvalidesinin taşınmasından', 'sabah alarm çalmadığından', 'otobüs kaçtığından']) };
    },
    build: (s, c) => ({
      title: 'Haber vermeden gelmedi',
      icon: '⏰',
      text: `${c.name} bugün işe gelmedi. Öğleden sonra ${c.reason} bahsederek mesaj attı.`,
      choices: [C('🗣️ Uyar, bir daha olmasın'), C('💸 Yevmiyesini kes', 'Moral düşer.', 'neutral'), C('🚪 İşten çıkar', 'Örnek olsun.', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      const st = staffOf(sh, c.staffId);
      if (!st) return ['…'];
      if (i === 0) return [`${st.name} mahcup oldu, söz verdi.`, 'neutral'];
      if (i === 1) {
        st.morale = clamp(st.morale - 10, 0, 100);
        earn(s, st.wage / 30, 'income');
        return ['Kesinti yapıldı. Surat bir karış.', 'neutral'];
      }
      spend(s, severance(s, st), 'wages');
      sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
      for (const o of sh!.staff) o.morale = clamp(o.morale - 6, 0, 100);
      return [`${st.name} kovuldu. Diğerleri tedirgin.`, 'neutral'];
    },
  },
  {
    id: 'calisan_dugun',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && sh.staff.length ? 0.0007 : 0),
    prepare: (s, sh) => {
      const st = pick(sh!.staff);
      return { staffId: st.id, name: st.name, what: pick(['düğünü', 'bebeği oldu', 'nişanı']) };
    },
    build: (s, c) => ({
      title: 'Mutlu haber',
      icon: '🎊',
      text: `${ek(c.name, 'in')} ${c.what === 'bebeği oldu' ? 'bebeği oldu' : c.what + ' var'}! Seni de davet etti.`,
      choices: [C(`💍 Git, altın tak (${fmtTL(P(s, 8000))})`, 'Sadakat kazanırsın.', 'good'), C('💐 Çiçek gönder', '', 'neutral'), C('🙄 Dükkan açık, gidemem')],
    }),
    resolve: (s, c, i, sh) => {
      const st = staffOf(sh, c.staffId);
      if (!st) return ['…'];
      if (i === 0) {
        spend(s, P(s, 8000), 'other');
        st.morale = clamp(st.morale + 25, 0, 100);
        st.honesty = clamp(st.honesty + 5, 0, 100);
        return [`${st.name} gözleri dolu dolu teşekkür etti. “Sen patron değil, ${s.owner.gender === 'kadin' ? 'ablasın' : 'ağabeysin'}.”`, 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 1000), 'other');
        st.morale = clamp(st.morale + 6, 0, 100);
        return ['Çiçek ulaştı, teşekkür mesajı geldi.', 'neutral'];
      }
      st.morale = clamp(st.morale - 12, 0, 100);
      return [`${st.name} kırıldı.`, 'bad'];
    },
  },

  // ------------------ EKİPMAN & BİNA ------------------
  {
    id: 'ariza',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 12,
    chance: (s, sh) => (sh && !sh.equipment.broken ? Math.pow((100 - sh.equipment.condition) / 100, 2) * 0.045 + 0.0012 : 0),
    prepare: (s, sh) => {
      const line = getLine(sh!.lineId);
      const main = chance(0.6);
      const item = main ? line.equipment : pick(['Klima', 'Kepenk motoru', 'Su tesisatı', 'Elektrik panosu', 'Kasa & POS cihazı', 'Lavabo gideri', 'Aydınlatma', 'Tabela ışıkları']);
      const cost = main ? Math.round(P(s, line.tiers[sh!.tier].cost * randRange(0.05, 0.12))) : Math.round(P(s, randInt(4, 20) * 1000) * (1 + sh!.tier * 0.5));
      return { item, main, cost };
    },
    build: (s, c, sh) => ({
      title: `${c.item} bozuldu!`,
      icon: '🔧',
      text: `${ek(sh!.name, 'de')} ${c.item.toLowerCase()} arızalandı. ${c.main ? 'Bu olmadan dükkan yarım kapasiteyle çalışır, bozulabilir ürünler risk altında.' : 'Müşteriler fark ediyor.'} Usta ${fmtTL(c.cost)} istiyor.`,
      choices: [
        C(`🔧 Ustayı çağır (${fmtTL(c.cost)})`, 'Hemen çözülür.', 'neutral'),
        ...(c.main && sh!.equipment.level < 2 ? [C(`🆕 Yenisini al (${fmtTL(c.cost * 3.5)})`, 'Daha dayanıklı model. Uzun vadede kâr.', 'good', s.cash < c.cost * 3.5)] : []),
        C('🪛 Kendin tamir etmeye çalış', 'YouTube videosu var… %45 şans.', 'risky'),
        C('⏳ Bekle, idare et', c.main ? 'Bir hafta arızalı çalışırsın.' : 'İtibar biraz düşer.', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const hasNew = c.main && sh!.equipment.level < 2;
      const idx = !hasNew && i >= 1 ? i + 1 : i;
      if (idx === 0) {
        spend(s, c.cost, 'repairs');
        if (c.main) sh!.equipment.condition = Math.min(100, sh!.equipment.condition + 45);
        return ['Usta işini yaptı, her şey yolunda.', 'neutral'];
      }
      if (idx === 1) {
        spend(s, c.cost * 3.5, 'investment');
        sh!.invested += c.cost * 3;
        sh!.equipment.level += 1;
        sh!.equipment.condition = 100;
        return ['Yeni ve güçlü bir model geldi. Bir süre arıza yüzü görmezsin.', 'good'];
      }
      if (idx === 2) {
        if (chance(0.45)) {
          stress(s, 2);
          if (c.main) sh!.equipment.condition = Math.min(100, sh!.equipment.condition + 25);
          return ['İki saat uğraştın ama çalıştı! Kendinle gurur duydun.', 'good'];
        }
        spend(s, c.cost * 1.3, 'repairs');
        stress(s, 5);
        return ['Daha da beter ettin. Usta geldi, ekstra işçilik yazdı.', 'bad'];
      }
      if (c.main) {
        sh!.equipment.broken = true;
        sh!.equipment.brokenUntil = s.day + randInt(6, 10);
        return ['Arızalı ekipmanla idare ediyorsun. Kapasite düştü, ürünler daha hızlı bozuluyor.', 'bad'];
      }
      rep(sh!, -3);
      sh!.decor.condition = Math.max(0, sh!.decor.condition - 10);
      return ['Bozuk haliyle duruyor. Müşteriler söyleniyor.', 'bad'];
    },
  },
  {
    id: 'su_baskini',
    scope: 'shop',
    cooldown: 60,
    chance: (s, sh) => {
      if (!sh) return 0;
      const w = s.econ.weather[sh.cityId];
      const f = getNb(sh.nbId).flood;
      if (!f) return 0;
      if (w === 'saganak') return 0.03 * f;
      if (w === 'yagmur') return 0.002 * f;
      return 0;
    },
    prepare: (s, sh) => {
      const goods = lossGoods(sh!, randRange(0.15, 0.45));
      s.month.waste += goods;
      const dmg = Math.round(P(s, randInt(15, 50) * 1000) * (1 + sh!.tier * 0.7));
      sh!.flooded = 10;
      sh!.decor.condition = Math.max(0, sh!.decor.condition - 30);
      return { goods: Math.round(goods), dmg };
    },
    build: (s, c, sh) => ({
      title: 'Su bastı!',
      icon: '🌊',
      text: `Gece yağan sağanakta rögarlar taştı, ${ek(sh!.name, 'i')} diz boyu su bastı.${c.goods >= 1 ? ` ${fmtTL(c.goods)} değerinde ${lt(sh!.lineId).goods} çöpe gitti.` : ''} Zemin, dolaplar ve elektrik hasarı ${fmtTL(c.dmg)}.`,
      choices: [
        C(`🚒 Tahliye ekibi + nem alma (${fmtTL(P(s, 15000))})`, '1 gün kapalı.', 'neutral'),
        C('🧹 Komşulardan yardım iste, kendin boşalt', neighborAvg(sh!) >= 55 ? 'Komşuların seni sever, koşarlar.' : 'Komşularla aran pek iyi değil…', 'neutral'),
        C('📝 Belediyeye tazminat dilekçesi ver', 'Uzun sürer, belki ödenir.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      spend(s, c.dmg, 'repairs');
      const cov = insurePayout(s, sh, c.dmg + c.goods);
      const tail = cov ? ` Sigorta ${fmtTL(cov)} ödeyecek.` : ' Keşke işyeri sigortası olsaydı…';
      if (i === 0) {
        spend(s, P(s, 15000), 'repairs');
        closeFor(s, sh!, 1, 'Su baskını temizliği');
        return [`Ekip suyu çekti, makineler çalışıyor. Yarın açıksın.${tail}`, 'neutral'];
      }
      if (i === 1) {
        if (neighborAvg(sh!) >= 55) {
          closeFor(s, sh!, 2, 'Su baskını temizliği');
          relAll(sh!, 4);
          return [`Bütün esnaf kova ve süpürgeyle geldi. Dayanışma güzel şey.${tail}`, 'good'];
        }
        closeFor(s, sh!, 4, 'Su baskını temizliği');
        stress(s, 8);
        return [`Kimse gelmedi. Tek başına sabaha kadar su boşalttın.${tail}`, 'bad'];
      }
      closeFor(s, sh!, 3, 'Su baskını temizliği');
      if (chance(0.25)) s.scheduled.push({ day: s.day + randInt(30, 90), defId: 'tazminat_geldi', shopId: sh!.id, ctx: { amount: Math.round(c.dmg * 0.5) } });
      return [`Dilekçe verildi. Altyapı belediyenin sorumluluğunda… bakalım.${tail}`, 'neutral'];
    },
  },
  {
    id: 'tazminat_geldi',
    scope: 'shop',
    silent: true,
    build: () => ({ title: '', text: '', icon: '', choices: OK }),
    resolve: (s, c) => {
      earn(s, c.amount, 'income');
      return [`📬 Belediye su baskını tazminatını ödedi: ${fmtTL(c.amount)}.`, 'good'];
    },
  },
  {
    id: 'sigorta_odeme',
    scope: 'shop',
    silent: true,
    build: () => ({ title: '', text: '', icon: '', choices: OK }),
    resolve: (s, c) => {
      earn(s, c.amount, 'income');
      return [`🛡️ Sigorta şirketi hasar bedelini ödedi: ${fmtTL(c.amount)}.`, 'good'];
    },
  },
  {
    id: 'boru_patladi',
    scope: 'shop',
    cooldown: 150,
    chance: () => 0.0005,
    prepare: (s, sh) => ({ dmg: Math.round(P(s, randInt(8, 25) * 1000) * (1 + sh!.tier * 0.5)) }),
    build: (s, c, sh) => ({
      title: 'Üst kattan su geliyor',
      icon: '💧',
      text: `Üst kattaki dairenin borusu patlamış; ${ek(sh!.name, 'in')} tavanından su damlıyor. Hasar ${fmtTL(c.dmg)}.`,
      choices: [C('🤝 Üst kat komşusuyla masrafı paylaş', 'Anlaşabilirsiniz… ya da kavga.', 'neutral'), C('💸 Kendin öde, uğraşma'), C('⚖️ Avukata ver, tamamını al', 'Uzun sürer.', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        if (chance(0.7)) {
          spend(s, c.dmg / 2, 'repairs');
          return ['Daire sahibi mahcup oldu, yarısını o ödedi.', 'good'];
        }
        spend(s, c.dmg, 'repairs');
        stress(s, 5);
        return ['"Benim suçum değil" deyip kapıyı kapattı. Hepsi sana kaldı.', 'bad'];
      }
      spend(s, c.dmg, 'repairs');
      if (i === 1) return ['Tamir edildi, iş yürüsün.', 'neutral'];
      spend(s, P(s, 8000), 'fines');
      if (chance(0.6)) s.scheduled.push({ day: s.day + randInt(60, 150), defId: 'tazminat_geldi', shopId: sh!.id, ctx: { amount: c.dmg } });
      return ['Dava açıldı. Avukat “kazanırız” diyor.', 'neutral'];
    },
  },
  {
    id: 'elektrik_kesintisi',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 30,
    chance: (s, sh) => (sh ? (s.econ.weather[sh.cityId] === 'firtina' || s.econ.weather[sh.cityId] === 'kar' ? 0.02 : 0.0012) : 0),
    build: (s, c, sh) =>
      sh!.addons.includes('jenerator')
        ? { title: 'Elektrikler kesildi', icon: '🔌', text: `Mahallede saatlerce elektrik yok. ${ek(sh!.name, 'in')} jeneratörü devreye girdi. Bütün sokakta tek ışık yanan dükkan sensin!`, choices: OK }
        : {
            title: 'Elektrikler kesildi',
            icon: '🔌',
            text: `Arıza nedeniyle ${ek(sh!.name, 'de')} 10 saattir elektrik yok. Soğutucular durdu, kasa çalışmıyor.`,
            choices: [C(`🔌 Jeneratör kirala (${fmtTL(P(s, 6000))})`, 'Kayıp olmaz.', 'neutral'), C(`🧊 Kuru buz al (${fmtTL(P(s, 2500))})`, 'Yarısı kurtulur.', 'neutral'), C('🕯️ Bekle', 'Bozulabilir ürünler gider.', 'bad')],
          },
    resolve: (s, c, i, sh) => {
      if (sh!.addons.includes('jenerator')) {
        aw(sh!, 3);
        return ['Komşular bile telefonlarını şarj etmeye geldi.', 'good'];
      }
      if (i === 0) {
        spend(s, P(s, 6000), 'repairs');
        return ['Jeneratörle akşamı çıkardın.', 'neutral'];
      }
      const frac = i === 1 ? 0.15 : 0.35;
      if (i === 1) spend(s, P(s, 2500), 'other');
      const v = lossGoods(sh!, frac, (p) => p >= 0.02);
      s.month.waste += v;
      return [`Bozulabilir ürünlerden ${fmtTL(v)} çöpe gitti.`, 'bad'];
    },
  },
  {
    id: 'yangin',
    scope: 'shop',
    cooldown: 365,
    chance: (s, sh) => (sh ? 0.00012 * (['doner', 'lokanta', 'firin'].includes(sh.lineId) ? 3 : 1) * (sh.addons.includes('eksoz') ? 0.5 : 1) * (1 + (100 - sh.equipment.condition) / 100) : 0),
    prepare: (s, sh) => {
      const tup = (sh!.compliance.yangin ?? sh!.openedDay + 365) > s.day ? 0.6 : 1;
      const dmg = Math.round(P(s, getLine(sh!.lineId).tiers[sh!.tier].cost * randRange(0.2, 0.45)) * tup);
      const goods = lossGoods(sh!, 0.5);
      s.month.waste += goods;
      sh!.decor.condition = 20;
      sh!.equipment.condition = 30;
      return { dmg, goods: Math.round(goods), days: randInt(8, 18) };
    },
    build: (s, c, sh) => ({
      title: 'Yangın!',
      icon: '🔥',
      text: `${ek(sh!.name, 'de')} elektrik kontağından yangın çıktı! İtfaiye çabuk geldi, can kaybı yok. Ama hasar büyük: ${fmtTL(c.dmg)}${c.goods >= 1 ? ` + ${fmtTL(c.goods)} ${lt(sh!.lineId).goods}` : ''}. Dükkan ${c.days} gün kapalı kalacak.`,
      choices: [C('🛠️ Hemen onarıma başla'), C('🎨 Fırsat bu, onarımla birlikte modernleştir', 'Biraz daha masraf, daha iyi dükkan.', 'good', s.cash < c.dmg * 1.5)],
    }),
    resolve: (s, c, i, sh) => {
      const cov = insurePayout(s, sh, c.dmg + c.goods);
      spend(s, i === 0 ? c.dmg : c.dmg * 1.5, 'repairs');
      closeFor(s, sh!, c.days, 'Yangın onarımı');
      if (i === 1) {
        sh!.decor.condition = 100;
        sh!.equipment.condition = 100;
        if (sh!.equipment.level < 2) sh!.equipment.level += 1;
      } else {
        sh!.decor.condition = 85;
        sh!.equipment.condition = 85;
      }
      stress(s, 15);
      return [cov ? `Sigorta ${fmtTL(cov)} karşılayacak. Allah'tan sigortan varmış.` : 'Sigortan yoktu. Bütün yük sırtında.', cov ? 'neutral' : 'bad'];
    },
  },
  {
    id: 'kentsel_donusum',
    scope: 'shop',
    prepare: (s, sh) => {
      const city = getCity(sh!.cityId);
      const nb = getNb(sh!.nbId);
      const alts = shuffle(city.neighborhoods.filter((n) => n.id !== nb.id)).sort((a, b) => Math.abs(a.pp - nb.pp) - Math.abs(b.pp - nb.pp)).slice(0, 2);
      const line = getLine(sh!.lineId);
      const moveCost = (nid: string) => Math.round(P(s, line.tiers[sh!.tier].cost * 0.35) + getNb(nid).rent * s.econ.priceIndex * 2);
      return { alts: alts.map((a) => ({ id: a.id, name: a.name, cost: moveCost(a.id) })), same: moveCost(nb.id), comp: Math.round(sh!.rent * 5) };
    },
    build: (s, c, sh) => ({
      title: 'Kentsel dönüşüm kararı',
      icon: '🏚️',
      text: `${ek(sh!.name, 'in')} bulunduğu bina riskli yapı ilan edildi ve yıkılacak! 30 gün içinde boşaltman gerekiyor. Ne yapacaksın?`,
      choices: [
        C(`📍 Aynı semtte yeni dükkan bul (${fmtTL(c.same)})`, 'Müşterini kısmen korursun.', 'neutral', s.cash < c.same),
        ...c.alts.map((a: any) => C(`🚚 ${ek(a.name, 'e')} taşın (${fmtTL(a.cost)})`, getNb(a.id).note, 'neutral', s.cash < a.cost)),
        C(`🔒 Dükkanı kapat, tahliye bedelini al (${fmtTL(c.comp)})`, s.shops.length === 1 ? 'Tek dükkanın bu: kapanırsa yeni bir yer açana kadar gelirin olmaz.' : 'Bir dönem kapanır.', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const n = c.alts.length;
      if (i === 0) {
        relocateShop(s, sh!.id, sh!.nbId);
        return ['Aynı semtte iki sokak ötede yeni bir yer buldun. Komşular yeni adresi duyuracak.', 'neutral'];
      }
      if (i <= n) {
        const r = relocateShop(s, sh!.id, c.alts[i - 1].id);
        return [r.ok ? `Yeni semtte yeni bir sayfa: ${c.alts[i - 1].name}.` : r.msg, 'neutral'];
      }
      earn(s, c.comp, 'income');
      closeShop(s, sh!.id, 'Kentsel dönüşümle kapandı');
      return ['Kepengi son kez indirdin. Bina yıkılırken izlemek zor oldu.', 'bad'];
    },
  },
  {
    id: 'kira_artisi',
    scope: 'shop',
    cooldown: 60,
    prepare: (s, sh, ctx) => {
      const infl = clamp(ctx.infl ?? 0.12, 0.02, 0.6);
      return { infl, newRent: Math.round(sh!.rent * (1 + infl)), old: sh!.rent };
    },
    build: (s, c, sh) => ({
      title: 'Kira artışı',
      icon: '🏠',
      text: `${ek(sh!.name, 'in')} ev sahibi aradı: "Biliyorsun, her şeye zam geldi. Kirayı TÜFE kadar, %${Math.round(c.infl * 100)} artırıyorum." Kira ${fmtTL(c.old)} yerine ${fmtTL(c.newRent)} olacak.`,
      choices: [
        C('Tamam, kabul', 'Ev sahibiyle aran iyi kalır.', 'neutral'),
        C('Biraz pazarlık et', 'Belki biraz iner, belki ev sahibi bozulur.', 'risky'),
        C('Kabul et, karşılığında tadilat iste', 'Kira aynı artar; boya, tesisat ev sahibinden.', 'neutral'),
        C('"Taşınmayı düşünüyorum" de', 'Blöf: tutarsa zam küçülür, tutmazsa ev sahibi kırılır.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const sh2 = sh!;
      if (i === 2) {
        sh2.rent = c.newRent;
        if (chance(0.55 + sh2.landlordMood / 400)) {
          sh2.decor.condition = clamp(sh2.decor.condition + 22, 0, 100);
          sh2.landlordMood = clamp(sh2.landlordMood - 1, 0, 100);
          return [`Ev sahibi "hakkın" dedi; ustaları gönderdi, dükkan boyandı, tesisat yenilendi. Yeni kira ${fmtTL(c.newRent)}.`, 'good'];
        }
        sh2.landlordMood = clamp(sh2.landlordMood - 4, 0, 100);
        return [`"Tadilat kiracının işi" dedi, yüz vermedi. Yeni kira ${fmtTL(c.newRent)}.`, 'neutral'];
      }
      if (i === 3) {
        if (chance(0.3 + sh2.landlordMood / 400)) {
          const r = Math.round(sh2.rent * (1 + c.infl * 0.3));
          sh2.rent = r;
          sh2.landlordMood = clamp(sh2.landlordMood - 5, 0, 100);
          return [`Ev sahibi dükkanın boş kalmasından korktu: "Gitme, biraz az artıralım." Yeni kira ${fmtTL(r)}.`, 'good'];
        }
        sh2.rent = c.newRent;
        sh2.landlordMood = clamp(sh2.landlordMood - 14, 0, 100);
        stress(s, 3);
        return [`"Gidersen git, kapıda bekleyen var" dedi. Blöf tutmadı: yeni kira ${fmtTL(c.newRent)}, ev sahibi de sana küs.`, 'bad'];
      }
      if (i === 0) {
        sh2.rent = c.newRent;
        sh2.landlordMood = clamp(sh2.landlordMood + 3, 0, 100);
        return [`Yeni kira ${fmtTL(c.newRent)}. Ev sahibi teşekkür etti.`, 'neutral'];
      }
      if (chance(0.45 + sh2.landlordMood / 300)) {
        const r = Math.round(sh2.rent * (1 + c.infl * 0.6));
        sh2.rent = r;
        sh2.landlordMood = clamp(sh2.landlordMood - 3, 0, 100);
        return [`Çay içip konuştunuz, biraz indi: yeni kira ${fmtTL(r)}.`, 'good'];
      }
      sh2.rent = c.newRent;
      sh2.landlordMood = clamp(sh2.landlordMood - 8, 0, 100);
      return [`"Benim de masrafım var" dedi, inmedi. Yeni kira ${fmtTL(c.newRent)}, ev sahibi de biraz bozuldu.`, 'bad'];
    },
  },
  {
    id: 'ev_sahibi_zam',
    scope: 'shop',
    prepare: (s, sh, ctx) => ({ infl: ctx.infl ?? 0.3, demand: (ctx.infl ?? 0.3) + randRange(0.05, 0.22) }),
    build: (s, c, sh) => ({
      title: 'Ev sahibi kapıda',
      icon: '🏠',
      text: `${ek(sh!.name, 'in')} ev sahibi kontrat yenilemesine geldi: "Etraftaki kiralara bak, ben %${Math.round(c.demand * 100)} zam istiyorum. Yeni kira ${fmtTL(sh!.rent * (1 + c.demand))}." (Son kira artışından bu yana TÜFE %${Math.round(c.infl * 100)})`,
      choices: [
        C('✅ Kabul et', 'Ev sahibiyle aran iyi kalır.', 'neutral'),
        C('🤝 Pazarlık yap', 'Çay koy, gönlünü al.', 'neutral'),
        C(`⚖️ Kira tespit davası aç (${fmtTL(P(s, 20000))})`, 'Muhtemelen TÜFE kadar artar ama ev sahibi düşman olur.', 'risky'),
        C('🚪 “Çıkarım o zaman!” de', 'Blöf: geri adım atabilir… ya da “güle güle” der.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const sh2 = sh!;
      if (i === 0) {
        sh2.rent = Math.round(sh2.rent * (1 + c.demand));
        sh2.landlordMood = clamp(sh2.landlordMood + 10, 0, 100);
        return ['Yeni kontrat imzalandı. Ev sahibi memnun.', 'neutral'];
      }
      if (i === 1) {
        if (chance(0.45 + sh2.landlordMood / 250)) {
          sh2.rent = Math.round(sh2.rent * (1 + c.infl + 0.05));
          return ['İki çay, bir sohbet… TÜFE’nin biraz üstünde anlaştınız.', 'good'];
        }
        sh2.rent = Math.round(sh2.rent * (1 + c.demand));
        sh2.landlordMood = clamp(sh2.landlordMood - 10, 0, 100);
        return ['“Benim de masrafım var” deyip inmedi. İstediğini ödüyorsun.', 'bad'];
      }
      if (i === 2) {
        spend(s, P(s, 20000), 'fines');
        sh2.landlordMood = clamp(sh2.landlordMood - 40, 0, 100);
        if (chance(0.65)) {
          sh2.rent = Math.round(sh2.rent * (1 + c.infl));
          if (chance(0.5)) s.scheduled.push({ day: s.day + randInt(200, 400), defId: 'ev_sahibi_tahliye', shopId: sh2.id, ctx: {} });
          return ['Mahkeme TÜFE oranında artışa hükmetti. Ev sahibi artık selam vermiyor.', 'neutral'];
        }
        sh2.rent = Math.round(sh2.rent * (1 + c.demand));
        return ['Bilirkişi emsal kiraları gösterdi. Davayı kaybettin.', 'bad'];
      }
      if (chance(0.4)) {
        sh2.rent = Math.round(sh2.rent * (1 + c.infl));
        return ['Ev sahibi boş kalma korkusuyla geri adım attı: TÜFE kadar.', 'good'];
      }
      sh2.rent = Math.round(sh2.rent * (1 + c.demand));
      sh2.relocateDeadline = s.day + 45;
      return ['“Güle güle” dedi! 45 gün içinde yeni yer bulmazsan dükkan kapanacak. (Dükkan > Taşın)', 'bad'];
    },
  },
  {
    id: 'ev_sahibi_tahliye',
    scope: 'shop',
    chance: (s, sh) => (sh && sh.landlordMood < 25 ? 0.0008 : 0),
    cooldown: 365,
    build: (s, c, sh) => ({
      title: 'Tahliye ihtarnamesi',
      icon: '📜',
      text: `${ek(sh!.name, 'in')} ev sahibi noterden ihtarname çekti: "Dükkanı oğluma açacağım, 60 gün içinde boşaltın."`,
      choices: [C(`💰 Tahliye tazminatı iste (${fmtTL(sh!.rent * 4)})`, 'Anlaşarak çıkış.', 'neutral'), C('⚖️ Mahkemede diren', 'Kazanırsan kalırsın. Kaybedersen masraf.', 'risky'), C('🤝 Ek kira teklif et (+%30)', 'Belki gönlü olur.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        if (chance(0.6)) {
          earn(s, sh!.rent * 4, 'income');
          sh!.relocateDeadline = s.day + 60;
          return ['Tazminatı aldın; 60 gün içinde taşınmalısın.', 'neutral'];
        }
        sh!.relocateDeadline = s.day + 60;
        return ['Tazminat vermedi. 60 gün içinde taşınmalısın.', 'bad'];
      }
      if (i === 1) {
        spend(s, P(s, 30000), 'fines');
        if (chance(0.5)) return ['Mahkeme senin lehine karar verdi. Kira sözleşmen devam ediyor.', 'good'];
        sh!.relocateDeadline = s.day + 30;
        return ['Davayı kaybettin. 30 gün içinde boşaltmalısın!', 'bad'];
      }
      if (chance(0.45)) {
        sh!.rent = Math.round(sh!.rent * 1.3);
        sh!.landlordMood = 55;
        return ['Ek kira gönlünü yaptı. Kalıyorsun.', 'neutral'];
      }
      sh!.relocateDeadline = s.day + 60;
      return ['"Para meselesi değil" dedi. 60 gün içinde taşınmalısın.', 'bad'];
    },
  },
  {
    id: 'tabela_firtina',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && s.econ.weather[sh.cityId] === 'firtina' ? 0.06 : 0),
    prepare: (s, sh) => ({ cost: Math.round(P(s, randInt(6, 18) * 1000) * (1 + sh!.tier * 0.5)) }),
    build: (s, c, sh) => ({
      title: 'Fırtına tabelayı uçurdu',
      icon: '🌪️',
      text: `Gece esen lodos ${ek(sh!.name, 'in')} tabelasını söktü. Yerde paramparça. Yenisi ${fmtTL(c.cost)}.`,
      choices: [C('🔨 Hemen yenisini astır'), C('⏳ Birkaç hafta bekle', 'Tabelasız dükkanı kimse bulamaz.', 'bad'), C(`🪧 Parçaları topla, geçici bez afiş as (${fmtTL(Math.round(c.cost * 0.35))})`, 'Ucuz, idare eder; tabela sonra.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, Math.round(c.cost * 0.35), 'repairs');
        aw(sh!, -2);
        sh!.decor.condition = clamp(sh!.decor.condition - 4, 0, 100);
        return ['Bez afiş biraz derme çatma duruyor ama dükkanın adı okunuyor. Müşteriler "fırtınada mı gitti?" diye sorup geçmiş olsun diyor.', 'neutral'];
      }
      const cov = insurePayout(s, sh, c.cost);
      if (i === 0) {
        spend(s, c.cost, 'repairs');
        return [cov ? `Yeni tabela asıldı. Sigorta ${fmtTL(cov)} ödeyecek.` : 'Yeni tabela asıldı.', 'neutral'];
      }
      aw(sh!, -10);
      return ['Tabelasız geçen haftalar bilinirliğine mal oldu.', 'bad'];
    },
  },
  {
    id: 'belediye_yol',
    scope: 'shop',
    cooldown: 300,
    chance: () => 0.0005,
    prepare: (s, sh) => {
      const days = randInt(20, 45);
      sh!.trafficMod = 0.6;
      sh!.trafficModUntil = s.day + days;
      return { days };
    },
    build: (s, c, sh) => ({
      title: 'Kazı başladı',
      icon: '🚧',
      text: `Belediye ${ek(sh!.name, 'in')} önündeki yolu altyapı çalışması için kazdı. ${c.days} gün sürecekmiş. Müşteriler dükkana ulaşamıyor.`,
      choices: [C('📝 Belediyeye dilekçe ver', 'Belki hızlandırırlar.', 'neutral'), C(`🪧 Yönlendirme tabelası + kampanya (${fmtTL(P(s, 8000))})`, 'Kaybı azaltır.', 'good'), C('😮‍💨 Bekle')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0 && chance(0.35)) {
        sh!.trafficModUntil = s.day + Math.round(c.days / 2);
        return ['Muhtar da destek verdi. Çalışma hızlandırıldı.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 8000), 'marketing');
        sh!.trafficMod = 0.8;
        return ['Tahta köprü ve “Dükkanımız AÇIK” tabelası işe yaradı.', 'neutral'];
      }
      return [i === 0 ? 'Dilekçe sıraya girdi, cevap yok.' : 'Toz toprak içinde bekliyorsun.', 'neutral'];
    },
  },
  {
    id: 'zabita_kaldirim',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 90,
    chance: (s, sh) => (sh && (sh.addons.includes('oturma') || ['manav', 'kuruyemis', 'cicekci'].includes(sh.lineId)) ? 0.0013 : 0),
    prepare: (s) => ({ fine: P(s, 9000) }),
    build: (s, c, sh) => ({
      title: 'Zabıta: Kaldırım işgali',
      icon: '👮',
      text: `Zabıta ekipleri ${ek(sh!.name, 'in')} kaldırıma taşan ${sh!.addons.includes('oturma') ? 'masa sandalyelerine' : 'tezgahlarına'} ceza yazmak istiyor: ${fmtTL(c.fine)}.`,
      choices: [C('💳 Öde, içeri topla'), C('😊 Tatlı dille konuş', '%55 sadece uyarı.', 'risky'), C('🤝 Komşu esnafla birlikte itiraz et', neighborAvg(sh!) >= 60 ? 'Komşuların arkanda.' : 'Komşular pek istekli değil.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, c.fine, 'fines');
        return ['Ceza ödendi.', 'neutral'];
      }
      if (i === 1) {
        if (chance(0.55)) return ['Memurla çay içtin. Sözlü uyarıyla geçti.', 'good'];
        spend(s, c.fine * 1.5, 'fines');
        return ['“Görevimi yapıyorum” dedi. Üstüne bir de tutanak.', 'bad'];
      }
      if (neighborAvg(sh!) >= 60 && chance(0.7)) {
        relAll(sh!, 3);
        return ['Esnaf toplu dilekçe verdi, ceza iptal edildi.', 'good'];
      }
      spend(s, c.fine, 'fines');
      return ['İtiraz sonuçsuz kaldı.', 'neutral'];
    },
  },

  // ------------------ DENETİMLER ------------------
  {
    id: 'hijyen_denetim',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh) => (foodLine(sh) ? 0.001 + sh!.expiredRisk * 0.00004 : 0),
    prepare: (s, sh) => {
      const score = sh!.decor.condition * 0.4 + sh!.equipment.condition * 0.3 + (hasRole(s, sh!, 'temizlik') ? 15 : 0) + (sh!.addons.includes('eksoz') ? 10 : 0) - sh!.expiredRisk * 0.5 + randInt(-10, 10);
      return { score, fine: Math.round(P(s, randInt(15, 60) * 1000) * (1 + sh!.tier * 0.5)) };
    },
    build: (s, c, sh) =>
      c.score >= 50
        ? { title: 'Hijyen denetimi: Tam not', icon: '✨', text: `İl Tarım ve Orman Müdürlüğü ekipleri ${ek(sh!.name, 'i')} denetledi. Mutfak tertemiz! Kapıya “Hijyen Belgesi” asabilirsin.`, choices: OK }
        : {
            title: 'Hijyen denetimi: Eksikler var',
            icon: '🧪',
            text: `Denetçiler ${ek(sh!.name, 'de')} kirli tezgah, eksik etiket ve havalandırma sorunu tespit etti. Ceza: ${fmtTL(c.fine)}.`,
            choices: [C('💳 Öde ve eksikleri gider', 'Temizlik ekibi de çağırırsın.', 'neutral'), C('⚖️ İtiraz et', s.company.esnafOdasi ? 'Esnaf odası destek olur.' : 'Şansın düşük.', 'risky'), C('🍵 Denetçiye “çay” ikram et', 'Rüşvet. Tutmazsa çok kötü.', 'bad')],
          },
    resolve: (s, c, i, sh) => {
      if (c.score >= 50) {
        rep(sh!, 4);
        aw(sh!, 2);
        return ['Belge çerçevelendi, müşteriler güveniyor.', 'good'];
      }
      if (i === 0) {
        spend(s, c.fine + P(s, 5000), 'fines');
        sh!.decor.condition = Math.min(100, sh!.decor.condition + 20);
        sh!.expiredRisk *= 0.5;
        return ['Ceza ödendi, dükkan baştan aşağı temizlendi.', 'neutral'];
      }
      if (i === 1) {
        if (chance(s.company.esnafOdasi ? 0.5 : 0.2)) return ['İtirazın kabul edildi. Sadece uyarı.', 'good'];
        spend(s, c.fine * 1.2, 'fines');
        return ['İtiraz reddedildi, masrafla birlikte ödedin.', 'bad'];
      }
      if (bribeOk()) {
        spend(s, P(s, 10000), 'other');
        s.owner.criminalRecord += 0.5;
        return ['Denetçi “bu seferlik” dedi. Ama içindeki ses rahat değil.', 'neutral'];
      }
      spend(s, c.fine * 3, 'fines');
      s.owner.criminalRecord += 1;
      rep(sh!, -15);
      closeFor(s, sh!, 3, 'Mühürlendi (hijyen)');
      return ['Rüşvet teklifi tutanağa geçti! Dükkan 3 gün mühürlendi, haber yerel basına düştü.', 'bad'];
    },
  },
  {
    id: 'skt_denetim',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (skLine(sh) ? 0.0007 + sh!.expiredRisk * 0.0001 : 0),
    prepare: (s, sh) => ({ risk: sh!.expiredRisk, fine: Math.round(P(s, 10000 + sh!.expiredRisk * 1500) * (1 + sh!.tier * 0.5)) }),
    build: (s, c, sh) =>
      c.risk < 10
        ? { title: 'SKT denetimi', icon: '📅', text: `Denetçiler ${ek(sh!.name, 'in')} ${lt(sh!.lineId).food ? 'dolaplarındaki' : 'raflarındaki'} son kullanma tarihlerini tek tek kontrol etti. Hepsi temiz!`, choices: OK }
        : {
            title: lt(sh!.lineId).food ? 'Dolapta tarihi geçmiş ürün!' : 'Rafta tarihi geçmiş ürün!',
            icon: '📅',
            text: `Ticaret Bakanlığı denetçileri ${ek(sh!.name, 'de')} son kullanma tarihi geçmiş ürünler buldu. Halkın sağlığını tehlikeye atmaktan ceza: ${fmtTL(c.fine)}.`,
            choices: [C(lt(sh!.lineId).food ? '💳 Cezayı öde, dolapları temizle' : '💳 Cezayı öde, rafları temizle'), C(`⚖️ İtiraz et (${fmtTL(P(s, 8000))})`, '“Depodaydı, satışta değildi.” %40 şans.', 'risky'), C('🍵 Denetçiye “çay parası” ver', 'Rüşvet: %42 tutar.', 'bad')],
          },
    resolve: (s, c, i, sh) => {
      if (c.risk < 10) {
        rep(sh!, 2);
        return ['Sıkı SKT kontrolün işe yaradı.', 'good'];
      }
      const purge = () => {
        sh!.expiredRisk = 0;
        lossGoods(sh!, 0.3, (p) => p >= 0.02);
      };
      if (i === 0) {
        spend(s, c.fine, 'fines');
        purge();
        rep(sh!, -4);
        return [`Ceza ödendi, ${lt(sh!.lineId).food ? 'dolaplar' : 'raflar'} boşaltıldı. SKT politikanı gözden geçirmelisin.`, 'bad'];
      }
      if (i === 1) {
        spend(s, P(s, 8000), 'fines');
        purge();
        if (chance(0.4)) return ['İtirazın kabul edildi. Ceza iptal!', 'good'];
        spend(s, c.fine, 'fines');
        return ['İtiraz reddedildi.', 'bad'];
      }
      if (bribeOk()) {
        spend(s, P(s, 12000), 'other');
        s.owner.criminalRecord += 0.5;
        return ['Denetçi görmezden geldi. Ama sen artık onun “müşterisisin”.', 'neutral'];
      }
      spend(s, c.fine * 3, 'fines');
      purge();
      s.owner.criminalRecord += 1;
      rep(sh!, -15);
      aw(sh!, 5);
      return ['Rüşvet teklifin kayda geçti! Haber oldun: “Bozuk mal satan esnaf rüşvet verirken yakalandı.”', 'bad'];
    },
  },
  {
    id: 'zehirlenme',
    scope: 'shop',
    cooldown: 180,
    chance: (s, sh) => (foodLine(sh) ? (0.0003 + sh!.expiredRisk * 0.00005 + (SUPPLIER_MAP[sh!.supplierId]?.quality <= 2 ? 0.0004 : 0)) * (s.econ.weather[sh!.cityId] === 'sicak' ? 2.5 : 1) : 0),
    build: (s, c, sh) => ({
      title: 'Gıda zehirlenmesi şikayeti',
      icon: '🤢',
      text: `Bir müşteri ${ek(sh!.name, 'den')} aldığı üründen zehirlendiğini iddia ediyor. Hastane raporuyla geldi ve sosyal medyada paylaşmakla tehdit ediyor.`,
      choices: [C(`💵 Masrafını öde, özür dile (${fmtTL(P(s, 12000))})`, '', 'neutral'), C(`🔬 Laboratuvar analizi iste (${fmtTL(P(s, 5000))})`, 'Ürünün temizse aklanırsın.', 'risky'), C('🙅 Reddet', 'Paylaşırsa itibarın sarsılır.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 12000), 'fines');
        rep(sh!, -2);
        return ['Müşteri yatıştı. Olay büyümedi.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 5000), 'fines');
        if (sh!.expiredRisk < 20 && chance(0.7)) {
          rep(sh!, 2);
          return ['Analiz temiz çıktı! Müşteri özür diledi.', 'good'];
        }
        rep(sh!, -12);
        spend(s, P(s, 30000), 'fines');
        return ['Analizde bakteri çıktı. Ceza ve itibar kaybı…', 'bad'];
      }
      if (chance(0.5)) {
        rep(sh!, -15);
        aw(sh!, 4);
        return ['Paylaşım viral oldu: “Bu dükkandan yemeyin!”', 'bad'];
      }
      if (chance(0.5)) s.scheduled.push({ day: s.day + randInt(3, 15), defId: 'hijyen_denetim', shopId: sh!.id, ctx: {} });
      return ['Müşteri şikayetini resmi makamlara taşıdı…', 'bad'];
    },
  },
  {
    id: 'vergi_denetim',
    scope: 'shop',
    prepare: (s) => ({ fine: Math.round(Math.max(P(s, 20000), s.evadedTax * 2.5)), evaded: Math.round(s.evadedTax) }),
    build: (s, c) => ({
      title: 'Vergi müfettişi kapıda!',
      icon: '🧾',
      text: `Vergi müfettişleri fiş/fatura kayıtlarını POS hareketleriyle karşılaştırdı: ${fmtTL(c.evaded)} vergi kaybı tespit edildi. Vergi ziyaı cezası ve gecikme faiziyle toplam: ${fmtTL(c.fine)}.`,
      choices: [C('💳 Öde, defteri kapat', '', 'neutral'), C(`🤝 Uzlaşmaya git (${fmtTL(P(s, 30000))} avukat)`, '%60 ceza yarıya iner.', 'risky'), C('📂 Kayıtları “kaybet”', 'Kaçakçılık davasına dönebilir!', 'bad')],
    }),
    resolve: (s, c, i) => {
      s.evadedTax = 0;
      s.audits += 1;
      if (i === 0) {
        spend(s, c.fine, 'fines');
        s.company.creditScore = Math.max(0, s.company.creditScore - 5);
        return [`Ödendi. Kayıt dışının bedeli: ${fmtTL(c.fine)}.`, 'bad'];
      }
      if (i === 1) {
        spend(s, P(s, 30000), 'fines');
        if (chance(0.6)) {
          spend(s, c.fine * 0.5, 'fines');
          return ['Uzlaşma komisyonu cezayı yarıya indirdi.', 'neutral'];
        }
        spend(s, c.fine, 'fines');
        return ['Uzlaşma sağlanamadı. Tamamını ödedin.', 'bad'];
      }
      if (chance(0.3)) return ['Müfettiş eksik belgeyle dosyayı kapattı. Şanslısın… bu sefer.', 'neutral'];
      s.scheduled.push({ day: s.day + randInt(20, 60), defId: 'vergi_dava', ctx: { fine: c.fine * 2 } });
      spend(s, c.fine * 0.5, 'fines');
      return ['Belge karartma tespit edildi! Savcılığa suç duyurusunda bulunuldu.', 'bad'];
    },
  },
  {
    id: 'vergi_dava',
    scope: 'global',
    build: (s, c) => ({
      title: 'Vergi kaçakçılığı davası',
      icon: '⚖️',
      text: `Hakkında “sahte belge düzenleme ve vergi kaçakçılığı” suçlamasıyla dava açıldı. Savcı hapis cezası istiyor. Dava ve uzlaşma bedeli ${fmtTL(c.fine)}.`,
      choices: [C(`👨‍⚖️ En iyi ceza avukatını tut (${fmtTL(P(s, 300000))})`, '%55 beraat.', 'risky', s.cash < P(s, 300000)), C(`💳 Pişmanlıkla tüm cezayı öde (${fmtTL(c.fine)})`, 'Cezaevinden kurtulursun. Sicil kalır.', 'neutral'), C('✈️ Yurt dışına kaç', 'Her şeyi geride bırakırsın.', 'bad')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        spend(s, P(s, 300000), 'fines');
        if (chance(0.55)) {
          s.owner.criminalRecord += 0.5;
          return ['Beraat ettin! Bir daha asla kayıt dışı yok.', 'good'];
        }
        finishGame(s, 'hapis');
        return ['Mahkeme hapis cezası verdi…', 'bad'];
      }
      if (i === 1) {
        spend(s, c.fine, 'fines');
        s.owner.criminalRecord += 1;
        s.taxPolicy = 0;
        return ['Etkin pişmanlıktan yararlandın. Ceza ertelendi. Bütün satışlar artık faturalı.', 'neutral'];
      }
      finishGame(s, 'firari');
      return ['Gece yarısı bir valizle havalimanına…', 'bad'];
    },
  },

  // ------------------ MÜŞTERİ & İTİBAR ------------------
  {
    id: 'kotu_yorum',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 45,
    chance: (s, sh) => (sh ? 0.0016 * (sh.reputation < 50 ? 2 : 0.6) : 0),
    build: (s, c, sh) => ({
      title: 'Bir yıldızlı yorum',
      icon: '⭐',
      text: `Haritalarda ${sh!.name} için yorum: “⭐ Personel ilgisiz, fiyatlar fahiş, bir daha asla!” Yorum beğeni topluyor.`,
      choices: [C('🙏 Nazikçe cevapla, telafi teklif et', '', 'good'), C('😡 Ağzının payını ver', 'Bazen kamuoyu senden yana olur…', 'risky'), C('🙈 Görmezden gel')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 600), 'marketing');
        rep(sh!, 1);
        return ['Müşteri yorumunu 4 yıldıza çıkardı.', 'good'];
      }
      if (i === 1) {
        if (chance(0.25)) {
          aw(sh!, 6);
          return ['Esprili cevabın viral oldu. İnsanlar dükkanı merak etti!', 'good'];
        }
        rep(sh!, -8);
        return ['Kavga büyüdü, ekran görüntüleri dolaşıyor.', 'bad'];
      }
      rep(sh!, -2);
      return ['Yorum orada duruyor…', 'neutral'];
    },
  },
  {
    id: 'viral',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh ? 0.0005 * (sh.reputation > 60 ? 2 : 0.5) * (1 + (getNb(sh.nbId).students ?? 0)) : 0),
    build: (s, c, sh) => ({
      title: 'Viral oldun!',
      icon: '📈',
      text: `Bir müşterinin ${ek(sh!.name, 'de')} çektiği video milyonlarca izlendi. Kapıda kuyruk var!`,
      choices: [C(`🚀 Fırsatı değerlendir: reklam ver (${fmtTL(P(s, 15000))})`, 'Etkiyi büyüt.', 'good', s.cash < P(s, 15000)), C('🎁 Müşteriye teşekkür indirimi', '', 'neutral'), C('Tadını çıkar')],
    }),
    resolve: (s, c, i, sh) => {
      aw(sh!, 15);
      sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'viral', until: s.day + 10, boost: 1.25, discount: 0 });
      if (i === 0) {
        spend(s, P(s, 15000), 'marketing');
        aw(sh!, 10);
        return ['Reklamla etki katlandı. Bilinirlik tavan.', 'good'];
      }
      if (i === 1) {
        rep(sh!, 4);
        return ['Samimi teşekkürün de paylaşıldı.', 'good'];
      }
      return ['Kuyruk birkaç gün sürecek gibi.', 'good'];
    },
  },
  {
    id: 'influencer_bedava',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh) => (sh && getNb(sh.nbId).pp >= 3 ? 0.0008 : 0.0002),
    build: (s, c, sh) => ({
      title: 'Influencer “işbirliği” istiyor',
      icon: '🤳',
      text: `200 bin takipçili bir hesap ${ek(sh!.name, 'e')} geldi: "Bedava ağırlarsanız sizi paylaşırım. Yoksa… dürüst yorumumu yaparım."`,
      choices: [C('🍽️ Bedava ağırla', 'Küçük maliyet. Paylaşım belirsiz.', 'neutral'), C(`💼 Profesyonel anlaşma yap (${fmtTL(P(s, 20000))})`, 'Garantili paylaşım.', 'good', s.cash < P(s, 20000)), C('🚫 Reddet', 'Kötü yorum gelebilir.', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 2000), 'marketing');
        if (chance(0.6)) {
          aw(sh!, 10);
          return ['Güzel bir paylaşım yaptı. Yeni yüzler geliyor.', 'good'];
        }
        return ['Paylaşım hikâyede 24 saat kaldı, etkisi sınırlı.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 20000), 'marketing');
        aw(sh!, 16);
        return ['Profesyonel içerik çok tuttu!', 'good'];
      }
      if (chance(0.35)) {
        rep(sh!, -6);
        return ['“Hizmet berbat” diye video çekti. Takipçileri yorumlara saldırdı.', 'bad'];
      }
      relAll(sh!, 2);
      return ['Söylendi ama bir şey paylaşmadı. Komşu esnaf duruşunu takdir etti.', 'neutral'];
    },
  },
  {
    id: 'ozel_siparis',
    scope: 'shop',
    cooldown: 60,
    chance: (s, sh) => (sh && sh.lineId !== 'telefon' ? 0.0013 : 0),
    prepare: (s, sh) => {
      const what: Record<string, string> = {
        bakkal: 'bir şirketin yılbaşı kolisi için 200 paket',
        manav: 'bir otelin haftalık meyve-sebze ihtiyacı',
        cigkofte: 'bir düğün için 400 dürüm',
        kahve: 'bir şirket etkinliği için 300 kahve ikramı',
        kuafor: 'bir gelin ve 8 nedimenin düğün hazırlığı',
        firin: 'bir okulun 1000 simitlik kahvaltısı',
        doner: 'bir inşaatın 150 kişilik öğle yemeği',
        kasap: 'bir restoranın aylık et siparişi',
        kuruyemis: 'bir holdingin bayram hediye kutuları',
        cicekci: 'bir açılışa 20 çelenk',
        kirtasiye: 'bir okulun dönem başı kırtasiye listesi',
        baklava: 'bir düğün için 40 kilo baklava',
        pide: 'bir fabrikanın 200 kişilik pide siparişi',
        oto: 'bir şirketin 15 araçlık filo yıkaması',
        butik: 'bir şirketin personel kıyafetleri',
        petshop: 'bir barınağın aylık mama ihtiyacı',
        nalbur: 'bir müteahhidin acil malzeme siparişi',
        kuru: 'bir otelin bayram öncesi perde ve halı yıkaması',
        ayakkabi: 'bir otelin 60 çift personel ayakkabısının tamiri',
        emlak: 'bir şirketin 12 çalışanı için kiralık daire araması',
        lokanta: 'bir fabrikanın 200 kişilik iftar yemeği',
      };
      const value = Math.round(P(s, randInt(15, 60) * 1000) * (1 + sh!.tier * 0.8));
      const avgCust = sh!.stats.slice(-7).reduce((a, x) => a + x.customers, 0) / 7;
      const succ = clamp(capacity(s, sh!) / Math.max(1, avgCust * 1.25), 0.3, 0.95);
      return { what: what[sh!.lineId] ?? 'büyük bir toplu sipariş', value, succ };
    },
    build: (s, c, sh) => ({
      title: 'Büyük sipariş fırsatı',
      icon: '📦',
      text: `${ek(sh!.name, 'e')} ${c.what} geldi. Toplam tutar ${fmtTL(c.value)}. Ekibin yetişebilir mi? (Tahmini başarı %${Math.round(c.succ * 100)})`,
      choices: [C('💪 Kabul et, gece mesaisi', 'Kâr güzel. Yetişemezsen itibar gider.', 'neutral'), C('💰 Kabul et ama %25 zamlı fiyat ver', 'Müşteri kaçabilir.', 'risky'), C('🙅 Reddet')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) return ['Kapasiteni zorlamadın.', 'neutral'];
      let value = c.value;
      if (i === 1) {
        if (chance(0.5)) return ['Müşteri “pahalı” deyip rakibe gitti.', 'neutral'];
        value *= 1.25;
      }
      for (const st of sh!.staff) st.morale = clamp(st.morale - 5, 0, 100);
      stress(s, 3);
      if (chance(c.succ)) {
        s.cash += value;
        s.month.revenue += value;
        spend(s, c.value * 0.55, 'other');
        aw(sh!, 4);
        return [`Sipariş zamanında teslim edildi! ${fmtTL(value * 0.45)} civarı kâr.`, 'good'];
      }
      spend(s, c.value * 0.3, 'other');
      rep(sh!, -6);
      return ['Yetişemedin. Sipariş yarım kaldı, müşteri kızgın.', 'bad'];
    },
  },
  {
    id: 'veresiye_istek',
    scope: 'shop',
    cooldown: 400,
    chance: (s, sh) => (sh && !sh.veresiye && getNb(sh.nbId).pp <= 3 && ['bakkal', 'manav', 'kasap', 'firin'].includes(sh.lineId) ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Veresiye defteri',
      icon: '📒',
      text: `Mahalleden birkaç teyze: "Evladım, maaşlar gecikti. Bir defter açsan da ay sonu ödesek? Eski bakkal yapardı…"`,
      choices: [C('📒 Veresiye defteri aç', 'Mahalle sana bağlanır. Bazıları ödemez.', 'neutral'), C('🙅 Kart da geçerli, veresiye yok', 'Bazı müşteriler kırılır.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        sh!.veresiye = true;
        rep(sh!, 4);
        return ['Defter açıldı. “Eski usul esnaf” diye anılıyorsun.', 'good'];
      }
      if (getNb(sh!.nbId).pp <= 2) rep(sh!, -3);
      return ['Teyzeler söylenerek gitti.', 'neutral'];
    },
  },
  {
    id: 'muhtac_aile',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && !sh.askidaEkmek && ['bakkal', 'firin', 'lokanta', 'cigkofte', 'doner', 'manav'].includes(sh.lineId) ? 0.0009 : 0),
    build: (s, c, sh) => ({
      title: 'Kapıdaki çocuk',
      icon: '🍞',
      text: `Utana sıkıla bir çocuk ${ek(sh!.name, 'e')} geldi. Annesi hastaymış, eve ekmek alacak parası yok.`,
      choices: [C('🍞 “Askıda” uygulaması başlat', 'Müşteriler başkası için öder, sen de katkı yaparsın.', 'good'), C('🛍️ Bir poşet doldur, gönder', 'Bir defalık yardım.', 'good'), C('Bugün olmaz', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        sh!.askidaEkmek = true;
        rep(sh!, 5);
        relAll(sh!, 5);
        return [`Kapıya “${askidaName(sh!.lineId) ?? 'Askıda ekmek'} var” yazısı asıldı. Mahalle seni konuşuyor.`, 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 2000), 'other');
        rep(sh!, 3);
        return ['Çocuğun yüzündeki gülümseme her şeye değdi.', 'good'];
      }
      return ['Çocuk sessizce uzaklaştı.', 'neutral'];
    },
  },
  {
    id: 'unlu_ziyaret',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh ? 0.00025 * getNb(sh.nbId).traffic * (getNb(sh.nbId).prestige >= 4 ? 2 : 1) : 0),
    prepare: () => ({ who: pick(['ünlü bir dizi oyuncusu', 'milli futbolcu', 'tanınmış bir şarkıcı', 'popüler bir yemek programı sunucusu']) }),
    build: (s, c, sh) => ({
      title: 'Ünlü müşteri!',
      icon: '🌟',
      text: `${c.who[0].toUpperCase() + c.who.slice(1)} ${ek(sh!.name, 'e')} geldi! Etraf telefonlarla çevrildi.`,
      choices: [C('📸 Fotoğraf çekil, duvara as'), C('🎁 İkramımız olsun', 'Bir de paylaşırsa…', 'good'), C('🤫 Herkes gibi ağırla, rahat bıraksın', 'Gösterişsiz ama akılda kalır.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        aw(sh!, 6);
        rep(sh!, 3);
        if (chance(0.6)) s.scheduled.push({ day: s.day + randInt(15, 40), defId: 'unlu_tekrar', shopId: sh!.id, ctx: { who: c.who } });
        return ['Etraftakileri nazikçe uzaklaştırdın, ünlü rahatça işini gördü. Çıkarken "burada kimse beni rahatsız etmedi" dedi.', 'good'];
      }
      aw(sh!, 12);
      rep(sh!, 2);
      if (i === 1) {
        spend(s, P(s, 1500), 'marketing');
        if (chance(0.5)) {
          aw(sh!, 10);
          return ['Ünlü ikramını hikâyesinde paylaştı! Takipçileri akın ediyor.', 'good'];
        }
      }
      return ['Duvardaki fotoğraf yıllarca konuşulacak.', 'good'];
    },
  },
  {
    id: 'unlu_tekrar',
    scope: 'shop',
    build: (s, c, sh) => ({
      title: 'Ünlü müşteri yine geldi',
      icon: '🌟',
      text: `Geçen sefer rahat bıraktığın ${c.who} bu kez ailesiyle ${ek(sh!.name, 'e')} geldi: "Burası bizim gizli yerimiz oldu. Ama arkadaşlar da duymuş, sizi sordular…"`,
      choices: [
        C('🤫 Yine herkes gibi ağırla', 'Gizli kalsın; sadık müşteri kazanırsın.', 'good'),
        C('📸 Bu sefer bir fotoğraf rica et', 'İzin verirse büyük reklam.', 'risky'),
        C(`🎁 Ailesine ikram et (${fmtTL(P(s, 2000))})`, 'Belki paylaşır, belki paylaşmaz; gönül kazanırsın.', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        rep(sh!, 3);
        sh!.regulars = clamp((sh!.regulars ?? 0) + 2, 0, 100);
        return ['Ünlü ailesiyle müdavimin oldu. Arkadaşlarını da sessizce getiriyor; dükkanın "bilenlerin yeri" diye anılıyor.', 'good'];
      }
      if (i === 1) {
        if (chance(0.65)) {
          aw(sh!, 10);
          return ['"Tabii" dedi, gülerek poz verdi. Fotoğraf duvarda, paylaşımı da internette dolaşıyor.', 'good'];
        }
        rep(sh!, -1);
        return ['Kibarca reddetti: "Burası özel kalsın isterdim." Biraz mahcup oldun.', 'neutral'];
      }
      spend(s, P(s, 2000), 'marketing');
      rep(sh!, 2);
      if (chance(0.5)) {
        aw(sh!, 8);
        return ['Ailecek ikramı çok sevdiler; ünlü hikâyesinde "en sevdiğimiz mahalle dükkanı" diye paylaştı.', 'good'];
      }
      return ['Aile çok mutlu ayrıldı; bir dahaki gelişlerini şimdiden söylediler.', 'good'];
    },
  },
  {
    id: 'tv_programi',
    scope: 'shop',
    cooldown: 365,
    chance: () => 0.00025,
    build: (s, c, sh) => ({
      title: 'Yerel TV çekim istiyor',
      icon: '🎥',
      text: `Yerel bir televizyon “Mahallenin Emektar Esnafı” programı için ${ek(sh!.name, 'de')} çekim yapmak istiyor. Yarım gün dükkan karışacak.`,
      choices: [C('🎬 Kabul et', 'Bilinirlik!', 'good'), C('Gerek yok'), C('🎙️ Kabul et ama kendin değil, çalışanını/komşunu anlatsınlar', 'Daha samimi, belki daha az izlenir.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        aw(sh!, 9);
        rep(sh!, 3);
        relAll(sh!, 3);
        for (const st of sh!.staff) st.morale = clamp(st.morale + 6, 0, 100);
        return ['Programda dükkanını başkaları anlattı; "patronumuz" diye başlayan cümleler mahallede çok sevildi.', 'good'];
      }
      if (i === 0) {
        aw(sh!, 15);
        rep(sh!, 2);
        return ['Program yayınlandı. İnsanlar “televizyondaki dükkan” diye geliyor.', 'good'];
      }
      return ['Çekim ekibi rakibine gitti…', 'neutral'];
    },
  },
  {
    id: 'ogrenci_indirim',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh && (getNb(sh.nbId).students ?? 0) >= 0.2 ? 0.001 : 0),
    build: (s, c, sh) => ({
      title: 'Öğrenciler indirim istiyor',
      icon: '🎓',
      text: `Yakındaki üniversiteden bir grup öğrenci: "Öğrenci kartına %10 indirim yaparsanız bütün yurdu getiririz!"`,
      choices: [C('🎓 Öğrenci indirimi başlat (2 ay)', 'Daha fazla öğrenci, biraz daha az marj.', 'good'), C('Hayır'), C('🕑 Yalnızca hafta içi öğleden sonra indirim', 'Boş saatleri doldurur, marj az erir.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'ogrenci', until: s.day + 60, boost: 1 + (getNb(sh!.nbId).students ?? 0) * 0.18, discount: 0.015 });
        aw(sh!, 3);
        return ['Öğleden sonra boş geçen saatler öğrencilerle doldu; akşamları da tanıdık yüzler uğramaya başladı.', 'good'];
      }
      if (i === 0) {
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'ogrenci', until: s.day + 60, boost: 1 + (getNb(sh!.nbId).students ?? 0) * 0.35, discount: 0.04 });
        aw(sh!, 6);
        return ['Kampüste adın yayıldı.', 'good'];
      }
      return ['Öğrenciler rakibe yöneldi.', 'neutral'];
    },
  },
  {
    id: 'mac_gunu',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 25,
    chance: (s, sh, d) => (sh && ['kahve', 'kuruyemis', 'cigkofte', 'doner', 'bakkal'].includes(sh.lineId) && (d.weekday === 5 || d.weekday === 6) ? 0.012 : 0),
    build: (s, c, sh) => ({
      title: 'Yarın büyük derbi!',
      icon: '⚽',
      text: `Yarın akşam şehrin büyük derbisi var. ${sh!.lineId === 'kahve' ? 'Kahvede maç izlemek isteyen herkes yer arıyor.' : 'Çerez, içecek ve atıştırmalık talebi patlayacak.'}`,
      choices: [
        C(`📺 Ekstra stok + ${sh!.lineId === 'kahve' ? 'dev ekran' : 'vitrin hazırlığı'} (${fmtTL(P(s, 5000))})`, 'Maç gecesi rekor ciro.', 'good', s.cash < P(s, 5000)),
        C('Normal devam'),
        C(`🎟️ Yalnızca fazladan ${sh!.lineId === 'kahve' ? 'masa ve çay' : 'stok'} hazırla (${fmtTL(P(s, 2000))})`, 'Daha az masraf, daha az kalabalık.', 'neutral', s.cash < P(s, 2000)),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, P(s, 2000), 'marketing');
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'mac', until: s.day + 2, boost: 1.18, discount: 0 });
        for (const p of Object.values(sh!.products)) p.avgSales *= 1.08;
        return ['Gösterişsiz ama hazırlıklısın. Maç gecesi kasa iyi çalışacak.', 'good'];
      }
      if (i === 0) {
        spend(s, P(s, 5000), 'marketing');
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'mac', until: s.day + 2, boost: 1.4, discount: 0 });
        for (const p of Object.values(sh!.products)) p.avgSales *= 1.2;
        return ['Hazırsın. Maç gecesi kasa dolacak.', 'good'];
      }
      return ['Sıradan bir gece gibi davrandın.', 'neutral'];
    },
  },
  {
    id: 'bayram_hazirlik',
    scope: 'global',
    cooldown: 25,
    chance: (s) => {
      const up = upcomingSpecial(s.day);
      if (!up || up.inDays < 4 || up.inDays > 7 || !s.shops.length) return 0;
      const key = up.key;
      const relevant = s.shops.some((sh) => Math.abs((getLine(sh.lineId).seasonal[key] ?? 1) - 1) >= 0.15);
      return relevant ? 0.25 : 0;
    },
    prepare: (s) => {
      const up = upcomingSpecial(s.day);
      const ups = s.shops.filter((sh) => (getLine(sh.lineId).seasonal[up?.key ?? ''] ?? 1) >= 1.15).map((sh) => sh.name);
      const downs = s.shops.filter((sh) => (getLine(sh.lineId).seasonal[up?.key ?? ''] ?? 1) <= 0.85).map((sh) => sh.name);
      return { name: up?.name ?? 'Bayram', key: up?.key, ups, downs };
    },
    build: (s, c) => ({
      title: `${c.name} yaklaşıyor`,
      icon: '📆',
      text: `${c.name} birkaç gün sonra. ${c.ups.length ? pl(s, `Talep artacak: ${c.ups.join(', ')}. `, 'Dükkanında talep artacak. ') : ''}${c.downs.length ? pl(s, `Durgunlaşacak: ${c.downs.join(', ')}. `, 'Dükkanında işler durgunlaşacak. ') : ''}Hazırlık yapacak mısın?`,
      choices: [s.shops.every((sh) => isServiceLine(sh.lineId)) ? C('Ekstra malzeme al, randevuları sıkıştır', 'Yoğunluğa hazır olursun.', 'neutral') : C(pl(s, '📦 Yoğun dükkanlara ekstra stok siparişi ver', '📦 Ekstra stok siparişi ver'), 'Satılmazsa bozulabilir.', 'neutral'), C(`${pl(s, '🎉 Tüm dükkanlarda özel gün kampanyası', '🎉 Özel gün kampanyası yap')} (${fmtTL(P(s, 4000) * s.shops.length)})`, '', 'good', s.cash < P(s, 4000) * s.shops.length), C('Normal devam')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        for (const sh of s.shops) if ((getLine(sh.lineId).seasonal[c.key] ?? 1) >= 1.15) for (const p of Object.values(sh.products)) p.avgSales *= getLine(sh.lineId).seasonal[c.key] ?? 1;
        return [pl(s, 'Ekstra siparişler verildi. Depolar doluyor.', 'Ekstra sipariş verildi. Depo doluyor.'), 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 4000) * s.shops.length, 'marketing');
        for (const sh of s.shops) sh.campaigns.push({ id: uid(s, 'cm'), kind: 'ozelgun', until: s.day + 10, boost: 1.15, discount: 0.03 });
        return [pl(s, 'Vitrinler süslendi, kampanya afişleri asıldı.', 'Vitrin süslendi, kampanya afişleri asıldı.'), 'good'];
      }
      return ['Her zamanki gibi.', 'neutral'];
    },
  },

  // ------------------ KOMŞULAR ------------------
  {
    id: 'komsu_borc',
    scope: 'shop',
    cooldown: 200,
    chance: () => 0.0008,
    prepare: (s, sh) => {
      if (!sh!.neighbors.length) return null;
      const n = pick(sh!.neighbors);
      return { nId: n.id, name: n.name, trade: n.trade, amount: P(s, randInt(10, 50) * 1000) };
    },
    build: (s, c) => ({
      title: 'Komşu esnaf borç istiyor',
      icon: '🤲',
      text: `${c.name} (${c.trade}) kepenk arasından seslendi: "Komşu, çek ödemem var, ${fmtTL(c.amount)} lazım. Ay sonu öderim, namusum üzerine."`,
      choices: [C('🤝 Ver', 'İlişki güçlenir… ödemezse?', 'risky', s.cash < c.amount), C(`Yarısını ver (${fmtTL(c.amount / 2)})`, '', 'neutral', s.cash < c.amount / 2), C('🙅 Veremem', 'Darılabilir.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      const n = sh!.neighbors.find((x) => x.id === c.nId);
      if (i === 2) {
        if (n) n.relation = clamp(n.relation - 10, 0, 100);
        return [`${c.name} bozuldu ama anlayış gösterdi.`, 'neutral'];
      }
      const amt = i === 0 ? c.amount : c.amount / 2;
      s.cash -= amt;
      if (n) n.relation = clamp(n.relation + (i === 0 ? 20 : 6), 0, 100);
      if (chance(0.7)) s.scheduled.push({ day: s.day + randInt(25, 80), defId: 'komsu_odeme', shopId: sh!.id, ctx: { amount: amt, name: c.name } });
      else s.scheduled.push({ day: s.day + randInt(40, 100), defId: 'komsu_kacti', shopId: sh!.id, ctx: { amount: amt, name: c.name } });
      return [`${c.name} sana sarıldı: “Bunu unutmam!”`, 'neutral'];
    },
  },
  {
    id: 'komsu_odeme',
    scope: 'shop',
    silent: true,
    build: () => ({ title: '', text: '', icon: '', choices: OK }),
    resolve: (s, c) => {
      s.cash += c.amount;
      return [`🤝 ${c.name} borcunu kuruşu kuruşuna ödedi (${fmtTL(c.amount)}). Bir de baklava getirdi.`, 'good'];
    },
  },
  {
    id: 'komsu_kacti',
    scope: 'shop',
    silent: true,
    build: () => ({ title: '', text: '', icon: '', choices: OK }),
    resolve: (s, c) => {
      s.month.theft += c.amount;
      return [`😞 ${c.name} borcunu ödemeden dükkanı kapatıp kayıplara karıştı. ${fmtTL(c.amount)} gitti.`, 'bad'];
    },
  },
  {
    id: 'komsu_sikayet',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && ['doner', 'lokanta', 'firin', 'kahve', 'cigkofte'].includes(sh.lineId) ? 0.001 * (sh.addons.includes('eksoz') ? 0.3 : 1) : 0.0002),
    prepare: (s, sh) => {
      if (!sh!.neighbors.length) return null;
      const n = pick(sh!.neighbors);
      return { nId: n.id, name: n.name, what: ['doner', 'lokanta', 'firin'].includes(sh!.lineId) ? 'koku ve dumandan' : sh!.lineId === 'kahve' ? 'gece yarısına kadar süren gürültüden' : 'kapının önündeki çöplerden' };
    },
    build: (s, c, sh) => ({
      title: 'Komşudan şikayet',
      icon: '😤',
      text: `${c.name}, ${c.what} şikayetçi: "Böyle devam ederse zabıtaya gideceğim!"`,
      choices: [
        C(sh!.addons.includes('eksoz') || !ADDON_MAP.eksoz.lines?.includes(sh!.lineId) ? `🙏 Özür dile, sorunu çöz (${fmtTL(P(s, 6000))})` : `🌬️ Davlumbaz taktır`, 'İlişki düzelir.', 'good'),
        C('🍬 Özür dile, tatlı götür', '', 'neutral'),
        C('🤷 Umursama', 'Zabıta gelebilir.', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const n = sh!.neighbors.find((x) => x.id === c.nId);
      if (i === 0) {
        if (!sh!.addons.includes('eksoz') && ADDON_MAP.eksoz.lines?.includes(sh!.lineId)) buyAddon(s, sh!.id, 'eksoz');
        else spend(s, P(s, 6000), 'repairs');
        if (n) n.relation = clamp(n.relation + 12, 0, 100);
        return ['Sorun çözüldü. Komşu teşekkür etti.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 800), 'other');
        if (n) n.relation = clamp(n.relation + 4, 0, 100);
        return ['Şimdilik idare ediyor ama sorun sürüyor.', 'neutral'];
      }
      if (n) n.relation = clamp(n.relation - 15, 0, 100);
      if (chance(0.4)) {
        spend(s, P(s, 12000), 'fines');
        return ['Zabıta geldi, tutanak tuttu ve ceza yazdı.', 'bad'];
      }
      return ['Komşu küstü. Selamı kesti.', 'bad'];
    },
  },
  {
    id: 'komsu_kapaniyor',
    scope: 'shop',
    cooldown: 400,
    chance: (s, sh) => (sh && sh.tier < 2 ? 0.0004 : 0),
    prepare: (s, sh) => {
      if (!sh!.neighbors.length) return null;
      const n = pick(sh!.neighbors);
      return { nId: n.id, name: n.name, trade: n.trade };
    },
    build: (s, c, sh) => ({
      title: 'Yan dükkan kapanıyor',
      icon: '🔑',
      text: `${c.name} (${c.trade}) emekli oluyor, dükkanını boşaltıyor. "Duvarı yıkıp birleştirsen, dükkanın iki katına çıkar" diyor.`,
      choices: [C('🏗️ Devral, büyümeyi %40 indirimle yap', 'Büyüme şartlarını sağlaman gerek.', 'good'), C(`🍽️ Veda yemeği ver (${fmtTL(P(s, 2000))})`, 'Çarşı bunu unutmaz.', 'neutral'), C('Hayırlı olsun de')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) {
        spend(s, P(s, 2000), 'other');
        relAll(sh!, 5);
        stress(s, -2);
        return [`Bütün çarşı bir sofrada toplandı. ${c.name} gözleri dolu: "Kırk yıl bu kaldırımda sizin gibi komşu görmedim."`, 'good'];
      }
      if (i === 0) {
        s.flags[`upgDiscount-${sh!.id}`] = s.day + 90;
        return ['Ev sahibiyle konuştun; 90 gün içinde büyürsen yükseltme %40 indirimli! (Dükkan > Büyüt)', 'good'];
      }
      return ['Yerine bir telefoncu açılacakmış.', 'neutral'];
    },
  },
  {
    id: 'komsu_dert',
    scope: 'shop',
    cooldown: 200,
    chance: () => 0.0007,
    prepare: (s, sh) => {
      if (!sh!.neighbors.length) return null;
      const n = pick(sh!.neighbors);
      return { nId: n.id, name: n.name, what: pick(['dükkanına hırsız girmiş', 'dükkanını su basmış', 'hastanelik olmuş, dükkan kapalı kalmış']) };
    },
    build: (s, c) => ({
      title: 'Komşunun başı dertte',
      icon: '🫂',
      text: `${ek(c.name, 'in')} ${c.what}. Esnaf dayanışması bekleniyor.`,
      choices: [C('🧰 Koş, yardım et', 'Stresin artar, gönüller kazanılır.', 'good'), C(`💵 Para yardımı (${fmtTL(P(s, 5000))})`, '', 'good'), C('Benim de derdim var')],
    }),
    resolve: (s, c, i, sh) => {
      const n = sh!.neighbors.find((x) => x.id === c.nId);
      if (i === 0) {
        stress(s, 3);
        if (n) n.relation = clamp(n.relation + 15, 0, 100);
        relAll(sh!, 3);
        return ['Bütün gün beraber çalıştınız. Bu iyilik unutulmaz.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 5000), 'other');
        if (n) n.relation = clamp(n.relation + 10, 0, 100);
        return ['Zarfı mahcup bir teşekkürle aldı.', 'good'];
      }
      if (n) n.relation = clamp(n.relation - 8, 0, 100);
      return ['Kimse bir şey demedi ama herkes gördü.', 'bad'];
    },
  },
  {
    id: 'esnaf_tavla',
    scope: 'shop',
    minor: true,
    auto: 1,
    cooldown: 40,
    chance: (s, sh) => (sh && ownerPresent(s, sh) ? 0.003 : 0),
    build: () => ({
      title: 'Bir el tavla?',
      icon: '🎲',
      text: 'Öğleden sonra esnaf çay ocağının önünde toplanmış: "Gel bir el atalım, iş kaçmaz!"',
      choices: [C('🎲 Otur, bir el at', 'Stres düşer, komşuluk güçlenir.', 'good'), C('İşim var'), C('🏆 İddiasına oyna: kaybeden haftanın çaylarını ısmarlar', 'Ya çarşının kahramanı ya çaycının en iyi müşterisi.', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        if (chance(0.5)) {
          stress(s, -8);
          relAll(sh!, 3);
          return ['Son zarda iki altı! Çarşının çayları bir hafta boyunca rakibinden; her bardakta sana gülüyorlar.', 'good'];
        }
        spend(s, P(s, 600), 'other');
        stress(s, -4);
        relAll(sh!, 5);
        return ['Kaybettin; bir hafta boyunca çarşının çayları senden. Ama herkes masana uğrayıp seni teselli ediyor.', 'neutral'];
      }
      if (i === 0) {
        stress(s, -6);
        relAll(sh!, 4);
        return [pick(['Mars ettin! Bütün çarşı konuşuyor.', 'Üç el kaybettin ama çok güldün.', 'Dü-şeş geldi, kahkahalar arasında kazandın.']), 'good'];
      }
      relAll(sh!, -1);
      return ['“Bizim patron çok ciddi” diye takıldılar.', 'neutral'];
    },
  },
  {
    id: 'esnaf_odasi',
    scope: 'global',
    cooldown: 365,
    chance: (s) => (!s.company.esnafOdasi && s.day > 60 ? 0.0012 : 0),
    build: (s) => ({
      title: 'Esnaf odası daveti',
      icon: '🏛️',
      text: 'Esnaf ve Sanatkârlar Odası başkanı uğradı: "Üye ol, hukuki danışmanlık, ceza itirazlarında destek, toplu alım avantajı… Aylık aidat cüzi."',
      choices: [C(`✅ Üye ol (${fmtTL(P(s, 3000))})`, 'Denetim itirazlarında şansın artar.', 'good'), C('Şimdilik değil'), C('🪑 Önce bir toplantısına katıl', 'Kimler var, ne konuşuluyor, gör.', 'neutral')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        spend(s, P(s, 3000), 'other');
        s.company.esnafOdasi = true;
        return ['Oda kartın cüzdanında.', 'good'];
      }
      if (i === 2) {
        s.scheduled.push({ day: s.day + randInt(6, 14), defId: 'esnaf_odasi_toplanti', ctx: {} });
        return ['Başkan güldü: "Gel gör, sonra karar ver. Ayın son perşembesi, çay bizden."', 'neutral'];
      }
      return ['Belki sonra.', 'neutral'];
    },
  },
  {
    id: 'esnaf_odasi_toplanti',
    scope: 'global',
    build: (s) => ({
      title: 'Esnaf odasının toplantısı',
      icon: '🪑',
      text: 'Odanın salonu dolu: kira zamları, otopark, belediyenin yeni tabela kuralı… Toplantının sonunda başkan sana döndü: "Senin gibi genç esnafa ihtiyacımız var. Seçim de yaklaşıyor, yönetime aday olmaz mısın?"',
      choices: [
        C(`✅ Üye ol (${fmtTL(P(s, 3000))})`, 'Denetim itirazlarında şansın artar.', 'good', s.cash < P(s, 3000)),
        C(`🗳️ Üye ol, yönetime de aday ol (${fmtTL(P(s, 6000))})`, 'Çarşıda sözün geçer; toplantılar, telefonlar…', 'risky', s.cash < P(s, 6000)),
        C('Üye olmadan teşekkür et'),
      ],
    }),
    resolve: (s, c, i) => {
      if (i === 2) return ['Çayını içip ayrıldın. Başkan "kapımız açık" dedi.', 'neutral'];
      spend(s, P(s, i === 1 ? 6000 : 3000), 'other');
      s.company.esnafOdasi = true;
      if (i === 0) {
        for (const sh of s.shops) relAll(sh, 2);
        return ['Oda kartın cüzdanında; toplantıda tanıştığın esnafla artık selamlaşıyorsunuz.', 'good'];
      }
      stress(s, 5);
      if (chance(0.55)) {
        s.owner.reputation = clamp(s.owner.reputation + 6, 0, 100);
        for (const sh of s.shops) {
          relAll(sh, 5);
          rep(sh, 2);
        }
        return ['Seçimi kazandın! Artık oda yönetimindesin; belediyede, bankada kapılar sana daha kolay açılıyor.', 'good'];
      }
      s.owner.reputation = clamp(s.owner.reputation + 2, 0, 100);
      for (const sh of s.shops) relAll(sh, 2);
      return ['Birkaç oyla kaybettin ama adın duyuldu; çarşıda "gelecek dönem onun" deniyor.', 'neutral'];
    },
  },

  // ------------------ RAKİPLER ------------------
  {
    id: 'rakip_fiyat',
    scope: 'shop',
    build: (s, c, sh) => {
      const rv = s.competitors.find((x) => x.id === c.compId);
      return {
        title: 'Fiyat savaşı',
        icon: '🏷️',
        text: `Rakip ${rv?.name ?? 'dükkan'} fiyatlarını kırdı ve kapısına “EN UCUZ BİZİZ” afişi astı. Müşterilerin bir kısmı oraya kayıyor.`,
        choices: [C('⚔️ Fiyat savaşına gir (tüm fiyatlar -%8)', 'Marjın erir.', 'risky'), hasGoods(sh!.lineId) ? C('💎 Kaliteye yaslan: premium tedarikçiye geç', 'Varlıklı semtte işe yarar.', 'neutral') : C('💎 Hizmete yaslan: daha özenli ilan, daha iyi takip', 'Varlıklı semtte işe yarar.', 'neutral'), C(`📣 Sadakat kampanyası (${fmtTL(P(s, 18000))})`, '', 'neutral', s.cash < P(s, 18000)), C('😌 Görmezden gel')],
      };
    },
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        const avg = Object.values(sh!.products).reduce((a, p) => a + p.priceMult, 0) / Math.max(1, Object.keys(sh!.products).length);
        setAllPrices(s, sh!.id, avg * 0.92);
        return [`${lt(sh!.lineId).svc ? 'Fiyat listesi' : lt(sh!.lineId).food ? 'Menü fiyatları' : 'Etiketler'} değişti. Bakalım kim önce pes edecek.`, 'neutral'];
      }
      if (i === 1) {
        if (!hasGoods(sh!.lineId)) {
          rep(sh!, 3);
          return ['Her müşteriye daha çok vakit ayırdın, ilanlarını yeniledin. Fark edenler fark eder.', 'neutral'];
        }
        const prem = suppliersFor(sh!.lineId).find((x) => x.id.endsWith('premium'));
        if (prem) setSupplier(s, sh!.id, prem.id);
        return ['Premium tedarikçiye geçtin. Fark edenler fark eder.', 'neutral'];
      }
      if (i === 2) {
        spend(s, P(s, 18000), 'marketing');
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'sadakat', until: s.day + 30, boost: 1.12, discount: 0 });
        aw(sh!, 6);
        return ['Müdavimlerine özel kartlar dağıtıldı.', 'good'];
      }
      return ['Kendi işine odaklandın.', 'neutral'];
    },
  },
  {
    id: 'rakip_devren',
    scope: 'shop',
    prepare: (s, sh, ctx) => {
      const rv = s.competitors.find((x) => x.id === ctx.compId);
      return rv ? { compId: rv.id, name: rv.name, cost: buyoutCompetitorCost(s, rv.id) } : null;
    },
    build: (s, c, sh) => ({
      title: 'Devren satılık!',
      icon: '🪧',
      text: `Rakibin ${c.name} zor durumda. Camına “DEVREN SATILIK” yazısı astı. Sahibi sana geldi: "${fmtTL(c.cost)}'ye her şeyiyle senin."`,
      choices: [C('🏪 Satın al, şuben olsun', 'Hazır müşterili yeni dükkan.', 'good', s.cash < c.cost), C('🔒 Satın al ve kapat', 'Müşterileri sana kalır.', 'neutral', s.cash < c.cost), C('Geçmiş olsun de')],
    }),
    resolve: (s, c, i) => {
      if (i === 2) return ['Başka biri aldı. Bakalım ne açacak.', 'neutral'];
      const comp = s.competitors.find((x) => x.id === c.compId);
      if (comp) comp.health = Math.min(comp.health, 30);
      const r = buyCompetitor(s, c.compId, i === 0);
      return [r.msg, r.ok ? 'good' : 'bad'];
    },
  },
  {
    id: 'zincir_acildi',
    scope: 'shop',
    build: (s, c, sh) => {
      const rv = s.competitors.find((x) => x.id === c.compId);
      return {
        title: 'Karşına zincir açıldı!',
        icon: '🏢',
        text: `${ek(getNb(sh!.nbId).name, 'de')} ${rv?.name ?? 'bir zincir'} şube açtı. Düşük fiyat, parlak tabela, açılış indirimi… Mahalle esnafı tedirgin.`,
        choices: [C('🏷️ Fiyatları %5 düşür'), C(`🤝 Mahalleliyle bağını güçlendir (${[hasVeresiye(sh!.lineId) ? 'veresiye' : '', askidaName(sh!.lineId) ? 'askıda' : 'hal hatır'].filter(Boolean).join(' + ')})`, 'Zincirin yapamayacağını yap.', 'good'), C('💎 Kaliteye ve hizmete yaslan', hasGoods(sh!.lineId) ? 'Premium tedarikçi.' : 'Daha özenli hizmet.', 'neutral'), C('Bekle gör')],
      };
    },
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        const avg = Object.values(sh!.products).reduce((a, p) => a + p.priceMult, 0) / Math.max(1, Object.keys(sh!.products).length);
        setAllPrices(s, sh!.id, avg * 0.95);
        return ['Fiyatlarını kırptın.', 'neutral'];
      }
      if (i === 1) {
        if (hasVeresiye(sh!.lineId)) sh!.veresiye = true;
        if (askidaName(sh!.lineId)) sh!.askidaEkmek = true;
        rep(sh!, 4);
        relAll(sh!, 5);
        return [hasVeresiye(sh!.lineId) ? '“Zincir veresiye yazmaz, hal hatır sormaz.” Mahalle senden yana.' : '“Zincir hal hatır sormaz.” Mahalle senden yana.', 'good'];
      }
      if (i === 2) {
        if (!hasGoods(sh!.lineId)) rep(sh!, 3);
        const prem = suppliersFor(sh!.lineId).find((x) => x.id.endsWith('premium'));
        if (prem) setSupplier(s, sh!.id, prem.id);
        return ['Kalite farkını ortaya koyacaksın.', 'neutral'];
      }
      return ['Endişeyle izliyorsun.', 'neutral'];
    },
  },
  {
    id: 'rakip_iftira',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && rivalsOf(s, sh).length && sh.reputation > 55 ? 0.0006 : 0),
    prepare: (s, sh) => {
      rep(sh!, -6);
      const rv = pick(rivalsOf(s, sh!));
      return { compId: rv.id, name: rv.name };
    },
    build: (s, c, sh) => ({
      title: 'Dedikodu yayılıyor',
      icon: '🗣️',
      text: `Mahallede “${ek(sh!.name, 'in')} ${GOSSIP[sh!.lineId] ?? (lt(sh!.lineId).food ? 'yemekleri bayatmış, mutfağı pislik içindeymiş' : 'malları bozukmuş, etiketleri değiştiriyorlarmış')}” dedikodusu dolaşıyor. Kaynağı belli: ${c.name}.`,
      choices: [C(`⚖️ İftiradan dava aç (${fmtTL(P(s, 25000))})`, '', 'risky', s.cash < P(s, 25000)), C(lt(sh!.lineId).food ? '📣 Açık mutfak günü düzenle' : '📣 Şeffaflık günü düzenle, herkes gelip görsün', 'Kendini kanıtla.', 'good'), C('🗣️ Sen de onu karala', 'Pis oyun. Geri tepebilir.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      const rv = s.competitors.find((x) => x.id === c.compId);
      if (i === 0) {
        spend(s, P(s, 25000), 'fines');
        if (chance(0.5)) {
          rep(sh!, 8);
          earn(s, P(s, 30000), 'income');
          if (rv) rv.reputation -= 10;
          return ['Davayı kazandın. Rakip tazminat ödedi ve özür diledi.', 'good'];
        }
        return ['Delil yetersiz. Dava düştü.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 3000), 'marketing');
        rep(sh!, 6);
        aw(sh!, 4);
        return ['Kapını sonuna kadar açtın. Mahalle kendi gözüyle gördü.', 'good'];
      }
      if (chance(0.5)) {
        if (rv) rv.reputation = clamp(rv.reputation - 15, 0, 100);
        return ['Karşı dedikodu tuttu. Rakibin müşterisi azaldı.', 'neutral'];
      }
      rep(sh!, -15);
      relAll(sh!, -8);
      return ['Yalanın ortaya çıktı. Artık iki dükkan da “dedikoducu” biliniyor.', 'bad'];
    },
  },

  // ------------------ AİLE & PATRON ------------------
  {
    id: 'amca_borc',
    scope: 'global',
    cooldown: 400,
    chance: (s) => (s.cash > P(s, 80000) ? 0.0007 : 0),
    prepare: (s) => ({ amount: Math.round(Math.min(s.cash * 0.4, P(s, randInt(30, 150) * 1000))) }),
    build: (s, c) => ({
      title: 'Amcan aradı',
      icon: '👴',
      text: `Amcan Rıza: "Yeğenim, senin işler iyiymiş maşallah. Benim bir ${fmtTL(c.amount)} işim var, üç aya kalmaz öderim. Aile değil miyiz?"`,
      choices: [C('🤝 Ver, aile bu', 'Geri gelir mi?', 'risky'), C(`Yarısını ver (${fmtTL(c.amount / 2)})`, '', 'neutral'), C('🙅 Veremem amca', 'Ailede laf olur.', 'neutral')],
    }),
    resolve: (s, c, i) => {
      if (i === 2) {
        stress(s, 6);
        return ['Amcan "Unutmam bunu!" diye telefonu kapattı. Annen de arayıp söylendi.', 'neutral'];
      }
      const amt = i === 0 ? c.amount : c.amount / 2;
      s.cash -= amt;
      s.scheduled.push({ day: s.day + randInt(70, 130), defId: 'amca_sonuc', ctx: { amount: amt } });
      return ['Amcan dualar ederek parayı aldı.', 'neutral'];
    },
  },
  {
    id: 'amca_sonuc',
    scope: 'global',
    build: (s, c) => {
      const paid = s.flags.amcaPaid ?? (s.flags.amcaPaid = chance(0.35));
      return paid
        ? { title: 'Amcan borcunu ödedi', icon: '👴', text: `Amcan Rıza kapıda: elinde ${fmtTL(c.amount)} ve bir kutu lokum. "Aile böyle olur!"`, choices: OK }
        : {
            title: 'Amcan ortadan kayboldu',
            icon: '🫥',
            text: `Amcan Rıza'nın telefonları kapalı. Meğer aynı hikâyeyle kuzenlerden de para toplamış ve Antalya'ya taşınmış. ${fmtTL(c.amount)} gitti.`,
            choices: [C('😤 Peşine düş, avukata ver', 'Masraflı. Aile içi dava…', 'risky'), C('😔 Kader de, sil at')],
          };
    },
    resolve: (s, c, i) => {
      const paid = s.flags.amcaPaid;
      delete s.flags.amcaPaid;
      if (paid) {
        s.cash += c.amount;
        return ['Akrabalık bağın güçlendi.', 'good'];
      }
      s.month.theft += c.amount;
      if (i === 0) {
        spend(s, P(s, 15000), 'fines');
        stress(s, 10);
        if (chance(0.35)) {
          s.cash += c.amount * 0.6;
          return ['İcra yoluyla paranın bir kısmı geri alındı ama bayramlarda artık ayrı masalardasınız.', 'neutral'];
        }
        return ['Avukat masrafı da cabası. Amcan “mal varlığı yok” çıktı.', 'bad'];
      }
      stress(s, 5);
      return ['Ders aldın: Aileyle bile yazılı anlaş.', 'bad'];
    },
  },
  {
    id: 'amca_yatirim',
    scope: 'global',
    cooldown: 500,
    chance: (s) => (s.cash > P(s, 300000) && s.day > 200 ? 0.0005 : 0),
    prepare: (s) => ({ amount: Math.round(Math.min(s.cash * 0.5, P(s, randInt(100, 400) * 1000))) }),
    build: (s, c) => ({
      title: '“Garantili” iş teklifi',
      icon: '🚛',
      text: `Amcan Rıza bir “tanıdık”la geldi: "Gümrükte kalmış bir tır mal var, yarı fiyatına alıp satacağız. ${fmtTL(c.amount)} koy, iki ayda ikiye katla! Garantili, güven bana."`,
      choices: [C('💰 Hepsini yatır', 'Ya tutarsa?', 'risky'), C(`Küçük bir miktar yatır (${fmtTL(c.amount / 4)})`, '', 'risky'), C('🙅 Bu işte bir bit yeniği var', '', 'good')],
    }),
    resolve: (s, c, i) => {
      if (i === 2) return ['Haftalar sonra “tanıdık”ın dolandırıcılıktan arandığını öğrendin. İyi ki girmemişsin!', 'good'];
      const amt = i === 0 ? c.amount : c.amount / 4;
      if (chance(0.22)) {
        s.cash += amt;
        s.month.income += amt;
        return [`İnanılmaz ama tuttu! ${fmtTL(amt)} kâr ettin. Amcan “Ben demiştim!” diye gezip duruyor.`, 'good'];
      }
      s.cash -= amt;
      s.month.theft += amt;
      stress(s, 15);
      return [`Tır hiç gelmedi. “Tanıdık” kayıp, amcan ise “ben de kandırıldım” diyor. ${fmtTL(amt)} buhar oldu.`, 'bad'];
    },
  },
  {
    id: 'kuzen_dugun',
    scope: 'global',
    cooldown: 300,
    chance: () => 0.0008,
    build: (s) => ({
      title: 'Kuzenin düğünü',
      icon: '💒',
      text: 'Kuzeninin düğünü cumartesi. Bütün aile orada olacak. Takı töreninde herkes ne takacağına bakıyor.',
      choices: [
        C(`💍 Git, çeyrek altın tak (${fmtTL(P(s, 12000))})`, 'Aile mutlu, stres düşer.', 'good'),
        C('🙄 Dükkan açık, gidemem', 'Aile kırılır.', 'neutral'),
        C(`🌙 Akşam kepengi indirince salona yetiş (${fmtTL(P(s, 6000))})`, 'Takıya değil, halaya yetişirsin.', 'neutral'),
      ],
    }),
    resolve: (s, c, i) => {
      if (i === 2) {
        spend(s, P(s, 6000), 'other');
        stress(s, -4);
        return ['Takı töreni bitmişti ama halaya yetiştin. Teyzen "geldin ya, o yeter" dedi.', 'good'];
      }
      if (i === 0) {
        spend(s, P(s, 12000), 'other');
        stress(s, -8);
        return ['Halay çektin, hasret giderdin. İyi geldi.', 'good'];
      }
      stress(s, 6);
      return ['Annen bir hafta seninle konuşmadı.', 'neutral'];
    },
  },
  {
    id: 'aile_tatil',
    scope: 'global',
    cooldown: 200,
    chance: (s) => (s.owner.stress > 55 && s.owner.awayUntil <= s.day ? 0.0018 : 0),
    build: (s) => ({
      title: 'Ailen tatil istiyor',
      icon: '🏖️',
      text: '"Yıllardır tatile çıkmadık! Bir hafta Ege\'ye gidelim, dükkan bir hafta da sensiz dönsün." Haklılar mı?',
      choices: [
        C(`🏖️ Git (7 gün, ${fmtTL(P(s, 30000))})`, pl(s, 'Stres ciddi düşer. Dükkanlar emanette.', 'Stres ciddi düşer. Dükkan emanette.'), 'good'),
        C('😩 Gidemem', 'Stres ve aile gerginliği.', 'bad'),
        C(`🚗 Hafta sonu kaçamağı yap (2 gün, ${fmtTL(P(s, 9000))})`, 'Biraz nefes, dükkan kısa süre emanette.', 'neutral'),
      ],
    }),
    resolve: (s, c, i) => {
      if (i === 2) {
        spend(s, P(s, 9000), 'other');
        s.owner.awayUntil = s.day + 2;
        s.owner.awayReason = 'tatil';
        stress(s, -4);
        return ['Yakındaki bir koyda iki gün… Aile "bir dahakine bir hafta" diye söz aldı.', 'good'];
      }
      if (i === 0) {
        spend(s, P(s, 30000), 'other');
        s.owner.awayUntil = s.day + 7;
        s.owner.awayReason = 'tatil';
        return ['Bavullar hazır! Bir hafta telefona bakmamaya çalışacaksın.', 'good'];
      }
      stress(s, 10);
      return ['Evde soğuk savaş başladı.', 'bad'];
    },
  },
  {
    id: 'saglik_uyari',
    scope: 'global',
    cooldown: 120,
    chance: (s) => (s.owner.stress > 75 ? 0.004 : 0),
    build: () => ({
      title: 'Doktor uyarısı',
      icon: '🩺',
      text: 'Rutin kontrolde tansiyonun çok yüksek çıktı. Doktor: "Böyle giderse kalp krizi kapıda. İki hafta tam dinlenme şart."',
      choices: [C('🛌 İki hafta dinlen', 'Stres çok düşer.', 'good'), C('💊 İlaç yaz, devam ederim', 'Risk sende.', 'risky')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        s.owner.awayUntil = s.day + 14;
        s.owner.awayReason = 'tatil';
        return [pl(s, 'Telefonunu kapattın. Dükkanlar iki hafta sensiz.', 'Telefonunu kapattın. Dükkan iki hafta sensiz.'), 'good'];
      }
      stress(s, -5);
      return ['Haplar biraz rahatlattı ama sorun çözülmedi.', 'neutral'];
    },
  },
  {
    id: 'hastane',
    scope: 'global',
    build: (s) =>
      s.owner.hospitalizations === 0
        ? { title: 'Acil servis!', icon: '🚑', text: 'Gece göğsünde bir sıkışmayla uyandın. Ambulans geldi. Hafif bir kalp krizi geçirdin. Doktorlar iki hafta yatak istirahati verdi.', choices: OK }
        : {
            title: 'İkinci kriz',
            icon: '🚑',
            text: 'Yine hastanedesin. Kardiyolog net konuştu: "Ya bu tempoyu bırakırsın, ya da bir dahakine ayağa kalkamayabilirsin."',
            choices: [C('🌅 Her şeyi bırak, sağlığına odaklan', 'Oyun biter.', 'neutral'), C('👔 Yöneticilere devret, geri çekil', 'Dükkanlarda çalışmayı bırakırsın.', 'good'), C('💪 Devam ediyorum', 'Üçüncüsü affetmez.', 'bad')],
          },
    resolve: (s, c, i) => {
      s.owner.hospitalizations += 1;
      spend(s, P(s, 40000), 'other');
      s.owner.awayUntil = s.day + 14;
      s.owner.awayReason = 'hastane';
      s.owner.stress = 40;
      if (s.owner.hospitalizations === 1) return ['Geçmiş olsun. Bu bir uyarıydı.', 'bad'];
      if (i === 0) {
        finishGame(s, 'saglik');
        return ['…', 'neutral'];
      }
      if (i === 1) {
        s.owner.shopId = null;
        s.owner.stress = 20;
        return ['Artık sadece uzaktan yönetiyorsun. İşler aksayabilir ama hayattasın.', 'neutral'];
      }
      s.owner.stress = 55;
      if (s.owner.hospitalizations >= 3) finishGame(s, 'saglik');
      return ['İnatçısın… Umarım pişman olmazsın.', 'bad'];
    },
  },
  {
    id: 'piyango',
    scope: 'global',
    cooldown: 365,
    chance: () => 0.0005,
    build: (s) => ({
      title: 'Piyango bileti',
      icon: '🎟️',
      text: 'Seyyar piyangocu her zamanki gibi uğradı: "Bu sefer kesin çıkar, son bilet!"',
      choices: [C(`🎟️ Bir bilet al (${fmtTL(P(s, 500))})`), C('Gerek yok'), C(`🤝 Komşu esnafla ortak bilet al (${fmtTL(P(s, 500))})`, 'Çıkarsa bölüşürsünüz, çıkmazsa birlikte gülersiniz.')],
    }),
    resolve: (s, c, i) => {
      if (i === 1) return ['Piyangocu omuz silkip gitti.', 'neutral'];
      if (i === 2) {
        spend(s, P(s, 500), 'other');
        for (const sh of s.shops) relAll(sh, 2);
        if (chance(0.02)) {
          const w = Math.round(P(s, randInt(500, 2000) * 1000) / 4);
          s.cash += w;
          s.month.income += w;
          return [`ÇARŞI ÇILDIRDI! Ortak bilete büyük ikramiye çıktı; payına ${fmtTL(w)} düştü.`, 'good'];
        }
        return ['Bilet boş çıktı. Çay ocağında herkes "bir dahakine" diye güldü; komşulukta kâr var.', 'neutral'];
      }
      spend(s, P(s, 500), 'other');
      if (chance(0.02)) {
        const w = P(s, randInt(500, 2000) * 1000);
        s.cash += w;
        s.month.income += w;
        return [`İNANILMAZ! Büyük ikramiye: ${fmtTL(w)}!`, 'good'];
      }
      if (chance(0.15)) {
        s.cash += P(s, 1000);
        return ['Amorti çıktı! Paran iki katına çıktı (sayılır).', 'neutral'];
      }
      return ['Boş çıktı. Klasik.', 'neutral'];
    },
  },

  // ------------------ TEDARİK ------------------
  {
    id: 'sevkiyat_gecikme',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 45,
    // yalnızca gerçek bir sipariş gecikince açılır (sipariş bilgisi olmadan fiyat hesaplanamaz)
    prepare: (_s, _sh, c) => (c.orderId && c.value > 0 ? c : null),
    build: (s, c, sh) => {
      const sup = SUPPLIER_MAP[sh!.supplierId];
      return {
        title: lt(sh!.lineId).goods === 'mal' ? 'Mal gecikiyor' : 'Malzeme gecikiyor',
        icon: '🚚',
        text: `${sup?.name ?? 'Tedarikçi'} aradı: "Kamyon yolda kaldı, ${lt(sh!.lineId).goods === 'mal' ? 'malın' : 'malzemen'} ${c.delay} gün gecikecek." ${isServiceLine(sh!.lineId) ? 'Malzemen azalabilir.' : lt(sh!.lineId).food ? 'Bazı ürünler bitebilir.' : 'Raflar boşalabilir.'}`,
        choices: [C('⏳ Bekle'), C(`📞 Alternatif toptancıdan acil al (+${fmtTL(c.value * 0.25)})`, 'Yarın sabah gelir.', 'neutral', s.cash < c.value * 0.25), C('😠 Telefonda ağzına geleni söyle', 'İlişki bozulur. Belki hızlanır.', 'risky')],
      };
    },
    resolve: (s, c, i, sh) => {
      const o = sh!.orders.find((x) => x.id === c.orderId);
      const rel = s.suppliers[sh!.supplierId];
      if (i === 1 && o) {
        spend(s, c.value * 0.25, 'other');
        o.arriveDay = s.day + 1;
        return [`Başka toptancıdan pahalıya aldın. Yarın ${lt(sh!.lineId).goods === 'mal' ? 'raflar' : 'dolaplar'} dolu.`, 'neutral'];
      }
      if (i === 2) {
        if (rel) rel.relation = clamp(rel.relation - 15, 0, 100);
        if (o && chance(0.5)) {
          o.arriveDay = Math.max(s.day + 1, o.arriveDay - 1);
          return ['Bağırış işe yaradı. Bir gün erken getirecekler. Ama soğuk bir “tamam” dediler.', 'neutral'];
        }
        return [`Bağırdın, çağırdın. ${lt(sh!.lineId).goods === 'mal' ? 'Mal' : 'Malzeme'} yine geç gelecek ve artık sana küs.`, 'bad'];
      }
      return ['Bekliyorsun.', 'neutral'];
    },
  },
  {
    id: 'bozuk_mal',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 40,
    chance: (s, sh) => (goodsLine(sh) ? 0.0012 * ((SUPPLIER_MAP[sh!.supplierId]?.quality ?? 3) <= 2 ? 2.5 : 1) : 0),
    prepare: (s, sh) => ({ value: Math.round(goodsValue(sh!) * randRange(0.04, 0.1)) }),
    build: (s, c, sh) => ({
      title: 'Sevkiyatta bozuk mal',
      icon: '📦',
      text: `Gelen kolilerin bir kısmı ezik, ${sh!.lineId === 'cicekci' ? 'bir kısmındaki çiçekler solmuş' : skLine(sh) ? 'bir kısmının tarihi yakın' : 'bir kısmının içi hasarlı'}. Yaklaşık ${fmtTL(c.value)} değerinde. Sevkiyatçı "imzala abi, sonra konuşuruz" diyor.`,
      choices: [C('↩️ Geri gönder', lt(sh!.lineId).food ? 'Birkaç gün malzeme kısıtlı olur.' : 'Raf biraz boş kalır.', 'neutral'), C('💬 İndirim iste', 'İlişkiye bağlı.', 'neutral'), C(lt(sh!.lineId).food ? '🤐 Sesini çıkarma, mutfakta kullan' : '🤐 Sesini çıkarma, rafa koy', skLine(sh) ? 'SKT riski artar.' : 'Müşteri şikayeti riski artar.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      const rel = s.suppliers[sh!.supplierId];
      if (i === 0) {
        lossGoods(sh!, 0.06);
        if (rel) rel.relation = clamp(rel.relation - 3, 0, 100);
        return ['Mal geri gitti, parası mahsup edildi.', 'neutral'];
      }
      if (i === 1) {
        if (rel && rel.relation >= 45 && chance(0.7)) {
          earn(s, c.value * 0.6, 'income');
          return ['Tedarikçi mahcup oldu, faturadan düştü.', 'good'];
        }
        if (rel) rel.relation = clamp(rel.relation - 5, 0, 100);
        return ['"Bizden çıkarken sağlamdı" dedi. Tartışma uzadı.', 'bad'];
      }
      sh!.expiredRisk = clamp(sh!.expiredRisk + 15, 0, 100);
      rep(sh!, -2);
      return [lt(sh!.lineId).food ? 'Tarihi yakın malzeme mutfağa girdi… müşteriler lezzetteki farkı fark ediyor.' : 'Ezik kutular rafta… müşteriler fark ediyor.', 'bad'];
    },
  },
  {
    id: 'skt_yakin_firsat',
    scope: 'shop',
    cooldown: 90,
    chance: (s, sh) => (skLine(sh) ? 0.001 : 0),
    prepare: (s, sh) => ({ value: Math.round(goodsValue(sh!) * 0.3 + P(s, 5000)) }),
    build: (s, c) => ({
      title: 'Tarihi yakın mal kelepiri',
      icon: '🏷️',
      text: `Toptancı fısıldadı: "Son kullanma tarihi bir haftaya yakın mallar var, yarı fiyatına. ${fmtTL(c.value)}'lik mal ${fmtTL(c.value / 2)}'ye senin."`,
      choices: [C('🛒 Satın al, hızlı satarım', 'Marj güzel. SKT riski artar.', 'risky', s.cash < c.value / 2), C('🙅 Almam')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Pas geçtin.', 'neutral'];
      s.cash -= c.value / 2;
      let added = 0;
      for (const cat of activeCategories(s, sh!)) {
        if (cat.service || cat.perish < 0.02) continue;
        const p = sh!.products[cat.id];
        const uc = unitCost(s, sh!, cat) * 0.5;
        const qty = p.avgSales * 2;
        const total = p.stock * p.avgCost + qty * uc;
        p.stock += qty;
        p.avgCost = total / p.stock;
        added += qty * uc;
      }
      if (added < c.value / 2) earn(s, c.value / 2 - added, 'income');
      sh!.expiredRisk = clamp(sh!.expiredRisk + 12, 0, 100);
      return [lt(sh!.lineId).food ? 'Dolaplar ucuz malzemeyle doldu. SKT kontrolüne dikkat!' : 'Raflar ucuz malla doldu. SKT kontrolüne dikkat!', 'neutral'];
    },
  },
  {
    id: 'tedarikci_zam',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 150,
    chance: (s, sh) => (sh && hasGoods(sh.lineId) ? 0.0008 : 0),
    build: (s, c, sh) => ({
      title: 'Tedarikçiden zam',
      icon: '📈',
      text: `${SUPPLIER_MAP[sh!.supplierId]?.name} yeni fiyat listesini yolladı: Tüm ${lt(sh!.lineId).svc ? 'malzemelerde' : 'ürünlerde'} %8 ek zam. "Mazot, kur, işçilik… biz de çaresiziz."`,
      choices: [C('Kabul et'), C('🤝 Pazarlık et', '%50 şansla yarıya iner.', 'risky'), C('🔄 Tedarikçi değiştir (standart toptancı)')],
    }),
    resolve: (s, c, i, sh) => {
      const rel = s.suppliers[sh!.supplierId];
      if (i === 2) {
        const alt = suppliersFor(sh!.lineId).find((x) => x.id !== sh!.supplierId && x.id.endsWith('standart')) ?? suppliersFor(sh!.lineId).find((x) => x.id !== sh!.supplierId);
        if (alt) setSupplier(s, sh!.id, alt.id);
        return [`Artık ${alt?.name} ile çalışıyorsun.`, 'neutral'];
      }
      if (!rel) return ['…'];
      const hike = i === 1 && chance(0.5) ? 0.04 : 0.08;
      rel.discount = Math.min(rel.discountUntil > s.day ? rel.discount : 0, 0) - hike;
      rel.discountUntil = s.day + 150;
      return [hike === 0.04 ? 'Zam %4’te kaldı.' : '%8 zam kesinleşti.', hike === 0.04 ? 'neutral' : 'bad'];
    },
  },
  {
    id: 'sevkiyatci_kavga',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 90,
    chance: (s, sh) => (goodsLine(sh) ? 0.0008 : 0),
    build: (s, c, sh) => ({
      title: 'Sevkiyatçıyla gerginlik',
      icon: '🚛',
      text: `Sevkiyat şoförü kamyonu dükkanın önüne çift sıra park etti, malları kaldırıma yığdı ve "Ben taşımam, sen taşı" diyor. Komşular da korna çalıyor.`,
      choices: [C('🍵 Sakinleştir, çay ver', 'İlişki iyileşir.', 'good'), C('😡 Kavga et', 'Komşular da izliyor…', 'bad'), C('📞 Firmasına şikayet et', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      const rel = s.suppliers[sh!.supplierId];
      if (i === 0) {
        if (rel) rel.relation = clamp(rel.relation + 5, 0, 100);
        return ['Çayı içince yumuşadı, malları içeri taşıdı.', 'good'];
      }
      if (i === 1) {
        if (rel) rel.relation = clamp(rel.relation - 15, 0, 100);
        relAll(sh!, -3);
        stress(s, 4);
        return ['Ağız dalaşı sokağın gündemi oldu. Sonraki sevkiyatlar aksayabilir.', 'bad'];
      }
      if (rel) rel.relation = clamp(rel.relation - 4, 0, 100);
      return ['Firma özür diledi, şoförü değiştireceklerini söyledi.', 'neutral'];
    },
  },
  {
    id: 'kacak_mal',
    scope: 'shop',
    cooldown: 250,
    chance: (s, sh) => (sh && ['bakkal', 'kuruyemis', 'telefon', 'kahve'].includes(sh.lineId) ? 0.0006 : 0),
    prepare: (s) => ({ profit: P(s, randInt(20, 60) * 1000), what: pick(['bandrolsüz sigara', 'kaçak çay', 'faturasız telefon aksesuarı', 'gümrüksüz parfüm']) }),
    build: (s, c) => ({
      title: 'Kaçak mal teklifi',
      icon: '🕶️',
      text: `Tanımadığın biri arka kapıya geldi: "${c.what[0].toUpperCase() + c.what.slice(1)} var, yarı fiyatına. Kimse anlamaz, ${fmtTL(c.profit)} temiz kâr."`,
      choices: [C('💰 Malı satın al', 'Yakalanırsan ağır ceza ve sicil.', 'bad'), C('🙅 Reddet, almam'), C('🚓 Polise ihbar et', 'Doğrusu. Adamlar kızabilir.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        s.cash += c.profit;
        s.month.income += c.profit;
        if (chance(0.3)) s.scheduled.push({ day: s.day + randInt(10, 60), defId: 'kacak_baskin', shopId: sh!.id, ctx: { what: c.what } });
        return ['Mallar depoya girdi, para cebe…', 'neutral'];
      }
      if (i === 1) return ['Adam omuz silkip gitti.', 'neutral'];
      rep(sh!, 3);
      if (chance(0.2)) s.scheduled.push({ day: s.day + randInt(3, 15), defId: 'camlar_kirildi', shopId: sh!.id, ctx: { revenge: true } });
      return ['Polis operasyon düzenledi. Emniyetten teşekkür aldın.', 'good'];
    },
  },
  {
    id: 'kacak_baskin',
    scope: 'shop',
    prepare: (s) => ({ fine: P(s, randInt(80, 200) * 1000) }),
    build: (s, c, sh) => ({
      title: 'Kaçakçılık baskını!',
      icon: '🚨',
      text: `Polis ve gümrük muhafaza ekipleri ${ek(sh!.name, 'e')} baskın yaptı. Depoda ${c.what} bulundu. Para cezası ${fmtTL(c.fine)} ve hakkında soruşturma.`,
      choices: [C('💳 Cezayı öde'), C(`⚖️ Avukat tut (${fmtTL(P(s, 40000))})`, 'Cezayı azaltabilir.', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      s.owner.criminalRecord += 1;
      rep(sh!, -15);
      closeFor(s, sh!, 3, 'Mühürlendi (kaçak mal)');
      if (i === 1) {
        spend(s, P(s, 40000), 'fines');
        if (chance(0.5)) {
          spend(s, c.fine * 0.5, 'fines');
          return ['Avukat cezayı yarıya indirdi ama dükkan 3 gün mühürlü kaldı.', 'bad'];
        }
      }
      spend(s, c.fine, 'fines');
      if (s.owner.criminalRecord >= 4) finishGame(s, 'hapis');
      return ['Ceza ödendi, sicilin kirlendi. Mahalle her şeyi duydu.', 'bad'];
    },
  },

  // ------------------ MAKRO ------------------
  {
    id: 'kur_soku',
    scope: 'global',
    build: (s) => {
      // raf satan dükkan yoksa (sadece hizmet ya da yemek) etiket ve stokçuluk seçeneği olmaz
      const retail = s.shops.some((x) => !lt(x.lineId).svc && !lt(x.lineId).food);
      const svcOnly = s.shops.every((x) => lt(x.lineId).svc);
      return {
        title: 'Kur şoku!',
        icon: '💱',
        text: retail
          ? 'Dolar bir gecede fırladı. Toptancılar fiyat vermiyor, müşteriler panikle stok yapıyor. Raftaki malların etiketlerini ne yapacaksın?'
          : svcOnly
            ? 'Dolar bir gecede fırladı. Malzeme fiyatları her gün değişiyor, müşteriler cebini kolluyor. Fiyat listeni ne yapacaksın?'
            : 'Dolar bir gecede fırladı. Toptancılar fiyat vermiyor, malzeme her gün zamlanıyor. Menü fiyatlarını ne yapacaksın?',
        choices: [
          C(retail ? '🏷️ Etiketleri hemen yeni fiyata göre güncelle (+%10)' : svcOnly ? '🏷️ Fiyat listesini hemen güncelle (+%10)' : '🏷️ Menüyü hemen yeni fiyata göre güncelle (+%10)', 'Kâr korunur, müşteri tepkili.', 'neutral'),
          C('🤝 Fiyatları bir süre sabit tut', 'Marj erir, itibar artar.', 'good'),
          ...(retail ? [C('📦 Malı depoda sakla, fiyat oturunca sat', 'Stokçuluk: yakalanırsan ceza.', 'bad')] : []),
        ],
      };
    },
    resolve: (s, c, i) => {
      if (i === 0) {
        for (const sh of s.shops) {
          for (const p of Object.values(sh.products)) p.priceMult = clamp(p.priceMult * 1.1, 0.6, 2.5);
          sh.priceShock = clamp(sh.priceShock + 0.05, 0, 0.15);
        }
        return [s.shops.some((x) => !lt(x.lineId).svc && !lt(x.lineId).food) ? 'Etiketçi tabancası durmadı. Bazı müşteriler söylendi.' : 'Yeni fiyatlar asıldı. Bazı müşteriler söylendi.', 'neutral'];
      }
      if (i === 1) {
        for (const sh of s.shops) rep(sh, 6);
        return ['“Bu esnaf fırsatçı değil” lafı yayıldı.', 'good'];
      }
      if (chance(0.4)) {
        const f = P(s, 50000) * Math.max(1, s.shops.length);
        spend(s, f, 'fines');
        for (const sh of s.shops) rep(sh, -10);
        return [`Ticaret Bakanlığı denetiminde stokçuluk tespit edildi: ${fmtTL(f)} ceza!`, 'bad'];
      }
      const gain = s.shops.reduce((a, sh) => a + goodsValue(sh), 0) * 0.15;
      earn(s, gain, 'income');
      return [`Fiyatlar oturunca sattın: ${fmtTL(gain)} ekstra kâr.`, 'neutral'];
    },
  },
  {
    id: 'salgin',
    scope: 'global',
    build: (s) => ({
      title: 'Salgın ilan edildi',
      icon: '😷',
      text: 'Dünya Sağlık Örgütü küresel salgın ilan etti. Kısıtlamalar başlıyor: Kafeler, restoranlar sadece paket servis. İnsanlar evden çıkmıyor. Gıda ve temel ihtiyaçta ise talep patlıyor.',
      choices: [C(pl(s, '🛵 Tüm dükkanları paket servis uygulamasına aç (Kurye Kuşu)', '🛵 Dükkanı paket servis uygulamasına aç (Kurye Kuşu)'), 'Kurulum maliyeti var. Kayıpları çok azaltır.', 'good'), C('🏠 Personeli ücretsiz izne çıkar', 'Maaş tasarrufu. Moral çöker.', 'risky'), C('🙏 Dayan, bekle')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        let n = 0;
        for (const sh of s.shops) {
          if (sh.platforms.length) continue;
          const p = PLATFORMS.find((x) => x.id === 'kuryekusu' && x.lines.includes(sh.lineId)) ?? PLATFORMS.find((x) => x.lines.includes(sh.lineId) && x.minRating === 0);
          if (p && joinPlatform(s, sh.id, p.id).ok) n++;
        }
        s.scheduled.push({ day: s.day + 25, defId: 'salgin_destek', ctx: {} });
        return [`${n} dükkan online siparişe açıldı. Kuryeler yolda!`, 'good'];
      }
      if (i === 1) {
        let saved = 0;
        for (const sh of s.shops)
          for (const st of sh.staff) {
            saved += st.wage * 0.5;
            st.morale = clamp(st.morale - 25, 0, 100);
          }
        earn(s, saved, 'income');
        s.scheduled.push({ day: s.day + 25, defId: 'salgin_destek', ctx: {} });
        return [`Personel ücretsiz izinde; ${fmtTL(saved)} tasarruf. Moraller yerlerde.`, 'neutral'];
      }
      s.scheduled.push({ day: s.day + 25, defId: 'salgin_destek', ctx: {} });
      return ['Maskeler takıldı, dezenfektanlar kapıya kondu.', 'neutral'];
    },
  },
  {
    id: 'salgin_destek',
    scope: 'global',
    build: (s) => ({
      title: 'Esnafa destek paketi',
      icon: '🏛️',
      text: `Hükümet salgından etkilenen esnafa kira ve hibe desteği açıkladı. Dükkan başına ${fmtTL(P(s, 30000))}.`,
      choices: [C('📝 e-Devlet’ten başvur'), C('Gerek yok')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        const amt = P(s, 30000) * Math.max(1, s.shops.length) * (s.taxPolicy === 2 ? 0.4 : 1);
        earn(s, amt, 'income');
        return [s.taxPolicy === 2 ? `Beyan ettiğin ciro düşük olduğundan az destek çıktı: ${fmtTL(amt)}.` : `Destek hesabına yattı: ${fmtTL(amt)}.`, 'good'];
      }
      return ['Başvurmadın.', 'neutral'];
    },
  },
  {
    id: 'asgari_ucret',
    scope: 'global',
    build: (s, c) => ({
      title: 'Asgari ücret zammı',
      icon: '💼',
      text: `Asgari ücrete %${Math.round(c.hike * 100)} zam geldi. Asgari ücretlilerin maaşı yasal olarak yükselecek. Diğer çalışanlar da senden bir şey bekliyor.`,
      choices: [C(`📈 Herkese %${Math.round(c.hike * 100)} zam`, 'Moral yükselir, maliyet artar.', 'good'), C('⚖️ Sadece yasal minimumu uygula', 'Kıdemliler küser.', 'neutral'), C(pl(s, '✂️ Kadroyu daralt (kalabalık dükkanlardan birer kişi)', '✂️ Kadroyu daralt (bir kişi çıkar)'), 'Tasarruf. Kapasite düşer.', 'risky')],
    }),
    resolve: (s, c, i) => {
      for (const sh of s.shops)
        for (const st of sh.staff) {
          if (i === 0) {
            // asgari ücretten çalışan sigortalılar yasal zammı ay başında zaten aldı: üstüne bir daha eklenmez
            if (!st.insured || st.role === 'cirak' || st.wage > s.econ.minWage * 1.001) st.wage = Math.round(st.wage * (1 + c.hike));
            st.morale = clamp(st.morale + 10, 0, 100);
          } else if (st.wage > s.econ.minWage * 1.05) st.morale = clamp(st.morale - 10, 0, 100);
        }
      if (i === 2) {
        let n = 0;
        for (const sh of s.shops) {
          if (sh.staff.length > 2) {
            const st = [...sh.staff].sort((a, b) => a.skill - b.skill)[0];
            spend(s, severance(s, st), 'wages');
            sh.staff = sh.staff.filter((x) => x.id !== st.id);
            n++;
          }
        }
        return [`${n} kişi işten çıkarıldı. Kalanlar tedirgin.`, 'neutral'];
      }
      return [i === 0 ? 'Ekip mutlu. Maliyetler arttı.' : 'Yasal zorunluluk yerine getirildi.', 'neutral'];
    },
  },
  {
    id: 'deprem',
    scope: 'global',
    prepare: (s, sh, ctx) => {
      const mine = s.shops.filter((x) => x.cityId === ctx.cityId);
      let dmg = 0;
      for (const x of mine) {
        const d = Math.round(P(s, getLine(x.lineId).tiers[x.tier].cost * randRange(0.05, 0.25)));
        dmg += d;
        closeFor(s, x, randInt(3, 15), 'Deprem hasarı');
        x.decor.condition = Math.max(10, x.decor.condition - 40);
        insurePayout(s, x, d);
      }
      return { cityId: ctx.cityId, dmg, n: mine.length };
    },
    build: (s, c) => ({
      title: `${ek(getCity(c.cityId).name, 'de')} deprem`,
      icon: '🌍',
      text:
        c.n > 0
          ? `${ek(getCity(c.cityId).name, 'de')} büyük bir deprem oldu. ${c.n} dükkanın hasar gördü (toplam ${fmtTL(c.dmg)}). Bir süre kapalı kalacaklar. Şehir yas ve dayanışma içinde.`
          : `${ek(getCity(c.cityId).name, 'de')} büyük bir deprem oldu. Ülke yasta. Her yerden yardım seferberliği başladı.`,
      choices: [
        ...(c.n > 0 ? [C(pl(s, '🤲 Dükkanlarını yardım dağıtım noktası yap', '🤲 Dükkanını yardım dağıtım noktası yap'), 'Bir süre kapalı kalırsın. Gönüller kazanılır.', 'good')] : []),
        C(`💝 Yardım kampanyasına bağış yap (${fmtTL(P(s, 50000))})`, '', 'good', s.cash < P(s, 50000)),
        C('Kendi işine odaklan'),
      ],
    }),
    resolve: (s, c, i) => {
      const hasShops = c.n > 0;
      if (hasShops) spend(s, c.dmg, 'repairs');
      const idx = hasShops ? i : i + 1;
      if (idx === 0) {
        for (const x of s.shops.filter((y) => y.cityId === c.cityId)) {
          closeFor(s, x, 7, 'Yardım noktası');
          rep(x, 15);
          aw(x, 10);
          relAll(x, 10);
        }
        return [`${pl(s, 'Dükkanların', 'Dükkanın')} battaniye, su, gıda dağıttı. Bu şehir seni unutmayacak.`, 'good'];
      }
      if (idx === 1) {
        spend(s, P(s, 50000), 'other');
        for (const x of s.shops) rep(x, 4);
        return ['Bağışın ulaştı.', 'good'];
      }
      return ['Hayat devam ediyor…', 'neutral'];
    },
  },

  // ------------------ FİNANS KRİZLERİ ------------------
  {
    id: 'icra',
    scope: 'global',
    build: (s, c) => {
      const deficit = -s.cash - overdraftLimit(s) * 0.5;
      const worst = [...s.shops].sort((a, b) => a.lastMonth.profit - b.lastMonth.profit)[0];
      return {
        title: c.strike >= 2 ? 'Son uyarı: İflasın eşiğindesin' : 'Kasa eksiye düştü, icra kapıda',
        icon: '⚠️',
        text: `Hesabın limitin de altında: ${fmtTL(s.cash)}. ${s.shops.some((x) => hasGoods(x.lineId)) ? 'Tedarikçiler' : 'Alacaklılar'} ve bankalar icra takibi başlattı (uyarı ${c.strike}/3). Ne yapacaksın?`,
        choices: [
          C(worst ? `🔻 ${ek(worst.name, 'i')} devret (~${fmtTL(sellValue(s, worst))})` : 'Devredecek dükkan yok', 'Küçülerek ayakta kal.', 'neutral', !worst || s.shops.length <= 1),
          C(`🕶️ Tefeciden borç al (${fmtTL(Math.max(P(s, 50000), deficit))})`, 'Aylık %12 faiz…', 'bad'),
          C('🤝 Aileden/mahalleden ortak bul', 'Payın azalır, nakit girer.', 'neutral', s.company.ownership <= 0.55),
          C('🏳️ İflas bayrağını çek', 'Oyun biter.', 'bad'),
          C('🙏 Bu ay toparlarım', c.strike >= 2 ? 'Üçüncü uyarıda iflas!' : 'Riskli.', 'risky'),
        ],
      };
    },
    resolve: (s, c, i) => {
      if (i === 0) {
        const worst = [...s.shops].sort((a, b) => a.lastMonth.profit - b.lastMonth.profit)[0];
        if (worst) closeShop(s, worst.id, 'Borç nedeniyle devredildi');
        return ['Acı ama gerekli bir karar. Kalan dükkanlarına odaklan.', 'neutral'];
      }
      if (i === 1) {
        const off = loanOffers(s).find((o) => o.kind === 'tefeci')!;
        const deficit = -s.cash - overdraftLimit(s) * 0.5;
        takeLoan(s, off, Math.max(P(s, 50000), Math.min(off.max, deficit)), 6);
        return ['Tefeci parayı saydı: "Ayın biri, unutma."', 'bad'];
      }
      if (i === 2) {
        const off = partnerOffers(s).find((o) => o.kind === 'aile' || o.kind === 'mahalle');
        if (off) {
          const r = acceptPartner(s, { ...off, available: true });
          return [r.msg, r.ok ? 'neutral' : 'bad'];
        }
        return ['Kimse ortak olmak istemedi.', 'bad'];
      }
      if (i === 3) {
        finishGame(s, 'iflas');
        return ['…', 'bad'];
      }
      if (c.strike >= 3) finishGame(s, 'iflas');
      return ['Dişini sıkacaksın.', 'neutral'];
    },
  },
  {
    id: 'haciz',
    scope: 'global',
    build: (s, c) => {
      const loan = s.loans.find((l) => l.id === c.loanId);
      return {
        title: 'Haciz kararı',
        icon: '🔨',
        text: `${loan?.name ?? 'Banka'} üç taksittir ödenmedi. Banka icra memuruyla geldi: borç ${fmtTL(loan?.balance ?? 0)}. Ya yapılandırma ya haciz!`,
        choices: [C('📝 Borcu yapılandır (+12 ay, daha yüksek faiz)', 'Kredi notun düşer.', 'neutral'), C('🔨 Haciz: en değerli dükkanın satılsın', 'Borç kapanır, dükkan gider.', 'bad')],
      };
    },
    resolve: (s, c, i) => {
      const loan = s.loans.find((l) => l.id === c.loanId);
      if (!loan) return ['Borç zaten kapanmış.', 'neutral'];
      if (i === 0) {
        loan.monthsLeft += 12;
        loan.monthlyRate *= 1.2;
        loan.missed = 0;
        const r = loan.monthlyRate;
        loan.installment = Math.round((loan.balance * r) / (1 - Math.pow(1 + r, -loan.monthsLeft)));
        s.company.creditScore = Math.max(0, s.company.creditScore - 10);
        return [`Yeni taksit ${fmtTL(loan.installment)}. Bir daha aksatma!`, 'neutral'];
      }
      const best = [...s.shops].sort((a, b) => shopValue(s, b) - shopValue(s, a))[0];
      if (best) {
        const v = sellValue(s, best);
        closeShop(s, best.id, 'Haczedildi');
        s.cash -= Math.min(v, loan.balance);
        loan.balance = Math.max(0, loan.balance - v);
        if (loan.balance <= 1) s.loans = s.loans.filter((l) => l.id !== loan.id);
        loan.missed = 0;
      }
      return ['İcra memurları dükkanı mühürledi. Başladığın yere bir adım daha yakınsın.', 'bad'];
    },
  },
  {
    id: 'tefeci_tehdit',
    scope: 'global',
    build: (s, c) => {
      const n = (s.flags.tefeciThreats ?? 0) + 1;
      return {
        title: n >= 3 ? 'Tefecinin adamları dükkanda' : 'Tefeci kapında',
        icon: '🕴️',
        text: n >= 3 ? 'İki iri adam dükkana girip müşterileri kovdu. "Patron sabırsızlanıyor. Bu son ziyaretimiz, anladın mı?"' : 'Tefeci telefonda soğuk bir sesle: "Taksit gecikti. Ben gecikmeyi sevmem, biliyorsun."',
        choices: [C('💸 Ne olursa olsun öde (+%50 ceza)', 'Kasa eksiye düşebilir.', 'neutral'), C('🙏 Biraz süre iste', 'Sabrı sınırlı.', 'risky'), C('🚓 Polise git', 'Tefecilik suçtur… ama intikam?', 'risky')],
      };
    },
    resolve: (s, c, i) => {
      s.flags.tefeciThreats = (s.flags.tefeciThreats ?? 0) + 1;
      const loan = s.loans.find((l) => l.id === c.loanId);
      if (!loan) return ['Borç kapanmış.', 'neutral'];
      if (i === 0) {
        s.cash -= loan.installment * 1.5;
        loan.balance = Math.max(0, loan.balance - loan.installment * 0.8);
        loan.missed = 0;
        return ['Ödedin. Tefeci bir süre seni rahat bırakır.', 'neutral'];
      }
      if (i === 1) {
        if (chance(0.4)) return ['"Bir ay. Sadece bir ay." dedi.', 'neutral'];
        const sh = s.shops[0];
        if (sh) s.scheduled.push({ day: s.day + randInt(1, 4), defId: 'camlar_kirildi', shopId: sh.id, ctx: { revenge: true } });
        stress(s, 15);
        if ((s.flags.tefeciThreats ?? 0) >= 3) finishGame(s, 'tefeci');
        return ['Telefonu kapattı. O gece kimse uyuyamadı.', 'bad'];
      }
      if (chance(0.5)) {
        s.loans = s.loans.filter((l) => l.id !== loan.id);
        return ['Polis operasyonla tefeci şebekesini çökertti! Borç senetleri hükümsüz.', 'good'];
      }
      s.owner.awayUntil = s.day + 12;
      s.owner.awayReason = 'hastane';
      stress(s, 25);
      const sh = s.shops[0];
      if (sh) s.scheduled.push({ day: s.day + 2, defId: 'camlar_kirildi', shopId: sh.id, ctx: { revenge: true } });
      if ((s.flags.tefeciThreats ?? 0) >= 3) finishGame(s, 'tefeci');
      return ['Şikayetin ertesi akşamı karanlık bir sokakta yolunu kestiler. Hastanelik oldun.', 'bad'];
    },
  },

  // ------------------ ORTAKLAR & BÜYÜK ŞİRKET ------------------
  {
    id: 'ortak_kavga',
    scope: 'global',
    prepare: (s, sh, ctx) => {
      const p = s.partners.find((x) => x.id === ctx.partnerId);
      return p ? { partnerId: p.id, name: p.name, price: buyoutPrice(s, p.id), issue: pick(['kâr paylarının azlığından', 'senin “tek başına” karar vermenden', 'yeni şube harcamalarından', 'işleri akrabalarına vermek istemesine itiraz etmenden']) } : null;
    },
    build: (s, c) => ({
      title: 'Ortağınla kavga',
      icon: '⚡',
      text: `Ortağın ${c.name}, ${c.issue} şikayetçi. Masaya vurdu: "Böyle ortaklık olmaz!"`,
      choices: [C(`💼 Payını satın al (${fmtTL(c.price)})`, 'Ortaklık biter.', 'good', s.cash < c.price), C(`💵 Ekstra kâr payı ver (${fmtTL(c.price * 0.08)})`, 'Gönlü olur.', 'neutral'), C('😤 Restleş', 'Mahkemelik olabilirsiniz.', 'risky'), C('🤝 Payını bir yatırımcıya satmasına izin ver', 'Yeni bir ortak gelir.', 'neutral')],
    }),
    resolve: (s, c, i) => {
      const p = s.partners.find((x) => x.id === c.partnerId);
      if (!p) return ['Ortak artık yok.', 'neutral'];
      if (i === 0) {
        const r = buyoutPartner(s, p.id);
        return [r.msg, r.ok ? 'good' : 'bad'];
      }
      if (i === 1) {
        s.cash -= c.price * 0.08;
        p.mood = clamp(p.mood + 30, 0, 100);
        return ['Ortağın yatıştı… şimdilik.', 'neutral'];
      }
      if (i === 2) {
        stress(s, 12);
        if (chance(0.5)) {
          p.mood = clamp(p.mood + 15, 0, 100);
          return ['Restin işe yaradı. Ortağın geri adım attı.', 'neutral'];
        }
        spend(s, P(s, 60000), 'fines');
        p.mood = 20;
        return ['Ortaklığın feshi için dava açtı. Avukatlar devrede, kâbus başladı.', 'bad'];
      }
      p.name = pick(['Anadolu Girişim Sermayesi', 'Marmara Yatırım Ortaklığı', 'İş insanı Kemal Sezer']);
      p.kind = 'melek';
      p.mood = 60;
      return [`${c.name} payını ${ek(p.name, 'e')} sattı. Yeni bir sayfa.`, 'neutral'];
    },
  },
  {
    id: 'yatirimci_teklif',
    scope: 'global',
    cooldown: 300,
    chance: (s) => ((s.company.legalForm === 'anonim' || s.company.legalForm === 'holding') && s.shops.length >= 6 && s.company.ownership > 0.55 ? 0.0015 : 0),
    prepare: (s) => ({ name: pick(['Boğaziçi Büyüme Fonu', 'Global Retail Partners', 'Anadolu Girişim Sermayesi']), amount: Math.round(companyValuation(s) * 0.2 * 1.3) }),
    build: (s, c) => ({
      title: 'Yatırım fonu kapıda',
      icon: '🏦',
      text: `${c.name}, şirketinin %20'si için ${fmtTL(c.amount)} teklif ediyor. Şartları: yönetim kurulunda koltuk ve hızlı büyüme.`,
      choices: [C('✍️ Kabul et', 'Büyük nakit. Ortak baskısı.', 'good'), C('Reddet, bağımsız kal')],
    }),
    resolve: (s, c, i) => {
      if (i === 1) return ['Fon başka bir zincire yatırım yaptı.', 'neutral'];
      const off = { kind: 'fon' as const, name: c.name, share: 0.2, amount: c.amount, desc: 'Kurumsal fon', available: true };
      const r = acceptPartner(s, off);
      const p = s.partners[s.partners.length - 1];
      if (p) s.flags[`fonTarget-${p.id}`] = s.shops.length + 5;
      return [r.msg + ' Fon 2 yıl içinde 5 yeni şube bekliyor.', 'good'];
    },
  },
  {
    id: 'franchise_basvuru',
    scope: 'global',
    cooldown: 90,
    chance: (s) => (franchiseInfo(s).can ? 0.004 : 0),
    prepare: (s) => {
      const lines = [...new Set(s.shops.filter((x) => x.usesBrand).map((x) => x.lineId))];
      const cities = ['istanbul', 'ankara', 'izmir', 'bursa', 'antalya', 'eskisehir', 'gaziantep', 'trabzon', 'konya', 'diyarbakir'];
      return { lineId: pick(lines), cityId: pick(cities), who: `${pick(['Genç girişimci', 'Emekli öğretmen', 'Gurbetçi bir aile', 'Yerel bir iş insanı'])}` };
    },
    build: (s, c) => ({
      title: 'Franchise başvurusu',
      icon: '🤝',
      text: `${c.who}, ${ek(getCity(c.cityId).name, 'de')} ${s.company.brand.name} markasıyla ${getLine(c.lineId).short.toLowerCase()} açmak istiyor. Giriş bedeli: ${fmtTL(franchiseInfo(s).fee)}.`,
      choices: [C('✅ Kabul et', 'Kalite kontrolü senin elinde değil.', 'good'), C('Reddet')],
    }),
    resolve: (s, c, i) => {
      if (i === 1) return ['Başvuru reddedildi.', 'neutral'];
      const r = grantFranchise(s, c.cityId, c.lineId);
      return [r.msg, r.ok ? 'good' : 'bad'];
    },
  },
  {
    id: 'franchise_skandal',
    scope: 'global',
    cooldown: 200,
    chance: (s) => s.company.franchises.filter((f) => f.quality < 35).length * 0.002,
    prepare: (s) => {
      const f = s.company.franchises.filter((x) => x.quality < 35)[0];
      if (!f) return null;
      s.company.brand.national = clamp(s.company.brand.national - 6, 0, 100);
      for (const sh of s.shops.filter((x) => x.usesBrand)) rep(sh, -4);
      return { fId: f.id, city: getCity(f.cityId).name };
    },
    build: (s, c) => ({
      title: 'Franchise skandalı',
      icon: '📰',
      text: `${c.city}'daki franchise şubende hijyen skandalı patladı. Haber ulusal basına düştü: “${ek(s.company.brand.name, 'de')} mide bulandıran görüntüler!”`,
      choices: [C('✂️ Sözleşmeyi feshet', 'Markayı koru.', 'neutral'), C(`🎓 Denetim ve eğitim ekibi gönder (${fmtTL(P(s, 80000))})`, 'Şubeyi kurtar.', 'good'), C('Görmezden gel', 'Marka zarar görmeye devam eder.', 'bad')],
    }),
    resolve: (s, c, i) => {
      const f = s.company.franchises.find((x) => x.id === c.fId);
      if (!f) return ['…'];
      if (i === 0) {
        s.company.franchises = s.company.franchises.filter((x) => x.id !== c.fId);
        return ['Franchise sözleşmesi feshedildi. Açıklaman takdir topladı.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 80000), 'other');
        f.quality = 75;
        return ['Şube baştan eğitildi. Kalite toparlandı.', 'good'];
      }
      s.company.brand.national = clamp(s.company.brand.national - 5, 0, 100);
      return ['Haberler sürüyor, marka yara alıyor.', 'bad'];
    },
  },
  {
    id: 'ihracat_teklif',
    scope: 'global',
    cooldown: 180,
    chance: (s) => (s.company.production >= 2 && s.company.privateLabels.length ? 0.0012 : 0),
    prepare: (s) => ({ value: P(s, randInt(500, 3000) * 1000) * (s.company.production === 3 ? 2 : 1), country: pick(['Almanya', 'Irak', 'Azerbaycan', 'Hollanda', 'Katar', 'Romanya']) }),
    build: (s, c) => ({
      title: 'İhracat siparişi',
      icon: '🌐',
      text: `${ek(c.country, 'den')} bir distribütör, kendi markalı ürünlerinden ${fmtTL(c.value)}'lik sipariş vermek istiyor. Ödeme vadeli.`,
      choices: [C('🚢 Kabul et', '%35 kâr. Ödeme riski var.', 'good'), C('Reddet')],
    }),
    resolve: (s, c, i) => {
      if (i === 1) return ['Fırsat kaçtı.', 'neutral'];
      s.company.brand.national = clamp(s.company.brand.national + 3, 0, 100);
      if (chance(0.82)) {
        earn(s, c.value * 0.35, 'income');
        return [`Konteynerler yola çıktı! ${fmtTL(c.value * 0.35)} kâr.`, 'good'];
      }
      spend(s, c.value * 0.2, 'other');
      return ['Alıcı ödemeyi yapmadan iflas etti. Üretim maliyeti sana kaldı.', 'bad'];
    },
  },
  {
    id: 'satin_alma_teklif',
    scope: 'global',
    cooldown: 365,
    chance: (s) => (s.shops.length >= 18 && s.company.brand.national >= 30 ? 0.0012 : 0),
    prepare: (s) => ({ amount: Math.round(companyValuation(s) * randRange(1.3, 1.7)), who: pick(['Avrupalı bir perakende devi', 'Körfez merkezli bir yatırım holdingi', 'Türkiye’nin en büyük gıda grubu']) }),
    build: (s, c) => ({
      title: 'Şirketine dev teklif',
      icon: '💼',
      text: `${c.who}, şirketinin tamamını ${fmtTL(c.amount)}'ye satın almak istiyor. Senin payına düşen: ${fmtTL(c.amount * s.company.ownership)}. Bir ömürlük emeğin karşılığı masada.`,
      choices: [C('✍️ Sat ve çekil', 'Oyun biter: zengin bir emeklilik.', 'good'), C('🙅 Satılık değil', 'Hikâye devam eder.', 'neutral')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        s.flags.exitAmount = c.amount * s.company.ownership;
        finishGame(s, 'exit');
        return ['…', 'good'];
      }
      return ['“Bu şirket benim çocuğum gibi.” Teklif reddedildi.', 'neutral'];
    },
  },
  {
    id: 'emekli_teklif',
    scope: 'global',
    cooldown: 365,
    chance: (s) => {
      if (s.day < 365 * 8 || s.shops.length > 2 || !s.shops.length) return 0;
      const rep = s.shops.reduce((a, x) => a + x.reputation, 0) / s.shops.length;
      const nb = s.shops.reduce((a, x) => a + neighborAvg(x), 0) / s.shops.length;
      return rep >= 80 && nb >= 72 ? 0.004 : 0;
    },
    build: (s) => ({
      title: 'Mahallenin emektarı',
      icon: '🏅',
      text: `Muhtarlık ve esnaf odası sana “Yılın Ahilik Ödülü”nü verdi. Tören sonrası çocukların: "${hitap(s, 'baba')}, artık dinlenme zamanın gelmedi mi? Dükkanı biz devralalım."`,
      choices: [C('🌅 Kepengi çocuklarına devret, emekli ol', 'Oyun biter: mahallenin efsanesi.', 'good'), C('Daha erken!')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        finishGame(s, 'mahalle');
        return ['…', 'good'];
      }
      return ['“Ben bu tezgahın başında ölürüm!”', 'neutral'];
    },
  },

  // ------------------ HAVA ------------------
  {
    id: 'kar',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 20,
    chance: (s, sh) => (sh && s.econ.weather[sh.cityId] === 'kar' ? 0.12 : 0),
    build: (s, c, sh) => ({
      title: 'Kar yolları kapattı',
      icon: '❄️',
      text: `${ek(getCity(sh!.cityId).name, 'de')} yoğun kar var. Yollar buz pisti. Yarın ${ek(sh!.name, 'i')} açacak mısın?`,
      choices: [C('🧹 Aç, kapının önünü kür', 'Kimse açık değilken sen açık olursun.', 'good'), C('🏠 Kapat, herkes evde kalsın', '', 'neutral'), C('🤝 Komşularla bütün sokağı kür', 'Yorucu ama sokak açılır.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        stress(s, 4);
        aw(sh!, 2);
        relAll(sh!, 5);
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'kar', until: s.day + 2, boost: 1.22, discount: 0 });
        return ['Sabah erkenden bütün esnaf küreklerle sokaktaydı. Bir tek sizin sokağınız açık; bütün mahalle buraya geliyor.', 'good'];
      }
      if (i === 0) {
        stress(s, 2);
        aw(sh!, 2);
        relAll(sh!, 2);
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'kar', until: s.day + 2, boost: 1.15, discount: 0 });
        return ['Kürek elinde kaldırımı açtın. Komşuların önünü de temizledin.', 'good'];
      }
      closeFor(s, sh!, 0, 'Kar tatili');
      return ['Kepenk indi. Yarın herkes evde.', 'neutral'];
    },
  },
  {
    id: 'sicak_dalga',
    scope: 'shop',
    minor: true,
    auto: 2,
    cooldown: 40,
    chance: (s, sh) => (sh && s.econ.weather[sh.cityId] === 'sicak' && !sh.addons.includes('klima') ? 0.05 : 0),
    build: (s, c, sh) => ({
      title: 'Kavurucu sıcak',
      icon: '🥵',
      text: `Termometre ${s.econ.temp[sh!.cityId]}°C! ${ek(sh!.name, 'in')} içi fırın gibi. Müşteriler klimalı yerlere kaçıyor, ürünler bozuluyor.`,
      choices: [C(`❄️ Klima taktır`, 'Müşteri ve ürün korunur.', 'good', s.cash < P(s, ADDON_MAP.klima.cost) * (1 + sh!.tier * 0.5)), C(`🧊 Bedava soğuk su ikramı (${fmtTL(P(s, 1500))})`, 'Gönüller serinler.', 'neutral'), C('Dayan')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        const r = buyAddon(s, sh!.id, 'klima');
        return [r.msg, r.ok ? 'good' : 'bad'];
      }
      if (i === 1) {
        spend(s, P(s, 1500), 'marketing');
        rep(sh!, 2);
        return ['Kapıdaki soğuk su sebili herkesi mutlu etti.', 'good'];
      }
      return ['Ter içinde çalışıyorsunuz.', 'neutral'];
    },
  },
];

EVENTS.push(...EXTRA_EVENTS, ...MORE_EVENTS, ...RIVAL_EVENTS, ...CAST_EVENTS, ...COUNTER_EVENTS, ...COMPLIANCE_EVENTS, ...ADVICE_EVENTS, ...LINE_EVENTS, ...GRAFFITI_EVENTS, ...PATH_EVENTS);
export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

// ---------- küçük anlar ----------
// Tezgah sahneleri, mahalle karakterleri ve gündelik küçük şeyler oyunu durdurmaz: köşede bir kart olarak çıkar,
// istersen tek dokunuşla cevaplarsın, cevaplamazsan birkaç gün sonra en olağan seçimle kendiliğinden geçer.
// Para, personel, kira, denetim cezası gibi asıl iş kararları pencere olarak gelmeye devam eder.
const SOFT_IDS = new Set([
  'rv_tanisma', 'rv_yardim', 'unlu_ziyaret', 'pos_teklif', 'esnaf_odasi',
  'sevkiyat_gecikme', 'grafiti', 'hirsiz_yakalandi', 'yanlis_teslimat', 'arac_park', 'pos_coktu', 'fatura_hatasi',
  'kuzen_dugun', 'aile_tatil', 'akraba_is', 'dolandirici_telefon',
]);
/** küçük sayılan ama asıl iş kararı olan olaylar pencere olarak kalır */
const HARD_MINOR = new Set(['calisan_zam', 'tedarikci_zam', 'ariza']);
for (const e of EVENTS) {
  if (e.side) continue; // iş kolu olaylarını kit.ts kendisi sınıflar
  if (SOFT_IDS.has(e.id) || e.id.startsWith('t_') || e.id.startsWith('kr_') || (e.minor && !HARD_MINOR.has(e.id))) e.soft = true;
}
// cevap vermemenin doğal karşılığı: kavgaya karışmamak, ucuzcu müşteriyi kaybetmek, akrabayı işe almamak
const SOFT_AUTO: Record<string, number> = { t_kavga: 2, t_ucuz_karsi: 2, akraba_is: 1, elektrik_kesintisi: 2, aile_tatil: 1 };
/** kaç gün içinde cevap verilmezse kendiliğinden geçer */
export const SOFT_DAYS = 4;
/** Cevap verilmeyen küçük anda seçilecek seçenek: para istemeyen, riskli ya da kötü olmayan en olağan seçenek */
export function softDefault(e: { defId: string; choices: EventChoiceView[] }) {
  const ok = e.choices.map((c, i) => ({ c, i })).filter((x) => !x.c.disabled);
  const fixed = SOFT_AUTO[e.defId];
  if (fixed !== undefined && ok.some((x) => x.i === fixed)) return fixed;
  const calm = (list: typeof ok) => list.find((x) => x.c.tone === 'neutral') ?? list.find((x) => !x.c.tone) ?? list.find((x) => x.c.tone === 'good');
  const free = ok.filter((x) => !/₺/.test(x.c.label));
  return (calm(free) ?? calm(ok) ?? ok[ok.length - 1] ?? { i: 0 }).i;
}
/** oyunu durduran (cevap bekleyen) bir pencere var mı */
export const blockingEvent = (s: GameState) => s.pendingEvents.some((e) => !e.soft && !e.result);
/** Süresi dolan küçük anları varsayılan seçimle kapat. Aynı anda en fazla 3 kart bekler. */
export function expireSoft(s: GameState) {
  const soft = s.pendingEvents.filter((e) => e.soft && !e.result);
  const extra = Math.max(0, soft.length - 3);
  soft.forEach((e, i) => {
    if (i >= extra && (e.expires ?? 0) > s.day) return;
    resolveEvent(s, e.uid, softDefault(e), true);
    dismissEvent(s, e.uid);
  });
}

// ======================================================================
const MAX_DAILY = 0.24;

/** İki karar penceresi arasında en az kaç gün olsun */
// iki olay penceresi arasında en az gün: normal hızda (günü 7 sn) ilk iki ay ~50 sn, sonra ~35 sn sessizlik.
// Eskiden 4/3 gündü; oyuncu her yarım dakikada bir pencere kapatmaktan sıkılıyordu
export function eventGap(s: GameState) {
  return s.day < 60 ? 7 : 5;
}

/** İlk ay yeni oyuncuyu felaketlerle karşılamayalım: bu olaylar 30. günden önce gelmez */
const HARSH = new Set(['elektrik_kesintisi', 'su_kesintisi', 'kepenk_kilit', 'patron_hasta', 'calisan_hasta', 'ise_gelmedi', 'sevkiyatci_kavga', 'su_baskini', 'yangin', 'gece_hirsiz', 'camlar_kirildi', 'is_kazasi', 'zehirlenme', 'kentsel_donusum', 'ev_sahibi_tahliye', 'ev_sahibi_zam', 'belediye_yol', 'hijyen_denetim', 'skt_denetim', 'vergi_denetim', 'sgk_denetim', 'kacak_baskin', 'rakip_iftira', 'boru_patladi', 'bozuk_mal', 'tedarikci_zam', 'zincir_acildi', 'kasa_acigi', 'dolandirici_telefon', 'sahte_para', 'ariza', 'toptanci_iflas', 'toptanci_tuzak', 'komsu_kacti', 'tabela_firtina']);
/** Dükkanı kapatabilecek büyük felaketler: ilk dört ay gelmez, yeni oyuncu işi öğrenirken yıkılmasın */
const CATASTROPHE = new Set(['deprem', 'yangin', 'kentsel_donusum', 'ev_sahibi_tahliye', 'su_baskini', 'zehirlenme']);
const inGrace = (s: GameState, id: string) => (s.day < 30 && (HARSH.has(id) || id.startsWith('d_'))) || (s.day < 120 && CATASTROPHE.has(id));

/** Sonucu kart açmadan sadece haberlere düşen küçük olaylar */
export function isMinorEvent(defId: string) {
  return defId.startsWith('t_') || !!EVENT_MAP[defId]?.minor;
}

/** manual: oyuncu kendisi açtı, müdür devreye girmesin */
export function triggerEvent(s: GameState, defId: string, sh?: Shop, ctx: Ctx = {}, force = false, manual = false): boolean {
  const def = EVENT_MAP[defId];
  if (!def || s.ending) return false;
  const key = `${defId}${sh ? '-' + sh.id : ''}`;
  if (!force && (s.cooldowns[key] ?? -1) > s.day) return false;
  if (s.pendingEvents.some((e) => e.defId === defId && e.shopId === sh?.id && !e.result)) return false;
  let full: Ctx | null = { ...ctx };
  if (def.prepare) full = def.prepare(s, sh, ctx);
  if (!full) return false;
  full = { ...ctx, ...full };
  // müdürlü dükkanda küçük olayları ve (oyuncu izin verdiyse) danışman kararlarını müdür halleder
  const managed = !!sh && !manual && !ownerPresent(s, sh) && hasRole(s, sh, 'mudur') && (!!def.minor || (defId.startsWith('dn_') && s.flags.managerDecides !== false));
  if (!force && !def.silent && s.day - ((s.flags.lastEventDay as number) ?? -99) < eventGap(s) && !managed) return false;
  s.cooldowns[key] = s.day + (def.cooldown ?? 30);
  if (def.silent) {
    const [text, tone] = def.resolve(s, full, 0, sh);
    addLog(s, text, tone === 'bad' ? 'bad' : tone === 'good' ? 'good' : 'info', sh?.id);
    return true;
  }
  // müdür küçük olayları halleder
  if (managed && sh) {
    const view = def.build(s, full, sh);
    const idx = Math.min(def.auto ?? 0, view.choices.length - 1);
    const [text, tone] = def.resolve(s, full, idx, sh);
    addLog(s, `👔 ${sh.name} müdürü halletti — ${view.title}: ${text}`, tone === 'bad' ? 'bad' : 'info', sh.id);
    return true;
  }
  const view = def.build(s, full, sh);
  // bütün seçenekleri kapalı bir pencere oyunu kilitler: böyle bir olay hiç açılmaz
  if (view.choices.length && view.choices.every((c) => c.disabled)) return false;
  const inst: EventInstance = { uid: uid(s, 'ev'), defId, shopId: sh?.id, ctx: full, ...view, day: s.day };
  // küçük an ya da tek düğmeli bilgi: oyunu durdurmaz. Oyuncunun kendi açtığı danışman kararı ve ilk siftah durdurur
  if (!manual && defId !== 'siftah' && (def.soft || view.choices.length === 1)) {
    inst.soft = true;
    inst.expires = s.day + SOFT_DAYS;
  }
  s.pendingEvents.push(inst);
  if (def.side) s.flags.lastSideDay = s.day;
  else s.flags.lastEventDay = s.day;
  return true;
}

export function resolveEvent(s: GameState, evUid: string, choice: number, missed = false) {
  const inst = s.pendingEvents.find((e) => e.uid === evUid);
  if (!inst || inst.result) return;
  const def = EVENT_MAP[inst.defId];
  const sh = inst.shopId ? s.shops.find((x) => x.id === inst.shopId) : undefined;
  if (inst.shopId && !sh && def.scope === 'shop') {
    inst.result = 'Bu dükkan artık senin değil.';
    inst.resultTone = 'neutral';
    return;
  }
  const [text, tone] = def.resolve(s, inst.ctx, choice, sh);
  inst.result = text;
  inst.resultTone = tone ?? 'neutral';
  s.stats.eventsSeen += 1;
  addLog(s, `${inst.icon} ${inst.title}${missed ? ' (cevap vermedin)' : ''}: ${text}`, tone === 'bad' ? 'bad' : tone === 'good' ? 'good' : 'event', inst.shopId);
}

export function dismissEvent(s: GameState, evUid: string) {
  s.pendingEvents = s.pendingEvents.filter((e) => e.uid !== evUid);
}

export function processScheduled(s: GameState) {
  const due = s.scheduled.filter((x) => x.day <= s.day);
  if (!due.length) return;
  s.scheduled = s.scheduled.filter((x) => x.day > s.day);
  for (const d of due) {
    const sh = d.shopId ? s.shops.find((x) => x.id === d.shopId) : undefined;
    if (d.shopId && !sh && EVENT_MAP[d.defId]?.scope === 'shop') continue;
    triggerEvent(s, d.defId, sh, d.ctx, true);
  }
}

export function rollEvents(s: GameState, d: DayCtx) {
  if (s.ending) return;
  // ikinci gün: ilk müşteri, siftah
  if (s.day === 2 && !s.flags.siftah && s.shops[0] && ownerPresent(s, s.shops[0])) {
    s.flags.siftah = true;
    triggerEvent(s, 'siftah', s.shops[0], {}, true);
    return;
  }
  if (s.day < 7) return; // ilk hafta dükkanı tanı
  const since = s.day - ((s.flags.lastEventDay as number) ?? 3);
  const gap = eventGap(s);
  if (since < gap) return;
  // yol ayrımı: sırası gelen büyük karar her şeyden önce gelir
  if (checkPaths(s, (id, sh) => triggerEvent(s, id, sh, {}, true))) return;
  const cands: Cand[] = [];
  const side: Cand[] = [];
  for (const def of EVENTS) {
    if (!def.chance) continue;
    if (inGrace(s, def.id)) continue;
    const list = def.side ? side : cands;
    if (def.scope === 'global') {
      if ((s.cooldowns[def.id] ?? -1) > s.day) continue;
      const p = def.chance(s, undefined, d);
      if (p > 0) list.push({ def, p });
    } else {
      for (const sh of s.shops) {
        if (sh.closedUntil > s.day) continue;
        if ((s.cooldowns[`${def.id}-${sh.id}`] ?? -1) > s.day) continue;
        const p = def.chance(s, sh, d) * eventMix(s, def.id);
        if (p > 0) list.push({ def, sh, p });
      }
    }
  }
  const total = cands.reduce((a, c) => a + c.p, 0);
  if (total > 0) {
    // olaysız geçen her gün bir sonraki olayın ihtimalini artırır: ne boğar ne sıkar
    const over = since - gap;
    let p = Math.min(total * diff(s).events, MAX_DAILY) * (1 + 0.35 * over);
    p = Math.max(p, Math.min(0.5, (0.07 + 0.045 * over) * diff(s).events));
    if (rand() < Math.min(p, 0.55)) {
      pickCand(s, cands, total);
      return;
    }
  }
  rollSide(s, side);
}

type Cand = { def: EventDef; sh?: Shop; p: number };
function pickCand(s: GameState, cands: Cand[], total: number) {
  let r = rand() * total;
  for (const c of cands) {
    r -= c.p;
    if (r <= 0) {
      triggerEvent(s, c.def.id, c.sh);
      return;
    }
  }
}

/** İki iş kolu olayı arasında en az kaç gün */
const SIDE_GAP = 12;
const SIDE_MAX = 0.3;
/** İş kolu olayları genel olayın gelmediği boş günlerde gelir ve karar penceresini harcamaz.
 *  Böylece havuz ne kadar büyürse büyüsün felaketlerin, denetimlerin, fırsatların sıklığı değişmez. */
function rollSide(s: GameState, side: Cand[]) {
  if (!side.length || s.day - ((s.flags.lastSideDay as number) ?? -99) < SIDE_GAP) return;
  const total = side.reduce((a, c) => a + c.p, 0);
  if (total <= 0 || rand() >= Math.min(total * diff(s).events, SIDE_MAX)) return;
  pickCand(s, side, total);
}

// Kentsel dönüşüm / tahliye süresi takibi (günlük)
export function checkDeadlines(s: GameState) {
  for (const sh of [...s.shops]) {
    if (sh.relocateDeadline && s.day >= sh.relocateDeadline) {
      sh.relocateDeadline = 0;
      closeShop(s, sh.id, 'Tahliye edildi');
      addLog(s, `🚪 ${sh.name} süre dolduğu için tahliye edildi.`, 'bad');
    }
  }
}

void segments;
void upgradeTier;
void earn;
