// Ek olay paketi: günlük esnaf hayatının beklenmedik anları
import { getCity, getNb } from '../data/cities';
import { getLine } from '../data/lines';
import { SUPPLIER_MAP, suppliersFor } from '../data/suppliers';
import type { EventChoiceView, GameState, Shop } from '../types';
import { addCompetitor } from './init';
import { neighborAvg, ownerPresent, rivalsOf } from './demand';
import type { EventDef } from './events';
import { chance, clamp, fmtTL, P, pick, randInt, randRange, spend, earn, uid } from './util';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
const OK: EventChoiceView[] = [C('Tamam')];
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));
const relAll = (sh: Shop, d: number) => sh.neighbors.forEach((n) => (n.relation = clamp(n.relation + d, 0, 100)));
const stress = (s: GameState, d: number) => (s.owner.stress = clamp(s.owner.stress + d, 0, 100));
const boost = (s: GameState, sh: Shop, kind: string, days: number, b: number, disc = 0) => sh.campaigns.push({ id: uid(s, 'cm'), kind, until: s.day + days, boost: b, discount: disc });
const goodsLine = (sh?: Shop) => !!sh && sh.lineId !== 'kuafor';
const foodLine = (sh?: Shop) => !!sh && ['cigkofte', 'kahve', 'firin', 'doner', 'lokanta', 'kasap'].includes(sh.lineId);

export const EXTRA_EVENTS: EventDef[] = [
  {
    id: 'arac_park',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (goodsLine(sh) && sh!.orders.some((o) => o.arriveDay === s.day + 1) ? 0.003 * getNb(sh!.nbId).traffic / 3 : 0),
    prepare: (s, sh) => {
      const o = sh!.orders.find((x) => x.arriveDay === s.day + 1);
      if (!o) return null;
      const value = Object.values(o.items).reduce((a, it) => a + it.qty * it.unitCost, 0);
      return { orderId: o.id, value: Math.round(value), plate: `${getCity(sh!.cityId).plate} ${pick(['ABC', 'KR', 'TY', 'MN', 'HZ'])} ${randInt(100, 999)}` };
    },
    build: (s, c, sh) => ({
      title: 'Kamyon yanaşamıyor!',
      icon: '🚛',
      text: `Sabah malın geldi ama ${c.plate} plakalı bir araba tam ${sh!.name}'ın depo kapısının önüne park edilmiş. Bir saattir korna çalınıyor, sahibi ortada yok. Şoför saatine bakıyor: "Abi on dakika daha beklerim, sonra çekip giderim. Başka teslimatım var!"`,
      choices: [
        C(`🚨 Zabıta + çekici çağır (${fmtTL(P(s, 1500))})`, 'Zamanında gelirse sorun çözülür.', 'neutral'),
        C('📢 Camiden anons ettir, esnafa sor', neighborAvg(sh!) >= 60 ? 'Komşular herkesi tanır.' : 'Komşularla aran pek sıcak değil.', 'neutral'),
        C('📦 Malları elden taşıyalım', sh!.staff.length || ownerPresent(s, sh!) ? 'Yorucu ama garantili. Bir kısmı hasar görebilir.' : 'Taşıyacak kimse yok!', 'neutral', !sh!.staff.length && !ownerPresent(s, sh!)),
        C(`💵 Şoföre bahşiş ver, beklesin (${fmtTL(P(s, 1000))})`, 'Belki bekler…', 'risky'),
        C('😤 “Bekleyeceksin!” diye diklen', 'Şoför sinirlenirse çeker gider.', 'bad'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const o = sh!.orders.find((x) => x.id === c.orderId);
      const rel = s.suppliers[sh!.supplierId];
      const fail = (msg: string, relD = -5): [string, 'bad'] => {
        if (o) o.arriveDay = s.day + 1 + randInt(1, 3);
        if (rel) rel.relation = clamp(rel.relation + relD, 0, 100);
        stress(s, 5);
        return [msg + ' Mal birkaç gün gecikecek. Raflar boşalabilir.', 'bad'];
      };
      if (i === 0) {
        spend(s, P(s, 1500), 'other');
        if (chance(0.5)) return ['Çekici yirmi dakikada geldi, arabayı kaldırdı. Mal indi. Araba sahibi otoparktan arayıp söyleniyor.', 'good'];
        return fail('Zabıta “ekip yolda” dedi ama gelmedi. Şoför küfrederek çekip gitti.');
      }
      if (i === 1) {
        if (chance(0.3 + neighborAvg(sh!) / 200)) {
          if (chance(0.25)) {
            relAll(sh!, -2);
            return ['Araba sahibi koşarak geldi ama “ne var on dakika parkettiysem” diye kavga çıkardı. Yine de mal indi.', 'neutral'];
          }
          relAll(sh!, 2);
          return ['Berber komşun arabanın sahibini tanıdı. Çay ocağından koşarak geldi, özür diledi. Mal indi.', 'good'];
        }
        return fail('Anons yapıldı, herkese soruldu. Araba sahibi bulunamadı. Şoför “ben gidiyorum” deyip kontağı çevirdi.');
      }
      if (i === 2) {
        stress(s, 6);
        for (const st of sh!.staff) st.morale = clamp(st.morale - 4, 0, 100);
        if (chance(0.25) && o) {
          for (const it of Object.values(o.items)) it.qty *= 0.94;
          return ['Koliler elden elde taşındı. Birkaç tanesi düşüp patladı ama mal içeride. Belin tutuldu.', 'neutral'];
        }
        return ['Kan ter içinde ama bütün koliler içeride! Şoför bile yardıma geldi.', 'good'];
      }
      if (i === 3) {
        spend(s, P(s, 1000), 'other');
        if (chance(0.6)) return ['Şoför çayını içip bekledi. Araba sahibi sonunda geldi. Mal indi.', 'good'];
        return fail('Bahşişi cebine koydu, yarım saat sonra yine de çekip gitti.', -3);
      }
      if (chance(0.25)) return ['Şoför homurdanarak bekledi. Araba sahibi geldi, mal indi ama bir daha seninle çalışmak istemediğini söyledi.', 'neutral'];
      return fail('“Senin malını taşımak zorunda değilim!” diye bağırıp gitti. Tedarikçi de seni aradı, şikayet geldi.', -15);
    },
  },
  {
    id: 'metro_acildi',
    scope: 'shop',
    cooldown: 3000,
    chance: (s, sh) => (sh && !s.flags[`nbMod-${sh.nbId}`] && getNb(sh.nbId).traffic <= 4 ? 0.00018 : 0),
    prepare: (s, sh) => {
      s.flags[`nbMod-${sh!.nbId}`] = { mult: 1.18 };
      for (const x of s.shops.filter((y) => y.nbId === sh!.nbId)) x.landlordMood = clamp(x.landlordMood - 20, 0, 100);
      return { nb: getNb(sh!.nbId).name };
    },
    build: (s, c) => ({
      title: 'Metro istasyonu açıldı!',
      icon: '🚇',
      text: `${c.nb}'a yeni metro istasyonu açıldı. Yaya trafiği kalıcı olarak arttı… ev sahipleri de bunu fark etti.`,
      choices: [C(`🎉 Açılışa özel kampanya (${fmtTL(P(s, 6000))})`, 'Yeni gelenleri yakala.', 'good', s.cash < P(s, 6000)), C('Harika!')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 6000), 'marketing');
        aw(sh!, 10);
        boost(s, sh!, 'metro', 14, 1.15);
      }
      return ['Semtin değeri yükseldi. Bir sonraki kira görüşmesi çetin geçecek.', 'good'];
    },
  },
  {
    id: 'avm_acildi',
    scope: 'shop',
    cooldown: 3000,
    chance: (s, sh) => (sh && !s.flags[`nbMod-${sh.nbId}`] && getNb(sh.nbId).pp >= 2 ? 0.00018 : 0),
    prepare: (s, sh) => {
      s.flags[`nbMod-${sh!.nbId}`] = { mult: 0.84, until: s.day + 540 };
      return { nb: getNb(sh!.nbId).name };
    },
    build: (s, c, sh) => ({
      title: 'Yakına dev AVM açıldı',
      icon: '🏬',
      text: `${c.nb}'ın hemen yanında dev bir AVM açıldı. Zincir mağazalar, yemek katı, otopark… Müşterilerin bir kısmı hafta sonlarını orada geçiriyor.`,
      choices: [C('🤝 Mahalle esnafıyla ortak “Çarşıya Gel” kampanyası', 'Komşularla dayanışma.', 'good'), C(`🏬 AVM’de stant kiralayarak tanıtım yap (${fmtTL(P(s, 20000))})`, 'Rakibin sahasında oyna.', 'neutral', s.cash < P(s, 20000)), C('Kaderine razı ol')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 3000), 'marketing');
        relAll(sh!, 6);
        boost(s, sh!, 'carsi', 30, 1.08);
        return ['Çarşı esnafı el ele verdi. Davul zurnalı bir şenlik yaptınız.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 20000), 'marketing');
        aw(sh!, 12);
        return ['Standın ilgi gördü. AVM müşterileri dükkanını da keşfetti.', 'neutral'];
      }
      return ['Bir buçuk yıl kadar zor geçecek. Sonra insanlar mahalle esnafını özler.', 'bad'];
    },
  },
  {
    id: 'yeni_siteler',
    scope: 'shop',
    cooldown: 3000,
    chance: (s, sh) => (sh && !s.flags[`nbMod-${sh.nbId}`] ? 0.00015 : 0),
    prepare: (s, sh) => {
      s.flags[`nbMod-${sh!.nbId}`] = { mult: 1.1 };
      return { nb: getNb(sh!.nbId).name };
    },
    build: (s, c) => ({ title: 'Yeni siteler teslim edildi', icon: '🏘️', text: `${c.nb}'da yüzlerce dairelik yeni siteler teslim edildi. Mahalleye yeni aileler taşınıyor!`, choices: [C(`📄 Yeni gelenlere hoş geldin broşürü (${fmtTL(P(s, 4000))})`, '', 'good', s.cash < P(s, 4000)), C('Güzel haber')] }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 4000), 'marketing');
        aw(sh!, 8);
      }
      return ['Potansiyel müşteri kitlesi kalıcı olarak büyüdü.', 'good'];
    },
  },
  {
    id: 'mahalle_kedisi',
    scope: 'shop',
    cooldown: 600,
    chance: () => 0.0007,
    prepare: () => ({ name: pick(['Tekir', 'Pamuk', 'Sarman', 'Duman', 'Boncuk', 'Paşa']) }),
    build: (s, c, sh) => ({
      title: 'Bir kedi seni seçti',
      icon: '🐈',
      text: `Bir sokak kedisi (${c.name} diyelim) bir haftadır ${sh!.name}'ın vitrininde güneşleniyor. Müşteriler fotoğrafını çekiyor, çocuklar sevmek için uğruyor.`,
      choices: [C('🐾 Sahiplen, dükkanın maskotu olsun', foodLine(sh) ? 'Hijyen denetiminde sorun olabilir.' : 'Müşteriler bayılır!', 'good'), C(`🏥 Veterinere götür, kısırlaştır, bakımını üstlen (${fmtTL(P(s, 3000))})`, '', 'good'), C('🧹 Kovala', 'Mahallenin hayvanseverleri kızar.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        aw(sh!, 8);
        rep(sh!, 3);
        if (foodLine(sh)) sh!.expiredRisk = clamp(sh!.expiredRisk + 5, 0, 100);
        s.flags[`cat-${sh!.id}`] = c.name;
        return [`${c.name} artık dükkanın resmi sakini. Sosyal medyada hayran sayfası bile açıldı!`, 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 3000), 'other');
        rep(sh!, 3);
        relAll(sh!, 3);
        return [`${c.name} sağlıklı ve mutlu. Mahalle seni takdir ediyor.`, 'good'];
      }
      rep(sh!, -4);
      return ['Bir hayvansever seni videoya çekti. Yorumlar pek hoş değil.', 'bad'];
    },
  },
  {
    id: 'islak_zemin',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh && (s.econ.weather[sh.cityId] === 'yagmur' || s.econ.weather[sh.cityId] === 'saganak' || s.econ.weather[sh.cityId] === 'kar') ? 0.004 : 0.0002),
    prepare: (s) => ({ amount: P(s, randInt(10, 30) * 1000) }),
    build: (s, c, sh) => ({
      title: 'Müşteri kaydı düştü',
      icon: '🩼',
      text: `Islak zeminde kayan yaşlı bir müşteri bileğini burktu. Oğlu ${fmtTL(c.amount)} tazminat istiyor, yoksa dava açacakmış.`,
      choices: [
        sh!.addons.includes('sigorta') ? C('🛡️ Sigortaya bildir', 'Mali sorumluluk teminatı karşılar.', 'good') : C(`💵 Tazminatı öde (${fmtTL(c.amount)})`, '', 'neutral'),
        C('💐 Hastane ziyareti yap, gönlünü al', 'Belki vazgeçer.', 'neutral'),
        C('🙅 Reddet, “dikkat etseydi”', 'Dava açabilir.', 'risky'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        if (!sh!.addons.includes('sigorta')) spend(s, c.amount, 'fines');
        return [sh!.addons.includes('sigorta') ? 'Sigorta ödedi. Kapına “Dikkat kaygan zemin” levhası astın.' : 'Ödedin ve kapıya paspas + uyarı levhası koydun.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 1500), 'other');
        if (chance(0.6)) {
          rep(sh!, 3);
          return ['Teyze çok duygulandı: “Evladım sen bizdensin.” Dava lafı kapandı.', 'good'];
        }
        spend(s, c.amount, 'fines');
        return ['Ziyaret iyi geçti ama oğlu ısrarcı. Ödemek zorunda kaldın.', 'neutral'];
      }
      if (chance(0.45)) {
        spend(s, c.amount * 2.5, 'fines');
        rep(sh!, -5);
        return ['Dava açıldı ve kaybettin. Tazminat faiziyle katlandı.', 'bad'];
      }
      return ['Bir daha ses çıkmadı.', 'neutral'];
    },
  },
  {
    id: 'dizi_cekimi',
    scope: 'shop',
    cooldown: 700,
    chance: (s, sh) => (sh && getNb(sh.nbId).prestige >= 2 && getCity(sh.cityId).id === 'istanbul' ? 0.0005 : 0.0001),
    prepare: (s) => ({ fee: P(s, randInt(20, 60) * 1000), name: pick(['Mahallenin Sultanı', 'Kalbimin Bakkalı', 'Aşk ve Simit', 'Kepenk Arası']) }),
    build: (s, c, sh) => ({
      title: 'Dizi çekimi teklifi',
      icon: '🎬',
      text: `“${c.name}” dizisinin yapımcısı ${sh!.name}'ı mekan olarak kullanmak istiyor: 2 gün çekim, ${fmtTL(c.fee)} kira.`,
      choices: [C('🎬 Kabul et', '2 gün kapalı. Dizi yayınlanınca ünlü olursun.', 'good'), C('Hayır, müşterilerim var')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Ekip yan sokaktaki dükkana gitti.', 'neutral'];
      earn(s, c.fee, 'income');
      sh!.closedUntil = Math.max(sh!.closedUntil, s.day + 3);
      sh!.closedReason = 'Dizi çekimi';
      s.scheduled.push({ day: s.day + randInt(40, 90), defId: 'dizi_yayin', shopId: sh!.id, ctx: { name: c.name } });
      return ['Set kuruldu. Oyuncularla fotoğraf çekildin!', 'good'];
    },
  },
  {
    id: 'dizi_yayin',
    scope: 'shop',
    build: (s, c, sh) => ({ title: 'Dizi yayında!', icon: '📺', text: `“${c.name}” yayınlandı ve ${sh!.name} ekranlarda! İnsanlar “dizideki dükkan” diye fotoğraf çektirmeye geliyor.`, choices: OK }),
    resolve: (s, c, i, sh) => {
      aw(sh!, 20);
      boost(s, sh!, 'dizi', 30, 1.2);
      return ['Turistik mekan oldun!', 'good'];
    },
  },
  {
    id: 'kacak_elektrik',
    scope: 'shop',
    cooldown: 500,
    chance: () => 0.0004,
    prepare: (s, sh) => ({ fine: Math.round(P(s, 25000) * (1 + sh!.tier * 0.6)) }),
    build: (s, c, sh) => ({
      title: 'Kaçak elektrik iddiası',
      icon: '⚡',
      text: `Elektrik dağıtım şirketi ${sh!.name}'ın sayacında “usulsüz kullanım” tespit ettiğini iddia ediyor. Eski kiracıdan kalma bir bağlantı olabilir. Tahakkuk: ${fmtTL(c.fine)}.`,
      choices: [C('💳 Öde, uğraşma'), C(`⚖️ Bilirkişi + itiraz (${fmtTL(P(s, 6000))})`, '%60 iptal.', 'risky'), C('🤝 “Tanıdık” birini ara', 'Rüşvet kokuyor…', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, c.fine, 'fines');
        return ['Ödendi. Sayaç yenilendi.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 6000), 'fines');
        if (chance(0.6)) return ['Bilirkişi sayacın arızalı olduğunu belgeledi. Tahakkuk iptal!', 'good'];
        spend(s, c.fine, 'fines');
        return ['İtiraz reddedildi.', 'bad'];
      }
      if (chance(0.45)) {
        spend(s, c.fine * 0.3, 'other');
        s.owner.criminalRecord += 0.5;
        return ['Dosya “kayboldu”. Ucuz atlattın ama bu yol tehlikeli.', 'neutral'];
      }
      spend(s, c.fine * 2, 'fines');
      s.owner.criminalRecord += 1;
      return ['Aradığın “tanıdık” zaten soruşturmadaymış. İşin içinden çıkamadın.', 'bad'];
    },
  },
  {
    id: 'pos_coktu',
    scope: 'global',
    cooldown: 300,
    chance: (s) => (s.shops.length ? 0.0006 : 0),
    build: () => ({
      title: 'Kartlı ödeme sistemi çöktü',
      icon: '💳',
      text: 'Bankalararası ödeme sisteminde arıza: Bütün gün POS cihazları çalışmayacak. Müşterilerin çoğu nakit taşımıyor.',
      choices: [C('💵 “Sadece nakit” levhası as'), C('📒 “Sonra ödersiniz” de, deftere yaz', 'Müşteri memnun. Bazıları unutur.', 'neutral'), C('📲 IBAN’a havale kabul et', 'Uğraştırır ama çalışır.', 'good')],
    }),
    resolve: (s, c, i) => {
      for (const sh of s.shops) {
        if (i === 0) boost(s, sh, 'pos', 1, 0.7);
        else if (i === 1) {
          rep(sh, 2);
          s.month.theft += sh.stats[sh.stats.length - 1]?.revenue * 0.05 || 0;
        } else boost(s, sh, 'pos', 1, 0.9);
      }
      return [i === 1 ? 'Defterler doldu. Çoğu ertesi gün ödedi, birkaçı unuttu.' : 'Zor bir gün oldu ama atlattın.', 'neutral'];
    },
  },
  {
    id: 'turist_kafilesi',
    scope: 'shop',
    cooldown: 60,
    chance: (s, sh) => (sh && (getNb(sh.nbId).tourism ?? 0) > 0.15 ? 0.003 * (getNb(sh.nbId).tourism ?? 0) * 3 : 0),
    prepare: (s, sh) => ({ value: Math.round(P(s, randInt(15, 50) * 1000) * (1 + sh!.tier * 0.5)) }),
    build: (s, c, sh) => ({
      title: 'Turist kafilesi kapıda',
      icon: '🚌',
      text: `Bir tur otobüsü ${sh!.name}'ın önünde durdu. Rehber göz kırpıyor: "Grubu sana getiririm ama %15 komisyon isterim."`,
      choices: [C('🤝 Komisyonu ver, grubu getir', 'Büyük satış.', 'good'), C('🙅 Komisyon vermem', 'Rehber grubu başka yere götürür.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        s.cash += c.value * 0.85;
        s.month.revenue += c.value;
        s.month.other += c.value * 0.15;
        spend(s, c.value * 0.45, 'other');
        aw(sh!, 3);
        return [`Kafile dükkanı boşalttı! ${fmtTL(c.value)} ciro.`, 'good'];
      }
      return ['Rehber grubu karşı dükkana götürdü.', 'neutral'];
    },
  },
  {
    id: 'eski_veresiye',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh && sh.veresiye ? 0.001 : 0),
    prepare: (s) => ({ amount: P(s, randInt(3, 12) * 1000) }),
    build: (s, c, sh) => ({
      title: 'Yıllar sonra gelen borç',
      icon: '📒',
      text: `Kapıdan giren adamı zor tanıdın: "Yıllar önce zor günümde veresiye vermiştin. Şimdi işlerim iyi. Borcum ${fmtTL(c.amount)}, faiziyle getirdim. Hakkını helal et."`,
      choices: OK,
    }),
    resolve: (s, c, i, sh) => {
      earn(s, c.amount, 'income');
      rep(sh!, 3);
      return ['Gözlerin doldu. Veresiye defteri sadece para değil, vefa defteriymiş.', 'good'];
    },
  },
  {
    id: 'kepenk_kilit',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 200,
    chance: () => 0.0006,
    build: (s, c, sh) => ({
      title: 'Kepenk açılmıyor!',
      icon: '🔐',
      text: `Sabah ${sh!.name}'a geldin. Anahtar kepenk kilidinin içinde kırıldı! Müşteriler kapıda bekliyor.`,
      choices: [C(`🔑 Çilingir çağır (${fmtTL(P(s, 2500))})`, '2 saat kayıp.', 'neutral'), C(`🔨 Kilidi kır (${fmtTL(P(s, 8000))} hasar)`, 'Hemen açılır, kilit yenilenir.', 'neutral'), C('☕ Bekle, yedek anahtar evde', 'Yarım gün kayıp.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 2500), 'repairs');
        boost(s, sh!, 'kilit', 1, 0.85);
        return ['Çilingir işini bildi.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 8000), 'repairs');
        return ['Kilit kırıldı, yenisi takıldı.', 'neutral'];
      }
      boost(s, sh!, 'kilit', 1, 0.5);
      rep(sh!, -1);
      return ['Öğlene kadar kapalı kaldın.', 'bad'];
    },
  },
  {
    id: 'su_kesintisi',
    scope: 'shop',
    minor: true,
    auto: 0,
    cooldown: 120,
    chance: (s, sh) => (foodLine(sh) || sh?.lineId === 'kuafor' ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Su kesintisi',
      icon: '🚱',
      text: `Mahallede ana boru patladı; ${sh!.name}'da bütün gün su yok. ${sh!.lineId === 'kuafor' ? 'Saç yıkamadan kuaförlük olmaz!' : 'Bulaşık, temizlik, hazırlık… hepsi durdu.'}`,
      choices: [C(`🚰 Tanker su getirt (${fmtTL(P(s, 4000))})`, 'Normal çalışırsın.', 'neutral'), C(`💧 Damacanayla idare et (${fmtTL(P(s, 1000))})`, 'Yarım kapasite.', 'neutral'), C('🔒 Bugün kapat')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 4000), 'repairs');
        return ['Tanker geldi, iş devam.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 1000), 'other');
        boost(s, sh!, 'su', 1, 0.6);
        return ['Zorlukla idare ettin.', 'neutral'];
      }
      sh!.closedUntil = Math.max(sh!.closedUntil, s.day + 1);
      sh!.closedReason = 'Su kesintisi';
      return ['Kepenk indi.', 'neutral'];
    },
  },
  {
    id: 'seyyar_satici',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh) => (sh && ['manav', 'bakkal', 'cicekci', 'kuruyemis', 'firin', 'telefon'].includes(sh.lineId) ? 0.0012 : 0),
    build: (s, c, sh) => ({
      title: 'Kapının önüne seyyar tezgah',
      icon: '🛒',
      text: `Bir seyyar satıcı, ${sh!.name}'ın tam önüne tezgah kurdu ve senin sattıklarını yarı fiyatına satıyor. Müşterilerin içeri girmeden alışverişini yapıyor.`,
      choices: [C('👮 Zabıtaya şikayet et', 'Kaldırılır ama mahallede “acımasız” denebilir.', 'neutral'), C('🍵 Çay ver, biraz öteye gitmesini rica et', '%50.', 'good'), C('🤷 Bırak, herkes ekmeğini kazansın', 'Bir süre müşteri kaybı.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        if (chance(0.75)) {
          if (getNb(sh!.nbId).pp <= 2) rep(sh!, -2);
          return ['Zabıta tezgahı kaldırdı. Adam sana kötü kötü baktı.', 'neutral'];
        }
        boost(s, sh!, 'seyyar', 20, 0.92);
        return ['Zabıta geldiğinde adam kaçtı. Ertesi gün yine buradaydı.', 'bad'];
      }
      if (i === 1) {
        if (chance(0.5)) {
          relAll(sh!, 2);
          return ['Anlayışlı çıktı. Köşeye taşındı. Arada bir de selam veriyor.', 'good'];
        }
        boost(s, sh!, 'seyyar', 20, 0.92);
        return ['“Burası belediyenin kaldırımı” deyip yerinden kıpırdamadı.', 'bad'];
      }
      boost(s, sh!, 'seyyar', 30, 0.93);
      rep(sh!, 1);
      return ['Bir ay kadar orada kaldı, sonra başka mahalleye geçti.', 'neutral'];
    },
  },
  {
    id: 'iskele',
    scope: 'shop',
    cooldown: 900,
    chance: () => 0.0004,
    build: (s, c, sh) => ({
      title: 'Bina dış cephe yenileniyor',
      icon: '🏗️',
      text: `Apartman yönetimi dış cephe mantolaması başlattı. ${sh!.name}'ın tabelası bir ay boyunca iskele ve brandanın arkasında kalacak. Üstüne bir de ek aidat istiyorlar: ${fmtTL(P(s, 15000))}.`,
      choices: [C(`🪧 Brandaya dev afiş as (${fmtTL(P(s, 3000))})`, 'Görünmezlikten kurtul.', 'good', s.cash < P(s, 3000)), C('💬 Yönetimden aidat indirimi iste', 'Dükkan zarar görüyor.', 'neutral'), C('Öde ve bekle')],
    }),
    resolve: (s, c, i, sh) => {
      spend(s, P(s, 15000), 'other');
      if (i === 0) {
        spend(s, P(s, 3000), 'marketing');
        aw(sh!, 3);
        return ['Dev afiş sokağın en dikkat çekici şeyi oldu!', 'good'];
      }
      if (i === 1 && chance(0.5)) {
        earn(s, P(s, 7500), 'income');
        return ['Yönetim yarısını iade etti.', 'good'];
      }
      boost(s, sh!, 'iskele', 30, 0.9);
      return ['Bir ay boyunca tabelan görünmeyecek.', 'neutral'];
    },
  },
  {
    id: 'komsu_ayni_is',
    scope: 'shop',
    cooldown: 700,
    chance: (s, sh) => (sh && rivalsOf(s, sh).length < 5 ? 0.0004 : 0),
    prepare: (s, sh) => {
      const n = pick(sh!.neighbors);
      return { nId: n.id, name: n.name, trade: n.trade };
    },
    build: (s, c, sh) => ({
      title: 'Komşun rakibin oluyor',
      icon: '😳',
      text: `${c.name} (${c.trade}) dükkanını kapatıp yerine… senin işinin aynısını açıyor! "İşlerin iyi gidiyordu, ben de denemek istedim komşu" diyor.`,
      choices: [C('🤝 Hayırlı olsun de, rekabet güzeldir', 'İlişki korunur.', 'neutral'), C('🤝 Ortak alım öner: tedarikçide birlikte pazarlık', 'İkiniz de kazanırsınız.', 'good'), C('😠 Küs, selamı kes', 'Mahalle ikiye bölünür.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      const comp = addCompetitor(s, sh!.lineId, sh!.nbId);
      comp.name = `${c.name.split(' ')[0]}'in Yeri`;
      comp.reputation = 60;
      sh!.neighbors = sh!.neighbors.filter((n) => n.id !== c.nId);
      if (i === 0) return ['Komşuluk devam ediyor. Rekabet de.', 'neutral'];
      if (i === 1) {
        const rel = s.suppliers[sh!.supplierId];
        if (rel) {
          rel.discount = Math.max(rel.discount, 0.04);
          rel.discountUntil = s.day + 180;
        }
        comp.priceLevel = Math.max(comp.priceLevel, 1.02);
        return ['Toplu alımla tedarikçiden %4 indirim aldınız. Fiyat kırmamaya da söz verdiniz.', 'good'];
      }
      relAll(sh!, -6);
      comp.priceLevel = 0.9;
      return ['Esnaf ikiye bölündü. Komşun fiyatları kırarak açılış yaptı.', 'bad'];
    },
  },
  {
    id: 'kayip_cocuk',
    scope: 'shop',
    cooldown: 800,
    chance: () => 0.0004,
    build: (s, c, sh) => ({
      title: 'Kaybolan çocuk',
      icon: '🧒',
      text: `Ağlayan küçük bir çocuk ${sh!.name}'a sığındı. Annesini kaybetmiş.`,
      choices: [C('🍫 Çikolata ver, polisi ara', '', 'good'), C('📢 Esnafa haber sal, mahallede aratın', '', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      rep(sh!, 4);
      aw(sh!, 3);
      if (i === 1) relAll(sh!, 3);
      return ['Yarım saat sonra annesi koşarak geldi. Sarılıp ağladılar. Bu hikâye mahallede günlerce anlatıldı.', 'good'];
    },
  },
  {
    id: 'elektrik_zammi',
    scope: 'global',
    cooldown: 400,
    chance: (s) => (s.shops.length ? 0.0007 : 0),
    prepare: (s) => {
      s.flags.utilMult = ((s.flags.utilMult as number) ?? 1) * 1.15;
      return {};
    },
    build: (s) => ({
      title: 'Elektrik ve doğalgaza büyük zam',
      icon: '💡',
      text: 'Enerji fiyatlarına %30’a varan zam geldi. Fatura giderlerin kalıcı olarak arttı.',
      choices: [C(`☀️ Tüm dükkanlara LED + güneş paneli dönüşümü (${fmtTL(P(s, 60000) * s.shops.length)})`, 'Faturalar %25 düşer.', 'good', s.cash < P(s, 60000) * s.shops.length), C('Zammı kabul et')],
    }),
    resolve: (s, c, i) => {
      if (i === 0) {
        spend(s, P(s, 60000) * s.shops.length, 'investment');
        for (const sh of s.shops) s.flags[`solar-${sh.id}`] = true;
        return ['Çatılara paneller kuruldu. Faturalar düştü.', 'good'];
      }
      return ['Faturalar kabarık gelecek.', 'bad'];
    },
  },
  {
    id: 'ekmek_tarifesi',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => (sh && sh.lineId === 'firin' ? 0.0015 : 0),
    build: (s, c, sh) => ({
      title: 'Ekmek fiyatı tartışması',
      icon: '🍞',
      text: 'Fırıncılar odası ekmeğe %15 zam kararı aldı. Belediye ise “halk ekmek” büfeleriyle ucuz ekmek satmaya başladı. Ne yapacaksın?',
      choices: [C('📈 Oda tarifesine uy (+%15)', 'Kâr artar. Bazı müşteriler belediyeye kayar.', 'neutral'), C('🤝 Eski fiyattan devam', 'Mahalle seni sever.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      const p = sh!.products['ekmek'];
      if (i === 0) {
        if (p) p.priceMult = clamp(p.priceMult * 1.15, 0.6, 2.5);
        return ['Yeni fiyat listesi asıldı.', 'neutral'];
      }
      rep(sh!, 6);
      relAll(sh!, 3);
      return ['“Bu fırın halkın fırını” diye konuşuluyor.', 'good'];
    },
  },
  {
    id: 'sigara_zammi',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && sh.addons.includes('tekel') ? 0.0018 : 0),
    build: () => ({
      title: 'Sigaraya ÖTV zammı geliyor',
      icon: '🚬',
      text: 'Kulisler pazartesi sigaraya büyük zam geleceğini söylüyor. Tiryakiler stok yapmak için akın etmeye başladı.',
      choices: [C('📦 Ekstra stok yap, zamdan önce sat', 'Kısa vadeli kazanç.', 'good'), C('Normal devam')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        const p = sh!.products['sigara'];
        if (p) p.avgSales *= 1.8;
        boost(s, sh!, 'sigara', 4, 1.15);
        return ['Tezgah karton karton sigarayla doldu. Kuyruk kapıya kadar.', 'good'];
      }
      return ['Gelen kadar sattın.', 'neutral'];
    },
  },
  {
    id: 'toptanci_teklif',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && sh.lineId !== 'kuafor' ? 0.0012 : 0),
    prepare: (s, sh) => {
      const alts = suppliersFor(sh!.lineId).filter((x) => x.id !== sh!.supplierId && (x.requires !== 'multi' || s.shops.length >= 3 || s.company.legalForm !== 'sahis'));
      if (!alts.length) return null;
      const alt = pick(alts);
      return { supId: alt.id, name: alt.name, contact: alt.contact, disc: randInt(6, 10) / 100, trap: chance(0.3) };
    },
    build: (s, c, sh) => ({
      title: 'Rakip toptancıdan teklif',
      icon: '🤝',
      text: `${c.name}'nin temsilcisi ${c.contact} kartvizitini bıraktı: "Şu an kiminle çalışıyorsanız bırakın, bize geçin; 6 ay boyunca %${Math.round(c.disc * 100)} indirim, ilk sevkiyat bizden hediye!" Mevcut tedarikçin: ${SUPPLIER_MAP[sh!.supplierId]?.name}.`,
      choices: [C('✍️ Teklifi kabul et, tedarikçi değiştir', 'Eski toptancı küser.', 'risky'), C('📞 Eski toptancına teklifi söyle, pazarlık et', 'Belki o da indirir.', 'neutral'), C('🙅 Teşekkür et, gerek yok')],
    }),
    resolve: (s, c, i, sh) => {
      const old = s.suppliers[sh!.supplierId];
      if (i === 0) {
        if (old) old.relation = clamp(old.relation - 20, 0, 100);
        sh!.supplierId = c.supId;
        const rel = (s.suppliers[c.supId] ??= { relation: 55, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 });
        rel.discount = c.disc;
        rel.discountUntil = s.day + 180;
        if (c.trap) s.scheduled.push({ day: s.day + randInt(45, 90), defId: 'toptanci_tuzak', shopId: sh!.id, ctx: { supId: c.supId, name: c.name } });
        return [`Artık ${c.name} ile çalışıyorsun. İlk sevkiyat yolda.`, 'good'];
      }
      if (i === 1) {
        if (old && chance(0.4 + old.relation / 200)) {
          old.discount = Math.max(old.discount, c.disc * 0.7);
          old.discountUntil = s.day + 180;
          return [`Eski toptancın “seni kaybetmem” deyip %${Math.round(c.disc * 70)} indirim yaptı.`, 'good'];
        }
        if (old) old.relation = clamp(old.relation - 5, 0, 100);
        return ['Eski toptancın “git o zaman” dedi ama gitmeyince bozuldu.', 'neutral'];
      }
      return ['Kartvizit çekmeceye girdi.', 'neutral'];
    },
  },
  {
    id: 'toptanci_tuzak',
    scope: 'shop',
    build: (s, c) => ({
      title: 'Yeni toptancının asıl yüzü',
      icon: '🪤',
      text: `${c.name} indirim döneminden sonra listeyi %15 artırdı ve son sevkiyatta kalitesiz mal yolladı. "Piyasa böyle, kusura bakma."`,
      choices: [C('🔙 Eski toptancına dön, özür dile', 'Aranız düzelebilir.', 'neutral'), C('🤐 Devam et', 'Pahalı ve kalitesiz…', 'bad'), C('⚖️ Sözleşmeyi gösterip itiraz et', 'Yazılı anlaşma varsa…', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      const rel = s.suppliers[c.supId];
      if (i === 0) {
        const std = suppliersFor(sh!.lineId).find((x) => x.id.endsWith('standart'))!;
        sh!.supplierId = std.id;
        const r = (s.suppliers[std.id] ??= { relation: 40, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 });
        r.relation = clamp(r.relation + 5, 0, 100);
        return [`${std.contact} seni geri aldı: “Ekmek yediğimiz yer burası.”`, 'neutral'];
      }
      if (i === 1) {
        if (rel) {
          rel.discount = -0.15;
          rel.discountUntil = s.day + 120;
        }
        sh!.expiredRisk = clamp(sh!.expiredRisk + 10, 0, 100);
        return ['Maliyetlerin arttı, raflardaki mal kalitesi düştü.', 'bad'];
      }
      if (chance(0.45)) {
        if (rel) rel.discount = 0;
        return ['Sözleşmedeki fiyat garantisi maddesi işe yaradı. Zam geri çekildi.', 'good'];
      }
      if (rel) {
        rel.discount = -0.15;
        rel.discountUntil = s.day + 120;
      }
      return ['Sözleşmede böyle bir madde yokmuş. Ders oldu.', 'bad'];
    },
  },
  {
    id: 'toptanci_iflas',
    scope: 'shop',
    cooldown: 900,
    chance: (s, sh) => (sh && sh.lineId !== 'kuafor' ? 0.0003 * (s.econ.phase === 'kriz' ? 3 : 1) * ((SUPPLIER_MAP[sh.supplierId]?.reliability ?? 0.9) < 0.85 ? 2 : 1) : 0),
    prepare: (s, sh) => {
      const lost = sh!.orders.reduce((a, o) => a + Object.values(o.items).reduce((b, it) => b + it.qty * it.unitCost, 0), 0);
      sh!.orders = [];
      s.month.theft += lost;
      return { name: SUPPLIER_MAP[sh!.supplierId]?.name, lost: Math.round(lost) };
    },
    build: (s, c, sh) => {
      const alts = suppliersFor(sh!.lineId).filter((x) => x.id !== sh!.supplierId);
      return {
        title: 'Toptancın battı!',
        icon: '📉',
        text: `${c.name} konkordato ilan etti, deposu mühürlendi! Peşin ödediğin ${fmtTL(c.lost)}'lik sipariş yandı. Yarından itibaren mal gelmeyecek. Hemen yeni bir toptancı bulmalısın.`,
        choices: alts.map((a) => C(`🔄 ${a.name}`, `${a.desc} (fiyat x${a.priceMult.toFixed(2)}, kalite ${a.quality})`, 'neutral')),
      };
    },
    resolve: (s, c, i, sh) => {
      const alts = suppliersFor(sh!.lineId).filter((x) => x.id !== sh!.supplierId);
      const alt = alts[i] ?? alts[0];
      sh!.supplierId = alt.id;
      s.suppliers[alt.id] ??= { relation: 45, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 };
      return [`${alt.contact}: “Geçmiş olsun, bizimle çalışırsan sıkıntı yok.” Yeni tedarikçin ${alt.name}.`, 'neutral'];
    },
  },
  {
    id: 'vadeli_teklif',
    scope: 'shop',
    cooldown: 400,
    chance: (s, sh) => (sh && sh.lineId !== 'kuafor' && (s.suppliers[sh.supplierId]?.relation ?? 0) >= 60 ? 0.0008 : 0),
    prepare: (s, sh) => ({ amount: Math.round(Object.values(sh!.products).reduce((a, p) => a + p.avgSales * p.avgCost, 0) * 20) }),
    build: (s, c, sh) => ({
      title: 'Vadeli çalışma teklifi',
      icon: '📆',
      text: `${SUPPLIER_MAP[sh!.supplierId]?.contact}: "Seninle çalışmak güzel. İstersen bu ay malı vadeli verelim; ${fmtTL(c.amount)}'yi 60 gün sonra ödersin. Ama gecikirsen faizi var, ona göre."`,
      choices: [C('✅ Kabul et (60 gün vadeli)', 'Nakit rahatlar. Vadede ödemelisin.', 'good'), C('Gerek yok, peşin devam')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) return ['Peşin çalışmaya devam.', 'neutral'];
      s.cash += c.amount;
      s.loans.push({ id: uid(s, 'ln'), kind: 'ticari', name: `Tedarikçi vadesi (${SUPPLIER_MAP[sh!.supplierId]?.name})`, principal: c.amount, balance: c.amount, monthlyRate: 0.01, monthsLeft: 2, installment: Math.round(c.amount * 0.51), missed: 0, takenDay: s.day });
      return [`${fmtTL(c.amount)} nakit rahatlama. İki ay içinde ödenecek.`, 'good'];
    },
  },
];

void getLine;
void SUPPLIER_MAP;
void randRange;
