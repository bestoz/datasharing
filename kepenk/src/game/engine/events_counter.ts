// Tezgah başı müşteri etkileşimleri: işin başında sık, büyüdükçe seyrek
import { getNb } from '../data/cities';
import { getLine, isServiceLine } from '../data/lines';
import { lt } from './lineText';
import type { EventChoiceView, GameState, Shop } from '../types';
import { categoryAvailable, needsDept, ownerPresent, rivalsOf, segments, SEGMENT_NAMES, type Segment } from './demand';
import type { EventDef } from './events';
import { chance, clamp, fmtTL, P, pick, randInt, spend, earn, uid, hitap, ek } from './util';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));
const stress = (s: GameState, d: number) => (s.owner.stress = clamp(s.owner.stress + d, 0, 100));

/** Patron tezgahtayken ve işletme küçükken yüksek; büyüdükçe azalır */
export function counterFactor(s: GameState, sh?: Shop) {
  if (!sh || !ownerPresent(s, sh) || sh.closedUntil > s.day) return 0;
  const years = s.day / 365;
  return Math.max(0, 1.6 - 0.4 * s.shops.length - years * 0.22 - sh.tier * 0.25) * 0.35;
}
const cc = (base: number) => (s: GameState, sh?: Shop) => base * counterFactor(s, sh);
const KID_SHOPS = new Set(['bakkal', 'manav', 'firin', 'kuruyemis', 'kirtasiye', 'waffle', 'baklava', 'cigkofte', 'doner', 'pide', 'petshop', 'cicekci', 'telefon']);
const W = () => pick(['Teyze', 'Amca', 'Genç bir kız', 'Takım elbiseli bir adam', 'Bir anne', 'Emekli bir öğretmen', 'Üniversiteli bir çocuk']);

export const COUNTER_EVENTS: EventDef[] = [
  {
    id: 't_pazarlik',
    scope: 'shop',
    cooldown: 12,
    // emlakta her gün gelen müşteri olmaz: komisyon itirazı t_ucuz_karsi'de
    chance: (s, sh) => (sh && sh.lineId !== 'emlak' ? 0.012 * counterFactor(s, sh) : 0),
    prepare: () => ({ who: pick(['Teyze', 'Amca', 'Bir ev hanımı']) }),
    build: (s, c, sh) => ({
      title: 'Tezgahta pazarlık',
      icon: '🧓',
      text: `${c.who} ${lt(sh!.lineId).haggle}: "Evladım bu ne fiyat böyle? ${lt(sh!.lineId).svc || lt(sh!.lineId).food ? 'Geçen ay daha ucuzdu!' : 'Pazarda yarısı!'} Biraz in de ${lt(sh!.lineId).svc ? 'yaptırayım' : 'alayım'}, her gün geliyorum buraya."`,
      choices: [C('🤝 “Senin hatırın var” de, %10 indir', 'Müdavim kazanırsın.', 'good'), C('🍵 Fiyat aynı ama çay ikram et', 'Gönül alırsın.', 'neutral'), C(lt(sh!.lineId).svc ? '🙅 “Fiyatlar listede yazıyor”' : lt(sh!.lineId).food ? '🙅 “Fiyatlar menüde yazıyor”' : '🙅 “Fiyatlar etikette teyze”', getNb(sh!.nbId).pp <= 2 ? 'Bu mahallede pek hoş karşılanmaz.' : 'Net ve kurumsal.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 40), 'other');
        rep(sh!, 1);
        return ['Teyze dualar ederek gitti: “Allah bereket versin, komşulara da söyleyeceğim!”', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 15), 'other');
        if (chance(0.6)) {
          rep(sh!, 1);
          return [`Çayını yudumlarken “neyse, sen iyi çocuksun” deyip ${lt(sh!.lineId).svc ? 'işini yaptırdı' : 'aldı'}.`, 'good'];
        }
        return [`Çayı içti, ${lt(sh!.lineId).leftNo}. Olsun, bir dahakine.`, 'neutral'];
      }
      if (getNb(sh!.nbId).pp <= 2) rep(sh!, -1);
      return ['Söylenerek ödedi.', 'neutral'];
    },
  },
  {
    id: 't_bozuk',
    scope: 'shop',
    cooldown: 20,
    // çocuk harçlığıyla ancak bakkala, fırına, kırtasiyeye… gelir; oto yıkamaya, emlakçıya gelmez
    chance: (s, sh) => (sh && KID_SHOPS.has(sh.lineId) ? 0.008 * counterFactor(s, sh) : 0),
    build: () => ({
      title: 'Eksik bozuk para',
      icon: '🪙',
      text: 'Yedi yaşlarında bir çocuk avucundaki bozukları tezgaha döktü. Saydın: 5 lira eksik. Gözleri dolmak üzere.',
      choices: [C('😊 “Tamam olsun, koş bakalım”', 'Küçük jest, büyük gönül.', 'good'), C('📏 “Eksik var yavrum, git annenden al”', '', 'neutral'), C('📒 “Deftere yazıyorum, yarın getir” de', 'Ciddi bir “ilk veresiye”.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, 1);
        sh!.neighbors.forEach((n) => (n.relation = clamp(n.relation + 1, 0, 100)));
        return ['Çocuk ciddiyetle başını salladı. Ertesi sabah annesiyle geldi, beş lirayı gururla tezgaha koydu. Annesi çok güldü.', 'good'];
      }
      if (i === 0) {
        rep(sh!, 1);
        sh!.neighbors.forEach((n) => (n.relation = clamp(n.relation + 1, 0, 100)));
        return ['Çocuk sevinçle koştu. Akşam annesi gelip teşekkür etti.', 'good'];
      }
      return ['Çocuk boynu bükük gitti, beş dakika sonra eksikle döndü.', 'neutral'];
    },
  },
  {
    id: 't_olmayan',
    scope: 'shop',
    cooldown: 25,
    chance: (s, sh) => {
      if (!sh) return 0;
      const missing = getLine(sh.lineId).categories.filter((c) => needsDept(c) && !categoryAvailable(s, sh, c) && (c.minTier ?? 0) <= sh.tier + 1);
      return missing.length ? 0.01 * counterFactor(s, sh) : 0;
    },
    prepare: (s, sh) => {
      const missing = getLine(sh!.lineId).categories.filter((c) => needsDept(c) && !categoryAvailable(s, sh!, c) && (c.minTier ?? 0) <= sh!.tier + 1);
      const c = pick(missing);
      return { cat: c.name, minTier: c.minTier ?? 0, who: W(), service: !!c.service };
    },
    build: (s, c, sh) => ({
      title: '“Sizde … var mı?”',
      icon: '🔎',
      text: `${c.service ? `${c.who} sordu: "${c.cat} yapıyor musunuz? Hep başka yere gitmek zorunda kalıyorum."` : `${c.who} ${lt(sh!.lineId).look}: "${c.cat} yok mu sizde? Hep başka yere gitmek zorunda kalıyorum."`} ${c.minTier > sh!.tier ? `(Bunun için dükkanın büyümeli: ${getLine(sh!.lineId).tiers[c.minTier].name})` : isServiceLine(sh!.lineId) ? '(Dükkan > Hizmetler bölümünden ekleyebilirsin.)' : '(Dükkan > Ürünler bölümünden bu reyonu açabilirsin.)'}`,
      choices: [C('📝 “Not aldım, yakında getiririz”', 'Müşteriyi kaybetmezsin.', 'good'), C(rivalsOf(s, sh!).length ? '👉 “Karşıda var, oraya bakın”' : '🤷 “Bizde olmaz”', 'Dürüst ama müşteri gider.', 'neutral'), C('📱 Numarasını al, “gelince ilk sana haber veririm” de', 'Müdavim adayı.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        sh!.regulars = clamp((sh!.regulars ?? 0) + 1, 0, 100);
        return [`Numarayı defterin arkasına yazdın: “${c.cat}”. Müşteri "ilk kez bir esnaf beni arayacak" diye güldü.`, 'good'];
      }
      if (i === 0) {
        aw(sh!, 1);
        return [`Not defterine “${c.cat}” yazdın. Talep olduğu belli.`, 'good'];
      }
      return ['Müşteri teşekkür edip çıktı.', 'neutral'];
    },
  },
  {
    id: 't_iade',
    scope: 'shop',
    cooldown: 25,
    chance: (s, sh) => (sh && !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(sh.lineId) ? 0.007 * counterFactor(s, sh) : 0),
    prepare: (s) => ({ amount: P(s, randInt(1, 6) * 100), who: W() }),
    build: (s, c) => ({
      title: 'İade isteği',
      icon: '↩️',
      text: `${c.who} dün aldığı ürünü geri getirdi. Paketi açılmış, yarısı kullanılmış. "Beğenmedim, paramı geri istiyorum." (${fmtTL(c.amount)})`,
      choices: [C('💵 Tamamını iade et', 'Müşteri memnuniyeti önce.', 'good'), C('🔁 Değişim teklif et', 'Orta yol.', 'neutral'), C('🙅 “Açılmış ürün iade olmaz”', 'Haklısın ama yorum yazabilir.', 'risky')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, c.amount, 'other');
        rep(sh!, 2);
        return ['Müşteri şaşırdı: “Bu devirde böyle esnaf mı kaldı!”', 'good'];
      }
      if (i === 1) {
        spend(s, c.amount * 0.4, 'other');
        return ['Başka bir ürünle değiştirdi, memnun ayrıldı.', 'neutral'];
      }
      if (chance(0.35)) {
        sh!.reviews.unshift({ id: uid(s, 'rv'), day: s.day, stars: 1, text: 'İade yapmıyorlar, müşteriye saygı sıfır!', author: 'Kızgın M.', replied: false });
        sh!.rating = clamp(sh!.rating - 0.05, 1, 5);
        return ['Kapıyı çarpıp çıktı ve 1 yıldız yazdı.', 'bad'];
      }
      return ['Söylenerek gitti.', 'neutral'];
    },
  },
  {
    id: 't_sohbet',
    scope: 'shop',
    cooldown: 15,
    chance: cc(0.009),
    prepare: () => ({ who: pick(['Emekli Hasan Amca', 'Kapıcı Rıza Efendi', 'Mahallenin muhtarı', 'Komşu Nermin Teyze']) }),
    build: (s, c) => ({
      title: 'Müdavim sohbeti',
      icon: '☕',
      text: `${c.who} her zamanki gibi uğradı, tabureye oturdu: "Eskiden bu mahalle böyle miydi…" Sohbet uzun sürecek gibi.`,
      choices: [C('🍵 Çay koy, dinle', 'Mahallenin nabzını tutarsın.', 'good'), C('🙏 “Kusura bakma, işim çok”', '', 'neutral'), C('📷 “Eski fotoğrafların var mı?” diye sor', 'Duvara mahallenin hafızası.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, 2);
        aw(sh!, 1);
        sh!.neighbors.forEach((n) => (n.relation = clamp(n.relation + 2, 0, 100)));
        return [`${c.who} ertesi gün bir zarf dolusu siyah beyaz fotoğrafla geldi. Duvara astın; gelen herkes kendi sokağını, gençliğini arıyor.`, 'good'];
      }
      if (i === 0) {
        stress(s, -2);
        rep(sh!, 1);
        const nb = getNb(sh!.nbId);
        const seg = segments(nb);
        const top = (Object.keys(seg) as Segment[]).sort((a, b) => seg[b] - seg[a])[0];
        return [`${c.who}: "Bu mahallenin çoğu ${SEGMENT_NAMES[top].toLowerCase()}, onlara göre ${lt(sh!.lineId).stockFor} evladım." Saatin nasıl geçtiğini anlamadın.`, 'good'];
      }
      return ['Kırılmadı ama yarın yine gelecek.', 'neutral'];
    },
  },
  {
    id: 't_sonra_oderim',
    scope: 'shop',
    cooldown: 20,
    chance: (s, sh) => (sh && sh.lineId !== 'emlak' && getNb(sh.nbId).pp <= 3 ? 0.008 * counterFactor(s, sh) : 0),
    prepare: (s) => ({ amount: P(s, randInt(2, 8) * 100), who: pick(['Üst kattaki Kemal Bey', 'Taksici Yılmaz', 'Mahalleden tanıdık bir yüz']) }),
    build: (s, c, sh) => ({
      title: '“Cüzdanı evde unuttum”',
      icon: '👛',
      text: `${c.who} ${lt(sh!.lineId).did}, kasada cebini yokladı: "Eyvah, cüzdan evde! ${fmtTL(c.amount)} yarın getiririm, olur mu?"`,
      choices: [C('📒 “Olur, deftere yazdım”', 'Güven ilişkisi.', 'good'), C('🙅 “Kusura bakma, kart da olur”', '', 'neutral'), C('🎁 “Bu seferlik benden olsun”', 'Küçük bir ikram, büyük bir gönül.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, c.amount, 'other');
        rep(sh!, 2);
        if (chance(0.5)) {
          aw(sh!, 1);
          return ['Çok mahcup oldu. Ertesi hafta yine geldi; bu sefer iki katını aldı, bir de komşusunu getirdi.', 'good'];
        }
        return ['"Bu iyiliği unutmam" deyip gitti. Mahallede "o dükkan insana insan gibi davranıyor" deniyor.', 'good'];
      }
      if (i === 0) {
        if (chance(0.8)) {
          s.scheduled.push({ day: s.day + randInt(1, 4), defId: 'komsu_odeme', shopId: sh!.id, ctx: { amount: c.amount, name: c.who } });
          rep(sh!, 1);
          return ['Teşekkür edip gitti.', 'good'];
        }
        s.month.theft += c.amount;
        return ['Bir daha uğramadı… Ders oldu.', 'bad'];
      }
      return ['Kartını buldu, ödedi.', 'neutral'];
    },
  },
  {
    id: 't_turist',
    scope: 'shop',
    cooldown: 20,
    // turist hediyelik ya da yemek alır: hizmet işlerine (oto yıkama, terzi…) uğramaz
    chance: (s, sh) => (sh && !isServiceLine(sh.lineId) && (getNb(sh.nbId).tourism ?? 0) > 0 ? 0.012 * counterFactor(s, sh) : 0),
    build: (s, c, sh) => ({
      title: 'Yabancı turist',
      icon: '🧳',
      text: `Elinde haritayla bir turist çift: "Excuse me… Hagia… müze… where?" Bir yandan da ${lt(sh!.lineId).food ? 'menüye göz atıyorlar' : 'vitrindeki ürünlere bakıyorlar'}.`,
      choices: [C('🗺️ Elinle kolunla tarif et, bir şey ikram et', lt(sh!.lineId).food ? 'Belki yemek de yerler.' : 'Belki alışveriş de yaparlar.', 'good'), C(lt(sh!.lineId).food ? '📱 Çeviri uygulamasıyla menüyü anlat' : '📱 Çeviri uygulamasıyla ürünleri anlat', 'Satış şansı.', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        aw(sh!, 2);
        sh!.reviews.unshift({ id: uid(s, 'rv'), day: s.day, stars: 5, text: 'Very friendly shop owner! Typical Turkish hospitality ❤️', author: 'Emma W.', replied: false });
        return ['Mutlu ayrıldılar. Akşam İngilizce 5 yıldızlı yorum düştü!', 'good'];
      }
      const sale = P(s, randInt(5, 20) * 100);
      s.cash += sale;
      s.month.revenue += sale;
      return [lt(sh!.lineId).food ? `Oturup yediler, hesap ${fmtTL(sale)} tuttu.` : `Hediyelik aldılar: ${fmtTL(sale)}.`, 'good'];
    },
  },
  {
    id: 't_tadim',
    scope: 'shop',
    cooldown: 20,
    chance: (s, sh) => (sh && ['manav', 'kuruyemis', 'kasap', 'firin', 'cigkofte', 'lokanta', 'kahve'].includes(sh.lineId) ? 0.008 * counterFactor(s, sh) : 0),
    build: () => ({
      title: '“Bir tadına bakabilir miyim?”',
      icon: '😋',
      text: 'Bir müşteri tezgahtaki ürünü gösteriyor: "Önce bir tadayım, beğenirsem bir kilo alacağım."',
      choices: [C('🥄 Buyur, tat', 'Satış şansı yüksek.', 'good'), C('🙅 “Tadımlık yok”', '', 'neutral'), C('🍽️ Tezgaha bir tadım tabağı koy, herkes tatsın', 'Biraz masraf, çok satış.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, P(s, 300), 'cogs');
        aw(sh!, 1);
        if (chance(0.8)) {
          const sale = P(s, randInt(5, 14) * 100);
          s.cash += sale;
          s.month.revenue += sale;
          rep(sh!, 1);
          return [`Tadım tabağının başında küçük bir kalabalık oluştu; gün sonunda fazladan ${fmtTL(sale)} satış.`, 'good'];
        }
        return ['Tabak boşaldı ama satış pek artmadı. Yine de kapıda bir hareket oldu.', 'neutral'];
      }
      if (i === 0) {
        if (chance(0.7)) {
          const sale = P(s, randInt(3, 10) * 100);
          s.cash += sale;
          s.month.revenue += sale;
          rep(sh!, 1);
          return [`Beğendi, fazlasını aldı: ${fmtTL(sale)}.`, 'good'];
        }
        return ['Tadı, “hmm” dedi ve gitti. Olsun.', 'neutral'];
      }
      return ['Müşteri omuz silkti.', 'neutral'];
    },
  },
  {
    id: 't_kavga',
    scope: 'shop',
    cooldown: 40,
    chance: cc(0.005),
    build: (s, c, sh) => ({
      title: 'Sırada kavga',
      icon: '😤',
      text: 'İki müşteri “sıra bendeydi” diye birbirine girdi. Sesler yükseliyor, diğer müşteriler kapıdan bakıyor.',
      choices: [C('🕊️ Araya gir, ikisine de çay söyle', 'Ortamı yumuşat.', 'good'), C('🚓 Polisi ara', 'Abartı olabilir.', 'neutral'), C('🙈 Karışma', 'Dükkanın imajı zarar görür.', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        stress(s, 2);
        rep(sh!, 2);
        return ['Çaylar gelince iş tatlıya bağlandı. Sonunda birbirlerine sarıldılar.', 'good'];
      }
      if (i === 1) return ['Polis gelince ikisi de sus pus oldu.', 'neutral'];
      rep(sh!, -3);
      return [`${lt(sh!.lineId).fall}, müşteriler kaçıştı.`, 'bad'];
    },
  },
  {
    id: 't_ucuz_karsi',
    scope: 'shop',
    cooldown: 25,
    chance: (s, sh) => (sh && rivalsOf(s, sh).length ? 0.008 * counterFactor(s, sh) : 0),
    prepare: (s, sh) => ({ rival: pick(rivalsOf(s, sh!)).name }),
    build: (s, c, sh) => ({
      title: '“Karşıda daha ucuz!”',
      icon: '🏷️',
      text: sh?.lineId === 'emlak' ? `Bir müşteri itiraz ediyor: "${c.rival} daha az komisyon alıyor. Siz neden bu kadar istiyorsunuz?"` : isServiceLine(sh?.lineId ?? '') ? `Bir müşteri itiraz ediyor: "${c.rival} aynı işi daha ucuza yapıyor. Siz neden pahalısınız?"` : `Bir müşteri telefonundaki fotoğrafı gösteriyor: "${ek(c.rival, 'de')} aynısı daha ucuz. Siz neden pahalısınız?"`,
      choices: [C('🤝 Ona özel aynı fiyatı ver', 'Müşteriyi tutarsın.', 'neutral'), C('💎 Kalite farkını anlat', 'İkna edebilirsen…', 'risky'), C('🤷 “O zaman oradan alın”', '', 'bad')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 0) {
        spend(s, P(s, 60), 'other');
        rep(sh!, 1);
        return ['Müşteri memnun; “aslında buraya gelmek hoşuma gidiyor” dedi.', 'good'];
      }
      if (i === 1) {
        if (chance(0.55)) {
          rep(sh!, 1);
          return ['Ürünleri karşılaştırınca hak verdi, aldı.', 'good'];
        }
        return ['İkna olmadı, rakibe gitti.', 'neutral'];
      }
      rep(sh!, -2);
      return ['Gitti. Arkasından “kibirli esnaf” dediği duyuldu.', 'bad'];
    },
  },
  {
    id: 't_bayram_cocuk',
    scope: 'shop',
    cooldown: 300,
    chance: (s, sh, d) => (d.special.includes('bayram') || d.special.includes('kurban') ? 0.25 * counterFactor(s, sh) : 0),
    build: (s) => ({
      title: 'Bayram çocukları',
      icon: '🍬',
      text: `Bayramlıklarını giymiş mahallenin çocukları el öpmeye geldi: "İyi bayramlar ${hitap(s, 'amca')}!"`,
      choices: [C(`🍬 Şeker ve harçlık dağıt (${'küçük bir masraf'})`, 'Mahalle bunu unutmaz.', 'good'), C('😊 Sadece şeker ver', '', 'neutral'), C('🧺 Kapıya bayram sepeti koy, kendileri alsın', 'Kapında bütün gün bayram şenliği.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        spend(s, P(s, 900), 'other');
        rep(sh!, 2);
        aw(sh!, 2);
        return ['Sepet öğleye kadar üç kez boşaldı; kapının önü bütün gün bayram şenliği gibiydi.', 'good'];
      }
      spend(s, P(s, i === 0 ? 1500 : 300), 'other');
      rep(sh!, i === 0 ? 3 : 1);
      sh!.neighbors.forEach((n) => (n.relation = clamp(n.relation + (i === 0 ? 3 : 1), 0, 100)));
      return ['Çocukların sevinç çığlıkları sokağı doldurdu.', 'good'];
    },
  },
  {
    id: 't_tesekkur',
    scope: 'shop',
    cooldown: 30,
    chance: (s, sh) => (sh && sh.reputation > 60 ? 0.006 * counterFactor(s, sh) : 0),
    build: () => ({
      title: 'Memnun müşteri',
      icon: '🥰',
      text: 'Haftalardır gelen bir müşteri elinde bir tepsi baklavayla geldi: "Geçen ay sıkıştığımda yardım etmiştin, unutmadım."',
      choices: [C('🙏 Teşekkür et, çalışanlarla paylaş'), C('🫖 Tepsiyi komşu esnafla paylaş', 'Çay ocağına tatlı.'), C('🍽️ Müşterilere ikram et', '“Bugün tatlı bizden.”')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 1) {
        stress(s, -3);
        sh!.neighbors.forEach((n) => (n.relation = clamp(n.relation + 3, 0, 100)));
        return ['Tepsi çarşıyı dolaştı; herkes hikâyeyi bir kez de senden dinledi.', 'good'];
      }
      if (i === 2) {
        stress(s, -2);
        rep(sh!, 1);
        aw(sh!, 1);
        return ['Kapıya "Bugün tatlı bizden" yazdın; gelen herkes bir dilim aldı, gülümseyerek çıktı.', 'good'];
      }
      stress(s, -4);
      for (const st of sh!.staff) st.morale = clamp(st.morale + 4, 0, 100);
      return ['Dükkanda tatlı bir gün oldu.', 'good'];
    },
  },
  {
    id: 't_sarj',
    scope: 'shop',
    cooldown: 30,
    chance: cc(0.005),
    build: (s) => ({
      title: 'Küçük bir rica',
      icon: '🔌',
      text: `Telaşlı bir genç: "${hitap(s, 'abi')[0].toUpperCase() + hitap(s, 'abi').slice(1)}, telefonum kapandı, annemi aramam lazım. Biraz şarj edebilir miyim?"`,
      choices: [C('🔌 Tabii, priz orada', '', 'good'), C('🙅 “Burası kafe değil”', '', 'neutral'), C('📞 Kendi telefonunu uzat, “ara annemi” de', 'Şarjdan hızlı.', 'good')],
    }),
    resolve: (s, c, i, sh) => {
      if (i === 2) {
        rep(sh!, 1);
        if (chance(0.4)) {
          sh!.regulars = clamp((sh!.regulars ?? 0) + 1, 0, 100);
          return ['Annesi ertesi gün geldi: "Oğluma telefonunu veren siz misiniz?" O günden beri her hafta uğruyor.', 'good'];
        }
        return ['Genç annesine ulaştı, bin kere teşekkür edip koşarak gitti.', 'good'];
      }
      if (i === 0) {
        rep(sh!, 1);
        if (chance(0.3)) {
          aw(sh!, 2);
          return ['Şarj olurken bir şeyler de aldı, sonra arkadaşlarını da getirdi.', 'good'];
        }
        return ['Teşekkür edip gitti.', 'good'];
      }
      return ['Genç başka yere gitti.', 'neutral'];
    },
  },
];

void earn;
