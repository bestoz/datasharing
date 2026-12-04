// Ek olay paketi: günlük esnaf hayatının beklenmedik anları
import { getCity, getNb } from '../data/cities';
import { getLine, hasGoods, isServiceLine } from '../data/lines';
import { lt } from './lineText';
import { SUPPLIER_MAP, suppliersFor } from '../data/suppliers';
import type { EventChoiceView, GameState, Shop } from '../types';
import { addCompetitor } from './init';
import { loanOffers, takeLoan } from './finance';
import { makeStaff } from './staff';
import { finishGame } from './endings';
import { neighborAvg, ownerPresent, rivalsOf } from './demand';
import type { EventDef } from './events';
import { chance, clamp, fmtTL, P, pick, randInt, randRange, spend, earn, uid, ek, pl } from './util';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
/** Dükkanın geçebileceği diğer toptancılar (büyük firmalar küçük esnafla çalışmaz, mal kesenler bir süre geri dönmez) */
const supAlts = (s: GameState, sh: Shop) =>
  suppliersFor(sh.lineId).filter((x) => x.id !== sh.supplierId && !(x.requires === 'multi' && s.shops.length < 3 && s.company.legalForm === 'sahis') && ((s.flags[`supCut-${sh.id}-${x.id}`] as number) ?? -1) <= s.day);
const OK: EventChoiceView[] = [C('Tamam')];
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));
const relAll = (sh: Shop, d: number) => sh.neighbors.forEach((n) => (n.relation = clamp(n.relation + d, 0, 100)));
const stress = (s: GameState, d: number) => (s.owner.stress = clamp(s.owner.stress + d, 0, 100));
const boost = (s: GameState, sh: Shop, kind: string, days: number, b: number, disc = 0) => sh.campaigns.push({ id: uid(s, 'cm'), kind, until: s.day + days, boost: b, discount: disc });
const goodsLine = (sh?: Shop) => !!sh && !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(sh.lineId);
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
      text: `Sabah malın geldi ama ${c.plate} plakalı bir araba tam ${ek(sh!.name, 'in')} depo kapısının önüne park edilmiş. Bir saattir korna çalınıyor, sahibi ortada yok. Şoför saatine bakıyor: "Abi on dakika daha beklerim, sonra çekip giderim. Başka teslimatım var!"`,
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
        return [msg + (isServiceLine(sh!.lineId) ? ' Malzeme birkaç gün gecikecek.' : lt(sh!.lineId).food ? ' Malzeme birkaç gün gecikecek. Bazı ürünler bitebilir.' : ' Mal birkaç gün gecikecek. Raflar boşalabilir.'), 'bad'];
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
      text: `${ek(c.nb, 'e')} yeni metro istasyonu açıldı. Yaya trafiği kalıcı olarak arttı… ev sahipleri de bunu fark etti.`,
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
      text: `${ek(c.nb, 'in')} hemen yanında dev bir AVM açıldı. Zincir mağazalar, yemek katı, otopark… Müşterilerin bir kısmı hafta sonlarını orada geçiriyor.`,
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
    build: (s, c) => ({ title: 'Yeni siteler teslim edildi', icon: '🏘️', text: `${ek(c.nb, 'de')} yüzlerce dairelik yeni siteler teslim edildi. Mahalleye yeni aileler taşınıyor!`, choices: [C(`📄 Yeni gelenlere hoş geldin broşürü (${fmtTL(P(s, 4000))})`, '', 'good', s.cash < P(s, 4000)), C('Güzel haber')] }),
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
      text: `Bir sokak kedisi (${c.name} diyelim) bir haftadır ${ek(sh!.name, 'in')} ${lt(sh!.lineId).windowIn} güneşleniyor. Müşteriler fotoğrafını çekiyor, geçen herkes sevmek için duruyor.`,
      choices: [C('🐾 Sahiplen, dükkanın maskotu olsun', foodLine(sh) ? 'Hijyen denetiminde sorun olabilir.' : 'Müşteriler bayılır!', 'good'), C(`🏥 Veterinere götür, kısırlaştır, bakımını üstlen (${fmtTL(P(s, 3000))})`, '', 'good'), C('🧹 Kibarca uzaklaştır', 'Mahallenin hayvanseverleri kızar.', 'bad')],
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
      title: 'Müşteri kayıp düştü',
      icon: '🩼',
      text: `Islak zeminde kayan yaşlı bir teyze bileğini burktu. Oğlu ${fmtTL(c.amount)} tazminat istiyor, yoksa dava açacakmış.`,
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
      text: `“${c.name}” dizisinin yapımcısı ${ek(sh!.name, 'i')} mekan olarak kullanmak istiyor: 2 gün çekim, ${fmtTL(c.fee)} kira.`,
      choices: [C('🎬 Kabul et', '2 gün kapalı. Dizi yayınlanınca ünlü olursun.', 'good'), C('Hayır, müşterilerim var'), C('🌙 Yalnızca kapanıştan sonra çekin', 'Dükkan kapanmaz; ücret daha az.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        if (chance(0.6)) {
          earn(s, Math.round(c.fee * 0.55), 'income');
          stress(s, 4);
          s.scheduled.push({ day: s.day + randInt(40, 90), defId: 'dizi_yayin', shopId: sh!.id, ctx: { name: c.name } });
          return [`Yapımcı kabul etti; iki gece sabaha kadar çekim yapıldı. ${fmtTL(Math.round(c.fee * 0.55))} kasaya girdi, uykusuz kaldın.`, 'good'];
        }
        return ['Yapımcı "gün ışığı lazım" dedi, ekip yan sokaktaki dükkana gitti.', 'neutral'];
      }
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
      text: `Elektrik dağıtım şirketi ${ek(sh!.name, 'in')} sayacında “usulsüz kullanım” tespit ettiğini iddia ediyor. Eski kiracıdan kalma bir bağlantı olabilir. Tahakkuk: ${fmtTL(c.fine)}.`,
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
      text: `Bir tur otobüsü ${ek(sh!.name, 'in')} önünde durdu. Rehber göz kırpıyor: "Grubu sana getiririm ama %15 komisyon isterim."`,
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
      text: `Sabah ${ek(sh!.name, 'e')} geldin. Anahtar kepenk kilidinin içinde kırıldı! Müşteriler kapıda bekliyor.`,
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
      text: `Mahallede ana boru patladı; ${ek(sh!.name, 'de')} bütün gün su yok. ${sh!.lineId === 'kuafor' ? 'Saç yıkamadan kuaförlük olmaz!' : 'Bulaşık, temizlik, hazırlık… hepsi durdu.'}`,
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
      text: `Bir seyyar satıcı, ${ek(sh!.name, 'in')} tam önüne tezgah kurdu ve senin sattıklarını yarı fiyatına satıyor. Müşterilerin bir kısmı içeri girmeden ondan alıyor.`,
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
      text: `Apartman yönetimi dış cephe mantolaması başlattı. ${ek(sh!.name, 'in')} tabelası bir ay boyunca iskele ve brandanın arkasında kalacak. Üstüne bir de ek aidat istiyorlar: ${fmtTL(P(s, 15000))}.`,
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
    chance: (s, sh) => (sh && sh.neighbors.length > 1 && rivalsOf(s, sh).length < 5 ? 0.0004 : 0),
    prepare: (s, sh) => {
      if (!sh!.neighbors.length) return null;
      const n = pick(sh!.neighbors);
      return { nId: n.id, name: n.name, trade: n.trade };
    },
    build: (s, c, sh) => ({
      title: 'Komşun rakibin oluyor',
      icon: '😳',
      text: `${c.name} (${c.trade}) dükkanını kapatıp yerine… senin işinin aynısını açıyor! "İşlerin iyi gidiyordu, ben de denemek istedim komşu" diyor.`,
      choices: [C('🤝 Hayırlı olsun de, rekabet güzeldir', 'İlişki korunur.', 'neutral'), hasGoods(sh!.lineId) ? C('🤝 Ortak alım öner: tedarikçide birlikte pazarlık', 'İkiniz de kazanırsınız.', 'good') : C('🤝 Ortak ilan öner: reklamı birlikte verin', 'İkiniz de kazanırsınız.', 'good'), C('😠 Küs, selamı kes', 'Mahalle ikiye bölünür.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      const comp = addCompetitor(s, sh!.lineId, sh!.nbId);
      comp.name = `${ek(c.name.split(' ')[0], 'in')} Yeri`;
      comp.reputation = 60;
      sh!.neighbors = sh!.neighbors.filter((n) => n.id !== c.nId);
      if (i === 0) return ['Komşuluk devam ediyor. Rekabet de.', 'neutral'];
      if (i === 1 && !hasGoods(sh!.lineId)) {
        aw(sh!, 4);
        comp.priceLevel = Math.max(comp.priceLevel, 1.02);
        return ['Ortak ilanla ikiniz de daha çok göründünüz. Komisyon kırmamaya da söz verdiniz.', 'good'];
      }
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
      text: `Ağlayan küçük bir çocuk ${ek(sh!.name, 'e')} sığındı. Annesini kaybetmiş.`,
      choices: [C('🍫 Çikolata ver, polisi ara', '', 'good'), C('📢 Esnafa haber sal, mahallede aratın', '', 'good'), C('🕌 Muhtarlığı ara, mahalleye anons ettir', '', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, 4);
        aw(sh!, 4);
        return ['Anons bütün mahallede duyuldu; anne nefes nefese koşarak geldi. Muhtar ertesi gün "iyi ki sen vardın" diye uğradı.', 'good'];
      }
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
      choices: [
        C(`${pl(s, '☀️ Tüm dükkanlara LED + güneş paneli dönüşümü', '☀️ Dükkana LED + güneş paneli dönüşümü')} (${fmtTL(P(s, 60000) * s.shops.length)})`, 'Faturalar %25 düşer.', 'good', s.cash < P(s, 60000) * s.shops.length),
        C('Zammı kabul et'),
        C(`💡 Yalnızca tasarruf önlemleri: LED, zamanlayıcı (${fmtTL(P(s, 8000) * s.shops.length)})`, 'Zammın yarısını geri kazanırsın.', 'neutral', s.cash < P(s, 8000) * s.shops.length),
      ],
    }),
    resolve: (s, c, i) => {
      if (i === 2) {
        spend(s, P(s, 8000) * s.shops.length, 'investment');
        s.flags.utilMult = ((s.flags.utilMult as number) ?? 1) / 1.07;
        return ['Ampuller değişti, tabela ışıkları zamanlayıcıya bağlandı. Faturalar zamdan önceki hâline yaklaştı.', 'good'];
      }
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
    chance: (s, sh) => (sh && !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(sh.lineId) ? 0.0012 : 0),
    prepare: (s, sh) => {
      const alts = suppliersFor(sh!.lineId).filter((x) => x.id !== sh!.supplierId && (x.requires !== 'multi' || s.shops.length >= 3 || s.company.legalForm !== 'sahis'));
      if (!alts.length) return null;
      const alt = pick(alts);
      return { supId: alt.id, name: alt.name, contact: alt.contact, disc: randInt(6, 10) / 100, trap: chance(0.3) };
    },
    build: (s, c, sh) => ({
      title: 'Rakip toptancıdan teklif',
      icon: '🤝',
      text: `${ek(c.name, 'in')} temsilcisi ${c.contact} kartvizitini bıraktı: "Şu an kiminle çalışıyorsanız bırakın, bize geçin; 6 ay boyunca %${Math.round(c.disc * 100)} indirim, ilk sevkiyat bizden hediye!" Mevcut tedarikçin: ${SUPPLIER_MAP[sh!.supplierId]?.name}.`,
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
    build: (s, c, sh) => ({
      title: 'Yeni toptancının asıl yüzü',
      icon: '🪤',
      text: `${c.name} indirim döneminden sonra listeyi %15 artırdı ve son sevkiyatta kalitesiz ${lt(sh!.lineId).goods} yolladı. "Piyasa böyle, kusura bakma."`,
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
        return [lt(sh!.lineId).goods === 'mal' ? 'Maliyetlerin arttı, raflardaki mal kalitesi düştü.' : 'Maliyetlerin arttı, malzeme kalitesi düştü.', 'bad'];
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
    chance: (s, sh) => (sh && !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(sh.lineId) ? 0.0003 * (s.econ.phase === 'kriz' ? 3 : 1) * ((SUPPLIER_MAP[sh.supplierId]?.reliability ?? 0.9) < 0.85 ? 2 : 1) : 0),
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
    // kötü yorumlar toptancının kulağına gider: "bizim malın adı kötüye çıkıyor", mal birden kesilir
    id: 'tedarikci_kesti',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh) => {
      if (!sh || !hasGoods(sh.lineId) || sh.reviewCount < 10 || sh.rating >= 3.5) return 0;
      if (!supAlts(s, sh).length) return 0;
      const rel = s.suppliers[sh.supplierId]?.relation ?? 45;
      // puan düştükçe, ilişki zayıfladıkça ve yıllar geçtikçe daha olası
      return 0.006 * (3.5 - sh.rating) * (rel < 50 ? 1.6 : rel >= 70 ? 0.4 : 1) * (1 + Math.min(1, s.day / 730));
    },
    prepare: (s, sh) => {
      const sup = SUPPLIER_MAP[sh!.supplierId];
      if (!sup) return null;
      const bad = [...sh!.reviews].filter((r) => r.stars <= 2).sort((a, b) => b.day - a.day)[0];
      return { supId: sup.id, name: sup.name, contact: sup.contact, quote: bad?.text ?? 'ilgilenmiyorlar, mal bayat' };
    },
    build: (s, c, sh) => {
      const alts = supAlts(s, sh!).slice(0, 2);
      const rel = s.suppliers[c.supId]?.relation ?? 45;
      return {
        title: 'Toptancı malı kesti!',
        icon: '📵',
        text: `${c.contact} (${c.name}) aradı, sesi soğuktu: "Kusura bakma, internette dükkanının yorumlarını okuduk. '${c.quote}' yazıyorlar. Bizim malımızın adı kötüye çıkıyor. Bugünden itibaren sana mal göndermiyoruz." Puanın ${sh!.rating.toFixed(1)}.`,
        choices: [
          C('Gidip özür dile, düzelteceğine söz ver', `${rel >= 60 ? 'Aranız iyi, ikna olabilir.' : rel >= 40 ? 'Belki ikna olur, belki olmaz.' : 'Aranız zayıf, pek umut yok.'} Olmazsa en uygun başka toptancıya geçersin.`, 'neutral'),
          ...alts.map((a) => C(`Hemen ${a.name} ile çalış`, `${a.desc} (fiyat x${a.priceMult.toFixed(2)}, kalite ${a.quality})`)),
        ],
      };
    },
    resolve: (s, c, i, sh) => {
      const alts = supAlts(s, sh!).filter((a) => a.id !== c.supId);
      const cut = () => {
        s.flags[`supCut-${sh!.id}-${c.supId}`] = s.day + 120;
        // yoldaki siparişler gelmez, parası iade edilir
        const refund = sh!.orders.filter((o) => o.supplierId === c.supId).reduce((a, o) => a + Object.values(o.items).reduce((b, it) => b + it.qty * it.unitCost, 0), 0);
        sh!.orders = sh!.orders.filter((o) => o.supplierId !== c.supId);
        if (refund > 0) s.cash += refund;
      };
      const move = (alt: (typeof alts)[number]) => {
        sh!.supplierId = alt.id;
        s.suppliers[alt.id] ??= { relation: 45, discount: 0, discountUntil: 0, lastNegotiation: -99, angryUntil: 0 };
      };
      if (i === 0) {
        const rel = s.suppliers[c.supId]?.relation ?? 45;
        if (chance(clamp(0.15 + rel / 110, 0.15, 0.8))) {
          if (s.suppliers[c.supId]) s.suppliers[c.supId].relation = clamp(rel - 10, 0, 100);
          return [`${c.contact} biraz yumuşadı: "Peki, bu sefer. Ama yorumlar düzelmezse bir daha arama." Mal gelmeye devam ediyor.`, 'neutral'];
        }
        cut();
        const alt = alts[0];
        if (!alt) return [`${c.contact} kararlıydı: "Olmaz." ${c.name} artık sana mal vermiyor.`, 'bad'];
        move(alt);
        return [`${c.contact} kararlıydı: "Olmaz." Apar topar ${alt.name} ile anlaştın. 4 ay boyunca ${c.name} seninle çalışmaz.`, 'bad'];
      }
      cut();
      const alt = alts[i - 1] ?? alts[0];
      if (alt) move(alt);
      return [`Uzatmadın. Artık malı ${alt?.name ?? 'başka bir toptancıdan'} alıyorsun. ${c.name} 4 ay boyunca seninle çalışmaz.`, 'neutral'];
    },
  },
  {
    id: 'vadeli_teklif',
    scope: 'shop',
    cooldown: 400,
    chance: (s, sh) => (sh && !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(sh.lineId) && (s.suppliers[sh.supplierId]?.relation ?? 0) >= 60 ? 0.0008 : 0),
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
  {
    id: 'ramazan_pide',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && sh.lineId === 'firin' && d.special.includes('ramazan') ? 0.08 : 0),
    build: (s, c, sh) => ({
      title: 'Ramazan pidesi kuyruğu',
      icon: '🌙',
      text: `İftara bir saat kala ${ek(sh!.name, 'in')} önünde kuyruk köşeyi dönmüş. Herkes sıcak Ramazan pidesi istiyor; fırın yetişmiyor.`,
      choices: [C(`🔥 Gece vardiyası + ek usta (${fmtTL(P(s, 12000))})`, 'Ramazan boyunca kapasite artar.', 'good', s.cash < P(s, 12000)), C('🧾 Sıra numarası ve ön sipariş defteri', 'Kuyruk düzenlenir, küçük artış.', 'neutral'), C('Yetiştiğimiz kadar')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 12000), 'wages');
        boost(s, sh!, 'pide', 20, 1.35);
        for (const p of Object.values(sh!.products)) p.avgSales *= 1.3;
        return ['Taş fırın gece gündüz yanıyor; mahalle sıcak pideye doyuyor.', 'good'];
      }
      if (i === 1) {
        boost(s, sh!, 'pide', 20, 1.12);
        rep(sh!, 2);
        return ['Düzenli kuyruk herkesin hoşuna gitti.', 'good'];
      }
      rep(sh!, -2);
      return ['Bazı müşteriler pidesiz döndü, söylenerek.', 'neutral'];
    },
  },
  {
    id: 'iftar_menu',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && ['lokanta', 'doner', 'cigkofte', 'balikci'].includes(sh.lineId) && d.special.includes('ramazan') ? 0.06 : 0),
    build: (s, c, sh) => ({
      title: 'Ramazan geldi: öğle boş, iftar dolu',
      icon: '🍽️',
      text: `Ramazan'da öğle kalabalığı bitti ama iftar vakti ${sh!.name} dolup taşabilir. İftar menüsü yapalım mı?`,
      choices: [C(`🍲 Fiks iftar menüsü + afiş (${fmtTL(P(s, 6000))})`, 'İftarda doluluk artar.', 'good', s.cash < P(s, 6000)), C('🍉 Sahura kadar açık kal', 'Uzun mesai, stres artar.', 'risky'), C('Normal devam')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 6000), 'marketing');
        boost(s, sh!, 'iftar', 25, 1.25);
        return ['İftar menüsü tuttu; akşamları masa bulmak zor.', 'good'];
      }
      if (i === 1) {
        stress(s, 6);
        for (const st of sh!.staff) st.morale = clamp(st.morale - 6, 0, 100);
        boost(s, sh!, 'sahur', 25, 1.18);
        return ['Gece yarısı sahur müşterileri de geliyor ama ekip yorgun.', 'neutral'];
      }
      return ['Ramazan boyunca öğleleri sessiz geçecek.', 'neutral'];
    },
  },
  {
    id: 'kurban_kesim',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && sh.lineId === 'kasap' && d.special.includes('kurban') ? 0.3 : 0),
    build: (s) => ({
      title: 'Kurban kesim hizmeti',
      icon: '🐑',
      text: 'Bayram sabahı telefonun susmuyor: "Usta, kurbanımızı keser misin, parçalar mısın?" Hem büyük kazanç hem büyük yorgunluk.',
      choices: [C(`🔪 Kesim ekibi kur, randevu ver (${fmtTL(P(s, 20000))} ekip)`, 'Büyük ek gelir.', 'good', s.cash < P(s, 20000)), C('Sadece tanıdıklara kes', 'Az ama sorunsuz.', 'neutral'), C('Kesim yapmıyoruz')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 20000), 'wages');
        const inc = P(s, randInt(60, 140) * 1000);
        s.cash += inc;
        s.month.revenue += inc;
        stress(s, 8);
        aw(sh!, 6);
        return [`Üç gün boyunca kesim yaptınız: ${fmtTL(inc)} ek gelir. Bıçaklar bileylendi, eller nasır.`, 'good'];
      }
      if (i === 1) {
        const inc = P(s, randInt(15, 35) * 1000);
        s.cash += inc;
        s.month.revenue += inc;
        rep(sh!, 2);
        return [`Mahallenin büyüklerine hizmet ettin: ${fmtTL(inc)}.`, 'good'];
      }
      return ['Dükkan bayramda kapalı kaldı.', 'neutral'];
    },
  },
  {
    id: 'sevgililer_gul',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && sh.lineId === 'cicekci' && (d.special.includes('sevgililer') || d.special.includes('anneler')) ? 0.5 : 0),
    build: (s, c, sh) => ({
      title: 'Çiçekçinin en uzun günü',
      icon: '🌹',
      text: `Telefonlar susmuyor, kapıda sıra var. ${sh!.name} bugün bir yılın cirosunu yapabilir… ya da gülleri bitip rezil olabilir.`,
      choices: [C(`🌹 Acil gül siparişi + geçici florist (${fmtTL(P(s, 25000))})`, 'Stok bitmez, kuyruk erir.', 'good', s.cash < P(s, 25000)), C('📈 Fiyatları %40 artır', 'Kâr artar, yorumlar kötüleşir.', 'risky'), C('Elimizdekiyle idare')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 25000), 'other');
        for (const p of Object.values(sh!.products)) {
          p.stock += p.avgSales * 3;
        }
        boost(s, sh!, 'gul', 2, 1.3);
        return ['Kapıdan çıkan herkesin elinde bir buket var. Rekor gün!', 'good'];
      }
      if (i === 1) {
        for (const p of Object.values(sh!.products)) p.priceMult = clamp(p.priceMult * 1.4, 0.6, 2.5);
        sh!.priceShock = clamp(sh!.priceShock + 0.06, 0, 0.15);
        return ['Kasada para var ama “fırsatçı çiçekçi” yorumları gelecek. Fiyatları sonra düşürmeyi unutma!', 'neutral'];
      }
      return ['Öğleden sonra güller bitti; kapıdan dönenler oldu.', 'neutral'];
    },
  },
  {
    id: 'yilbasi_alkol',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && sh.lineId === 'bakkal' && sh.addons.includes('tekel') && d.special.includes('yilbasi') ? 0.4 : 0),
    build: () => ({
      title: 'Yılbaşı gecesi, saat 22:05',
      icon: '🍾',
      text: 'Kapıda kalabalık bir grup: "Abi bir şişe şarap, ne olur, parti başladı!" Saat 22:00’yi geçti; yasal olarak alkol satamazsın. Polis devriyesi de dolaşıyor.',
      choices: [C('🙅 Yasak, satamam', 'Kurallara uyarsın.', 'good'), C('🤫 Kepengi yarıya indir, arkadan ver', 'Yakalanırsan belgen iptal olabilir.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        rep(sh!, 1);
        return ['Grup söylenerek gitti, sen de içini rahat ettin.', 'neutral'];
      }
      if (chance(0.3)) {
        spend(s, P(s, 40000), 'fines');
        sh!.addons = sh!.addons.filter((x) => x !== 'tekel');
        s.owner.criminalRecord += 0.5;
        return ['Sivil polis grubun içindeymiş! Ağır ceza ve tekel belgen iptal edildi.', 'bad'];
      }
      const inc = P(s, randInt(3, 9) * 1000);
      s.cash += inc;
      s.month.revenue += inc;
      return [`Gece yarısına kadar ${fmtTL(inc)}'lik “kaçamak” satış yaptın.`, 'neutral'];
    },
  },
  {
    id: 'okul_acilis',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (sh && ['telefon', 'bakkal', 'firin', 'waffle'].includes(sh.lineId) && d.special.includes('okul') ? 0.05 : 0),
    build: (s, c, sh) => ({
      title: 'Okullar açılıyor',
      icon: '🎒',
      text: `Yakındaki okul açıldı; sabahları veliler ve öğrenciler ${ek(sh!.name, 'in')} önünden geçiyor. ${sh!.lineId === 'telefon' ? 'Herkes kılıf, kulaklık ve hat derdinde.' : 'Kahvaltılık, atıştırmalık, su… talep kıpırdandı.'}`,
      choices: [C(`🎒 “Okula dönüş” kampanyası (${fmtTL(P(s, 5000))})`, 'Öğrenci ve veli müşteri.', 'good', s.cash < P(s, 5000)), C('Normal devam')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 5000), 'marketing');
        boost(s, sh!, 'okul', 14, 1.15);
        aw(sh!, 5);
        return ['Okul servisindeki çocuklar bile dükkanı tanıyor artık.', 'good'];
      }
      return ['Sıradan bir eylül.', 'neutral'];
    },
  },
  {
    id: 'mega_yatirim',
    scope: 'global',
    cooldown: 500,
    chance: (s) => (s.day > 300 && s.cash > P(s, 800000) ? 0.0012 : 0),
    prepare: (s) => {
      const pitch = pick([
        { who: 'Bir emlak komisyoncusu', what: 'yeni yapılacak otoyolun kenarında “kesin imara açılacak” bir arsa', win: 3 },
        { who: 'Eski bir okul arkadaşın', what: 'yeni açılan dev AVM’de 1.000 metrekarelik amiral mağaza', win: 2.5 },
        { who: 'Gümrükçü bir tanıdık', what: 'limanda bekleyen, yarı fiyatına bir gemi dolusu ithal mal partisi', win: 2.2 },
        { who: 'Takım elbiseli bir “fon yöneticisi”', what: '“aylık %10 garanti getirili” özel bir yatırım fonu', win: 2.8 },
      ]);
      return { ...pitch, cash: Math.round(s.cash), loanMax: Math.round(loanOffers(s).find((o) => o.available && o.kind !== 'tefeci')?.max ?? 0) };
    },
    build: (s, c) => ({
      title: 'Hayatının fırsatı (mı?)',
      icon: '💎',
      text: `${c.who} masana ${c.what} teklifini koydu. "Böyle fırsat bir daha gelmez, ${c.win} katına çıkar, garanti!" Elindeki nakit: ${fmtTL(c.cash)}.`,
      choices: [
        C('🎲 Her şeyi yatır, üstüne kredi çek', `Nakdin + ${fmtTL(c.loanMax)} kredi. Ya hep ya hiç.`, 'bad', c.loanMax <= 0),
        C(`💰 Nakdin yarısını yatır (${fmtTL(c.cash / 2)})`, 'Riskli ama yıkıcı değil.', 'risky'),
        C(`🪙 Küçük bir pay al (${fmtTL(c.cash / 10)})`, 'Kaybetsen de olur.', 'neutral'),
        C('🙅 Esnaf işini bilir, uzak dur', '', 'good'),
      ],
    }),
    resolve: (s, c, i) => {
      if (i === 3) return ['Teşekkür edip kapıya kadar geçirdin.', 'neutral'];
      let amount = i === 1 ? c.cash / 2 : i === 2 ? c.cash / 10 : c.cash;
      if (i === 0) {
        const o = loanOffers(s).find((x) => x.available && x.kind !== 'tefeci');
        if (o) {
          takeLoan(s, o, o.max, o.terms[o.terms.length - 1]);
          amount += o.max;
        }
      }
      amount = Math.min(amount, Math.max(0, s.cash));
      s.cash -= amount;
      s.month.investment += amount;
      s.scheduled.push({ day: s.day + randInt(60, 150), defId: 'mega_sonuc', ctx: { amount, win: c.win, allIn: i === 0, what: c.what } });
      return [`${fmtTL(amount)} yatırıldı. Şimdi bekleyeceksin… Gece uykuların kaçacak.`, 'neutral'];
    },
  },
  {
    id: 'mega_sonuc',
    scope: 'global',
    prepare: (s, sh, ctx) => {
      const r = Math.random();
      const outcome = r < 0.3 ? 'kazanc' : r < 0.62 ? 'zarar' : 'batti';
      return { ...ctx, outcome };
    },
    build: (s, c) => ({
      title: c.outcome === 'kazanc' ? 'Yatırım tuttu!' : c.outcome === 'zarar' ? 'Yatırım çuvalladı' : 'Her şey buhar oldu',
      icon: c.outcome === 'kazanc' ? '🚀' : c.outcome === 'zarar' ? '📉' : '🕳️',
      text:
        c.outcome === 'kazanc'
          ? `İnanılmaz ama ${c.what} gerçekten değerlendi! Yatırdığın ${fmtTL(c.amount)} katlandı.`
          : c.outcome === 'zarar'
            ? `${c.what} beklendiği gibi gitmedi. Paranın yarısından fazlası gitti.`
            : `${c.what} bir aldatmacaymış ya da tamamen çöktü. ${fmtTL(c.amount)} tamamen buhar oldu.`,
      choices: [C('…')],
    }),
    resolve: (s, c) => {
      if (c.outcome === 'kazanc') {
        const gain = c.amount * c.win;
        s.cash += gain;
        s.month.income += gain;
        s.flags.megaWin = true;
        return [`${fmtTL(gain)} hesabına geçti. Mahallede “şanslı” lakabın çıktı.`, 'good'];
      }
      if (c.outcome === 'zarar') {
        const back = c.amount * 0.35;
        s.cash += back;
        stress(s, 15);
        return [`Elde kalan ${fmtTL(back)}. Ders pahalıya patladı.`, 'bad'];
      }
      stress(s, 30);
      if (c.allIn) {
        s.flags.megaLost = c.amount;
        finishGame(s, 'kumar');
        return ['Her şeyi tek sepete koymuştun…', 'bad'];
      }
      return [`Kaybın büyük ama ${pl(s, 'dükkanların', 'dükkanın')} hâlâ açık. Toparlanmak sana kalmış.`, 'bad'];
    },
  },
  {
    id: 'patron_hasta',
    scope: 'global',
    cooldown: 120,
    chance: (s, sh, d) => (s.owner.shopId && s.owner.awayUntil <= s.day ? 0.0016 * (d.month <= 1 || d.month === 11 ? 1.8 : 1) * (s.econ.pandemicStage === 1 ? 3 : 1) * (1 + s.owner.stress / 100) : 0),
    prepare: (s) => {
      const shop = s.shops.find((x) => x.id === s.owner.shopId);
      if (!shop) return null;
      return { shopId: shop.id, ill: pick(['Ağır bir grip', 'Bel tutulması', 'Mide zehirlenmesi', 'Yüksek ateş']), days: randInt(3, 7), rel: pick(['Eşin', 'Kardeşin', 'Kuzenin', 'Yeğenin']) };
    },
    build: (s, c) => {
      const shop = s.shops.find((x) => x.id === c.shopId)!;
      return {
        title: 'Sen de insansın: hastalandın',
        icon: '🤧',
        text: `${c.ill} seni yatağa düşürdü. Doktor ${c.days} gün istirahat dedi. ${ek(shop.name, 'i')} ne yapacaksın?`,
        choices: [
          C(`👪 ${c.rel} dükkana baksın`, 'Akraba işi: iyi de gidebilir, kötü de.', 'risky'),
          C(shop.staff.length ? '🔑 Çalışanlara emanet et' : '🔒 Dükkanı kapat, dinlen', shop.staff.length ? 'Sen yokken kasa açığı riski.' : 'Birkaç gün ciro yok.', 'neutral'),
          C('💊 Hasta hasta git', 'Stres artar, hastalık uzayabilir.', 'bad'),
        ],
      };
    },
    resolve: (s, c, i) => {
      const shop = s.shops.find((x) => x.id === c.shopId);
      if (!shop) return ['…'];
      if (i === 2) {
        stress(s, 10);
        if (chance(0.35)) {
          s.owner.awayUntil = s.day + c.days + 5;
          s.owner.awayReason = 'hasta';
          return ['Zorladın ve hastalık ağırlaştı; bu sefer bir hafta yataktan çıkamayacaksın.', 'bad'];
        }
        return ['Burnun akarak tezgahtaydın; müşteriler “geçmiş olsun” dedi.', 'neutral'];
      }
      s.owner.awayUntil = s.day + c.days;
      s.owner.awayReason = 'hasta';
      if (i === 1) {
        if (!shop.staff.length) {
          shop.closedUntil = Math.max(shop.closedUntil, s.day + c.days);
          shop.closedReason = 'Hastalık izni';
          return ['Kepenge “Hastalık nedeniyle kapalıyız” yazısı asıldı.', 'neutral'];
        }
        return ['Çalışanlar dükkanı idare edecek. Umarım kasa tutar…', 'neutral'];
      }
      const honesty = randInt(20, 100);
      const tmp = makeStaff(s, 'personel', shop.cityId, 2.5, { name: `${c.rel} (geçici)`, trait: 'Akraba', wage: 0, honesty, morale: 80, insured: true });
      shop.staff.push(tmp);
      s.scheduled.push({ day: s.day + c.days, defId: 'akraba_ayril', shopId: shop.id, ctx: { staffId: tmp.id, rel: c.rel, honesty } });
      return [`${c.rel} önlüğü taktı, kasanın başına geçti. Telefonla talimat veriyorsun.`, 'neutral'];
    },
  },
  {
    id: 'akraba_ayril',
    scope: 'shop',
    build: (s, c) => {
      const good = c.honesty >= 60;
      return {
        title: `${c.rel} dükkanı teslim etti`,
        icon: good ? '🤗' : '😬',
        text: good
          ? `İyileştin ve dükkana döndün. ${c.rel} her şeyi tıkır tıkır yürütmüş, müşterilerle de çok iyi anlaşmış. Hatta bir iki fikir de vermiş.`
          : `İyileştin ve dükkana döndün. Kasa tutmuyor, birkaç müşteri ${c.rel.toLowerCase()} ile tartıştığını anlatıyor. Bir de “ben de bu işten anlarım” edasıyla fiyatları kafasına göre değiştirmiş.`,
        choices: good
          ? [C(`🎁 Teşekkür hediyesi al (${fmtTL(P(s, 3000))})`, '', 'good'), C('Çok sağ ol de'), C(`🤝 Maaşla dükkanda kalmasını teklif et (${fmtTL(s.econ.minWage)}/ay)`, 'İşi biliyor, güvenilir. Ama aile ile iş bir arada.', 'neutral')]
          : [C('😤 Hesap sor', 'Ailede tatsızlık çıkar.', 'risky'), C('🤐 Sineye çek', 'Aile huzuru önemli.', 'neutral'), C('🧾 Kasayı birlikte say, defteri göster', 'Kavga etmeden, rakamlarla konuş.', 'neutral')],
      };
    },
    resolve: (s, c, i, sh) => {
      if (i === 2 && c.honesty >= 60) {
        const st = sh?.staff.find((x) => x.id === c.staffId);
        if (st) {
          st.name = c.rel;
          st.wage = s.econ.minWage;
          st.morale = 88;
          st.hiredDay = s.day;
        }
        stress(s, -3);
        if (sh) rep(sh, 1);
        return [`${c.rel} gülümsedi: "Ben de alıştım buraya." Artık ekibin bir parçası; müşteriler de çok seviyor.`, 'good'];
      }
      if (i === 2) {
        if (sh) {
          sh.staff = sh.staff.filter((x) => x.id !== c.staffId);
          for (const p of Object.values(sh.products)) p.priceMult = 1;
          rep(sh, -2);
        }
        const loss = P(s, randInt(3, 12) * 1000);
        if (chance(0.5)) {
          s.month.theft += loss / 2;
          return [`Defteri birlikte açtınız. ${c.rel} hesap hatalarını görünce mahcup oldu, açığın yarısını kendi cebinden kapattı. Kırgınlık kalmadı.`, 'neutral'];
        }
        s.month.theft += loss;
        stress(s, 3);
        return [`${c.rel} rakamlara bakmadı bile: "Bana mı güvenmiyorsun?" ${fmtTL(loss)} açık sende kaldı, araya da bir soğukluk girdi.`, 'bad'];
      }
      if (sh) sh.staff = sh.staff.filter((x) => x.id !== c.staffId);
      if (c.honesty >= 60) {
        if (i === 0) spend(s, P(s, 3000), 'other');
        if (sh) rep(sh, 2);
        stress(s, -3);
        return ['Aile bağı güçlendi. Gerektiğinde yine yardıma gelir.', 'good'];
      }
      const loss = P(s, randInt(3, 12) * 1000);
      s.month.theft += loss;
      if (sh) {
        rep(sh, -3);
        for (const p of Object.values(sh.products)) p.priceMult = 1;
      }
      if (i === 0) {
        stress(s, 6);
        return [`${fmtTL(loss)} eksik çıktı. Konuştunuz, kırgınlık kaldı. Fiyatları eski haline getirdin.`, 'bad'];
      }
      return [`${fmtTL(loss)} eksiği kendi cebinden tamamladın. Fiyatları da düzelttin.`, 'neutral'];
    },
  },
];

void getLine;
void SUPPLIER_MAP;
void randRange;
