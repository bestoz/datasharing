// Mahalle karakterlerinin olayları: muhtar, emekli öğretmen, dedikoducu teyze, delikanlı, kapıcı
import type { EventChoiceView, Shop } from '../types';
import { isServiceLine } from '../data/lines';
import { GROCERY, lt } from './lineText';
import type { EventDef } from './events';
import { castMember, castRel } from './cast';
import { makeStaff } from './staff';
import { chance, clamp, earn, ek, fmtTL, P, pick, randInt, spend } from './util';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));

export const CAST_EVENTS: EventDef[] = [
  {
    id: 'kr_muhtar_toplanti',
    scope: 'shop',
    cooldown: 140,
    chance: (s, sh) => (sh && s.day >= 25 && castMember(s, sh.nbId, 'muhtar') ? 0.0025 : 0),
    prepare: (s, sh) => ({ name: castMember(s, sh!.nbId, 'muhtar')!.name, topic: pick(['sokağa yeni kaldırım yapılacak', 'parka oyun alanı kurulacak', 'sokak lambaları yenilenecek', 'mahalle pazarının yeri değişecek']) }),
    build: (s, c) => ({
      title: `Muhtar ${c.name} toplantıya çağırıyor`,
      icon: '🏛️',
      text: `Muhtar ${c.name} kapıdan seslendi: "Akşam muhtarlıkta toplantı var, ${c.topic}. Esnafımızın fikri önemli, sen de gel."`,
      choices: [C('Git, söz al, fikrini söyle', 'Yorucu ama mahallede sözün geçer.', 'good'), C('Çay ve simit gönder, gelemem de', `${fmtTL(P(s, 800))}`, 'neutral'), C('Vaktim yok', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      const m = castMember(s, sh!.nbId, 'muhtar');
      if (i === 0) {
        castRel(m, 12);
        s.owner.stress = clamp(s.owner.stress + 3, 0, 100);
        aw(sh!, 3);
        return [`Toplantıda konuştun, herkes dinledi. Muhtar ${c.name} çıkışta omzuna vurdu: "Senin gibi esnaf lazım."`, 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 800), 'other');
        castRel(m, 5);
        return ['Simitler toplantıda sevildi, adın anıldı.', 'good'];
      }
      castRel(m, -6);
      return [`Muhtar ${c.name} bir şey demedi ama gelmediğin not edildi.`, 'neutral'];
    },
  },
  {
    id: 'kr_muhtar_genc',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh && s.day >= 60 && sh.staff.length < [4, 8, 16][sh.tier] && (castMember(s, sh.nbId, 'muhtar')?.rel ?? 0) >= 55 ? 0.0018 : 0),
    prepare: (s, sh) => ({ name: castMember(s, sh!.nbId, 'muhtar')!.name, kid: pick(['Emre', 'Yusuf', 'Elif', 'Zeynep', 'Mert', 'Büşra']) }),
    build: (s, c) => ({
      title: 'Muhtardan rica',
      icon: '🙏',
      text: `Muhtar ${c.name} geldi: "Mahallede ${c.kid} diye bir çocuk var, babası hasta, eve bakan o. Çalışkandır. Yanına alırsan hem bir aile kurtulur hem sen kazanırsın."`,
      choices: [C('Yanıma al', 'Yeni çırak, muhtarın gönlü.', 'good'), C('Şu an alamam, kusura bakma', '', 'neutral'), C('Okuldan sonra yarım gün gelsin', 'Okulu bırakmasın, harçlığını çıkarsın.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      const m = castMember(s, sh!.nbId, 'muhtar');
      if (i === 2) {
        const st = makeStaff(s, 'cirak', sh!.cityId, 1.8, { insured: true, morale: 92, student: true });
        st.name = `${c.kid} ${pick(['Kaya', 'Demir', 'Yıldız', 'Aydın', 'Çelik'])}`;
        st.prevJob = 'Muhtarın tavsiyesi, öğrenci';
        st.wage = Math.round(st.wage * 0.6);
        sh!.staff.push(st);
        castRel(m, 12);
        rep(sh!, 3);
        return [`${c.kid} okul çıkışı önlüğünü giyiyor, ödevlerini akşam tezgahın köşesinde yapıyor. Muhtar "okulu da bıraktırmadın" diye herkese anlatıyor.`, 'good'];
      }
      if (i === 1) {
        castRel(m, -4);
        return ['Muhtar anlayışla karşıladı.', 'neutral'];
      }
      const st = makeStaff(s, 'cirak', sh!.cityId, 2.2, { insured: true, morale: 90 });
      st.name = `${c.kid} ${pick(['Kaya', 'Demir', 'Yıldız', 'Aydın', 'Çelik'])}`;
      st.prevJob = 'Muhtarın tavsiyesi';
      sh!.staff.push(st);
      castRel(m, 15);
      rep(sh!, 3);
      return [`${c.kid} ertesi sabah erkenden geldi, tezgahı pırıl pırıl sildi. Mahalle bu iyiliği konuşuyor.`, 'good'];
    },
  },
  {
    id: 'kr_ogretmen',
    scope: 'shop',
    cooldown: 160,
    // kitap köşesi: çocuklu ailelerin geldiği dükkanlar, beklemeli hizmet işleri ve kıraathane
    chance: (s, sh) => (sh && s.day >= 30 && (lt(sh.lineId).family || lt(sh.lineId).waiting || sh.lineId === 'kahve') && castMember(s, sh.nbId, 'ogretmen') ? 0.0022 : 0),
    prepare: (s, sh) => ({ name: castMember(s, sh!.nbId, 'ogretmen')!.name, kind: lt(sh!.lineId).family ? 'aile' : sh!.lineId === 'kahve' ? 'kiraat' : 'bekleme' }),
    build: (s, c) => ({
      title: `${c.name} uğradı`,
      icon: '📚',
      text:
        c.kind === 'aile'
          ? `${c.name} her sabahki gibi uğradı. Bu sefer bir fikri var: "Okuldan dönen çocuklar kapının önünde vakit geçiriyor. Bir köşeye küçük bir kitap rafı koysak, çocuklar okusa, veliler de gelip gitse?"`
          : c.kind === 'kiraat'
            ? `${c.name} her sabahki gibi çayını içti. Bu sefer bir fikri var: "Kıraathane dediğin okuma evidir evladım. Bir köşeye kitap ve gazete rafı koysak, emekliler de gençler de daha çok oturur."`
            : `${c.name} sırasını beklerken bir fikir attı ortaya: "Müşterilerin beklerken hep telefona bakıyor. Bir köşeye küçük bir kitaplık, birkaç gazete koysan, bekleme bile keyifli olur."`,
      choices: [
        C(`${c.kind === 'aile' ? 'Kitap rafı kur' : 'Kitap köşesi kur'} (${fmtTL(P(s, 2500))})`, c.kind === 'aile' ? 'Aileler sever.' : 'Bekleyenler sever.', 'good'),
        C('Fikir güzel ama yerim yok', '', 'neutral'),
        C(`${c.kind === 'aile' ? 'Kitap rafını' : 'Kitap köşesini'} kur, kitaplar bağışla gelsin`, 'Masrafsız; mahalle kendi kitaplığını kurar.', 'good'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const m = castMember(s, sh!.nbId, 'ogretmen');
      if (i === 2) {
        castRel(m, 10);
        if (chance(0.6)) {
          rep(sh!, 3);
          aw(sh!, 3);
          return [`Kapıya "Kitap bağışı kabul edilir" yazdın; iki haftada kitaplık doldu. ${c.name} her kitabın içine bağışlayanın adını yazıyor.`, 'good'];
        }
        rep(sh!, 1);
        return [`Bağış yavaş geldi; kitaplık yarım kaldı. ${c.name} kendi kitaplığından birkaç kitap getirip boşlukları doldurdu.`, 'neutral'];
      }
      if (i === 1) {
        castRel(m, -3);
        return [`${c.name} "Olsun evladım" dedi, biraz buruk.`, 'neutral'];
      }
      spend(s, P(s, 2500), 'marketing');
      castRel(m, 15);
      rep(sh!, 3);
      aw(sh!, 4);
      return [c.kind === 'aile' ? `Rafın ilk kitaplarını ${c.name} getirdi. Okul çıkışı çocuklar kitap okuyor, anneleri de uğruyor.` : `İlk kitapları ${c.name} getirdi. Bekleyenler sayfaları çeviriyor, kimi kitabı bitirmek için bir daha geliyor.`, 'good'];
    },
  },
  {
    id: 'kr_teyze',
    scope: 'shop',
    cooldown: 70,
    chance: (s, sh) => (sh && s.day >= 15 && castMember(s, sh.nbId, 'teyze') ? 0.004 : 0),
    prepare: (s, sh) => {
      const m = castMember(s, sh!.nbId, 'teyze')!;
      return { name: m.name, rel: m.rel };
    },
    build: (s, c, sh) => ({
      title: `${c.name} geldi`,
      icon: '☕',
      text: `${c.name} ${lt(sh!.lineId).visit} ama gitmeye niyeti yok. ${lt(sh!.lineId).lean}: "Kuzum, şu karşı apartmandaki yeni gelinleri duydun mu? Anlatayım mı?" Arkada müşteri bekliyor.`,
      choices: [C('Bir çay koy, dinle', 'Teyze mutlu olur.', 'good'), C('Gülümse, kibarca başka müşteriye geç', '', 'neutral'), C('"Teyzeciğim, dedikodu sevmem" de', 'Kırılabilir.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      const m = castMember(s, sh!.nbId, 'teyze');
      if (i === 0) {
        castRel(m, 10);
        if ((m?.rel ?? 50) >= 65) {
          aw(sh!, 4);
          return [`${c.name} mahallenin bütün haberlerini anlattı. Giderken de herkese "o çok iyi çocuk, ${lt(sh!.lineId).recommend}" diyecek.`, 'good'];
        }
        return [`${c.name} yarım saat konuştu. Bir müşteri beklemekten sıkılıp çıktı ama teyze seni çok sevdi.`, 'neutral'];
      }
      if (i === 1) {
        castRel(m, -2);
        return [`${c.name} biraz bozuldu ama bir şey demedi.`, 'neutral'];
      }
      castRel(m, -15);
      if ((m?.rel ?? 50) < 40) {
        rep(sh!, -3);
        return [`${c.name} çok kırıldı. Şimdi bütün mahalleye "burnu havada" diye anlatıyor.`, 'bad'];
      }
      return [`${c.name} dudak büktü. "Peki peki" deyip çıktı.`, 'neutral'];
    },
  },
  {
    id: 'kr_delikanli',
    scope: 'shop',
    cooldown: 110,
    chance: (s, sh) => (sh && s.day >= 20 && castMember(s, sh.nbId, 'delikanli') ? 0.0025 : 0),
    prepare: (s, sh) => ({ name: castMember(s, sh!.nbId, 'delikanli')!.name, kind: isServiceLine(sh!.lineId) ? 'dert' : pick(['yardim', 'dert']) }),
    build: (s, c) =>
      c.kind === 'yardim'
        ? {
            title: `${c.name} yardıma geldi`,
            icon: '💪',
            text: `Mahallenin delikanlısı ${c.name} kamyondan inen kolileri görünce koştu: "Abi/abla bırak, ben taşırım!" Yarım saatte bütün malı içeri dizdi.`,
            choices: [C(`Harçlık ver (${fmtTL(P(s, 500))})`, '', 'good'), C('Teşekkür et, bir çay ısmarla', '', 'neutral')],
          }
        : {
            title: `${c.name} dertte`,
            icon: '😟',
            text: `${c.name} başı önünde geldi: "Motosikletimi tamir ettirecek param yok, kuryelik yapıyordum. Bana bir aylığına iş verir misin, ya da ufak bir borç?"`,
            choices: [C(`Borç ver (${fmtTL(P(s, 5000))})`, 'Belki geri gelir.', 'neutral'), C('Bir ay yanında çalıştır', 'Eleman olarak.', 'good'), C('Kusura bakma', '', 'neutral')],
          },
    resolve: (s, c, i, sh) => {
      const m = castMember(s, sh!.nbId, 'delikanli');
      if (c.kind === 'yardim') {
        if (i === 0) spend(s, P(s, 500), 'other');
        castRel(m, i === 0 ? 10 : 6);
        return [`${c.name} sırıttı: "Ne zaman lazım olursam bir ıslık çal yeter."`, 'good'];
      }
      if (i === 0) {
        spend(s, P(s, 5000), 'other');
        castRel(m, 12);
        if (chance(0.7)) {
          s.flags[`payback-${sh!.id}`] = s.day + randInt(30, 60);
          return [`${c.name} sözünü verdi: "İlk kazandığımı sana getiririm." Motosiklet yine yollarda.`, 'good'];
        }
        return [`${c.name} teşekkür etti. Parayı ne zaman getirir, bilinmez.`, 'neutral'];
      }
      if (i === 1) {
        const st = makeStaff(s, 'personel', sh!.cityId, 2.4, { insured: true, morale: 85 });
        st.name = `${c.name} ${pick(['Kurt', 'Şahin', 'Arslan', 'Öztürk'])}`;
        st.prevJob = 'Mahallenin delikanlısı';
        sh!.staff.push(st);
        castRel(m, 15);
        return [`${c.name} önlüğü giydi. Herkesi tanıdığı için müşteriler ona ayrı bir sevgiyle geliyor.`, 'good'];
      }
      castRel(m, -8);
      return [`${c.name} başını salladı, sessizce gitti.`, 'neutral'];
    },
  },
  {
    id: 'kr_kapici',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && s.day >= 30 && GROCERY.has(sh.lineId) && castMember(s, sh.nbId, 'kapici') ? 0.0022 : 0),
    prepare: (s, sh) => ({ name: castMember(s, sh!.nbId, 'kapici')!.name, value: Math.round(P(s, randInt(4, 10) * 1000) * (1 + sh!.tier * 0.4)) }),
    build: (s, c, sh) => ({
      title: `${c.name} ile anlaşma`,
      icon: '🏢',
      text: `Apartman görevlisi ${c.name} uğradı: "Kırk dairenin ${sh!.lineId === 'firin' ? 'ekmeğini ben alıyorum' : 'alışverişini ben yapıyorum'}. Hepsini senden alayım, bana da küçük bir hak ver, olur mu? Haftada ${fmtTL(c.value)} iş."`,
      choices: [C('Anlaşalım, %5 onun', 'Düzenli satış.', 'good'), C('Komisyon vermem ama siparişleri kapıya getiririm', 'Ek iş yükü.', 'neutral'), C('Gerek yok', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      const m = castMember(s, sh!.nbId, 'kapici');
      if (i === 2) {
        castRel(m, -5);
        return [`${c.name} omuz silkti, karşı dükkana gitti.`, 'neutral'];
      }
      earn(s, c.value * (i === 0 ? 0.95 : 1) * 0.35, 'revenue');
      sh!.campaigns.push({ id: `kp${s.day}`, kind: 'kapici', until: s.day + 60, boost: i === 0 ? 1.07 : 1.05, discount: 0 });
      castRel(m, i === 0 ? 12 : 6);
      if (i === 1) s.owner.stress = clamp(s.owner.stress + 3, 0, 100);
      return [`${ek(c.name, 'in')} listesi her pazartesi geliyor. Apartman artık senin müdavimin.`, 'good'];
    },
  },
];
