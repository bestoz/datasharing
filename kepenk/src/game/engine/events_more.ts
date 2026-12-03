// Yeni olay paketi: mesai, gece, mahalle, iş koluna özel anlar
import { getNb } from '../data/cities';
import { FEMALE_NAMES, MALE_NAMES, SURNAMES } from '../data/names';
import type { EventChoiceView, GameState, Shop } from '../types';
import { neighborAvg, ownerPresent, rivalsOf } from './demand';
import type { EventDef } from './events';
import { shopHours, staffing } from './hours';
import { hasTrait } from './traits';
import { castMember } from './cast';
import { GROCERY, lt } from './lineText';
import { makeStaff, refreshWalkIns } from './staff';
import { addLog, chance, clamp, earn, fmtTL, P, pick, randInt, spend, uid, ek } from './util';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
/** Hastane refakatçisinin bu dükkandan isteyeceği şey (olmayan iş kolunda olay çıkmaz) */
const HOSPITAL_NEED: Record<string, string> = {
  bakkal: 'Biraz yiyecek alacağım',
  manav: 'Annem için biraz meyve alacağım',
  firin: 'Biraz ekmek, poğaça alacağım',
  kuruyemis: 'Gece için biraz kuruyemiş alacağım',
  cigkofte: 'Bir dürüm alacağım',
  doner: 'Bir dürüm alacağım',
  lokanta: 'Bir kap çorba alacağım',
  pide: 'Bir pide alacağım',
  kahve: 'Bir termos çay alacağım',
  waffle: 'Bir şeyler alacağım, akşamdan beri ağzıma lokma koymadım',
  baklava: 'Hemşirelere bir kutu tatlı alacağım',
  telefon: 'Bir şarj aleti alacağım, telefonum kapanmak üzere',
  kirtasiye: 'Annem için bulmaca dergisi ve kalem alacağım',
  cicekci: 'Anneme bir demet çiçek alacağım',
  butik: 'Annem için bir pijama takımı alacağım',
};
const OK: EventChoiceView[] = [C('Tamam')];
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));
const relAll = (sh: Shop, d: number) => sh.neighbors.forEach((n) => (n.relation = clamp(n.relation + d, 0, 100)));

// ---------- siftah: ilk müşteri her oyunda başka ----------
type SCtx = Record<string, unknown>;
interface SiftahV {
  id: string;
  ok?: (s: GameState, sh: Shop) => boolean;
  text: (s: GameState, sh: Shop, c: SCtx) => string;
  choices: (s: GameState, sh: Shop, c: SCtx) => EventChoiceView[];
  resolve: (s: GameState, sh: Shop, c: SCtx, i: number) => [string, 'good' | 'bad' | 'neutral'];
}
const first = (c: SCtx) => String(c.name).split(' ')[0];
// "çocuk" geçmemesi gereken iş kolları (metin denetimi kuralı)
const NO_KIDS = new Set(['oto', 'emlak', 'kuru', 'ayakkabi', 'nalbur']);
const SIFTAH: SiftahV[] = [
  {
    id: 'teyze',
    text: (s, sh, c) => `Kapıda seni bekleyen yaşlı bir ${String(c.who).toLocaleLowerCase('tr-TR')} ${lt(sh.lineId).did}, parayı uzatırken gülümsedi: "Siftah benden olsun evladım. Allah bereket versin, hayırlı işler."`,
    choices: (s, sh) => [
      C('Parayı alnına sür, "bereketli olsun" de', 'Eski esnaf geleneği.', 'good'),
      C(lt(sh.lineId).carry, 'Güler yüz unutulmaz.', 'good'),
      C(lt(sh.lineId).svc ? 'İlk müşteriye bir ikram yap' : 'İlk müşteriye hediye olarak bir şey ekle', 'Küçük bir ikram.', 'good'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        rep(sh, 2);
        relAll(sh, 2);
        return [`${c.who} kahkahayı bastı: "Eski usul esnafsın sen!" Komşu esnaf da gülümseyerek el salladı. Bereketli bir başlangıç.`, 'good'];
      }
      if (i === 1) {
        rep(sh, 3);
        return [`${c.who} kapıda durup arkasından dua etti. Akşam ${c.who === 'Amca' ? 'oğlu da' : 'gelini de'} ${lt(sh.lineId).came} geldi.`, 'good'];
      }
      spend(s, P(s, 150), 'marketing');
      aw(sh, 3);
      return [`${c.who} ${lt(sh.lineId).svc ? 'ikramı' : 'hediyeyi'} görünce çok sevindi, mahalledeki herkese anlatacağını söyledi.`, 'good'];
    },
  },
  {
    id: 'komsu',
    ok: (s, sh) => sh.neighbors.length > 0 && sh.lineId !== 'emlak',
    text: (s, sh, c) => `${c.nbr} (${String(c.trade).toLocaleLowerCase('tr-TR')}) elinde bir saksı çiçekle geldi. "Adettir, siftah komşudan olur" deyip ${lt(sh.lineId).did}, çiçeği de tezgahın köşesine bıraktı.`,
    choices: (s, sh, c) => [
      C('Çay koy, oturup sohbet edin', 'Komşuluk böyle başlar.', 'good'),
      C(`Öğleden sonra sen de ${ek(String(c.nbr).split(' ')[0], 'in')} dükkanına uğra`, 'Siftahı karşılıklı yapın.', 'good'),
      C(lt(sh.lineId).svc ? 'Çiçeği kapının önüne, herkesin göreceği yere koy' : 'Çiçeği vitrine koy', 'Dükkan şenlensin.', 'neutral'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        relAll(sh, 4);
        return [`${String(c.nbr).split(' ')[0]} iki çay içti, mahallenin kimin nesi olduğunu tek tek anlattı. Komşularla aran şimdiden iyi.`, 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 300), 'other');
        relAll(sh, 6);
        rep(sh, 1);
        return [`Öğleden sonra sen de onun dükkanında siftah yaptın. Esnaf arasında "bu yeni gelen adet bilir" diye konuşuldu.`, 'good'];
      }
      aw(sh, 2);
      return ['Çiçek kapıdan girenlerin gözüne çarpıyor. "Hayırlı olsun" diyen çok oldu.', 'good'];
    },
  },
  {
    id: 'veresiye',
    ok: (s, sh) => sh.lineId !== 'emlak',
    text: (s, sh, c) => `İlk müşterin ${c.name} ${lt(sh.lineId).did}, sonra ceplerini yokladı: "Eyvah, cüzdanı evde unutmuşum. Yarın getirsem olur mu?" Eski esnaf "siftah veresiye olmaz" der.`,
    choices: () => [
      C('"Siftah peşin olur" de, gönlünü al', 'Gelenek.', 'neutral'),
      C('Yaz, yarın getirir', 'Güven.', 'good'),
      C('"Hayırlı olsun, benden olsun" de', 'İlk müşteriye ikram.', 'good'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        rep(sh, 1);
        return [`${first(c)} güldü: "Haklısın, adettir." Köşedeki bankamatikten çekip geldi. Siftah peşin yapıldı.`, 'good'];
      }
      if (i === 1) {
        if (chance(0.85)) {
          rep(sh, 3);
          return [`${first(c)} ertesi sabah ilk iş gelip borcunu ödedi, yanında bir kutu lokum getirdi: "Güvendin, unutmam."`, 'good'];
        }
        return [`${first(c)} bir daha görünmedi. Siftahın parası gitti ama küçük bir para; eskilerin sözü aklına geldi.`, 'neutral'];
      }
      spend(s, P(s, 150), 'marketing');
      aw(sh, 3);
      return [`${first(c)} mahcup oldu, sonra herkese "yeni açılan yerde ikram ettiler" diye anlattı.`, 'good'];
    },
  },
  {
    id: 'bozuk',
    ok: (s, sh) => sh.lineId !== 'emlak',
    text: (s, sh, c) => `İlk müşterin ${c.name} ${lt(sh.lineId).did}, cüzdanından büyük bir banknot çıkardı. Kasa daha bomboş, üstünü verecek bozuk paran yok.`,
    choices: (s, sh, c) => [
      C('Yan dükkana koşup bozdur', 'Komşudan yardım.', 'good'),
      C('"Üstü sonra kalsın, yine gelirsin" de', 'Müşteri bağlar.', 'good'),
      C('Tutarı yuvarla, indirim yap', 'Küçük bir kayıp.', 'neutral'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        relAll(sh, 3);
        return [`Yan dükkan bozuk parayı verirken güldü: "Herkesin ilk günü böyle olur." ${first(c)} de bu telaşı sevdi.`, 'good'];
      }
      if (i === 1) {
        if (sh.regulars !== undefined) sh.regulars = clamp(sh.regulars + 2, 0, 100);
        rep(sh, 1);
        return [`${first(c)} ertesi gün yine geldi: "Hesabım vardı burada." İlk müdavimin belli oldu.`, 'good'];
      }
      spend(s, P(s, 60), 'other');
      rep(sh, 1);
      return [`${first(c)} "bereketli olsun" deyip gitti. Kasaya bir kenara bozukluk ayırmayı not ettin.`, 'neutral'];
    },
  },
  {
    id: 'muhtar',
    text: (s, sh, c) => `${getNb(sh.nbId).name} muhtarı ${first(c)} ${c.who === 'Teyze' ? 'Hanım' : 'Bey'} uğradı, ${lt(sh.lineId).visit}: "Mahallemize hoş geldin. Siftah muhtardan olsun ki herkes duysun."`,
    choices: () => [
      C('Muhtarlık panosu için ilan bırak', 'Herkes görür.', 'good'),
      C('Mahalle derneğine bağış sözü ver', 'İtibar ama masraf.', 'neutral'),
      C('Oturt, çay ikram et', 'Muhtar çok kişi tanır.', 'good'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        aw(sh, 4);
        return ['İlanın muhtarlık panosunda. İkametgah almaya gelen de, emekli maaşını çekip dönen de görüyor.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 1000), 'marketing');
        rep(sh, 3);
        relAll(sh, 2);
        return ['Muhtar derneğin toplantısında adını andı. Mahallede "hayırsever esnaf" diye anılmaya başladın.', 'good'];
      }
      rep(sh, 2);
      aw(sh, 2);
      return ['Muhtar iki çay içti, mahallenin dertlerini anlattı. Giderken "kim sorarsa seni söylerim" dedi.', 'good'];
    },
  },
  {
    id: 'cift',
    text: (s, sh) =>
      sh.lineId === 'emlak'
        ? 'Mahalleye taşınmak isteyen genç bir çift ilk kira sözleşmeni imzaladı: "Biz de yeniyiz, ilk gün ilk müşteriniz olalım dedik."'
        : `Bu hafta mahalleye taşınmış genç bir çift ${lt(sh.lineId).did}: "Biz de yeniyiz, ilk gün ilk müşteriniz olalım dedik."`,
    choices: () => [
      C('Hoş geldin indirimi yap', 'Müdavim kazandırır.', 'good'),
      C('Mahalleyi tanıt, nereden ne alınır anlat', 'Güler yüz.', 'good'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        spend(s, P(s, 100), 'marketing');
        if (sh.regulars !== undefined) sh.regulars = clamp(sh.regulars + 3, 0, 100);
        return ['Çift çok sevindi: "Bundan sonra hep buradayız." Yeni taşınan komşularına da seni anlattılar.', 'good'];
      }
      rep(sh, 2);
      relAll(sh, 2);
      return ['Yarım saat sohbet ettiniz. Giderken komşu esnafın kapısına da uğradılar, "sizi o önerdi" dediler.', 'good'];
    },
  },
  {
    id: 'taksici',
    ok: (s, sh) => sh.lineId !== 'emlak',
    text: (s, sh, c) => `Durakta bekleyen taksici ${first(c)} aceleyle girdi, ${lt(sh.lineId).did}: "Siftahı ben yapayım, bugün benim de şansım açılsın!"`,
    choices: () => [
      C('Bol kazançlar dile, el sıkış', 'Esnaf esnafı anlar.', 'good'),
      C('Durağa kartvizit bırak', 'Taksiciler herkese anlatır.', 'good'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        rep(sh, 2);
        return [`Akşam ${first(c)} yine geçti, kornaya bastı: "Bugün dokuz sefer yaptım, siftahın uğurlu!"`, 'good'];
      }
      spend(s, P(s, 120), 'marketing');
      aw(sh, 4);
      return ['Durak çay ocağının duvarına kartvizitin asıldı. Müşteri arayana taksiciler seni tarif ediyor.', 'good'];
    },
  },
  {
    id: 'usta',
    text: (s, sh, c) => `Mahallenin en eski esnaflarından ${c.who === 'Teyze' ? 'emekli terzi ' + first(c) + ' Hanım' : 'emekli usta ' + first(c) + ' Bey'} bastonuyla girdi, ${lt(sh.lineId).visit}, dükkanı baştan aşağı süzdü: "Yerin iyi. Ama bu işte ilk sene sabır ister evladım."`,
    choices: () => [
      C('Oturt, öğütlerini dinle', 'Tecrübe paha biçilmez.', 'good'),
      C('Teşekkür et, aklında tutacağını söyle', 'Kısa ve kibar.', 'neutral'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        s.owner.experience += 30;
        rep(sh, 1);
        relAll(sh, 2);
        return [`Bir saat konuştunuz: kimin borcunu geciktirdiği, hangi ${lt(sh.lineId).svc ? 'ustanın' : 'toptancının'} sözünde durduğu, mahallenin hangi gün kalabalık olduğu… Defterine not aldın.`, 'good'];
      }
      rep(sh, 1);
      return ['"Hayırlı olsun" deyip gitti. Kapıda durup tabelana bir kez daha baktı.', 'neutral'];
    },
  },
  {
    id: 'cocuk',
    ok: (s, sh) => !NO_KIDS.has(sh.lineId) && !lt(sh.lineId).svc,
    text: () => 'Okul yolundaki iki küçük, harçlıklarını avuçlarında birleştirip tezgaha uzandı. Siftahın onların bozuk paralarıyla yapıldı.',
    choices: () => [
      C('Paranın üstünü büyük adam gibi say', 'Ciddiye alınmak hoşlarına gider.', 'good'),
      C('Bir şeker ikram et', 'Anneleri de duyar.', 'good'),
    ],
    resolve: (s, sh, c, i) => {
      if (i === 0) {
        rep(sh, 2);
        return ['Çocuklar üstü tek tek sayınca kıkırdadı. Akşam biri annesiyle gelip "bizim oğlan sizi çok sevmiş" dedi.', 'good'];
      }
      spend(s, P(s, 50), 'marketing');
      aw(sh, 3);
      return ['Şekerler okulda konuşuldu. Ertesi gün kapıda veliler de vardı.', 'good'];
    },
  },
];
const SIFTAH_MAP: Record<string, SiftahV> = Object.fromEntries(SIFTAH.map((v) => [v.id, v]));
const stress = (s: GameState, d: number) => (s.owner.stress = clamp(s.owner.stress + d, 0, 100));
const morale = (sh: Shop, d: number) => sh.staff.forEach((st) => (st.morale = clamp(st.morale + d, 0, 100)));
const SERVICE = ['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'];
const goodsLine = (sh?: Shop) => !!sh && !SERVICE.includes(sh.lineId);
const late = (sh?: Shop) => !!sh && shopHours(sh).close >= 23;
const can = (s: GameState, amount: number) => s.cash >= amount;

export const MORE_EVENTS: EventDef[] = [
  // ---------- ilk elemanın hikâyesi (üç perde) ----------
  {
    id: 'hk_ogrenmek',
    scope: 'global',
    cooldown: 9999,
    chance: (s) => {
      const st = s.flags.story1 as { id: string; day: number; stage: number } | undefined;
      return st && st.stage === 0 && s.day - st.day >= 45 ? 0.04 : 0;
    },
    prepare: (s) => {
      const story = s.flags.story1 as { id: string; shopId: string } | undefined;
      if (!story) return null;
      const sh = s.shops.find((x) => x.id === story.shopId);
      const st = sh?.staff.find((x) => x.id === story.id);
      return sh && st ? { name: st.name.split(' ')[0], shopId: sh.id } : null;
    },
    build: (s, c) => ({
      title: `${c.name} işi öğrenmek istiyor`,
      icon: '🧑‍🎓',
      text: `İlk elemanın ${c.name} kapanıştan sonra çekinerek yanına geldi. "Patron, ben bu işi gerçekten öğrenmek istiyorum. Malı nereden alırsın, fiyatı nasıl koyarsın, bir gün bana da gösterir misin?"`,
      choices: [C('Akşamları otur, her şeyi anlat', 'Yorucu ama yetişir.', 'good'), C('Önce işini düzgün yap, sonra bakarız', '', 'neutral'), C(`Esnaf odasının kursuna gönder (${fmtTL(P(s, 6000))})`, 'Sen yorulmazsın, ama işi senden öğrenmez.', 'neutral', s.cash < P(s, 6000))],
    }),
    resolve: (s, c, i) => {
      const story = s.flags.story1 as { id: string; shopId: string; stage: number; taught?: boolean };
      const st = s.shops.find((x) => x.id === c.shopId)?.staff.find((x) => x.id === story.id);
      story.stage = 1;
      if (!st) return ['Ama o hafta işten ayrıldı, konu kapandı.', 'neutral'];
      if (i === 2) {
        spend(s, P(s, 6000), 'wages');
        story.taught = true;
        st.skill = Math.min(5, st.skill + 1);
        st.morale = clamp(st.morale + 10, 0, 100);
        return [`${c.name} sertifikasını gururla duvara astı. Hesap kitabı kursta öğrendi, ama hâlâ "sen nasıl yapıyorsun" diye soruyor.`, 'good'];
      }
      if (i === 0) {
        story.taught = true;
        st.skill = Math.min(5, st.skill + 1);
        st.morale = clamp(st.morale + 15, 0, 100);
        stress(s, 3);
        return [`Haftalarca akşamları oturdunuz. ${c.name} artık işi senin gibi biliyor, gözlerinin içi gülüyor.`, 'good'];
      }
      st.morale = clamp(st.morale - 5, 0, 100);
      return [`${c.name} başını salladı ama hevesi kaçtı.`, 'neutral'];
    },
  },
  {
    id: 'hk_teklif',
    scope: 'global',
    cooldown: 9999,
    chance: (s) => {
      const st = s.flags.story1 as { day: number; stage: number } | undefined;
      return st && st.stage === 1 && s.day - st.day >= 170 ? 0.03 : 0;
    },
    prepare: (s) => {
      const story = s.flags.story1 as { id: string; shopId: string } | undefined;
      if (!story) return null;
      const sh = s.shops.find((x) => x.id === story.shopId);
      const st = sh?.staff.find((x) => x.id === story.id);
      return sh && st ? { name: st.name.split(' ')[0], shopId: sh.id, wage: st.wage } : null;
    },
    build: (s, c) => ({
      title: `${ek(c.name, 'e')} başka yerden teklif`,
      icon: '📨',
      text: `${c.name} dertli dertli geldi. "Patron, şehrin öbür ucundaki büyük bir yer bana neredeyse iki katı maaş teklif etti. Sizi bırakmak istemiyorum ama çocuk okula başlayacak..."`,
      choices: [C(`Maaşını %40 artır (+${fmtTL(c.wage * 0.4)}/ay)`, 'Sadakat kazanırsın.', 'good'), C('Hakkını helal et, gitsin', 'Ayrılık.', 'neutral'), C('"Ben seni yetiştirdim, ayıp" de', 'Vicdan yükü.', 'bad')],
    }),
    resolve: (s, c, i) => {
      const story = s.flags.story1 as { id: string; shopId: string; stage: number; taught?: boolean };
      const sh = s.shops.find((x) => x.id === c.shopId);
      const st = sh?.staff.find((x) => x.id === story.id);
      if (!sh || !st) {
        story.stage = 9;
        return ['O çoktan gitmişti.', 'neutral'];
      }
      if (i === 0) {
        st.wage = Math.round(st.wage * 1.4);
        st.morale = 95;
        story.stage = 2;
        return [`${c.name} sarıldı: "Sizi bırakmam patron." Dükkanda herkes bu sadakati konuşuyor.`, 'good'];
      }
      if (i === 1) {
        sh.staff = sh.staff.filter((x) => x.id !== st.id);
        rep(sh, 1);
        story.stage = 9;
        return [`${c.name} gözleri dolu dolu vedalaştı. "Siz olmasaydınız bu işi öğrenemezdim." Ara sıra uğrayıp çay içiyor.`, 'neutral'];
      }
      if (chance(story.taught ? 0.7 : 0.35)) {
        st.morale = 50;
        story.stage = 2;
        return [`${c.name} mahcup oldu, kaldı. Ama aranızda bir soğukluk var.`, 'neutral'];
      }
      sh.staff = sh.staff.filter((x) => x.id !== st.id);
      story.stage = 9;
      return [`${c.name} sesini çıkarmadı, ertesi gün gelmedi. Kapıda kısa bir not vardı: "Hakkınızı helal edin."`, 'bad'];
    },
  },
  {
    id: 'hk_kendi_dukkani',
    scope: 'global',
    cooldown: 9999,
    chance: (s) => {
      const st = s.flags.story1 as { day: number; stage: number } | undefined;
      return st && st.stage === 2 && s.day - st.day >= 360 ? 0.03 : 0;
    },
    prepare: (s) => {
      const story = s.flags.story1 as { id: string; shopId: string } | undefined;
      if (!story) return null;
      const sh = s.shops.find((x) => x.id === story.shopId);
      const st = sh?.staff.find((x) => x.id === story.id);
      return sh && st ? { name: st.name.split(' ')[0], shopId: sh.id, invest: P(s, 250000) } : null;
    },
    build: (s, c) => ({
      title: `${c.name} kendi dükkanını açmak istiyor`,
      icon: '🏪',
      text: `Bir yıl oldu. ${c.name} bu sefer kararlı: "Patron, sizden öğrendiklerimle kendi dükkanımı açmak istiyorum. Yan semtte boş bir yer buldum. Sizin desteğiniz olursa daha güzel olur."`,
      choices: [
        C(`Ortak ol, sermaye koy (${fmtTL(c.invest)})`, 'Her ay kârdan pay alırsın.', 'good', s.cash < c.invest),
        C('Hayır duasıyla gönder, ilk ayın malını hediye et', 'Güzel bir veda.', 'good'),
        C('Müdürüm ol, burada kal', 'Maaşı artar, sorumluluk alır.', 'neutral'),
      ],
    }),
    resolve: (s, c, i) => {
      const story = s.flags.story1 as { id: string; shopId: string; stage: number; partnerIncome?: number; name?: string };
      const sh = s.shops.find((x) => x.id === c.shopId);
      const st = sh?.staff.find((x) => x.id === story.id);
      story.stage = 3;
      if (!sh || !st) return ['O çoktan gitmişti.', 'neutral'];
      if (i === 2) {
        if (chance(0.6)) {
          st.role = 'mudur';
          st.wage = Math.round(st.wage * 1.5);
          st.morale = 90;
          return [`${c.name} biraz düşündü, sonra elini sıktı: "Tamam patron, burayı birlikte büyütelim." Artık dükkanın müdürü.`, 'good'];
        }
        sh.staff = sh.staff.filter((x) => x.id !== st.id);
        return [`${c.name} teşekkür etti ama kararını vermişti. Kendi yolunu çizdi.`, 'neutral'];
      }
      sh.staff = sh.staff.filter((x) => x.id !== st.id);
      if (i === 0) {
        spend(s, c.invest, 'investment');
        story.partnerIncome = Math.round(c.invest * 0.045);
        story.name = c.name;
        return [`Açılışta kurdeleyi birlikte kestiniz. ${ek(c.name, 'in')} dükkanı her ay sana kârdan pay gönderecek.`, 'good'];
      }
      spend(s, P(s, 20000), 'other');
      rep(sh, 3);
      relAll(sh, 3);
      return [`Açılışına çiçek gönderdin. ${c.name} herkese "beni o yetiştirdi" diye anlatıyor, adın mahallede altın değerinde.`, 'good'];
    },
  },
  // ---------- semt karakterine özel olaylar ----------
  {
    id: 'tr_pazarci',
    scope: 'shop',
    cooldown: 90,
    chance: (s, sh, d) => (sh && hasTrait(s, sh.nbId, 'pazar') && d.weekday === 2 ? 0.01 : 0),
    build: (s, c, sh) => ({
      title: 'Pazarcı kapının önünde',
      icon: '🧺',
      text: `Salı pazarı kurulurken bir pazarcı tezgahını tam ${ek(sh!.name, 'in')} önüne açmak istiyor. "Abla/abi, bir haftalık ${fmtTL(P(s, 1500))} veririm, yerini kapatmam, söz."`,
      choices: [C(`Kabul et (+${fmtTL(P(s, 1500))})`, 'Kapının önü kalabalıklaşır.', 'neutral'), C(lt(sh!.lineId).svc ? 'Kapımın önü kapanmasın' : 'Vitrinimin önü kapanmasın', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Pazarcı söylenerek tezgahını iki metre öteye kurdu.', 'neutral'];
      earn(s, P(s, 1500), 'income');
      if (chance(0.6)) {
        aw(sh!, 3);
        return ['Pazar kalabalığı tezgahın yanından senin dükkana da taştı. İyi bir gündü.', 'good'];
      }
      rep(sh!, -2);
      return [`Tezgah dükkanın ${lt(sh!.lineId).windowAcc} kapattı, bazı müşteriler kapını göremedi. Bir dahakine daha dikkatli olursun.`, 'bad'];
    },
  },
  {
    id: 'tr_okul_kermes',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh, d) => (sh && hasTrait(s, sh.nbId, 'okul') && !(d.month >= 5 && d.month <= 7) ? 0.0025 : 0),
    build: (s, c, sh) => ({
      title: 'Okulun kermesi',
      icon: '🎈',
      text: `Köşedeki okulun aile birliği uğradı. "Kermes yapıyoruz, köy okullarına kitap alacağız. Esnafımızdan küçük bir destek bekliyoruz."`,
      choices: [
        C(`${lt(sh!.lineId).svc ? 'Hediye çeki' : 'Ürün'} bağışla (${fmtTL(P(s, 4000))})`, 'Veliler seni tanır.', 'good'),
        C('Adımı afişe yazın yeter, para veremem', '', 'neutral'),
        C('Kermeste bir saat tezgahın başında dur', 'Para yok, emek var.', 'good'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        stress(s, 3);
        aw(sh!, 4);
        relAll(sh!, 2);
        return ['Kermeste önlüğü giydin, en kalabalık tezgah seninkiydi. Veliler "bu kim?" diye sordu; ertesi gün çoğu dükkanı buldu.', 'good'];
      }
      if (i === 1) return ['Afişte adın yok ama kimse bozulmadı.', 'neutral'];
      spend(s, P(s, 4000), 'marketing');
      aw(sh!, 5);
      rep(sh!, 2);
      return ['Kermeste adın anons edildi, veliler okul çıkışı dükkana uğramaya başladı.', 'good'];
    },
  },
  {
    id: 'tr_cami_hayir',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh, d) => (sh && hasTrait(s, sh.nbId, 'cami') && (d.weekday === 5 || d.special.includes('kandil')) ? 0.006 : 0),
    build: (s) => ({
      title: 'Cuma çıkışı hayır',
      icon: '🕌',
      text: `Caminin derneğinden Hacı Rıza Bey geldi: "Bu cuma namaz çıkışı cemaate lokma dağıtacağız. Katkın olur mu evladım?"`,
      choices: [C(`Lokmanın masrafını üstlen (${fmtTL(P(s, 6000))})`, 'Cemaat adını anar.', 'good'), C(`Çay ve su ikram et (${fmtTL(P(s, 1500))})`, '', 'neutral'), C('Bu hafta olmaz', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) return ['Hacı Rıza Bey "Allah kolaylık versin" deyip gitti.', 'neutral'];
      spend(s, i === 0 ? P(s, 6000) : P(s, 1500), 'marketing');
      rep(sh!, i === 0 ? 4 : 2);
      relAll(sh!, 2);
      return [i === 0 ? 'Cemaat lokmayı yerken dükkanının adı duyuldu, bir sürü dua aldın.' : 'Namaz çıkışı çay ikramın sevildi.', 'good'];
    },
  },
  {
    id: 'tr_sanayi_toplu',
    scope: 'shop',
    cooldown: 120,
    // sanayi ustaları toplu yemek, erzak ya da hırdavat alır
    chance: (s, sh, d) => (sh && (lt(sh.lineId).food || GROCERY.has(sh.lineId) || sh.lineId === 'nalbur') && hasTrait(s, sh.nbId, 'sanayi') && !d.weekend ? 0.003 : 0),
    prepare: (s, sh) => ({ value: Math.round(P(s, randInt(8, 25) * 1000) * (1 + sh!.tier * 0.5)) }),
    build: (s, c) => ({
      title: 'Sanayiden toplu sipariş',
      icon: '🔧',
      text: `Sanayi sitesinin ustabaşı geldi: "Atölyede yirmi kişiyiz. Her hafta toplu alalım, sen de bize fiyat yap. Haftada ${fmtTL(c.value)} iş var."`,
      choices: [C('Yüzde on indirimle anlaş', 'Düzenli müşteri, küçük kâr.', 'good'), C('Fiyatım belli', 'Belki gider.', 'neutral'), C('İndirim yok ama atölyeye kendin getir', 'Servis senden; fiyat aynı kalır.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        stress(s, 3);
        if (chance(0.7)) {
          earn(s, c.value * 0.3, 'revenue');
          sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'sanayi', until: s.day + 45, boost: 1.06, discount: 0 });
          return ['Ustabaşı "kapıya kadar gelen esnaf az" dedi, anlaştınız. Her hafta erkenden atölyenin yolunu tutuyorsun.', 'good'];
        }
        earn(s, c.value * 0.15, 'revenue');
        return ['İki hafta götürdün; sonra trafik, mesai derken servis aksadı ve ustabaşı başka dükkana döndü.', 'neutral'];
      }
      if (i === 1) {
        if (chance(0.5)) {
          earn(s, c.value * 0.3, 'revenue');
          return ['Ustabaşı homurdandı ama bu haftalık aldı. Gelecek hafta gelir mi belli değil.', 'neutral'];
        }
        return ['Ustabaşı başka dükkana gitti.', 'neutral'];
      }
      earn(s, c.value * 0.9 * 0.3, 'revenue');
      sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'sanayi', until: s.day + 60, boost: 1.08, discount: 0 });
      aw(sh!, 3);
      return ['El sıkıştınız. Atölyeler her hafta sana geliyor, ustalar arasında adın yayıldı.', 'good'];
    },
  },
  {
    id: 'tr_derbi',
    scope: 'shop',
    cooldown: 120,
    // derbi kalabalığı yiyecek içecek, çerez, forma alır: berbere, oto yıkamaya gelmez
    chance: (s, sh, d) => (sh && !lt(sh.lineId).svc && hasTrait(s, sh.nbId, 'stadyum') && (d.weekday === 0 || d.weekday === 6) ? 0.006 : 0),
    build: (s) => ({
      title: 'Derbi günü',
      icon: '⚽',
      text: `Bugün derbi var. Öğleden itibaren sokak forma giymiş taraftarla dolacak. Kalabalık iyi para demek ama maç sonrası ortalık gerilebilir.`,
      choices: [C(`Ekstra stok ve bir yardımcı (${fmtTL(P(s, 5000))})`, 'Kalabalıktan pay al.', 'good'), C('Normal devam', '', 'neutral'), C('Maç bitmeden kepengi indir', 'Güvenli ama kazanç yok.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) return ['Kepengi erken indirdin. Sokakta bağırış çağırış vardı ama dükkanına bir şey olmadı.', 'neutral'];
      if (i === 0) spend(s, P(s, 5000), 'other');
      const gain = P(s, i === 0 ? 14000 : 7000) * (1 + sh!.tier * 0.5);
      earn(s, gain, 'revenue');
      if (chance(0.25)) {
        spend(s, P(s, 6000), 'repairs');
        return [`Kasa doldu (${fmtTL(gain)}) ama maç çıkışı biri camına tekme attı, cam değişecek.`, 'bad'];
      }
      return [`Taraftar akını oldu, kasaya ${fmtTL(gain)} girdi. Maç da güzeldi.`, 'good'];
    },
  },
  {
    id: 'tr_hastane_gece',
    scope: 'shop',
    cooldown: 160,
    // refakatçinin gece ihtiyacı: yiyecek, şarj aleti, bir demet çiçek…
    chance: (s, sh) => (sh && HOSPITAL_NEED[sh.lineId] !== undefined && hasTrait(s, sh.nbId, 'hastane') ? 0.0018 : 0),
    build: (s, c, sh) => ({
      title: 'Hastane yakınının ricası',
      icon: '🏥',
      text: `Yorgun bir kadın geldi. Annesi karşıdaki hastanede yatıyormuş, gece refakatçi kalacakmış. "${HOSPITAL_NEED[sh!.lineId] ?? 'Biraz yiyecek alacağım'} ama kartım çekmiyor, yarın getirsem olur mu?"`,
      choices: [C('Al, parası önemli değil', '', 'good'), C('Yarın getir, deftere yazayım', '', 'neutral'), C('Kusura bakma, olmaz', '', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, -1);
        return ['Kadın sessizce çıktı. İçinde bir burukluk kaldı.', 'bad'];
      }
      spend(s, P(s, 300), 'other');
      if (i === 1 && chance(0.85)) return ['Ertesi sabah borcunu ödedi, annesinin iyileştiğini söyledi.', 'good'];
      rep(sh!, 3);
      aw(sh!, 2);
      return [`Kadın ağlayarak teşekkür etti. Hastanede herkese senden bahsetmiş, refakatçiler artık ${lt(sh!.lineId).regulars}.`, 'good'];
    },
  },
  {
    id: 'tr_yurt_kulup',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh, d) => (sh && hasTrait(s, sh.nbId, 'yurt') && !(d.month >= 5 && d.month <= 7) ? 0.0022 : 0),
    build: (s) => ({
      title: 'Öğrenci kulübü',
      icon: '🎓',
      text: `Yurtta kalan iki öğrenci geldi. "Üniversitenin girişimcilik kulübüyüz. Etkinliğimize sponsor olursanız logonuzu afişe koyarız, öğrencilere de indirim kartı dağıtırız."`,
      choices: [C(`Sponsor ol (${fmtTL(P(s, 5000))})`, 'Öğrenciler gelir.', 'good'), C('Sadece öğrenci indirimi ver', 'Kâr biraz düşer.', 'neutral'), C('Şimdilik değil', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) return ['Öğrenciler başka mekan aramaya gitti.', 'neutral'];
      if (i === 0) {
        spend(s, P(s, 5000), 'marketing');
        aw(sh!, 7);
        return ['Etkinlik dolu geçti, logon her yerdeydi. Yurtta herkes seni biliyor artık.', 'good'];
      }
      sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'ogrenci', until: s.day + 45, boost: 1.12, discount: 0.05 });
      return ['Öğrenci kartıyla gelenler çoğaldı. Kârın biraz azaldı ama kapı hiç boş kalmıyor.', 'good'];
    },
  },
  {
    id: 'tr_santiye_toz',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && hasTrait(s, sh.nbId, 'insaat') ? 0.0025 : 0),
    build: (s, c, sh) => ({
      title: 'Şantiye tozu',
      icon: '🏗️',
      text: sh!.lineId === 'oto' ? `Karşıdaki şantiyede beton dökülüyor. Yıkayıp teslim ettiğin arabalar beş dakikada toz içinde kalıyor, müşteriler söyleniyor.` : `Karşıdaki şantiyede beton dökülüyor. Toz bulutu dükkanın ${lt(sh!.lineId).windowAcc} kapladı, müşteriler gözlerini kısarak geçiyor.`,
      choices: [C(`${sh!.lineId === 'oto' ? 'Arabaları kapalı alanda teslim et, camları her gün sildir' : lt(sh!.lineId).windowClean} (${fmtTL(P(s, 2000))})`, '', 'neutral'), C('Belediyeye şikayet et', 'Zaman alır.', 'neutral'), C('İşçilere çay götür, sulama yapsınlar', 'Komşuluk.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 2000), 'repairs');
        return [`${lt(sh!.lineId).windowDone} Toz bitmez ama dükkan bakımlı görünüyor.`, 'neutral'];
      }
      if (i === 1) {
        if (chance(0.5)) return ['Belediye zabıtası geldi, şantiyeye sulama şartı koydu. Toz azaldı.', 'good'];
        sh!.decor.condition = clamp(sh!.decor.condition - 6, 0, 100);
        return ['Şikayetin sıraya girdi, toz sürüyor. Dükkan yıprandı.', 'bad'];
      }
      spend(s, P(s, 400), 'other');
      if (chance(0.75)) {
        aw(sh!, 2);
        return [`Ustabaşı çaydan sonra her öğlen yolu sulattı. ${lt(sh!.lineId).workers}`, 'good'];
      }
      return ['Çayı içtiler, teşekkür ettiler ama toz devam etti.', 'neutral'];
    },
  },
  {
    id: 'siftah',
    scope: 'shop',
    cooldown: 9999,
    // her oyunda başka bir ilk müşteri
    prepare: (s, sh) => {
      const list = SIFTAH.filter((v) => !v.ok || v.ok(s, sh!));
      const v = pick(list);
      const who = sh!.lineId === 'oto' || sh!.lineId === 'emlak' ? 'Amca' : chance(0.65) ? 'Teyze' : 'Amca';
      const nbr = sh!.neighbors.length ? pick(sh!.neighbors) : null;
      return {
        v: v.id,
        who,
        name: `${pick(who === 'Teyze' ? FEMALE_NAMES : MALE_NAMES)} ${pick(SURNAMES)}`,
        nbr: nbr?.name ?? 'Yan dükkandaki usta',
        trade: nbr?.trade ?? 'komşu dükkan',
      };
    },
    build: (s, c, sh) => {
      const v = SIFTAH_MAP[c.v as string] ?? SIFTAH[0];
      return { title: 'Siftah!', icon: '🪙', text: `${ek(sh!.name, 'in')} ilk günleri, kepenk daha yeni kalkmış. ${v.text(s, sh!, c)}`, choices: v.choices(s, sh!, c) };
    },
    resolve: (s, c, i, sh) => (SIFTAH_MAP[c.v as string] ?? SIFTAH[0]).resolve(s, sh!, c, i),
  },
  // ---------- mesai ve personel ----------
  {
    id: 'mesai_isyan',
    scope: 'shop',
    cooldown: 60,
    chance: (s, sh) => (sh && sh.staff.length && staffing(s, sh).otPerHead >= 1.2 ? 0.004 : 0),
    prepare: (s, sh) => (sh && sh.staff.length ? { ot: Math.round(staffing(s, sh).otPerHead * 10) / 10, who: pick(sh.staff).name } : null),
    build: (s, c, sh) => ({
      title: 'Fazla mesai şikayeti',
      icon: '😩',
      text: `${c.who} çay molasında yanına geldi: "Patron, haftalardır her gün ${String(c.ot).replace('.', ',')} saat fazla kalıyoruz. Yorgunuz, evdekiler bizi görmüyor. Ya bir kişi daha alın ya da saatleri kısaltın."`,
      choices: [
        C('Bir kişi daha alacağım, söz', 'Personel bölümünden ilan ver. Moral biraz düzelir.', 'good'),
        C('Kapanışı 2 saat öne çek', 'Daha az müşteri, daha dinlenmiş ekip.', 'neutral'),
        C(`Mesaiyi zamlı öde ve bayramda ikramiye sözü ver (${fmtTL(P(s, 4000) * sh!.staff.length)})`, 'Para konuşur ama yorgunluk geçmez.', 'neutral'),
        C('"Herkes böyle çalışıyor" de', 'İstifa riski yüksek.', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        morale(sh!, 6);
        refreshWalkIns(s, sh!);
        return ['Ekip rahatladı. Personel bölümünde yeni adaylar seni bekliyor, sözünü tutmazsan moral tekrar düşer.', 'good'];
      }
      if (i === 1) {
        const h = shopHours(sh!);
        sh!.open = h.open;
        sh!.close = Math.max(h.open + 6, h.close - 2);
        morale(sh!, 10);
        return [`Kapanış saati ${sh!.close}:00 oldu. Ekip sevindi, akşam müşterisinin bir kısmını kaçıracaksın.`, 'neutral'];
      }
      if (i === 2) {
        spend(s, P(s, 4000) * sh!.staff.length, 'wages');
        morale(sh!, 7);
        return ['Zarflar dağıtıldı. Yüzler gülüyor ama yorgunluk aynı. Bir süre idare ederler.', 'neutral'];
      }
      morale(sh!, -14);
      if (chance(0.4) && sh!.staff.length) {
        const st = pick(sh!.staff);
        sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
        return [`${st.name} ertesi gün önlüğünü bırakıp gitti: "Kendine başka köle bul." Mesai daha da arttı.`, 'bad'];
      }
      return ['Ekip sessizce işine döndü ama bakışlar soğuk. Kim önce kaçacak diye bekliyorsun.', 'bad'];
    },
  },
  {
    id: 'bos_dukkan',
    scope: 'shop',
    cooldown: 50,
    chance: (s, sh) => (sh && staffing(s, sh).uncovered > 1 ? 0.004 : 0),
    prepare: (s, sh) => ({ loss: Math.round(P(s, randInt(3, 9) * 1000) * (1 + sh!.tier * 0.5)) }),
    build: (s, c, sh) => ({
      title: 'Dükkan başsız kaldı',
      icon: '🚪',
      text: `Akşamüstü bir komşu aradı: "${sh!.name} açık ama içeride kimse yok. Çocuğun biri tezgahtan bir şeyler alıp kaçtı." Personel yetmediği için dükkan bazı saatler sahipsiz kalıyor. Kasada ${fmtTL(c.loss)} eksik çıktı.`,
      choices: [
        C('Hemen eleman ilanı ver', 'Yeni adaylar gelir.', 'good'),
        C('Çalışma saatlerini kısalt', 'Kimsenin olmadığı saatlerde kepenk insin.', 'neutral'),
        C('Komşudan göz kulak olmasını rica et', neighborAvg(sh!) >= 55 ? 'Aranız iyi, kabul eder.' : 'Aranız pek iyi değil.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      spend(s, c.loss, 'theft');
      if (i === 0) {
        refreshWalkIns(s, sh!);
        return ['İlan asıldı, adaylar sıraya girdi. Personel bölümünden birini seçmeyi unutma.', 'neutral'];
      }
      if (i === 1) {
        const h = shopHours(sh!);
        const st = staffing(s, sh!);
        const cut = Math.min(h.len - 6, Math.ceil(st.uncovered / st.crew));
        sh!.open = h.open;
        sh!.close = h.close - Math.max(1, cut);
        return [`Kapanış ${sh!.close}:00'a çekildi. Artık dükkan sahipsiz kalmıyor.`, 'neutral'];
      }
      if (neighborAvg(sh!) >= 55) {
        relAll(sh!, -2);
        return ['Komşun "olur canım" dedi ve kapıya bir sandalye çekti. Ama bu böyle sürmez, sen de biliyorsun.', 'neutral'];
      }
      return ['Komşun bahane uydurdu. Ertesi gün yine kasa eksik çıktı.', 'bad'];
    },
  },
  {
    id: 'stajyer',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && sh.staff.length < [4, 8, 16][sh.tier] && (d.month === 8 || d.month === 9 || d.month === 1) ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Meslek lisesinden stajyer',
      icon: '🎓',
      text: `Mahalledeki meslek lisesinin öğretmeni geldi. "Hocam, bir öğrencimizin işletmede beceri eğitimi alması lazım. Maaşının bir kısmını devlet karşılıyor, sigortası okuldan. Sizin yanınızda yetişsin isteriz."`,
      choices: [C('Kabul et, yanımda yetişsin', 'Ucuz el emeği, biraz sabır ister.', 'good'), C('Şu an bakamam, teşekkürler', '', 'neutral'), C('Stajyer alamam ama okula gelip ders anlatırım', 'Öğrencilere esnaflığı anlat.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        stress(s, 2);
        rep(sh!, 3);
        aw(sh!, 2);
        return ['Bir sabah okulda "kepenk nasıl açılır" diye ders verdin. Öğrenciler soru yağdırdı; çıkışta yarısı dükkanın yolunu öğrendi.', 'good'];
      }
      if (i === 1) return ['Öğretmen anlayışla karşıladı, gelecek dönem tekrar uğrayacağını söyledi.', 'neutral'];
      const st = makeStaff(s, 'cirak', sh!.cityId, 1.6, { student: true, insured: true });
      st.wage = Math.round(s.econ.minWage * 0.3);
      st.morale = 80;
      st.prevJob = 'Meslek lisesi öğrencisi';
      sh!.staff.push(st);
      rep(sh!, 1);
      return [`${st.name} önlüğünü giydi. Heyecanlı, biraz sakar ama öğrenmeye hevesli.`, 'good'];
    },
  },
  {
    id: 'rakipten_usta',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && rivalsOf(s, sh).length && sh.staff.length < [4, 8, 16][sh.tier] && sh.reputation > 55 ? 0.0009 : 0),
    prepare: (s, sh) => {
      const rivals = rivalsOf(s, sh!);
      return rivals.length ? { rival: pick(rivals).name, wage: Math.round(s.econ.minWage * 1.7) } : null;
    },
    build: (s, c, sh) => ({
      title: 'Rakibin ustası kapıda',
      icon: '🧑‍🔧',
      text: `${ek(c.rival, 'in')} en iyi ustası gizlice uğradı. "Orada değerim bilinmiyor. ${fmtTL(c.wage)} verirsen yarın sende başlarım, müşterilerimin bir kısmı da benimle gelir."`,
      choices: [C(`İşe al (${fmtTL(c.wage)}/ay)`, 'Usta ve müşteri gelir, rakip kızar.', 'good', !can(s, c.wage)), C('Rakibin elemanına göz dikmem', 'Esnaf ahlakı.', 'neutral'), C('"Patronunla konuş, değerini bilsin" de', 'Usta kalır, rakip borçlu kalır.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        relAll(sh!, 2);
        rep(sh!, 1);
        if (chance(0.45)) {
          stress(s, -2);
          return [`Usta patronuyla konuşup zammını aldı. ${c.rival} sahibi ertesi gün çay ocağında sana bir çay ısmarladı: "Ağabeylik ettin."`, 'good'];
        }
        return ['Usta biraz bozuldu ama dediğini yaptı. Sonra ne oldu bilinmez; çarşıda senin adın "işini bilen" diye geçiyor.', 'neutral'];
      }
      if (i === 1) {
        relAll(sh!, 3);
        return ['Ustayı kibarca geri çevirdin. Bu hikaye çarşıda duyuldu, esnaf seni takdir ediyor.', 'good'];
      }
      const st = makeStaff(s, 'usta', sh!.cityId, 4.2, { insured: true });
      st.wage = c.wage;
      st.morale = 85;
      st.prevJob = `${c.rival} ustası`;
      sh!.staff.push(st);
      aw(sh!, 4);
      relAll(sh!, -3);
      return [`${st.name} ertesi sabah işbaşı yaptı. Eski müşterilerinden birkaçı şimdiden kapıda. ${c.rival} çarşıda adını kötülüyor.`, 'good'];
    },
  },
  {
    id: 'bayram_ikramiye',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh, d) => (sh && sh.staff.length >= 1 && d.special.includes('ramazan') ? 0.006 : 0),
    build: (s, c, sh) => ({
      title: 'Bayram yaklaşıyor',
      icon: '🎁',
      text: `Bayram yaklaşıyor. Çalışanların aralarında fısıldaşıyor: "Bu sene ikramiye olur mu acaba?" Çocuklarına bayramlık alacaklar.`,
      choices: [
        C(`Herkese yarım maaş ikramiye (${fmtTL(sh!.staff.reduce((a, x) => a + x.wage * 0.5, 0))})`, 'Moral tavan yapar.', 'good'),
        C(`Bir kutu baklava ve bayram harçlığı (${fmtTL(P(s, 1500) * sh!.staff.length)})`, 'Küçük ama gönül alır.', 'neutral'),
        C('Bu sene işler kötü, yok', 'Moral düşer.', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, sh!.staff.reduce((a, x) => a + x.wage * 0.5, 0), 'wages');
        morale(sh!, 18);
        return ['Zarfları alınca gözleri doldu. "Allah razı olsun patron" dediler. Bayramdan sonra hepsi daha çok çalışıyor.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 1500) * sh!.staff.length, 'wages');
        morale(sh!, 7);
        return ['Baklavalar dağıtıldı, el öpüldü. Küçük bir jest ama hatırlanır.', 'good'];
      }
      morale(sh!, -12);
      return ['Kimse bir şey demedi ama bayram ertesi suratlar asık. Biri başka iş baktığını söyledi.', 'bad'];
    },
  },
  // ---------- gece ve saatler ----------
  {
    id: 'gece_sarhos',
    scope: 'shop',
    cooldown: 70,
    chance: (s, sh) => (late(sh) ? 0.0025 : 0),
    build: (s, c, sh) => ({
      title: 'Gece yarısı misafiri',
      icon: '🌙',
      text: `Saat gece yarısına yaklaşıyor. İçeri sallanarak bir adam girdi, yüksek sesle şarkı söylüyor ve tezgaha yaslandı. Diğer müşteriler tedirgin.`,
      choices: [
        C('Sakin konuş, bir su ver, yolcu et', 'Usul usul.', 'good'),
        C('Bekçiyi ara', 'Garantili ama gürültülü.', 'neutral'),
        C('Görmezden gel', 'Bakalım ne olacak.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        if (chance(0.75)) {
          rep(sh!, 1);
          return ['Su içince biraz kendine geldi, özür diledi ve çıktı. Müşteriler sakin tavrını beğendi.', 'good'];
        }
        spend(s, P(s, 1200), 'repairs');
        return [`Konuşmaya çalışırken ${lt(sh!.lineId).bump}. Sonunda gitti ama zararı sana kaldı.`, 'bad'];
      }
      if (i === 1) {
        return ['Bekçi beş dakikada geldi, adamı kibarca evine yolladı. "Gece açık kalan esnafa hep göz kulak oluruz" dedi.', 'neutral'];
      }
      if (chance(0.5)) return ['Adam bir süre oyalandı, sonra kendi kendine çıkıp gitti.', 'neutral'];
      rep(sh!, -3);
      return [`Adam bir müşteriye laf attı, ortalık karıştı. İki müşteri ${lt(sh!.lineId).abandon} çıktı.`, 'bad'];
    },
  },
  {
    id: 'gece_bekci',
    scope: 'shop',
    cooldown: 400,
    chance: (s, sh) => (late(sh) && ((s.flags[`bekci-${sh!.id}`] as number) ?? 0) < s.day ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Mahalle bekçisi',
      icon: '🔦',
      text: `Mahallenin gece bekçisi uğradı. "Geç saate kadar açıksın, gece kepengini de ben kollarım. Yıllık ${fmtTL(P(s, 12000))} çay parası verirsen gönül rahatlığıyla uyursun."`,
      choices: [C(`Anlaştık (${fmtTL(P(s, 12000))}/yıl)`, 'Gece hırsızlık riski yarıya iner.', 'good', !can(s, P(s, 12000))), C('Gerek yok', '', 'neutral'), C(`Komşularla ortak tut, payını öde (${fmtTL(P(s, 4000))}/yıl)`, 'Aynı bekçi, bütün sokak.', 'good', !can(s, P(s, 4000)))],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        s.flags[`bekci-${sh!.id}`] = s.day + 365;
        spend(s, P(s, 4000), 'other');
        relAll(sh!, 3);
        return ['Sokaktaki dört dükkan bekçiyi ortak tuttu. Gece fener ışığı bütün kepenklerin önünden geçiyor.', 'good'];
      }
      if (i === 1) return ['Bekçi omuz silkti: "Sen bilirsin, kolay gelsin."', 'neutral'];
      s.flags[`bekci-${sh!.id}`] = s.day + 365;
      spend(s, P(s, 12000), 'other');
      rep(sh!, 1);
      return ['El sıkıştınız. Artık gece kepengin önünden fener ışığı eksik olmuyor.', 'good'];
    },
  },
  {
    id: 'gece_gurultu',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && shopHours(sh).close >= 24 && getNb(sh.nbId).crime <= 3 ? 0.0016 : 0),
    build: (s, c, sh) => ({
      title: 'Üst kattan şikayet',
      icon: '🔊',
      text: `Üst kattaki apartman sakinleri imza toplamış: "Gece yarısına kadar kapı önünde gürültü, motor sesi, kahkaha. Uyuyamıyoruz. Bir daha olursa zabıtaya gideceğiz."`,
      choices: [
        C('Gece 23:00\'te kapat', 'Komşular sevinir, gece cirosu gider.', 'neutral'),
        C(`Apartmana tatlı götür, kapıya uyarı yaz (${fmtTL(P(s, 1500))})`, 'Gönül al, açık kal.', 'good'),
        C('Esnafım, açık kalırım', 'Zabıta riski.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        sh!.close = 23;
        sh!.open = shopHours(sh!).open;
        relAll(sh!, 4);
        return ['Kapanışı 23:00\'e çektin. Apartman yöneticisi teşekkür etti.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 1500), 'other');
        if (chance(0.7)) {
          relAll(sh!, 3);
          return ['Tatlıyı alınca yumuşadılar. "Sen iyi adamsın, yeter ki kapı önü sessiz olsun" dediler.', 'good'];
        }
        return ['Tatlıyı aldılar ama dilekçeyi geri çekmediler. Bir süre dikkatli olmalısın.', 'neutral'];
      }
      if (chance(0.5)) {
        spend(s, P(s, 6000), 'fines');
        return [`Zabıta geldi, "gürültü kirliliği" diye ${fmtTL(P(s, 6000))} ceza yazdı.`, 'bad'];
      }
      relAll(sh!, -4);
      return ['Bu sefer zabıta gelmedi ama apartmanla aran iyice bozuldu.', 'bad'];
    },
  },
  {
    id: 'sabah_kuyruk',
    scope: 'shop',
    cooldown: 90,
    chance: (s, sh) => (sh && shopHours(sh).open <= 6 && ['firin', 'kahve', 'lokanta', 'bakkal'].includes(sh.lineId) ? 0.002 : 0),
    build: (s, c, sh) => ({
      title: 'Sabah kuyruğu',
      icon: '🌅',
      text: `Sabahın köründe kepengi kaldırdın, kapıda servis bekleyen işçiler ve namazdan çıkanlardan bir kuyruk var. "Usta bize her sabah 30 sıcak poğaça ayırır mısın? Hepsini peşin alırız."`,
      choices: [C('Ayır, her sabah hazır olsun', 'Düzenli ve garantili sabah satışı.', 'good'), C('Ne gelirse ilk gelene', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Kuyruk sabah sabah söylendi ama alıştılar.', 'neutral'];
      sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'sabah', until: s.day + 45, boost: 1.08, discount: 0 });
      aw(sh!, 3);
      return ['Anlaştınız. Sabah servisi önünde durup paketleri alıyor. Erken saatler artık dolu.', 'good'];
    },
  },
  // ---------- mahalle ----------
  {
    id: 'muhtar_iftar',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && (d.special.includes('ramazan') || d.special.includes('kandil')) ? 0.0025 : 0),
    build: (s, c, sh) => ({
      title: 'Muhtardan rica',
      icon: '🤝',
      text: `Muhtar${castMember(s, sh!.nbId, 'muhtar') ? ' ' + castMember(s, sh!.nbId, 'muhtar')!.name : ''} uğradı: "Mahallede ihtiyaç sahipleri için bir sofra kuruyoruz. Esnafımızdan destek bekliyoruz. Adınızı da afişe yazarız."`,
      choices: [
        C(`Cömert ol (${fmtTL(P(s, 15000))})`, 'Afişte en üstte adın.', 'good', !can(s, P(s, 15000))),
        C(`Elimden geldiğince (${fmtTL(P(s, 4000))})`, '', 'neutral'),
        C('Bu ay sıkışığım', '', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 15000), 'marketing');
        rep(sh!, 5);
        aw(sh!, 5);
        relAll(sh!, 4);
        return ['Sofrada senin adın okundu, dualar edildi. Mahallede itibarın tavan.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 4000), 'marketing');
        rep(sh!, 2);
        relAll(sh!, 2);
        return ['Muhtar teşekkür etti, adını afişe ekledi.', 'good'];
      }
      return ['Muhtar anlayışla karşıladı. Yine de bazı esnaf "o vermedi" diye konuşuyor.', 'neutral'];
    },
  },
  {
    id: 'kayip_kedi',
    scope: 'shop',
    minor: true,
    cooldown: 200,
    chance: (s, sh) => (sh ? 0.0008 : 0),
    build: (s, c, sh) => ({
      title: 'Kayıp kedi ilanı',
      icon: '🐈',
      text: `Gözleri ağlamaktan kızarmış bir kız çocuğu geldi. "Kedim Pamuk kayboldu. İlanını camınıza asabilir miyim?"`,
      choices: [C('Tabii, en görünür yere as', '', 'good'), C('Camım reklam panosu değil', '', 'bad'), C('İlanı as, kapının önüne de mama koy', 'Kedi kokuyu bulur.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, P(s, 200), 'other');
        rep(sh!, 1);
        if (chance(0.7)) {
          aw(sh!, 3);
          relAll(sh!, 1);
          return ['İki gün sonra sabah, mama kabının başında beyaz bir kedi: Pamuk! Kız sevinçten ağladı; mahalle grubunda fotoğrafınız dolaşıyor.', 'good'];
        }
        return ['Mama kabına mahallenin bütün kedileri geldi, Pamuk gelmedi. Kız yine de her gün uğrayıp kabı kontrol ediyor.', 'neutral'];
      }
      if (i === 1) {
        rep(sh!, -1);
        return ['Kız boynu bükük çıktı gitti. Annesi olayı mahalle grubunda anlattı.', 'bad'];
      }
      rep(sh!, 1);
      if (chance(0.5)) {
        aw(sh!, 3);
        return ['Üç gün sonra bir müşteri ilanı görüp Pamuk’u bulduğunu söyledi. Kız sevinçten sana sarıldı, olay mahallede konuşuldu.', 'good'];
      }
      return ['İlanı camın en görünür yerine astın. Kız teşekkür edip koşarak gitti.', 'good'];
    },
  },
  {
    id: 'unutulan_canta',
    scope: 'shop',
    minor: true,
    cooldown: 150,
    chance: (s, sh) => (sh ? 0.001 : 0),
    prepare: (s) => ({ amount: P(s, randInt(5, 20) * 1000) }),
    build: (s, c, sh) => ({
      title: 'Unutulan çanta',
      icon: '👜',
      text: `Kapanışa doğru tezgahın yanında bir çanta buldun. İçinde cüzdan, ${fmtTL(c.amount)} para ve bir hastane randevu kağıdı var.`,
      choices: [C('Kimlikten sahibini bul, ulaştır', '', 'good'), C('Karakola teslim et', '', 'neutral'), C('Randevu kağıdındaki hastaneye kendin yetiştir', 'Bir saat dükkandan uzak kalırsın.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        stress(s, 2);
        rep(sh!, 3);
        aw(sh!, 1);
        s.scheduled.push({ day: s.day + randInt(10, 25), defId: 'canta_sahibi', shopId: sh!.id, ctx: {} });
        return ['Hastanenin bekleme salonunda, çantasını her yerde arayan yaşlı bir teyze buldun. Randevusuna on dakika kala çanta elindeydi; ellerini bırakmadı.', 'good'];
      }
      if (i === 0) {
        rep(sh!, 3);
        aw(sh!, 2);
        return ['Sahibi yaşlı bir teyzeydi, ağlayarak teşekkür etti. Torunu olayı paylaştı, yorumlarda "dürüst esnaf" yazıyor.', 'good'];
      }
      return ['Karakolda tutanak tutuldu. Sahibi ertesi gün çantasını aldı, sana selam bıraktı.', 'neutral'];
    },
  },
  {
    id: 'canta_sahibi',
    scope: 'shop',
    build: (s, c, sh) => ({
      title: 'Çantanın sahibi geri geldi',
      icon: '🤲',
      text: `Hastaneye çantasını yetiştirdiğin teyze bu sefer oğluyla ${ek(sh!.name, 'e')} geldi. Oğlu: "Annem sizi anlata anlata bitiremedi. İş yerindeki arkadaşlara da anlattım, bundan sonra hepimiz buradayız."`,
      choices: [
        C(`Hoş geldiniz, bu seferki benden (${fmtTL(P(s, 1500))})`, 'Yeni müdavimler.', 'good'),
        C('Teşekkür et, herkes gibi karşıla', '', 'neutral'),
        C(`Teyzeye küçük bir hediye hazırla (${fmtTL(P(s, 800))})`, 'Mahalle duyar.', 'good'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 1500), 'marketing');
        sh!.regulars = clamp((sh!.regulars ?? 0) + 3, 0, 100);
        aw(sh!, 3);
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'olay', until: s.day + 30, boost: 1.05, discount: 0 });
        return ['Oğlunun iş arkadaşları ertesi haftadan itibaren grup grup gelmeye başladı.', 'good'];
      }
      if (i === 1) {
        sh!.regulars = clamp((sh!.regulars ?? 0) + 1, 0, 100);
        rep(sh!, 1);
        return ['Teyze her pazartesi uğruyor; oğlu da arada bir.', 'good'];
      }
      spend(s, P(s, 800), 'other');
      rep(sh!, 3);
      relAll(sh!, 2);
      return ['Teyze hediyeyi göğsüne bastırdı. Mahallenin bütün teyzeleri artık senin dükkanını biliyor.', 'good'];
    },
  },
  {
    id: 'yerel_gazete',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh && sh.reputation > 60 ? 0.0008 : 0),
    build: (s, c, sh) => ({
      title: 'Yerel gazeteden röportaj',
      icon: '📰',
      text: `Semt gazetesinden genç bir muhabir geldi. "Mahallenin sevilen esnafını yazıyoruz. Size birkaç soru sorabilir miyim? Fotoğraf da çekeceğiz."`,
      choices: [C('Memnuniyetle', 'Ücretsiz tanıtım.', 'good'), C(`Tam sayfa ilan da ver (${fmtTL(P(s, 8000))})`, 'Etkisi daha büyük.', 'good'), C('Uğraşamam', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) return ['Muhabir başka dükkana geçti. Haftaya komşunun fotoğrafı gazetede.', 'neutral'];
      if (i === 1) spend(s, P(s, 8000), 'marketing');
      aw(sh!, i === 1 ? 9 : 4);
      rep(sh!, 1);
      return ['Gazete çıktı. Müşteriler kupürü getirip gösteriyor, bazıları "gazetede gördük" diye geliyor.', 'good'];
    },
  },
  {
    id: 'bagis_kutusu',
    scope: 'shop',
    minor: true,
    cooldown: 300,
    chance: (s, sh) => (sh ? 0.0006 : 0),
    build: (s, c, sh) => ({
      title: 'Bağış kutusu',
      icon: '🫙',
      text: `Bir hayır derneğinden gönüllü geldi. Kasanın yanına küçük bir bağış kutusu koymak istiyor, toplananlar köy okullarına kitap olacak.`,
      choices: [C('Koy, ben de ilk bağışı yapayım', '', 'good'), C('Kasa yanı dolu, olmaz', '', 'neutral'), C('Kutuyu koy, bir de yanına "para üstü bağış" yazısı as', 'Müşterilerin bağışlasın.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, 1);
        aw(sh!, 1);
        return ['Para üstü yazısı işe yaradı; kutu ay sonunda doldu. Gönüllü kutuyu alırken dernek adına teşekkür belgesi bıraktı.', 'good'];
      }
      if (i === 1) return ['Gönüllü teşekkür edip başka dükkana yöneldi.', 'neutral'];
      spend(s, P(s, 500), 'other');
      rep(sh!, 2);
      return ['Kutu kasanın yanında. Müşteriler para üstünü kutuya atıyor, sana da güler yüzle bakıyorlar.', 'good'];
    },
  },
  {
    id: 'ev_sahibi_satis',
    scope: 'shop',
    cooldown: 720,
    chance: (s, sh) => (sh && sh.rent > 0 && s.day > 180 ? 0.0005 : 0),
    prepare: (s, sh) => ({ price: Math.round(sh!.rent * randInt(120, 160)) }),
    build: (s, c, sh) => ({
      title: 'Ev sahibi dükkanı satıyor',
      icon: '🏷️',
      text: `Ev sahibin aradı: "Çocuklar yurt dışında ev alacak, dükkanı satıyorum. Önce sana sordum, ${fmtTL(c.price)} verirsen tapuyu senin üstüne yaparım. Yoksa başkasına satacağım, yeni sahibi ne yapar bilmem."`,
      choices: [
        C(`Satın al (${fmtTL(c.price)})`, 'Bir daha kira ödemezsin.', 'good', !can(s, c.price)),
        C('Param yok, yeni sahiple anlaşırım', 'Yeni sahip kirayı artırabilir.', 'risky'),
        C('Alıcıyla önceden tanış, uzun sözleşme imzala', 'Küçük, bilinen bir artış; sürpriz yok.', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        sh!.rent = Math.round(sh!.rent * 1.1);
        sh!.landlordMood = clamp(sh!.landlordMood + 5, 0, 100);
        return [`Alıcıyla noterde buluştunuz; beş yıllık sözleşme imzalandı. Kira yüzde 10 arttı: ${fmtTL(sh!.rent)}, ama yeni ev sahibi baştan seni seviyor.`, 'neutral'];
      }
      if (i === 0) {
        spend(s, c.price, 'investment');
        sh!.rent = 0;
        s.flags[`owned-${sh!.id}`] = true;
        stress(s, -5);
        return ['Tapuda imzalar atıldı. Artık dükkan senin! Kira derdi bitti, ay sonları daha rahat.', 'good'];
      }
      if (chance(0.55)) {
        sh!.rent = Math.round(sh!.rent * 1.25);
        return [`Yeni sahip ilk iş kirayı yüzde 25 artırdı. Yeni kira ${fmtTL(sh!.rent)}.`, 'bad'];
      }
      return ['Yeni sahip emekli bir öğretmen çıktı. "Sen burada kal evladım" dedi, kira aynı.', 'good'];
    },
  },
  {
    id: 'fatura_hatasi',
    scope: 'shop',
    cooldown: 240,
    chance: (s, sh) => (sh ? 0.0007 : 0),
    prepare: (s, sh) => ({ amount: Math.round(P(s, randInt(8, 25) * 1000) * (1 + sh!.tier * 0.6)) }),
    build: (s, c, sh) => ({
      title: 'Fahiş elektrik faturası',
      icon: '⚡',
      text: `Bu ayki elektrik faturası normalin üç katı geldi: ${fmtTL(c.amount)}. Sayaç yanlış okunmuş olabilir. İtiraz için dağıtım şirketine gidip sıra beklemen gerekiyor.`,
      choices: [C('İtiraz et, uğraşırım', 'Zaman ve sinir ister.', 'neutral'), C('Öde, kafam rahat etsin', '', 'bad'), C('Sayacın fotoğrafını çekip internetten itiraz et', 'Sıra yok, ama dosya kaybolabilir.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        stress(s, 2);
        if (chance(0.5)) {
          spend(s, c.amount / 3, 'utilities');
          return ['Üç gün sonra mesaj geldi: "İtirazınız haklı bulunmuştur." Fatura düzeltildi, bir dakika bile sıra beklemedin.', 'good'];
        }
        spend(s, c.amount, 'utilities');
        stress(s, 3);
        return ['Başvurun sistemde "inceleniyor"da kaldı; son ödeme günü geçmesin diye faturayı ödedin.', 'bad'];
      }
      if (i === 1) {
        spend(s, c.amount, 'utilities');
        return ['Faturayı ödedin. İçin rahat değil ama en azından elektrik kesilmez.', 'bad'];
      }
      stress(s, 6);
      if (chance(0.7)) {
        spend(s, c.amount / 3, 'utilities');
        return ['İki saat sıra bekledin ama haklı çıktın. Sayaç yanlış okunmuş, fatura düzeltildi.', 'good'];
      }
      spend(s, c.amount, 'utilities');
      return ['İtirazın reddedildi. "Kaçak yok, tüketim doğru" dediler. Hem para gitti hem gün.', 'bad'];
    },
  },
  {
    id: 'kurye_kaza',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && sh.platforms.length ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Kurye kapının önünde düştü',
      icon: '🛵',
      text: `Siparişini almaya gelen genç kurye ıslak yolda kaydı, motoruyla birlikte kapının önüne düştü. Dizi kanıyor, paket dağılmış.`,
      choices: [C('İçeri al, pansuman yap, siparişi yeniden hazırla', '', 'good'), C('Siparişi yeniden hazırla, gerisi platformun işi', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      spend(s, P(s, 800), 'other');
      if (i === 0) {
        rep(sh!, 2);
        aw(sh!, 2);
        return ['Kurye çayını içip kendine geldi. Ertesi gün kurye grubunda "en iyi dükkan" diye senden bahsetmiş, siparişlerin daha hızlı çıkıyor.', 'good'];
      }
      return ['Sipariş yeniden hazırlandı. Kurye topallayarak yoluna devam etti.', 'neutral'];
    },
  },
  // ---------- mal ve tedarik ----------
  {
    id: 'yanlis_teslimat',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (goodsLine(sh) && sh!.orders.length ? 0.0018 : 0),
    prepare: (s, sh) => ({ value: Math.round(P(s, randInt(5, 15) * 1000) * (1 + sh!.tier * 0.5)) }),
    build: (s, c, sh) => ({
      title: 'Yanlış mal geldi',
      icon: '📦',
      text: `Tedarikçinin kamyonu koliyi bıraktı ama açınca gördün: sipariş ettiğin değil, başka bir dükkanın malı. Değeri yaklaşık ${fmtTL(c.value)}. Şoför çoktan gitti.`,
      choices: [
        C('Tedarikçiyi ara, iade et', 'Doğrusu bu. Mal gecikebilir.', 'good'),
        C('Bir şey deme, indirimle sat', 'Kısa vadede kâr, ortaya çıkarsa ayıp.', 'risky'),
        C('Malın asıl sahibini bul, kendin götür', 'Yorucu ama yeni bir tanıdık.', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const sup = s.suppliers[sh!.supplierId];
      if (i === 2) {
        stress(s, 2);
        if (sup) sup.relation = clamp(sup.relation + 3, 0, 100);
        if (chance(0.5)) {
          relAll(sh!, 2);
          earn(s, P(s, 2000), 'income');
          return ['Koli yan semtteki bir dükkanınmış. Sahibi o kadar sevindi ki kendi toptancısını tanıttı; ilk siparişte indirim yaptılar.', 'good'];
        }
        relAll(sh!, 3);
        return ['Koliyi asıl sahibine teslim ettin. "Esnaf dayanışması" dedi, çarşıda anlattı.', 'good'];
      }
      if (i === 0) {
        if (sup) sup.relation = clamp(sup.relation + 6, 0, 100);
        return ['Tedarikçi çok mahcup oldu, doğru malı ertesi gün getirdi ve bir koli de hediye bıraktı. İlişkiniz güçlendi.', 'good'];
      }
      if (chance(0.55)) {
        earn(s, c.value * 0.6, 'income');
        return [`Malları indirimle sattın, kasaya ${fmtTL(c.value * 0.6)} girdi. Kimse bir şey sormadı.`, 'neutral'];
      }
      if (sup) sup.relation = clamp(sup.relation - 15, 0, 100);
      spend(s, c.value, 'other');
      return ['Tedarikçi hatayı fark edip aradı. Malı sattığını öğrenince parasını faturaya ekledi ve sana güveni sarsıldı.', 'bad'];
    },
  },
  {
    id: 'semsiye_firsat',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (goodsLine(sh) && ['yagmur', 'saganak'].includes(s.econ.weather[sh!.cityId]) ? 0.004 : 0),
    build: (s, c, sh) => ({
      title: 'Şemsiyeci kapıda',
      icon: '☔',
      text: `Bardaktan boşanırcasına yağmur yağıyor. Bir seyyar toptancı ıslak ıslak girdi: "50 şemsiye var, tanesi ${fmtTL(P(s, 80))}. Kapının önüne koy, yarım saatte biter."`,
      choices: [C(`Hepsini satın al (${fmtTL(P(s, 4000))})`, 'Yağmur sürerse iyi kâr.', 'risky'), C('Gerek yok', '', 'neutral'), C(`Yarısını al (${fmtTL(P(s, 2000))})`, 'Az risk, az kâr.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, P(s, 2000), 'cogs');
        if (chance(0.65)) {
          earn(s, P(s, 4750), 'income');
          return [`Yirmi beş şemsiye yarım saatte bitti: ${fmtTL(P(s, 4750))}. "Keşke hepsini alsaydım" dedin.`, 'good'];
        }
        earn(s, P(s, 1250), 'income');
        return ['Yağmur dindi; birkaç şemsiye köşede kaldı. Az aldığına sevindin.', 'neutral'];
      }
      if (i === 1) return ['Toptancı karşı dükkana geçti, şemsiyeleri orada sattı.', 'neutral'];
      spend(s, P(s, 4000), 'cogs');
      if (chance(0.65)) {
        earn(s, P(s, 9500), 'income');
        return [`Şemsiyeler kapış kapış gitti! Kasaya ${fmtTL(P(s, 9500))} girdi.`, 'good'];
      }
      earn(s, P(s, 2500), 'income');
      return ['Yağmur yarım saat sonra dindi. Şemsiyelerin çoğu köşede kaldı.', 'bad'];
    },
  },
  {
    id: 'sicak_su',
    scope: 'shop',
    minor: true,
    cooldown: 100,
    chance: (s, sh) => (sh && s.econ.weather[sh.cityId] === 'sicak' ? 0.004 : 0),
    build: (s, c, sh) => ({
      title: 'Kavurucu sıcak',
      icon: '🥵',
      text: `Termometre 40 dereceyi gösteriyor. Kapının önünden geçenler gölge arıyor. Kapıya bir sürahi soğuk su ve bardak koymayı düşünüyorsun.`,
      choices: [C(`Koy, herkes içsin (${fmtTL(P(s, 600))})`, '', 'good'), C('Gerek yok', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Sıcakta herkes kendi derdinde.', 'neutral'];
      spend(s, P(s, 600), 'other');
      rep(sh!, 2);
      aw(sh!, 2);
      return [`Gelen geçen su içip dua etti. ${lt(sh!.lineId).svc ? 'Birkaçı serinlemek için içeri girdi, sonra müşterin oldu.' : lt(sh!.lineId).food ? 'Birkaçı serinlemek için içeri girip bir şeyler de yedi içti.' : 'Birkaçı serinlemek için içeri girip alışveriş de yaptı.'}`, 'good'];
    },
  },
  {
    id: 'cocuk_cikolata',
    scope: 'shop',
    minor: true,
    cooldown: 200,
    chance: (s, sh) => (sh && ['bakkal', 'kuruyemis', 'kirtasiye', 'baklava', 'firin'].includes(sh.lineId) ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Cebe atılan çikolata',
      icon: '🍫',
      text: `On yaşlarında bir çocuk ${lt(sh!.lineId).food ? 'tezgahtaki kavanozdan' : 'raftan'} bir çikolata alıp cebine attı ve kapıya yöneldi. Göz göze geldiniz.`,
      choices: [
        C('Yanına çağır, sakince konuş', '', 'good'),
        C('Ailesini bul, anlat', '', 'neutral'),
        C('Bağır, herkes duysun', '', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        rep(sh!, 1);
        return ['Çocuk ağlayarak çikolatayı geri koydu. "Bir daha yapmayacağım" dedi. Ertesi gün babasıyla gelip özür dilediler, artık müdavimin oldular.', 'good'];
      }
      if (i === 1) {
        relAll(sh!, 1);
        return ['Annesi utançtan kıpkırmızı oldu, parasını ödedi ve teşekkür etti. Mahallede "ne güzel uyarmış" dediler.', 'neutral'];
      }
      rep(sh!, -2);
      return ['Çocuk korkup kaçtı. İçerideki müşteriler sert tavrından rahatsız oldu.', 'bad'];
    },
  },
  {
    id: 'pos_teklif',
    scope: 'global',
    cooldown: 400,
    chance: (s) => (s.day > 60 ? 0.0008 : 0),
    build: (s) => ({
      title: 'Bankadan POS teklifi',
      icon: '💳',
      text: `Bir bankanın temsilcisi geldi: "POS cihazınızı bize taşırsanız komisyonu düşürürüz, ilk üç ay da ${fmtTL(P(s, 3000))} iade veririz. Tek şart, hesabınız bizde olacak."`,
      choices: [C('POS’u bu bankaya taşı', 'Küçük ama düzenli kazanç.', 'good'), C('Bankamdan memnunum', '', 'neutral'), C('Teklifi kendi bankana götür, pazarlık et', 'Taşınmadan aynı şartlar?', 'risky')],
    }),
    resolve: (s, c, i) => {
      if (i === 2) {
        if (chance(0.55)) {
          earn(s, P(s, 3000) * 2, 'income');
          s.company.creditScore = clamp(s.company.creditScore + 3, 0, 100);
          return [`Şube müdürün "sizi kaybetmeyelim" deyip komisyonu indirdi, ${fmtTL(P(s, 6000))} iade tanımladı. Kredi notun da güzel görünüyor.`, 'good'];
        }
        return ['Bankan "bizim tarifemiz bu" dedi. Rakip bankanın temsilcisi de bu arada başka dükkana geçti.', 'neutral'];
      }
      if (i === 1) return ['Temsilci kartını bırakıp gitti.', 'neutral'];
      earn(s, P(s, 3000) * 3, 'income');
      s.company.creditScore = clamp(s.company.creditScore + 2, 0, 100);
      return [`POS cihazları değişti. Üç aylık iade olarak ${fmtTL(P(s, 9000))} hesabına geçti.`, 'good'];
    },
  },
  // ---------- iş koluna özel ----------
  {
    id: 'ayakkabi_hatira',
    scope: 'shop',
    cooldown: 400,
    chance: (s, sh) => (sh?.lineId === 'ayakkabi' ? 0.002 : 0),
    build: (s, c, sh) => ({
      title: 'Kırk yıllık ayakkabı',
      icon: '👞',
      text: `Yaşlı bir amca elinde bir kutuyla geldi. İçinde rahmetli eşiyle düğününde giydiği rugan ayakkabılar var. "Torunum evleniyor, bunları giyip düğüne gitmek istiyorum. Yapabilir misin evladım?"`,
      choices: [C('Elimden gelenin fazlasını yaparım, para da istemem', '', 'good'), C('Yaparım, emeğin karşılığını alırım', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        rep(sh!, 4);
        aw(sh!, 6);
        return ['Ayakkabılar yepyeni gibi oldu. Amca düğünden fotoğraf getirdi, torunu da sosyal medyada paylaştı. Herkes "o usta kim" diye soruyor.', 'good'];
      }
      earn(s, P(s, 1500), 'revenue');
      rep(sh!, 1);
      return ['İki gün uğraştın, ayakkabılar parladı. Amca memnun ayrıldı.', 'good'];
    },
  },
  {
    id: 'ayakkabi_toplu',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh?.lineId === 'ayakkabi' ? 0.0015 : 0),
    prepare: (s) => ({ value: P(s, randInt(15, 35) * 1000) }),
    build: (s, c, sh) => ({
      title: 'Okuldan toplu sipariş',
      icon: '🏫',
      text: `Yakındaki bir okulun müdürü, öğrencilerin tören ayakkabılarının ve çantalarının tamirini topluca yaptırmak istiyor. Toplam ${fmtTL(c.value)} iş var ama bir haftada bitmesi lazım.`,
      choices: [C('Kabul et, gece de çalışırız', 'Stres ve mesai.', 'good'), C('Yetişmez, kibarca reddet', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Müdür başka bir ustaya gitti.', 'neutral'];
      stress(s, 8);
      morale(sh!, -4);
      earn(s, c.value, 'revenue');
      aw(sh!, 3);
      return [`Bir hafta gece yarısına kadar çalıştınız ama yetişti. Kasaya ${fmtTL(c.value)} girdi, okul velileri artık sana geliyor.`, 'good'];
    },
  },
  {
    id: 'emlak_sahte_belge',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh?.lineId === 'emlak' ? 0.0018 : 0),
    prepare: (s) => ({ fee: P(s, randInt(60, 140) * 1000) }),
    build: (s, c, sh) => ({
      title: 'Şüpheli satış',
      icon: '📄',
      text: `Takım elbiseli biri, "amcamın dairesi" dediği bir evi acilen satmak istiyor. Vekaletname fotokopi, tapu bilgileri tutarsız. "Hızlı satarsan ${fmtTL(c.fee)} komisyon senin" diyor.`,
      choices: [C('Belgeler tam olmadan iş yapmam', 'Güvenli.', 'good'), C('Alıcı bul, komisyonu al', 'Dolandırıcılık riski.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        rep(sh!, 2);
        return ['Adam söylenerek çıktı. Bir ay sonra haberlerde "sahte vekaletle ev satan çete" yakalandığını okudun. İyi ki bulaşmamışsın.', 'good'];
      }
      if (chance(0.35)) {
        earn(s, c.fee, 'revenue');
        return [`Satış gerçekleşti, ${fmtTL(c.fee)} komisyon aldın. Ama içinde bir kurt var.`, 'neutral'];
      }
      spend(s, c.fee * 1.5, 'fines');
      rep(sh!, -12);
      stress(s, 12);
      return ['Gerçek ev sahibi yurt dışından dönüp savcılığa gitti. Sen de ifadeye çağrıldın, tazminat ödedin, adın gazetelere düştü.', 'bad'];
    },
  },
  {
    id: 'emlak_kira_tavan',
    scope: 'shop',
    cooldown: 240,
    chance: (s, sh) => (sh?.lineId === 'emlak' ? 0.0015 : 0),
    build: (s, c, sh) => ({
      title: 'Ev sahibi kirayı uçurmak istiyor',
      icon: '🏢',
      text: `Portföyündeki bir ev sahibi, kiracısını çıkarıp kirayı iki katına çıkarmak istiyor. "Kiracıya bir yolunu bul, çıksın. Yeni kiracıdan komisyonun iki katı senin."`,
      choices: [C('Yasal yoldan olmaz, kiracıyı korurum', 'Komisyon kaybı.', 'good'), C('Kiracıyı baskıyla çıkar', 'Hızlı para, kötü şöhret.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        rep(sh!, 3);
        return ['Ev sahibi portföyünü başka emlakçıya verdi ama kiracı aile mahallede seni anlattı. Dürüst emlakçı ünü yayılıyor.', 'good'];
      }
      earn(s, P(s, 40000), 'revenue');
      rep(sh!, -8);
      relAll(sh!, -4);
      return [`Kiracı aile gözyaşlarıyla taşındı. ${fmtTL(P(s, 40000))} komisyon aldın ama mahallede herkes sana tuhaf bakıyor.`, 'bad'];
    },
  },
  {
    id: 'emlak_faiz',
    scope: 'shop',
    cooldown: 360,
    chance: (s, sh) => (sh?.lineId === 'emlak' && s.econ.rate < 0.3 ? 0.002 : 0),
    build: (s, c, sh) => ({
      title: 'Konut kredisi kampanyası',
      icon: '🏦',
      text: `Bankalar düşük faizli konut kredisi kampanyası başlattı. Telefonun susmuyor, herkes "ev bakıyoruz" diyor. Danışman sayını artırmanın tam zamanı olabilir.`,
      choices: [C(`İlan ve reklama yüklen (${fmtTL(P(s, 15000))})`, 'Talep patlamasından pay al.', 'good'), C('Mevcut düzenle devam', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'kredi', until: s.day + 60, boost: i === 0 ? 1.35 : 1.15, discount: 0 });
      if (i === 0) {
        spend(s, P(s, 15000), 'marketing');
        aw(sh!, 6);
        return ['İlanların her yerde. İki ay boyunca ofis tıklım tıklım olacak.', 'good'];
      }
      return ['Kampanya rüzgarı sana da biraz müşteri getirecek.', 'good'];
    },
  },
  {
    id: 'firin_elektrik_gece',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh?.lineId === 'firin' ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Hamur gece kabarmadı',
      icon: '🥖',
      text: `Sabah 4'te fırına geldiğinde gördün: gece elektrik gitmiş, mayalanma dolabı durmuş. Hamurların yarısı kabarmamış. Birazdan kapıda ilk müşteriler olacak.`,
      choices: [C('Usta ile yeniden yoğur, geç aç', 'Sabah satışı kaçar.', 'neutral'), C('Ne varsa onu pişir', 'Kalite düşer.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 3000), 'waste');
        stress(s, 5);
        return ['Kepengi bir saat geç kaldırdın. Bazı müşteriler başka fırına gitti ama ekmeğin yine nefis.', 'neutral'];
      }
      rep(sh!, -4);
      return ['Ekmekler hamur gibi çıktı. Gün boyu "bugün ekmek kötü" lafını duydun.', 'bad'];
    },
  },
  {
    id: 'kahve_okey_turnuva',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh?.lineId === 'kahve' ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Okey turnuvası teklifi',
      icon: '🀄',
      text: `Müdavimlerden biri, hafta sonu dükkanda mahalle okey turnuvası düzenlemeyi öneriyor. "Ödül olarak bir teneke zeytinyağı koyarız, bütün mahalle gelir."`,
      choices: [C(`Turnuvayı düzenle (${fmtTL(P(s, 3500))})`, 'Kalabalık ve ses.', 'good'), C('Dükkan sakin kalsın', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Müdavimler biraz bozuldu ama sustular.', 'neutral'];
      spend(s, P(s, 3500), 'marketing');
      sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'turnuva', until: s.day + 10, boost: 1.25, discount: 0 });
      aw(sh!, 5);
      return ['Turnuva olay oldu! Hafta sonu masa bulunmadı, çay ocağı durmadı.', 'good'];
    },
  },
  {
    id: 'mahalle_dugun',
    scope: 'shop',
    cooldown: 240,
    chance: (s, sh, d) => (sh && d.month >= 4 && d.month <= 8 ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Mahallede düğün var',
      icon: '💍',
      text: `Mahallenin en eski ailelerinden birinin kızı evleniyor. Kapına davetiye bıraktılar. Esnaf olarak takı takmak adettendir.`,
      choices: [
        C(`Çeyrek altın tak (${fmtTL(P(s, 9000))})`, '', 'good', !can(s, P(s, 9000))),
        C(`Zarf ver (${fmtTL(P(s, 2500))})`, '', 'neutral'),
        C('Gidemem, işim var', '', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 9000), 'other');
        relAll(sh!, 5);
        rep(sh!, 2);
        return ['Takıyı takarken anons edildi, alkış koptu. Aile seni hiç unutmayacak.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 2500), 'other');
        relAll(sh!, 2);
        return ['Halay çektin, zarfı verdin. Güzel bir akşamdı.', 'good'];
      }
      relAll(sh!, -2);
      return ['Düğüne gitmedin. Ertesi gün "esnaf geldi, o gelmedi" lafı kulağına çalındı.', 'neutral'];
    },
  },
];

void ownerPresent;
void addLog;
