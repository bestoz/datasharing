// Zincirleme olaylar: bugün verilen karar haftalar sonra geri döner.
// Başlangıç olayının sonucundaki `then` devam olayını zamanlar; devamda aynı isimler (aynı eleman, aynı tedarikçi) gelir.
// Sonuçlar olasılıklı: aynı karar bir oyunda iyi, başka oyunda kötü biter.
import { W, type LEv } from './kit';

const ALL = ['bakkal', 'manav', 'cigkofte', 'kahve', 'kuafor', 'firin', 'doner', 'kasap', 'kuruyemis', 'telefon', 'cicekci', 'lokanta', 'waffle', 'balikci', 'kirtasiye', 'baklava', 'pide', 'oto', 'butik', 'petshop', 'nalbur', 'kuru', 'ayakkabi', 'emlak'];
const GOODS = ALL.filter((l) => !['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'].includes(l));

export const CHAIN_EVENTS: LEv[] = [
  // ================= HER İŞ KOLU =================
  // ---------- avans ----------
  {
    id: 'lv_ch_avans',
    lines: ALL,
    title: '{eleman} avans istiyor',
    icon: '💸',
    when: W.eleman,
    text: ['{eleman} çekinerek yanına geldi: "Ev sahibi kirayı artırdı, iki aydır yetiştiremiyorum. Maaşımdan kesilmek üzere avans verebilir misin?"', '{eleman} gözleri dolu: "Annem hastanede, ilaç parası lazım. Avans alabilir miyim, her ay maaşımdan kesersin."'],
    ch: [
      {
        l: 'Avansı ver',
        cost: 9000,
        tone: 'good',
        out: [
          { p: 0.75, t: '{eleman} elini sıktı: "Bunu unutmam {hitap}." Ekipte hava ısındı.', morale: 8, then: 'lv_ch_avans_odedi', in: [30, 60] },
          { p: 0.25, t: '{eleman} elini sıktı: "Bunu unutmam {hitap}." Ekipte hava ısındı.', morale: 8, then: 'lv_ch_avans_kacti', in: [20, 45] },
        ],
      },
      { l: 'Esnaf kredisine yönlendir', h: 'Para vermeden yol göster', out: { t: '{eleman} bankadan küçük bir kredi buldu. Teşekkür etti ama biraz kırgın.', morale: -2 } },
      {
        l: 'Avans veremem',
        out: [
          { t: '{eleman} başını eğdi, "Anladım" dedi. Bütün gün sessizdi.', morale: -6 },
          { p: 0.4, t: '{eleman} başını eğdi, "Anladım" dedi. Ertesi gün telefonla bir yerlerle konuştuğunu duydun.', morale: -8, then: 'lv_ch_avans_gidiyor', in: [8, 18] },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_avans_odedi',
    chain: true,
    lines: ALL,
    title: 'Avans geri geldi',
    icon: '✉️',
    text: ['{eleman} bir zarf uzattı: "Avansın tamamı burada {hitap}. O zor günde yanımda olduğun için sağ ol."', '{eleman} maaş gününde zarfı geri itti: "Bu ay kesme, kalanı topluca getirdim. Annem de dua ediyor sana."'],
    ch: [
      { l: 'Zarfı al, teşekkür et', tone: 'good', out: { t: '{onceki} kasaya döndü. {eleman} o günden beri dükkana daha bir sahip çıkıyor.', cash: 9000, morale: 6, rep: 1 } },
      { l: 'Yarısını bayram harçlığı say', h: 'Gönlü olur', out: { t: 'Kasaya yarısı döndü: {g}. {eleman} bunu kimseye unutturmadı, ekip çok memnun.', cash: 4500, morale: 14 } },
    ],
  },
  {
    id: 'lv_ch_avans_kacti',
    chain: true,
    lines: ALL,
    title: '{eleman} ortada yok',
    icon: '📵',
    text: '{eleman} üç gündür işe gelmiyor, telefonu kapalı. Avansın hesabı daha kapanmamıştı.',
    ch: [
      {
        l: 'Evine git',
        out: [
          { t: 'Annesi kapıyı açtı, utanarak borcun bir kısmını verdi: {g}. {eleman} bir daha dönmedi.', cash: 3000, leave: true, stress: 3 },
          { t: 'Ev boşalmış; komşular memlekete döndüğünü söyledi. Avans gitti, {eleman} da.', leave: true, stress: 5, tone: 'bad' },
        ],
      },
      { l: 'Boş ver, helal olsun', out: { t: 'Hakkını helal ettin. Ekip bunu duydu; kimse senin hakkında kötü söz söylemiyor. {eleman} artık yok.', leave: true, morale: 4, rep: 1 } },
    ],
  },
  {
    id: 'lv_ch_avans_gidiyor',
    chain: true,
    lines: ALL,
    title: '{eleman} ayrılmak istiyor',
    icon: '🚪',
    text: '{eleman} önlüğünü katladı: "Başka yerde iş buldum {hitap}, orada avans da veriyorlar. Kusura bakma."',
    ch: [
      { l: 'Bir maaş ikramiye ver, kalsın', cost: 6000, tone: 'good', out: { t: '{eleman} kaldı: "Sağ ol {hitap}, bir daha aklımdan geçmez."', morale: 10 } },
      { l: 'Yolun açık olsun', out: { t: '{eleman} gitti. Yerine birini bulmak gerekecek.', leave: true, morale: -4 } },
    ],
  },

  // ---------- kefillik ----------
  {
    id: 'lv_ch_kefil',
    lines: ALL,
    title: 'Kefillik ricası',
    icon: '🤝',
    text: ['Yan dükkandan {adM} geldi: "Bankadan kredi çekiyorum, dükkanı genişleteceğim. Kefil olur musun? Sen olmazsan vermiyorlar."', 'Eski komşun {adM}: "Kızımın düğünü var, kredi lazım. Kefilim olur musun, bir taksidi bile aksatmam."'],
    ch: [
      {
        l: 'Kefil ol',
        tone: 'good',
        out: [
          { p: 0.7, t: '{adM} sarıldı: "Bu iyiliği unutmam." Esnaf arasında adın güvenilir diye geçti.', nbr: 8, then: 'lv_ch_kefil_iyi', in: [60, 120] },
          { p: 0.3, t: '{adM} sarıldı: "Bu iyiliği unutmam." Esnaf arasında adın güvenilir diye geçti.', nbr: 8, then: 'lv_ch_kefil_kotu', in: [45, 100] },
        ],
      },
      { l: 'Kibarca reddet', out: { t: '{adM} bozuldu ama anladı: "Haklısın, devir kötü."', nbr: -3 } },
    ],
  },
  {
    id: 'lv_ch_kefil_iyi',
    chain: true,
    lines: ALL,
    title: '{adM} krediyi kapattı',
    icon: '🍮',
    text: '{adM} elinde bir tepsi tatlıyla geldi: "Krediyi kapattım. Sen kefil olmasan bu iş olmazdı."',
    ch: [{ l: 'Afiyetle ye, hayırlı olsun', tone: 'good', out: { t: '{adM} tanıdığı herkesi sana yönlendirmeye başladı.', nbr: 6, aw: 3, boost: 0.04, days: 30 } }],
  },
  {
    id: 'lv_ch_kefil_kotu',
    chain: true,
    lines: ALL,
    title: 'Bankadan yazı',
    icon: '🏦',
    harsh: true,
    text: 'Bankadan yazı geldi: {adM} üç taksiti ödememiş, kefil olarak borç senden tahsil edilecek.',
    ch: [
      {
        l: 'Öde, {adM} ile konuş',
        out: [
          { p: 0.6, t: 'Taksitleri sen ödedin: {g}. {adM} yerin dibine girdi, parça parça geri ödemeye söz verdi.', cash: -6000, nbr: 2, tone: 'bad', then: 'lv_ch_kefil_geri', in: [40, 80] },
          { p: 0.4, t: 'Taksitleri sen ödedin: {g}. {adM} birkaç gün sonra ortadan kayboldu.', cash: -6000, nbr: -6, stress: 6, tone: 'bad' },
        ],
      },
      {
        l: 'Avukata danış',
        cost: 2500,
        out: [
          { t: 'Avukat yapılandırma ayarladı, yük {adM} üzerinde kaldı.', nbr: -8 },
          { t: 'Kefillikten kurtuluş yok dendi, taksitleri ödedin: {g}.', cash: -5000, stress: 5, tone: 'bad' },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_kefil_geri',
    chain: true,
    lines: ALL,
    title: '{adM} sözünü tuttu',
    icon: '🤲',
    text: '{adM} kapıda: "Senin ödediğin taksitlerin hepsi burada. Geç oldu ama kul hakkı yemem."',
    ch: [{ l: 'Teşekkür et', tone: 'good', out: { t: '{g} kasaya döndü. Mahallede ikiniz de "sözünün eri" diye anılıyorsunuz.', cash: 6000, nbr: 6, rep: 1 } }],
  },

  // ---------- fenomen ----------
  {
    id: 'lv_ch_fenomen',
    lines: ALL,
    title: 'Fenomen kapıda',
    icon: '🤳',
    text: ['{ad} adında, şehirde epey takip edilen bir fenomen: "Bana ücretsiz hizmet verirsen videomda seni öne çıkarırım."', '{ad} telefonunu uzattı: "Takipçilerim sizi çok soruyor. Bedava denersem güzel bir video çekerim."'],
    ch: [
      {
        l: 'Kabul et, ağırla',
        cost: 1500,
        out: [
          { p: 0.5, t: '{ad} çekimi yaptı: "Haftaya yayında!"', then: 'lv_ch_fenomen_viral', in: [5, 12] },
          { p: 0.3, t: '{ad} çekimi yaptı: "Haftaya yayında!"', then: 'lv_ch_fenomen_sessiz', in: [10, 18] },
          { p: 0.2, t: '{ad} çekimi yaptı: "Haftaya yayında!"', then: 'lv_ch_fenomen_kotu', in: [5, 12] },
        ],
      },
      { l: 'Bedava yok', out: { t: '{ad} omuz silkip gitti.' } },
    ],
  },
  {
    id: 'lv_ch_fenomen_viral',
    chain: true,
    lines: ALL,
    title: 'Video yayında!',
    icon: '📈',
    text: '{ad} videoyu paylaştı; yorumlar dükkanının adıyla doldu. Kapıda telefonunu uzatıp "Videodaki yer burası mı?" diyenler var.',
    ch: [
      { l: 'Gelen herkese güler yüz', tone: 'good', out: { t: 'İki hafta boyunca kapın hiç boş kalmadı.', aw: 8, boost: 0.15, days: 14, stress: 3 } },
      { l: 'Videoya özel indirim yap', cost: 1000, out: { t: 'İndirim kodu yayıldı; yeni gelenlerin bir kısmı müdavim oldu.', aw: 6, reg: 3, boost: 0.12, days: 21 } },
    ],
  },
  {
    id: 'lv_ch_fenomen_sessiz',
    chain: true,
    lines: ALL,
    title: 'Video nerede?',
    icon: '🙄',
    text: '{ad:den} ses yok. Video hiç yayınlanmadı; mesajlarına da cevap vermiyor.',
    ch: [
      { l: 'Bir daha bedava yok', out: { t: 'Ders oldu. Kendi kendine güldün.', stress: 2 } },
      {
        l: 'Kendi videonu çek',
        cost: 800,
        out: [
          { t: 'Kendi çektiğin samimi video beklenmedik ilgi gördü.', aw: 4, boost: 0.05, days: 14, tone: 'good' },
          { t: 'Video pek izlenmedi ama denemiş oldun.', aw: 1 },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_fenomen_kotu',
    chain: true,
    lines: ALL,
    title: 'Video ters tepti',
    icon: '😬',
    text: '{ad} videoda "fiyat/performans: idare eder" deyip kaşını kaldırdı. Yorumlarda alay var.',
    ch: [
      {
        l: 'Yorumlara kibarca cevap yaz',
        out: [
          { p: 0.6, t: 'Kibar cevabın beğeni topladı; tartışma sana yaradı.', rep: 1, aw: 3, tone: 'good' },
          { p: 0.4, t: 'Tartışma uzadı, birkaç kötü yorum daha geldi.', rep: -2, tone: 'bad' },
        ],
      },
      { l: 'Sessiz kal', out: { t: 'Birkaç gün konuşuldu, sonra unutuldu.', rep: -1 } },
    ],
  },

  // ---------- zabıta ----------
  {
    id: 'lv_ch_zabita',
    lines: ALL,
    title: 'Zabıta uyarısı',
    icon: '👮',
    text: ['Zabıta ekibi uğradı: "Kaldırıma koyduğunuz tabela ve sandalyeler işgal sayılır. Bir hafta içinde kaldırın."', 'Zabıta memuru defterini açtı: "Kaldırım yaya yoludur. Önünüzdekileri kaldırmazsanız tutanak tutarız."'],
    ch: [
      { l: 'Hemen kaldır', out: { t: 'Kaldırım boşaldı; yoldan geçen dükkanını biraz daha geç fark ediyor.', aw: -1 } },
      {
        l: 'Kaldırma, unuturlar',
        tone: 'risky',
        out: [
          { t: 'Zabıta gitti. Bakalım geri gelecekler mi.', then: 'lv_ch_zabita_ceza', in: [7, 20] },
          { t: 'Zabıta gitti. Bakalım geri gelecekler mi.', then: 'lv_ch_zabita_unuttu', in: [10, 25] },
        ],
      },
      { l: 'Belediyeden işgaliye izni al', cost: 2500, tone: 'good', out: { t: 'İzin çıktı, tabela yerinde kaldı. Kâğıdı camına astın.', aw: 1 } },
    ],
  },
  {
    id: 'lv_ch_zabita_ceza',
    chain: true,
    lines: ALL,
    title: 'Zabıta geri döndü',
    icon: '📝',
    text: 'Zabıta ekibi bu sefer tutanakla geldi: "Uyardık, kaldırmadınız." İşgaliye cezası kesiliyor.',
    ch: [
      { l: 'Cezayı öde, kaldır', out: { t: 'Ceza: {g}. Tabela içeri alındı.', cash: -3500, tone: 'bad' } },
      {
        l: 'İtiraz et',
        cost: 600,
        out: [
          { p: 0.3, t: 'İtirazın kabul edildi, ceza yarıya indi: {g}.', cash: -1700 },
          { p: 0.7, t: 'İtiraz reddedildi, ceza da kesinleşti: {g}.', cash: -3500, stress: 3, tone: 'bad' },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_zabita_unuttu',
    chain: true,
    lines: ALL,
    title: 'Zabıta bir daha gelmedi',
    icon: '😌',
    text: 'Zabıta bir daha uğramadı. Karşıdaki esnaf güldü: "Seçim yaklaşıyor, kimse esnafı kızdırmak istemez."',
    ch: [
      { l: 'Yine de biraz içeri çek', tone: 'good', out: { t: 'Kaldırımda yer açıldı; komşular inceliğini sevdi.', nbr: 3 } },
      { l: 'Olduğu gibi bırak', out: { t: 'Tabela yerinde; yoldan geçenler seni görmeye devam ediyor.', aw: 1 } },
    ],
  },

  // ---------- çırak ----------
  {
    id: 'lv_ch_cirak',
    lines: ALL,
    title: 'Çırak olmak isteyen genç',
    icon: '🧑‍🔧',
    text: ['Muhtarın yeğeni {adM}, on yedi yaşında: "Okulda olmadı, zanaat öğrenmek istiyorum. Yanında çalışabilir miyim?"', 'Mahallenin delikanlılarından {adM} kapıda: "Ustam, iş öğrenmek istiyorum. Harçlığım yeter, yeter ki öğreteyim deyin."'],
    ch: [
      {
        l: 'Yanına al, öğret',
        cost: 2000,
        tone: 'good',
        out: [
          { p: 0.6, t: '{adM} ertesi sabah herkesten önce kapıdaydı.', morale: 2, nbr: 2, then: 'lv_ch_cirak_usta', in: [70, 120] },
          { p: 0.4, t: '{adM} ertesi sabah herkesten önce kapıdaydı.', morale: 2, nbr: 2, then: 'lv_ch_cirak_rakip', in: [50, 100] },
        ],
      },
      { l: 'Meslek lisesine yönlendir', out: { t: '{adM} biraz bozuldu ama muhtar "iyi akıl verdin" dedi.', nbr: 3 } },
    ],
  },
  {
    id: 'lv_ch_cirak_usta',
    chain: true,
    lines: ALL,
    title: '{adM} işi kaptı',
    icon: '🌱',
    text: 'Aylar geçti. {adM} artık müşteriyi kendi karşılıyor, işin inceliğini öğrenmiş. Gelenler "bu genç kim, ne becerikli" diyor.',
    ch: [
      { l: 'Ona bir sorumluluk ver', tone: 'good', out: { t: '{adM} sorumluluğu sevdi; dükkanın havası değişti.', rep: 2, reg: 2, morale: 6 } },
      { l: 'Ustalık belgesi için kursa gönder', cost: 2500, out: { t: '{adM} belgesini aldı; mahallede "falanca dükkanın yetiştirdiği" diye anılıyor.', rep: 3, aw: 2 } },
    ],
  },
  {
    id: 'lv_ch_cirak_rakip',
    chain: true,
    lines: ALL,
    title: '{adM} karşıya geçti',
    icon: '😞',
    text: '{adM} bir sabah gelmedi. Öğleden sonra onu {rakip} önünde önlük giymiş gördün.',
    ch: [
      {
        l: 'Gidip konuş',
        out: [
          { t: '{adM} utandı: "Daha çok para verdiler {hitap}." Dönmedi ama selamı kesmedi.', nbr: 1 },
          { t: 'Konuşma tatsız bitti; mahallede dedikodu oldu.', rep: -1, stress: 3, tone: 'bad' },
        ],
      },
      { l: 'Hayırlı olsun de', tone: 'good', out: { t: 'Büyüklük gösterdin. Esnaf bunu konuştu.', rep: 1, nbr: 2 } },
    ],
  },

  // ---------- yeni tedarikçi (mal satan dükkanlar) ----------
  {
    id: 'lv_ch_tedarikci',
    lines: GOODS,
    title: 'Yeni toptancı',
    icon: '🚚',
    text: ['{tam} adında bir toptancı: "Piyasanın yüzde on beş altına veririm ama peşin. {urun} haftaya kapında."', 'Kartvizitinde "{soyad} Toptan" yazan biri: "İlk siparişe özel fiyat; parayı peşin alırım, malı hafta içi getiririm."'],
    ch: [
      {
        l: 'Peşin öde, dene',
        cost: 5000,
        tone: 'risky',
        out: [
          { p: 0.65, t: 'Parayı saydın, toptancı fişini kesti.', then: 'lv_ch_tedarikci_iyi', in: [6, 12] },
          { p: 0.35, t: 'Parayı saydın, toptancı fişini kesti.', then: 'lv_ch_tedarikci_kacti', in: [6, 12] },
        ],
      },
      { l: 'Malı görmeden para yok', out: { t: 'Toptancı "peşin olmazsa olmaz" deyip gitti.' } },
    ],
  },
  {
    id: 'lv_ch_tedarikci_iyi',
    chain: true,
    lines: GOODS,
    title: 'Toptancı sözünü tuttu',
    icon: '📦',
    text: 'Kamyonet sabah erkenden geldi. {urun} eksiksiz, faturası kesilmiş. Toptancı: "Bundan sonra da çalışalım mı?"',
    ch: [
      { l: 'Çalışalım', tone: 'good', out: { t: 'Ucuz mal kâra yansıdı: {g} ek kazanç. Toptancıyla anlaştın.', cash: 7000, then: 'lv_ch_tedarikci_zam', in: [60, 120] } },
      { l: 'Bir kerelik yeter', out: { t: '{g} ek kazanç sağladın; eski tedarikçinle devam.', cash: 7000 } },
    ],
  },
  {
    id: 'lv_ch_tedarikci_zam',
    chain: true,
    lines: GOODS,
    title: 'Toptancıdan zam',
    icon: '📈',
    text: 'Aylardır sorunsuz çalıştığın toptancı birden yüzde yirmi zam yaptı: "Herkes yaptı, ben de yaptım."',
    ch: [
      {
        l: 'Pazarlık et',
        out: [
          { t: 'Uzun pazarlıktan sonra zammın yarısında anlaştınız.', stress: 2 },
          { t: 'Anlaşamadınız; eski tedarikçine döndün, o da seni biraz bekletti.', stress: 4, nbr: -1 },
        ],
      },
      { l: 'Eski tedarikçine dön', out: { t: 'Eski tedarikçin "geri döneceğini biliyordum" diye güldü.', nbr: 1 } },
    ],
  },
  {
    id: 'lv_ch_tedarikci_kacti',
    chain: true,
    lines: GOODS,
    title: 'Toptancı ortadan kayboldu',
    icon: '🕳️',
    harsh: true,
    text: 'Söz verilen gün geçti, toptancı telefonu açmıyor. Verdiği adreste boş bir depo var.',
    ch: [
      {
        l: 'Suç duyurusunda bulun',
        cost: 500,
        out: [
          { p: 0.3, t: 'Aylar sonra dolandırıcı yakalandı; paranın bir kısmı döndü: {g}.', cash: 2500 },
          { p: 0.7, t: 'Dosya açıldı ama para dönmedi. Kayıp: {onceki}.', stress: 4, tone: 'bad' },
        ],
      },
      { l: 'Esnafı uyar', tone: 'good', out: { t: 'Esnaf grubunda toptancının adını paylaştın; iki komşun aynı tuzağa düşmekten kurtuldu.', nbr: 6, stress: 3 } },
    ],
  },

  // ================= İŞ KOLUNA ÖZEL =================
  // ---------- bakkal ----------
  {
    id: 'lv_ch_bak_veresiye',
    lines: ['bakkal'],
    title: 'Bir aylık veresiye',
    icon: '📒',
    text: ['Yeni taşınan {tam}: "Maaşım gecikti, ay sonuna kadar yazar mısın? Bir aylık mutfak ihtiyacımız."', '{yasli}: "Oğlumun parası yatana kadar defterime yaz evladım, ay sonu kapatırım."'],
    ch: [
      {
        l: 'Deftere yaz',
        cost: 3000,
        tone: 'good',
        out: [
          { p: 0.7, t: 'Poşetler doldu, deftere yeni bir sayfa açıldı.', then: 'lv_ch_bak_veresiye_odendi', in: [25, 40] },
          { p: 0.3, t: 'Poşetler doldu, deftere yeni bir sayfa açıldı.', then: 'lv_ch_bak_veresiye_kacti', in: [25, 40] },
        ],
      },
      { l: 'Kibarca reddet', out: { t: 'Kırgın bir "peki" duyuldu. Mahallede biraz konuşuldu.', rep: -1 } },
    ],
  },
  {
    id: 'lv_ch_bak_veresiye_odendi',
    chain: true,
    lines: ['bakkal'],
    title: 'Defter kapandı',
    icon: '✅',
    text: 'Maaş yatar yatmaz geldiler, defterdeki hesabı kapattılar: "Zor günümüzde yüzümüzü yere düşürmedin."',
    ch: [{ l: 'Sayfayı kapat', tone: 'good', out: { t: '{g} kasaya döndü. Artık bütün ihtiyaçlarını senden alıyorlar.', cash: 3000, reg: 4, rep: 1 } }],
  },
  {
    id: 'lv_ch_bak_veresiye_kacti',
    chain: true,
    lines: ['bakkal'],
    title: 'Defterdeki isim',
    icon: '📕',
    text: 'Ay sonu kimse gelmedi. Kapılarına gittiğinde ev boştu; nakliye kamyonu iki gün önce gelmiş.',
    ch: [
      { l: 'Defterden sil', out: { t: 'Kayıp: {onceki}. Bundan sonra yeni gelene veresiye yok.', stress: 4, tone: 'bad' } },
      {
        l: 'Muhtara sor',
        out: [
          { p: 0.4, t: 'Muhtar yeni adresi buldu; utanarak borcun yarısını gönderdiler: {g}.', cash: 1500 },
          { p: 0.6, t: 'Muhtar da bilmiyor. Kayıp: {onceki}.', stress: 3, tone: 'bad' },
        ],
      },
    ],
  },

  // ---------- manav ----------
  {
    id: 'lv_ch_man_tarla',
    lines: ['manav'],
    title: 'Tarlanın tamamı',
    icon: '🍅',
    text: ['Köyden {adM} amca: "Domates tarlamın tamamını şimdiden alırsan yarı fiyatına bırakırım. Hasat senin."', 'Üretici {adM}: "Bahçenin bütün mahsulünü sana ayırayım; kaporasını şimdi ver, hasatta getiririm."'],
    ch: [
      {
        l: 'Tarlayı peşin al',
        cost: 6000,
        tone: 'risky',
        out: [
          { p: 0.6, t: 'El sıkıştınız; {adM} amca dua ederek gitti.', then: 'lv_ch_man_tarla_bereket', in: [30, 50] },
          { p: 0.4, t: 'El sıkıştınız; {adM} amca dua ederek gitti.', then: 'lv_ch_man_tarla_dolu', in: [30, 50] },
        ],
      },
      { l: 'Hasatta bakarız', out: { t: '{adM} amca tarlayı başka bir manava verdi.' } },
    ],
  },
  {
    id: 'lv_ch_man_tarla_bereket',
    chain: true,
    lines: ['manav'],
    title: 'Hasat geldi',
    icon: '🧺',
    text: '{adM} amcanın kamyoneti kasa kasa domatesle geldi. Kokusu sokağa yayıldı.',
    ch: [
      { l: 'Tezgaha dök', tone: 'good', out: { t: 'Köy domatesi kapışıldı: {g}.', cash: 11000, rep: 2, reg: 2 } },
      { l: 'Bir kısmını salça yaptır', cost: 1000, out: { t: 'Taze satış ve salça kavanozları: {g}. Salçalar kış boyu satacak.', cash: 9000, boost: 0.05, days: 45 } },
    ],
  },
  {
    id: 'lv_ch_man_tarla_dolu',
    chain: true,
    lines: ['manav'],
    title: 'Dolu vurdu',
    icon: '🌨️',
    text: '{adM} amca telefonda üzgün: "Dün gece dolu vurdu, tarlanın yarısı gitti. Kalanı getiriyorum."',
    ch: [
      { l: 'Kalanı al, hakkını helal et', tone: 'good', out: { t: 'Gelen domates ancak {g} etti. {adM} amca "seneye ilk sana" dedi.', cash: 3500, nbr: 3 } },
      {
        l: 'Paranın yarısını geri iste',
        out: [
          { t: '{adM} amca borçlanıp yarısını iade etti: {g}. Gönlü kırıldı.', cash: 3000, rep: -1 },
          { t: '{adM} amcanın verecek parası yok. Kalan domatesi aldın: {g}.', cash: 3500 },
        ],
      },
    ],
  },

  // ---------- kasap ----------
  {
    id: 'lv_ch_kas_besici',
    lines: ['kasap'],
    title: 'Besiciyle anlaşma',
    icon: '🐂',
    text: ['Besici {adM}: "Sezonluk anlaşalım: her hafta iki büyükbaş, fiyat sabit. Kaporayı şimdi ver."', 'Köyden {adM}: "Besideki danaları sana ayırayım; kilosunu bugünün fiyatından veririm, peşin kapora ile."'],
    ch: [
      {
        l: 'Kaporayı ver',
        cost: 5000,
        tone: 'risky',
        out: [
          { p: 0.65, t: 'El sıkıştınız; {adM} ilk teslimatı ay başına söyledi.', then: 'lv_ch_kas_besici_iyi', in: [20, 40] },
          { p: 0.35, t: 'El sıkıştınız; {adM} ilk teslimatı ay başına söyledi.', then: 'lv_ch_kas_besici_kotu', in: [20, 40] },
        ],
      },
      { l: 'Eski toptancına devam', out: { t: 'Bildiğin yoldan şaşmadın.' } },
    ],
  },
  {
    id: 'lv_ch_kas_besici_iyi',
    chain: true,
    lines: ['kasap'],
    title: 'Besinin eti',
    icon: '🥩',
    text: '{adM:in} danaları geldi. Mermer gibi et; müşteri "bu sefer başka" diyor.',
    ch: [{ l: 'Tezgahın yıldızı yap', tone: 'good', out: { t: 'Kalite konuşuldu: {g} ek kazanç.', cash: 8000, rep: 3, reg: 2 } }],
  },
  {
    id: 'lv_ch_kas_besici_kotu',
    chain: true,
    lines: ['kasap'],
    title: 'Hayvanlar zayıf',
    icon: '😕',
    text: '{adM:in} getirdiği hayvanlar zayıf; et suyunu salıyor. Anlaşmada "seçme" yoktu.',
    ch: [
      {
        l: 'Anlaşmayı boz',
        out: [
          { t: 'Kaporanın yarısı döndü: {g}.', cash: 2500, nbr: -2 },
          { t: '{adM} kaporayı vermedi. Kayıp: {onceki}.', stress: 4, tone: 'bad' },
        ],
      },
      { l: 'Kıymalık ayır, idare et', out: { t: 'Etin çoğu kıymaya gitti, kâr az: {g}.', cash: 2000, rep: -1 } },
    ],
  },

  // ---------- fırın ----------
  {
    id: 'lv_ch_fir_degirmen',
    lines: ['firin'],
    title: 'Yeni değirmen',
    icon: '🌾',
    text: ['Konya’dan bir değirmenin temsilcisi: "Bizim unla ekmek bayatlamaz. İlk tır yarı fiyatına, ama bir yıllık anlaşma."', 'Bir un fabrikasının satışçısı: "Yıllık anlaşma imzala, ilk teslimat bizden hediye sayılır."'],
    ch: [
      {
        l: 'Anlaşmayı imzala',
        cost: 4000,
        tone: 'risky',
        out: [
          { p: 0.6, t: 'İmzalar atıldı; ilk çuvallar haftaya.', then: 'lv_ch_fir_un_iyi', in: [10, 20] },
          { p: 0.4, t: 'İmzalar atıldı; ilk çuvallar haftaya.', then: 'lv_ch_fir_un_kotu', in: [10, 20] },
        ],
      },
      { l: 'Bildiğin değirmenden şaşma', out: { t: 'Temsilci kartını bırakıp gitti.' } },
    ],
  },
  {
    id: 'lv_ch_fir_un_iyi',
    chain: true,
    lines: ['firin'],
    title: 'Un iyi çıktı',
    icon: '🍞',
    text: 'Yeni unla ilk hamur tuttu: ekmekler kabarık, kabuğu çıtır. Öğlene tezgah boşaldı.',
    ch: [{ l: 'Fiyatı koru, müşteri kazan', tone: 'good', out: { t: 'Müşteri farkı anladı: {g} ek kazanç.', cash: 7000, reg: 3, rep: 2 } }],
  },
  {
    id: 'lv_ch_fir_un_kotu',
    chain: true,
    lines: ['firin'],
    title: 'Hamur tutmuyor',
    icon: '😩',
    text: 'Yeni unun hamuru cıvık; ekmekler basık çıkıyor. Usta söyleniyor, anlaşma ise bir yıllık.',
    ch: [
      { l: 'Cayma bedelini öde', out: { t: 'Cayma bedeli: {g}. Eski değirmene döndün.', cash: -4000, tone: 'bad' } },
      { l: 'Eski unla karıştır', out: { t: 'Karışım idare etti ama müşteri farkı sezdi: {g}.', rep: -2, cash: 1500 } },
    ],
  },

  // ---------- kafe ----------
  {
    id: 'lv_ch_kah_harman',
    lines: ['kahve'],
    title: 'Baristanın hayali',
    icon: '☕',
    when: W.eleman,
    text: '{eleman} heyecanla: "Kendi kahve harmanımızı yapalım! Paketleyip satarız, kâr da güzel olur. Kiralık bir kavurucu yeter."',
    ch: [
      {
        l: 'Kavurucu kirala, dene',
        cost: 4000,
        tone: 'good',
        out: [
          { p: 0.55, t: '{eleman} heyecandan bütün gece deneme kavurdu.', morale: 8, then: 'lv_ch_kah_harman_tuttu', in: [30, 60] },
          { p: 0.45, t: '{eleman} heyecandan bütün gece deneme kavurdu.', morale: 8, then: 'lv_ch_kah_harman_tutmadi', in: [30, 60] },
        ],
      },
      { l: 'Şimdilik değil', out: { t: '{eleman} anlayışla karşıladı ama hevesi kaçtı.', morale: -3 } },
    ],
  },
  {
    id: 'lv_ch_kah_harman_tuttu',
    chain: true,
    lines: ['kahve'],
    title: 'Harman tuttu',
    icon: '🫘',
    text: '"{shop} harmanı" paketleri tezgahta. Müşteriler eve de götürmek istiyor.',
    ch: [
      { l: 'Paketli satışı büyüt', cost: 1500, tone: 'good', out: { t: 'Paket satışlar ve yeni müdavimler: {g}.', cash: 8000, reg: 3, aw: 3 } },
      { l: 'Kârı {eleman} ile paylaş', out: { t: '{g} kazandın; {eleman} payını alınca daha da sıkı çalışıyor.', cash: 5000, morale: 10 } },
    ],
  },
  {
    id: 'lv_ch_kah_harman_tutmadi',
    chain: true,
    lines: ['kahve'],
    title: 'Harman satmadı',
    icon: '📦',
    text: 'Paketler tezgahta tozlanıyor; müşteriler alıştıkları kahveyi istiyor. {eleman} moral bozuk.',
    ch: [
      { l: 'Kavurucuyu iade et', out: { t: 'Kira bedeli yandı ama ders oldu.', stress: 2, morale: -3 } },
      {
        l: 'Fincanda ikram et',
        cost: 500,
        out: [
          { t: 'İkramlar işe yaradı, paketlerin bir kısmı satıldı: {g}.', cash: 2500, morale: 4, tone: 'good' },
          { t: 'İkramı içen beğendi ama paket almadı.', morale: -2 },
        ],
      },
    ],
  },

  // ---------- döner ----------
  {
    id: 'lv_ch_don_et',
    lines: ['doner'],
    title: 'Belgesiz et',
    icon: '🚐',
    harsh: true,
    text: ['Kamyonetli biri: "Faturası yok ama et sağlam. Kilosu yarı fiyat. Kimse anlamaz."', 'Kapıya bir kamyonet yanaştı: "Kesimhaneden artan et, faturasız. Fiyatı yarı yarıya."'],
    ch: [
      {
        l: 'Al',
        cost: 3000,
        tone: 'risky',
        out: [
          { p: 0.5, t: 'Etler soğuk hava deposuna girdi. İçinde bir huzursuzluk var.', stress: 3, then: 'lv_ch_don_et_gecti', in: [10, 20] },
          { p: 0.5, t: 'Etler soğuk hava deposuna girdi. İçinde bir huzursuzluk var.', stress: 3, then: 'lv_ch_don_et_denetim', in: [7, 15] },
        ],
      },
      { l: 'Kapıyı göster', tone: 'good', out: { t: 'Adam söylenerek gitti.', then: 'lv_ch_don_et_haber', in: [20, 40] } },
    ],
  },
  {
    id: 'lv_ch_don_et_gecti',
    chain: true,
    lines: ['doner'],
    title: 'Kimse anlamadı',
    icon: '🤫',
    text: 'Ucuz et bitti, kimse bir şey demedi. Kamyonetli adam yine kapıda: "Bu hafta da getireyim mi?"',
    ch: [
      { l: 'Bir daha yok', tone: 'good', out: { t: 'Kâr: {g}. Bir kereydi, bitti.', cash: 5000 } },
      {
        l: 'Getir',
        tone: 'risky',
        out: [
          { p: 0.4, t: 'Bu sefer de geçti: {g}.', cash: 5000 },
          { p: 0.6, t: 'Denetim ekibi yolda kamyoneti durdurdu; senin adresin defterde çıktı. Ceza: {g}.', cash: -9000, rep: -5, close: 2, tone: 'bad' },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_don_et_denetim',
    chain: true,
    lines: ['doner'],
    title: 'Gıda denetimi',
    icon: '🔍',
    text: 'Tarım müdürlüğü ekibi geldi: "Soğuk hava deposundaki etlerin faturası nerede?"',
    ch: [
      { l: 'Doğruyu söyle', out: { t: 'Etlere el konuldu, ceza: {g}. Mahallede konuşuldu.', cash: -7000, rep: -4, tone: 'bad' } },
      {
        l: 'Fatura sonra gelecek de',
        tone: 'risky',
        out: [
          { p: 0.3, t: 'Bir hafta süre verdiler; bir tanıdıktan fatura buldun. Ama gece uyuyamadın.', stress: 8, cash: -1500 },
          { p: 0.7, t: 'Süre doldu, fatura yok: ağır ceza ve iki gün kapalı: {g}.', cash: -11000, rep: -6, close: 2, tone: 'bad' },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_don_et_haber',
    chain: true,
    lines: ['doner'],
    title: 'Haberlerde',
    icon: '📰',
    text: 'Yerel haber sitesinde: "{city}’da belgesiz et operasyonu, iki dönerci mühürlendi." Müşterilerin "iyi ki sen almamışsın" diyor.',
    ch: [{ l: 'Yorum yapma, işine bak', tone: 'good', out: { t: 'Güvenilir döner arayanlar sana geldi.', rep: 3, boost: 0.08, days: 30 } }],
  },

  // ---------- çiğ köfte ----------
  {
    id: 'lv_ch_cig_senlik',
    lines: ['cigkofte'],
    title: 'Şenliğe sponsor',
    icon: '🎪',
    text: 'Üniversitenin öğrenci kulübü bahar şenliği için sponsor arıyor: "Stant açarsın, logonu afişe koyarız."',
    ch: [
      {
        l: 'Sponsor ol, stant aç',
        cost: 2500,
        tone: 'good',
        out: [
          { p: 0.7, t: 'Anlaştınız; afişler basıldı.', then: 'lv_ch_cig_senlik_iyi', in: [14, 30] },
          { p: 0.3, t: 'Anlaştınız; afişler basıldı.', then: 'lv_ch_cig_senlik_yagmur', in: [14, 30] },
        ],
      },
      { l: 'Bütçe yok', out: { t: 'Kulüp başka bir çiğ köfteciyle anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_cig_senlik_iyi',
    chain: true,
    lines: ['cigkofte'],
    title: 'Şenlik günü',
    icon: '🌶️',
    text: 'Stantının önünde kuyruk var; acılı dürüm yarışması ortalığı kırıp geçirdi.',
    ch: [{ l: 'Herkese indirim kartı dağıt', tone: 'good', out: { t: 'Satış {g}; kartlarla öğrenciler dükkana akın ediyor.', cash: 5000, reg: 4, aw: 5 } }],
  },
  {
    id: 'lv_ch_cig_senlik_yagmur',
    chain: true,
    lines: ['cigkofte'],
    title: 'Şenliğe yağmur',
    icon: '🌧️',
    text: 'Şenlik günü sağanak bastırdı, alan boşaldı. Hazırladığın dürümler elinde kaldı.',
    ch: [
      { l: 'Yurtlara dağıt', tone: 'good', out: { t: 'Dürümleri yurtlara ikram ettin; öğrenciler unutmadı.', aw: 4, reg: 2 } },
      { l: 'Dükkanda indirimle sat', out: { t: 'Bir kısmı satıldı: {g}.', cash: 1200 } },
    ],
  },

  // ---------- lokanta ----------
  {
    id: 'lv_ch_lok_santiye',
    lines: ['lokanta'],
    title: 'Şantiye anlaşması',
    icon: '🏗️',
    text: 'Yakındaki inşaatın şefi: "Kırk işçiye her gün öğle yemeği. Ödeme ay sonunda, müteahhitten."',
    ch: [
      {
        l: 'Malzemeyi al, başla',
        cost: 4000,
        tone: 'good',
        out: [
          { p: 0.7, t: 'İlk gün kazanlar boşaldı; işçiler "ev yemeği gibi" dedi.', boost: 0.06, days: 30, stress: 4, then: 'lv_ch_lok_santiye_odedi', in: [30, 40] },
          { p: 0.3, t: 'İlk gün kazanlar boşaldı; işçiler "ev yemeği gibi" dedi.', boost: 0.06, days: 30, stress: 4, then: 'lv_ch_lok_santiye_batti', in: [30, 40] },
        ],
      },
      { l: 'Peşin çalışırım', out: { t: 'Şef başka lokantayla anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_lok_santiye_odedi',
    chain: true,
    lines: ['lokanta'],
    title: 'Hakediş geldi',
    icon: '💰',
    text: 'Ay sonu şef zarfı getirdi: "Müteahhit memnun, anlaşmayı uzatalım."',
    ch: [
      { l: 'Uzat', tone: 'good', out: { t: 'Ödeme {g}. İşçiler akşamları da uğramaya başladı.', cash: 9000, reg: 3, boost: 0.06, days: 30 } },
      { l: 'Bu kadar yeter', out: { t: 'Ödeme {g}. Mutfak nefes aldı.', cash: 9000, stress: -3 } },
    ],
  },
  {
    id: 'lv_ch_lok_santiye_batti',
    chain: true,
    lines: ['lokanta'],
    title: 'Müteahhit battı',
    icon: '⛔',
    text: 'Şantiyede iş durmuş, kapıda icra memurları. Şef: "Müteahhit kaçtı, kimse parasını alamadı."',
    ch: [
      {
        l: 'Alacağını icraya ver',
        cost: 800,
        out: [
          { p: 0.3, t: 'Haciz konan malzemeden bir kısmı ödendi: {g}.', cash: 3000 },
          { p: 0.7, t: 'Sıra cetvelinde en sondasın. Para gelmedi.', stress: 5, tone: 'bad' },
        ],
      },
      { l: 'İşçilere son bir sofra kur', tone: 'good', out: { t: 'Parasız kalan işçilere yemek verdin; mahalle bunu konuştu.', rep: 3, nbr: 3 } },
    ],
  },

  // ---------- waffle ----------
  {
    id: 'lv_ch_waf_avm',
    lines: ['waffle'],
    title: 'AVM’den teklif',
    icon: '🏬',
    text: 'AVM yönetimi aradı: "Yemek katında bir köşe boşaldı. İlk ay kira yok, kurulum sizden."',
    ch: [
      {
        l: 'Köşeyi aç',
        cost: 5000,
        tone: 'risky',
        out: [
          { p: 0.5, t: 'Köşe kuruldu; elemanın orada.', then: 'lv_ch_waf_avm_iyi', in: [30, 45] },
          { p: 0.5, t: 'Köşe kuruldu; elemanın orada.', then: 'lv_ch_waf_avm_kotu', in: [30, 45] },
        ],
      },
      { l: 'Dükkana odaklan', out: { t: 'Teklifi kibarca geri çevirdin.' } },
    ],
  },
  {
    id: 'lv_ch_waf_avm_iyi',
    chain: true,
    lines: ['waffle'],
    title: 'AVM köşesi tuttu',
    icon: '🧇',
    text: 'Hafta sonları AVM köşesinin önünde kuyruk var; gençler fotoğraf çekip paylaşıyor.',
    ch: [
      { l: 'Sözleşmeyi uzat', tone: 'good', out: { t: 'Köşe {g} kazandırdı; adın şehirde duyuldu.', cash: 9000, aw: 5 } },
      { l: 'Kapat, dükkana dön', out: { t: 'Bir ay iyi kazandın: {g}. Dükkana döndün.', cash: 6000 } },
    ],
  },
  {
    id: 'lv_ch_waf_avm_kotu',
    chain: true,
    lines: ['waffle'],
    title: 'AVM bomboş',
    icon: '🦗',
    text: 'Hafta içi AVM bomboş; kira dönemi başlıyor. Köşedeki elemanın sinek avlıyor.',
    ch: [
      { l: 'Sözleşmeyi feshet', out: { t: 'Fesih bedeli: {g}.', cash: -2500, tone: 'bad' } },
      {
        l: 'Bir ay daha dene',
        tone: 'risky',
        out: [
          { p: 0.4, t: 'Okullar açılınca hareket geldi: {g}.', cash: 4000, tone: 'good' },
          { p: 0.6, t: 'Değişen bir şey olmadı, kira yaktı: {g}.', cash: -4500, tone: 'bad' },
        ],
      },
    ],
  },

  // ---------- tatlıcı ----------
  {
    id: 'lv_ch_bakl_fistik',
    lines: ['baklava'],
    title: 'Fıstıkta fiyat sabitle',
    icon: '🥜',
    text: 'Antep’ten fıstıkçı: "Hasattan önce fiyatı sabitleyelim. Kaporayı şimdi ver, eylülde teslim."',
    ch: [
      {
        l: 'Kaporayı ver',
        cost: 5000,
        tone: 'risky',
        out: [
          { p: 0.55, t: 'Sözleşme imzalandı; şimdi hasadı bekleyeceksin.', then: 'lv_ch_bakl_fistik_pahali', in: [40, 70] },
          { p: 0.45, t: 'Sözleşme imzalandı; şimdi hasadı bekleyeceksin.', then: 'lv_ch_bakl_fistik_ucuz', in: [40, 70] },
        ],
      },
      { l: 'Piyasadan alırım', out: { t: 'Fıstıkçı "pişman olma" deyip gitti.' } },
    ],
  },
  {
    id: 'lv_ch_bakl_fistik_pahali',
    chain: true,
    lines: ['baklava'],
    title: 'Fıstık fiyatı uçtu',
    icon: '📈',
    text: 'Rekolte düşük geldi, fıstığın kilosu ikiye katlandı. Seninki sabit fiyattan geldi.',
    ch: [{ l: 'Baklavanın fiyatını koru', tone: 'good', out: { t: 'Rakipler zam yaptı, sen yapmadın. Fark kasaya: {g}; müşteri de sana kaydı.', cash: 9000, reg: 3 } }],
  },
  {
    id: 'lv_ch_bakl_fistik_ucuz',
    chain: true,
    lines: ['baklava'],
    title: 'Fıstık ucuzladı',
    icon: '📉',
    text: 'Bu yıl rekolte bol; piyasada fıstık, senin sabitlediğin fiyatın altında.',
    ch: [
      { l: 'Sözünde dur, al', tone: 'good', out: { t: 'Fark cebinden çıktı: {g}. Fıstıkçı "sözünün eri" diye her yerde anlatıyor.', cash: -2500, nbr: 4 } },
      { l: 'Kaporayı yak, piyasadan al', out: { t: 'Kapora gitti ama ucuz fıstıkla açığı kapattın: {g}.', cash: 2500 } },
    ],
  },

  // ---------- pideci ----------
  {
    id: 'lv_ch_pid_usta',
    lines: ['pide'],
    title: 'Ustanın niyeti',
    icon: '🫓',
    when: W.eleman,
    text: '{eleman}: "{hitap}, karşı sokakta bir dükkan boşalmış. Kendi pidecimi açmayı düşünüyorum."',
    ch: [
      {
        l: 'Ortaklık teklif et',
        cost: 6000,
        tone: 'good',
        out: [
          { p: 0.6, t: '{eleman} düşündü: "Ortak olursak kalırım."', morale: 8, then: 'lv_ch_pid_ortak_iyi', in: [40, 80] },
          { p: 0.4, t: '{eleman} düşündü: "Ortak olursak kalırım."', morale: 8, then: 'lv_ch_pid_ortak_kotu', in: [40, 80] },
        ],
      },
      { l: 'Hayırlı olsun de', out: { t: '{eleman} ay sonunda ayrılacağını söyledi.', then: 'lv_ch_pid_usta_rakip', in: [20, 40] } },
    ],
  },
  {
    id: 'lv_ch_pid_ortak_iyi',
    chain: true,
    lines: ['pide'],
    title: 'Ortaklık yürüyor',
    icon: '🔥',
    text: '{eleman} dükkanı kendi işi gibi sahipleniyor; fırının ateşi hiç sönmüyor.',
    ch: [{ l: 'Kârı paylaş', tone: 'good', out: { t: 'Ortaklıkla ciro arttı: {g} senin payın.', cash: 6000, morale: 10, reg: 3 } }],
  },
  {
    id: 'lv_ch_pid_ortak_kotu',
    chain: true,
    lines: ['pide'],
    title: 'Ortaklıkta çatlak',
    icon: '💢',
    text: '{eleman} her kararı sorguluyor: "Ben de ortağım." Hesaplar karıştı.',
    ch: [
      { l: 'Payını geri al', cost: 2000, out: { t: 'Ortaklık bozuldu; {eleman} ayrıldı.', leave: true, morale: -4 } },
      {
        l: 'Sabret, otur konuş',
        out: [
          { t: 'Oturup konuştunuz; işler yoluna girdi.', morale: 6, tone: 'good' },
          { t: 'Kavga büyüdü; {eleman} ayrıldı.', leave: true, rep: -1, tone: 'bad' },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_pid_usta_rakip',
    chain: true,
    lines: ['pide'],
    title: 'Karşı sokakta pideci',
    icon: '🏪',
    text: '{eleman} karşı sokakta kendi pidecisini açtı; açılış günü senin müşterilerinden de gidenler var.',
    ch: [
      { l: 'Açılışına çiçek gönder', cost: 500, tone: 'good', out: { t: 'Büyüklük gösterdin; {eleman} "ustamın dükkanına da uğrayın" diyor.', rep: 2, nbr: 3, leave: true } },
      { l: 'Fiyatları kır', out: { t: 'Fiyat savaşı kârını yedi ama müşteri kaçmadı: {g}.', cash: -2500, leave: true } },
    ],
  },

  // ---------- balıkçı ----------
  {
    id: 'lv_ch_bal_reis',
    lines: ['balikci'],
    title: 'Reisle sezon anlaşması',
    icon: '⛵',
    text: 'Reis {adM}: "Sezon boyu ilk avı sana getireyim. Ama sezon başı kapora lazım, mazot parası."',
    ch: [
      {
        l: 'Kaporayı ver',
        cost: 5000,
        tone: 'risky',
        out: [
          { p: 0.6, t: 'Reisle el sıkıştınız.', then: 'lv_ch_bal_sezon_bereket', in: [30, 60] },
          { p: 0.4, t: 'Reisle el sıkıştınız.', then: 'lv_ch_bal_sezon_kitlik', in: [30, 60] },
        ],
      },
      { l: 'Halden alırım', out: { t: 'Reis başka balıkçıya gitti.' } },
    ],
  },
  {
    id: 'lv_ch_bal_sezon_bereket',
    chain: true,
    lines: ['balikci'],
    title: 'Bereketli sezon',
    icon: '🐟',
    text: 'Reis {adM} her sabah tezgahına kasa kasa taze balık bırakıyor. Halde fiyatlar artarken seninki sabit.',
    ch: [{ l: 'Tezgahı doldur', tone: 'good', out: { t: 'Taze ve ucuz balık konuşuldu: {g}.', cash: 9000, reg: 3, rep: 2 } }],
  },
  {
    id: 'lv_ch_bal_sezon_kitlik',
    chain: true,
    lines: ['balikci'],
    title: 'Balık yok',
    icon: '🌊',
    text: 'Sular ısındı, balık derine kaçtı. Reis {adM} üç gündür boş dönüyor: "Kaporanı sezona sayarım."',
    ch: [
      {
        l: 'Bekle, sözüne güven',
        out: [
          { p: 0.6, t: 'Ay sonuna doğru hamsi vurdu; reis sözünü tuttu: {g}.', cash: 6000, nbr: 3, tone: 'good' },
          { p: 0.4, t: 'Sezon kurtarmadı; kapora mazota gitti.', stress: 3, tone: 'bad' },
        ],
      },
      { l: 'Kaporanın yarısını iste', out: { t: 'Reis borçlanıp yarısını verdi: {g}. Bir daha seninle çalışmaz.', cash: 2500, nbr: -3 } },
    ],
  },

  // ---------- kuruyemiş ----------
  {
    id: 'lv_ch_kur_makine',
    lines: ['kuruyemis'],
    title: 'İkinci el kavurma makinesi',
    icon: '⚙️',
    text: 'Kapanan bir kuruyemişçinin kavurma makinesi satılık; yenisinin üçte biri fiyatına.',
    ch: [
      {
        l: 'Makineyi al',
        cost: 5000,
        tone: 'risky',
        out: [
          { p: 0.6, t: 'Makine dükkana taşındı, ilk deneme yapıldı.', then: 'lv_ch_kur_makine_iyi', in: [20, 45] },
          { p: 0.4, t: 'Makine dükkana taşındı, ilk deneme yapıldı.', then: 'lv_ch_kur_makine_ariza', in: [20, 45] },
        ],
      },
      { l: 'Dışarıda kavurtmaya devam', out: { t: 'Bildiğin düzenden şaşmadın.' } },
    ],
  },
  {
    id: 'lv_ch_kur_makine_iyi',
    chain: true,
    lines: ['kuruyemis'],
    title: 'Taze kavrulmuş',
    icon: '🌻',
    text: 'Makine tıkır tıkır; sıcak çekirdek kokusu sokağa taştı, yoldan geçen içeri giriyor.',
    ch: [{ l: 'Kendi karışımını çıkar', tone: 'good', out: { t: '"Sıcak kavrulmuş" tabelası işe yaradı: {g}.', cash: 7000, aw: 4, reg: 2 } }],
  },
  {
    id: 'lv_ch_kur_makine_ariza',
    chain: true,
    lines: ['kuruyemis'],
    title: 'Makine dumanladı',
    icon: '💨',
    text: 'Kavurma makinesinin motoru yandı; usta "parçası yurt dışından gelir" diyor.',
    ch: [
      { l: 'Parçayı getirt', cost: 3500, out: { t: 'İki hafta sonra makine döndü, ama pahalıya patladı.', equip: 5 } },
      { l: 'Hurdacıya sat', out: { t: 'Hurdacı {g} verdi. Ders oldu.', cash: 1200, tone: 'bad' } },
    ],
  },

  // ---------- telefon ----------
  {
    id: 'lv_ch_tel_faturasiz',
    lines: ['telefon'],
    title: 'Faturasız telefon',
    icon: '📱',
    text: 'Genç biri son model bir telefon getirdi: "Faturası kayboldu, yarı fiyatına bırakırım."',
    ch: [
      {
        l: 'Al',
        cost: 4000,
        tone: 'risky',
        out: [
          { p: 0.4, t: 'Telefonu kasaya kilitledin.', then: 'lv_ch_tel_calinti', in: [5, 15] },
          { p: 0.6, t: 'Telefonu kasaya kilitledin.', then: 'lv_ch_tel_satildi', in: [7, 15] },
        ],
      },
      { l: 'IMEI sorgula', tone: 'good', out: { t: 'Sorgu "çalıntı" çıktı; genç kaçtı, polise haber verdin.', rep: 2, then: 'lv_ch_tel_tesekkur', in: [10, 25] } },
    ],
  },
  {
    id: 'lv_ch_tel_calinti',
    chain: true,
    lines: ['telefon'],
    title: 'Polis kapıda',
    icon: '🚓',
    text: 'İki polis memuru: "Çalıntı bir telefonun izini sürdük; son sinyal dükkanınızda."',
    ch: [{ l: 'Telefonu teslim et', out: { t: 'Telefon sahibine döndü; paran gitti: {onceki}. Bir de ifade verdin.', stress: 5, rep: -1, tone: 'bad' } }],
  },
  {
    id: 'lv_ch_tel_satildi',
    chain: true,
    lines: ['telefon'],
    title: 'Telefon satıldı',
    icon: '💵',
    text: 'Telefonu sıfırlayıp garantili sattın; alan müşteri memnun.',
    ch: [{ l: 'Kârını say', out: { t: 'Kâr: {g}. Ama içinde bir kurt kaldı.', cash: 6500, stress: 2 } }],
  },
  {
    id: 'lv_ch_tel_tesekkur',
    chain: true,
    lines: ['telefon'],
    title: 'Teşekkür ziyareti',
    icon: '💐',
    text: 'Telefonun asıl sahibi {adF} geldi: "Polis sizin sayenizde buldu. Bütün ailenin telefonlarını bundan sonra sizden alacağız."',
    ch: [{ l: 'Hoş geldin', tone: 'good', out: { t: '{adF} ve ailesi müdavimin oldu.', reg: 3, rep: 2, boost: 0.03, days: 30 } }],
  },

  // ---------- çiçekçi ----------
  {
    id: 'lv_ch_cic_salon',
    lines: ['cicekci'],
    title: 'Düğün salonu teklifi',
    icon: '💒',
    text: 'Düğün salonunun sahibi: "Sezon boyu masa süslerini sen yap. Ödeme sezon sonunda, toplu."',
    ch: [
      {
        l: 'Anlaş, malzemeyi al',
        cost: 4000,
        tone: 'good',
        out: [
          { p: 0.7, t: 'İlk düğünün masaları senin çiçeklerinle donandı.', aw: 2, then: 'lv_ch_cic_salon_odedi', in: [40, 70] },
          { p: 0.3, t: 'İlk düğünün masaları senin çiçeklerinle donandı.', aw: 2, then: 'lv_ch_cic_salon_odemedi', in: [40, 70] },
        ],
      },
      { l: 'Peşin olmazsa olmaz', out: { t: 'Salon başka bir çiçekçiyle anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_cic_salon_odedi',
    chain: true,
    lines: ['cicekci'],
    title: 'Sezon kapandı',
    icon: '💐',
    text: 'Salon sahibi sezonun hesabını getirdi: "Gelinler bayıldı, seneye de seninleyiz."',
    ch: [{ l: 'Hesabı kapat', tone: 'good', out: { t: '{g} kasaya girdi; düğünlerden gelen siparişler de başladı.', cash: 10000, aw: 4, rep: 2 } }],
  },
  {
    id: 'lv_ch_cic_salon_odemedi',
    chain: true,
    lines: ['cicekci'],
    title: 'Salon ödemiyor',
    icon: '🥀',
    text: 'Sezon bitti; salon sahibi telefonları açmıyor. Kapıda "devren kiralık" yazısı var.',
    ch: [
      {
        l: 'Avukata ver',
        cost: 800,
        out: [
          { p: 0.4, t: 'Faturalarla dava kazanıldı: {g}.', cash: 5000 },
          { p: 0.6, t: 'Salon sahibinin üstüne kayıtlı bir şey çıkmadı. Kayıp büyük.', stress: 6, tone: 'bad' },
        ],
      },
      { l: 'Esnaf odasına şikayet et', out: { t: 'Oda araya girdi; yarısını taksitle almaya razı oldun: {g}.', cash: 4000 } },
    ],
  },

  // ---------- kırtasiye ----------
  {
    id: 'lv_ch_kir_okul',
    lines: ['kirtasiye'],
    title: 'Okulla yıllık anlaşma',
    icon: '🏫',
    when: W.okul,
    text: 'Okul müdürü: "Yıl boyu fotokopi ve kırtasiyeyi sizden alalım. Ödeme okul aile birliğinden, dönem sonunda."',
    ch: [
      {
        l: 'Anlaş',
        tone: 'good',
        out: [
          { p: 0.75, t: 'Müdür imzaladı; öğretmenler listeleri göndermeye başladı.', boost: 0.06, days: 40, stress: 3, then: 'lv_ch_kir_okul_odedi', in: [40, 70] },
          { p: 0.25, t: 'Müdür imzaladı; öğretmenler listeleri göndermeye başladı.', boost: 0.06, days: 40, stress: 3, then: 'lv_ch_kir_okul_gecikti', in: [40, 70] },
        ],
      },
      { l: 'Peşin çalışırım', out: { t: 'Müdür başka kırtasiyeyle anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_kir_okul_odedi',
    chain: true,
    lines: ['kirtasiye'],
    title: 'Dönem hesabı',
    icon: '🧾',
    text: 'Okul aile birliği başkanı dönemin hesabını kapattı: "Veliler de çok memnun."',
    ch: [{ l: 'Teşekkür et', tone: 'good', out: { t: '{g} kasaya girdi; veliler de alışverişe gelmeye başladı.', cash: 8000, reg: 3, aw: 3 } }],
  },
  {
    id: 'lv_ch_kir_okul_gecikti',
    chain: true,
    lines: ['kirtasiye'],
    title: 'Ödeme gecikti',
    icon: '⏳',
    text: 'Okul aile birliğinin kasası boş: "Kermesten sonra öderiz." Hesap epey kabarık.',
    ch: [
      {
        l: 'Bekle',
        out: [
          { p: 0.6, t: 'Kermesten sonra hesap kapandı: {g}.', cash: 7000, tone: 'good' },
          { p: 0.4, t: 'Yarısı ödendi, gerisi "seneye": {g}.', cash: 3500, stress: 3 },
        ],
      },
      { l: 'Müdürle konuş', out: { t: 'Müdür bir kısmını hemen ödetti: {g}. Okulla aranız biraz soğudu.', cash: 5000, nbr: -2 } },
    ],
  },

  // ---------- butik ----------
  {
    id: 'lv_ch_but_seri',
    lines: ['butik'],
    title: 'Atölyeden özel seri',
    icon: '🧵',
    text: 'Merter’de küçük bir atölye: "Sana özel, sezonluk bir seri dikelim. Kumaş parası peşin, elli parça."',
    ch: [
      {
        l: 'Seriyi diktir',
        cost: 6000,
        tone: 'risky',
        out: [
          { p: 0.55, t: 'Kalıplar çıkarıldı, kumaşlar kesildi.', then: 'lv_ch_but_seri_tuttu', in: [25, 45] },
          { p: 0.45, t: 'Kalıplar çıkarıldı, kumaşlar kesildi.', then: 'lv_ch_but_seri_kaldi', in: [25, 45] },
        ],
      },
      { l: 'Hazır toptanla devam', out: { t: 'Atölye başka butiğe çalıştı.' } },
    ],
  },
  {
    id: 'lv_ch_but_seri_tuttu',
    chain: true,
    lines: ['butik'],
    title: 'Seri tükendi',
    icon: '👗',
    text: 'Özel seri askıda ancak iki gün kaldı. Müşteriler "başka rengi var mı" diye soruyor.',
    ch: [
      { l: 'İkinci seriyi sipariş et', cost: 3000, tone: 'good', out: { t: 'İki seri de tükendi: {g}.', cash: 12000, aw: 4, rep: 2 } },
      { l: 'Bu kadar yeter', out: { t: 'Seri {g} kazandırdı.', cash: 9000 } },
    ],
  },
  {
    id: 'lv_ch_but_seri_kaldi',
    chain: true,
    lines: ['butik'],
    title: 'Seri elde kaldı',
    icon: '🪝',
    text: 'Kalıplar dar çıktı, renkler sezonu kaçırdı. Askılar dolu.',
    ch: [
      { l: 'Yarı fiyatına indir', out: { t: 'İndirimle eritildi: {g}.', cash: 3500 } },
      { l: 'Gelecek sezona sakla', out: { t: 'Depoda yer kapladı; belki seneye moda olur.', stress: 2 } },
    ],
  },

  // ---------- pet shop ----------
  {
    id: 'lv_ch_pet_kayip',
    lines: ['petshop'],
    title: 'Kayıp köpek ilanı',
    icon: '🐕',
    text: '{adF} ağlayarak geldi: "Köpeğimiz kayboldu. İlanı camınıza asar mısınız? Bulana ödül var."',
    ch: [
      {
        l: 'As, sosyal medyada da paylaş',
        tone: 'good',
        out: [
          { p: 0.6, t: 'İlan camda; müşterilerin de paylaştı.', aw: 1, then: 'lv_ch_pet_bulundu', in: [3, 10] },
          { p: 0.4, t: 'İlan camda; müşterilerin de paylaştı.', aw: 1, then: 'lv_ch_pet_bulunamadi', in: [10, 20] },
        ],
      },
      { l: 'Sadece camına as', out: { t: 'İlan camda. {adF} teşekkür etti.' } },
    ],
  },
  {
    id: 'lv_ch_pet_bulundu',
    chain: true,
    lines: ['petshop'],
    title: 'Köpek bulundu!',
    icon: '🎉',
    text: 'Bir müşterin ilanı görüp köpeği parktan getirdi. {adF} dükkana koşarak geldi.',
    ch: [
      { l: 'Ödülü bulana verin', tone: 'good', out: { t: '{adF} ve köpeği dükkanın gönüllü maskotu oldu; mahallede herkes bu hikâyeyi anlatıyor.', rep: 3, aw: 3, reg: 2 } },
      { l: 'Bir paket mama hediye et', cost: 300, out: { t: '{adF} artık mamasını başka yerden almıyor.', rep: 4, reg: 3 } },
    ],
  },
  {
    id: 'lv_ch_pet_bulunamadi',
    chain: true,
    lines: ['petshop'],
    title: 'İlan hâlâ camda',
    icon: '🐾',
    text: 'İlan iki haftadır camda; {adF} her gün uğrayıp soruyor.',
    ch: [{ l: 'Barınaklara birlikte bakın', tone: 'good', out: { t: 'Bulamadınız ama {adF} yanında olduğunu unutmayacak.', reg: 2, nbr: 3, stress: 2 } }],
  },

  // ---------- nalbur ----------
  {
    id: 'lv_ch_nal_cek',
    lines: ['nalbur'],
    title: 'Müteahhidin çeki',
    icon: '🧱',
    text: 'Müteahhit {tam}: "Bloğun bütün malzemesini senden alacağım. Ödeme iki ay vadeli çek."',
    ch: [
      {
        l: 'Çeki al, malı ver',
        cost: 7000,
        tone: 'risky',
        out: [
          { p: 0.65, t: 'Kamyonlar yüklendi; çek kasada.', then: 'lv_ch_nal_cek_tahsil', in: [45, 70] },
          { p: 0.35, t: 'Kamyonlar yüklendi; çek kasada.', then: 'lv_ch_nal_cek_karsiliksiz', in: [45, 70] },
        ],
      },
      { l: 'Yarısı peşin olsun', out: { t: '{tam} başka nalbura gitti.' } },
    ],
  },
  {
    id: 'lv_ch_nal_cek_tahsil',
    chain: true,
    lines: ['nalbur'],
    title: 'Çek tahsil edildi',
    icon: '🏦',
    text: 'Vade günü geldi; banka çeki ödedi. {tam}: "Yeni blok başlıyor, yine sendeyiz."',
    ch: [{ l: 'Yeni siparişi al', tone: 'good', out: { t: 'Çek ve yeni sipariş: {g}.', cash: 11000, reg: 2 } }],
  },
  {
    id: 'lv_ch_nal_cek_karsiliksiz',
    chain: true,
    lines: ['nalbur'],
    title: 'Karşılıksız çek',
    icon: '❌',
    text: 'Banka çeki geri çevirdi: karşılıksız. {tam} telefonu açmıyor, inşaat durmuş.',
    ch: [
      {
        l: 'İcraya koy',
        cost: 1000,
        out: [
          { p: 0.4, t: 'Şantiyeye haciz kondu, bir kısmı döndü: {g}.', cash: 4500 },
          { p: 0.6, t: 'Sıra cetvelinde arkadasın. Para gelmedi.', stress: 5, tone: 'bad' },
        ],
      },
      {
        l: 'Şantiyeye git, malını geri al',
        out: [
          { t: 'Kullanılmamış malzemeyi geri aldın: {g} değerinde.', cash: 3500 },
          { t: 'Bekçi içeri almadı. Elin boş döndün.', stress: 4, tone: 'bad' },
        ],
      },
    ],
  },

  // ---------- kuaför ----------
  {
    id: 'lv_ch_kua_gelin',
    lines: ['kuafor'],
    title: 'Gelin başı',
    icon: '👰',
    text: '{adF}: "Düğünüm iki hafta sonra. Gelin başı, makyaj, prova… Kaporayı şimdi vereyim."',
    ch: [
      {
        l: 'Randevuyu al, provayı özenli yap',
        tone: 'good',
        out: [
          { p: 0.75, t: 'Kapora alındı: {g}. Prova için saç örnekleri kaydedildi.', cash: 1500, then: 'lv_ch_kua_gelin_mutlu', in: [10, 16] },
          { p: 0.25, t: 'Kapora alındı: {g}. Prova için saç örnekleri kaydedildi.', cash: 1500, then: 'lv_ch_kua_gelin_kriz', in: [10, 16] },
        ],
      },
      { l: 'O gün doluyuz', out: { t: '{adF} başka bir salona gitti.' } },
    ],
  },
  {
    id: 'lv_ch_kua_gelin_mutlu',
    chain: true,
    lines: ['kuafor'],
    title: 'Düğün günü',
    icon: '💍',
    text: 'Gelin {adF} aynada kendini görünce sevinçten ağladı. Nedimeler "biz de sizde yaptıralım" diyor.',
    ch: [{ l: 'Nedimelere de randevu ver', tone: 'good', out: { t: 'Gelin paketi ve nedimeler: {g}. Düğün fotoğrafları da elden ele dolaşıyor.', cash: 6000, reg: 4, aw: 4 } }],
  },
  {
    id: 'lv_ch_kua_gelin_kriz',
    chain: true,
    lines: ['kuafor'],
    title: 'Düğün sabahı kriz',
    icon: '😱',
    text: 'Düğün sabahı {adF} saçını görünce yüzü düştü: "Provadaki gibi olmadı!" Annesi kapıda söyleniyor.',
    ch: [
      { l: 'Baştan yap, gerekirse geç kal', tone: 'good', out: { t: 'Saat kaydı ama saç oldu; {adF} sonunda gülümsedi: {g}.', stress: 6, rep: 1, cash: 2000 } },
      { l: 'Kaporayı iade et', out: { t: 'Kapora iade edildi: {g}. Mahallede konuşuldu.', cash: -1500, rep: -2, tone: 'bad' } },
    ],
  },

  // ---------- oto yıkama ----------
  {
    id: 'lv_ch_oto_filo',
    lines: ['oto'],
    title: 'Filo anlaşması',
    icon: '🚐',
    text: 'Bir kargo şirketinin bölge müdürü: "Yirmi aracımızın haftalık yıkaması sizde olsun. Ödeme ay sonu, faturayla."',
    ch: [
      {
        l: 'Anlaş',
        tone: 'good',
        out: [
          { p: 0.75, t: 'Araçlar her pazartesi sabah sıraya giriyor.', boost: 0.06, days: 35, stress: 3, then: 'lv_ch_oto_filo_odedi', in: [30, 40] },
          { p: 0.25, t: 'Araçlar her pazartesi sabah sıraya giriyor.', boost: 0.06, days: 35, stress: 3, then: 'lv_ch_oto_filo_gecikti', in: [30, 40] },
        ],
      },
      { l: 'Peşin çalışırım', out: { t: 'Müdür başka bir yıkamacıyla anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_oto_filo_odedi',
    chain: true,
    lines: ['oto'],
    title: 'Fatura ödendi',
    icon: '🧾',
    text: 'Ay sonu faturan ödendi; müdür "sözleşmeyi bir yıla uzatalım" diyor.',
    ch: [{ l: 'Uzat', tone: 'good', out: { t: 'Ödeme {g}. Bir yıllık sözleşme imzalandı.', cash: 8000, reg: 3 } }],
  },
  {
    id: 'lv_ch_oto_filo_gecikti',
    chain: true,
    lines: ['oto'],
    title: 'Ödeme takıldı',
    icon: '⏳',
    text: 'Merkezden yazı geldi: "Tedarikçi ödemeleri 90 güne çıktı." Araçlar gelmeye devam ediyor.',
    ch: [
      { l: 'Ödenene kadar dur', out: { t: 'Bir kısmı ödendi: {g}. Hizmeti durdurdun.', cash: 4000 } },
      {
        l: 'Devam et, güven',
        tone: 'risky',
        out: [
          { p: 0.6, t: 'Üç ay sonra hepsi ödendi: {g}.', cash: 9000, tone: 'good' },
          { p: 0.4, t: 'Şirket küçülmeye gitti, alacağın yarıya indi: {g}.', cash: 4500, stress: 4 },
        ],
      },
    ],
  },

  // ---------- kuru temizleme ----------
  {
    id: 'lv_ch_ktm_otel',
    lines: ['kuru'],
    title: 'Otelle anlaşma',
    icon: '🏨',
    text: 'Butik bir otelin müdürü: "Çarşaf ve havlularımızı her gün alıp getirir misiniz? Ödeme sezon sonunda."',
    ch: [
      {
        l: 'Anlaş, ek mesai yap',
        cost: 3000,
        tone: 'good',
        out: [
          { p: 0.7, t: 'İlk çarşaflar ütülenip katlandı; otel memnun.', stress: 3, then: 'lv_ch_ktm_otel_odedi', in: [45, 70] },
          { p: 0.3, t: 'İlk çarşaflar ütülenip katlandı; otel memnun.', stress: 3, then: 'lv_ch_ktm_otel_kapandi', in: [45, 70] },
        ],
      },
      { l: 'Kapasitemiz yetmez', out: { t: 'Otel başka bir yerle anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_ktm_otel_odedi',
    chain: true,
    lines: ['kuru'],
    title: 'Sezon hesabı',
    icon: '🛏️',
    text: 'Otel müdürü sezonun hesabını kapattı: "Misafirler çarşafların kokusunu övdü."',
    ch: [{ l: 'Seneye de anlaş', tone: 'good', out: { t: 'Hesap {g}; seneye de anlaşma hazır.', cash: 10000, reg: 2, aw: 2 } }],
  },
  {
    id: 'lv_ch_ktm_otel_kapandi',
    chain: true,
    lines: ['kuru'],
    title: 'Otel kapandı',
    icon: '🔒',
    text: 'Sezon ortasında otelin kapısına mühür vurulmuş. Alacağın açıkta kaldı.',
    ch: [
      {
        l: 'Alacak davası aç',
        cost: 800,
        out: [
          { p: 0.35, t: 'Mahkeme otelin eşyalarından ödeme çıkardı: {g}.', cash: 5000 },
          { p: 0.65, t: 'Dava sürüyor, para yok.', stress: 5, tone: 'bad' },
        ],
      },
      { l: 'Hesabı kapat, ders al', out: { t: 'Emeğin boşa gitti ama bundan sonra peşin çalışacaksın.', stress: 3 } },
    ],
  },

  // ---------- ayakkabı tamiri ----------
  {
    id: 'lv_ch_ayk_yetkili',
    lines: ['ayakkabi'],
    title: 'Yetkili servis teklifi',
    icon: '👞',
    text: 'Bir ayakkabı markasının bölge temsilcisi: "Yetkili tamir servisimiz olun. Eğitim ve alet seti sizden."',
    ch: [
      {
        l: 'Eğitime git',
        cost: 4000,
        tone: 'good',
        out: [
          { p: 0.65, t: 'Bir hafta eğitim aldın; sertifikan yolda.', then: 'lv_ch_ayk_yetkili_oldu', in: [20, 40] },
          { p: 0.35, t: 'Bir hafta eğitim aldın; sertifikan yolda.', then: 'lv_ch_ayk_yetkili_iptal', in: [20, 40] },
        ],
      },
      { l: 'Bağımsız kalayım', out: { t: 'Temsilci kartını bırakıp gitti.' } },
    ],
  },
  {
    id: 'lv_ch_ayk_yetkili_oldu',
    chain: true,
    lines: ['ayakkabi'],
    title: 'Yetkili servis levhası',
    icon: '🏅',
    text: 'Kapına markanın "yetkili servis" levhası asıldı. Garantili tamirler sana yönlendiriliyor.',
    ch: [{ l: 'Levhayı göster', tone: 'good', out: { t: 'Garanti tamirleri ve yeni müşteriler geldi.', boost: 0.1, days: 60, aw: 5, rep: 2 } }],
  },
  {
    id: 'lv_ch_ayk_yetkili_iptal',
    chain: true,
    lines: ['ayakkabi'],
    title: 'Marka vazgeçti',
    icon: '📉',
    text: 'Temsilci aradı: "Marka Türkiye’den çekiliyor, servis ağı iptal." Alet seti elinde kaldı.',
    ch: [{ l: 'Aletleri kullan', out: { t: 'Hiç değilse yeni aletlerle tamirlerin daha temiz.', equip: 8, rep: 1 } }],
  },

  // ---------- emlak ----------
  {
    id: 'lv_ch_eml_proje',
    lines: ['emlak'],
    title: 'Müteahhidin projesi',
    icon: '🏢',
    text: 'Bir müteahhit: "Yeni projemin satışını sana vereyim. Satış ofisi ve maket masrafı senden, komisyon yüksek."',
    ch: [
      {
        l: 'Satış ofisini kur',
        cost: 6000,
        tone: 'risky',
        out: [
          { p: 0.55, t: 'Maket camekana kondu; ilk randevular alındı.', then: 'lv_ch_eml_proje_satti', in: [40, 80] },
          { p: 0.45, t: 'Maket camekana kondu; ilk randevular alındı.', then: 'lv_ch_eml_proje_durdu', in: [40, 80] },
        ],
      },
      { l: 'Masrafa girmem', out: { t: 'Müteahhit başka bir emlakçıyla anlaştı.' } },
    ],
  },
  {
    id: 'lv_ch_eml_proje_satti',
    chain: true,
    lines: ['emlak'],
    title: 'Daireler kapışıldı',
    icon: '🔑',
    text: 'İskân çıktı; satış ofisinde sıra var. Müteahhit komisyonları ödüyor.',
    ch: [{ l: 'Komisyonu al', tone: 'good', out: { t: 'Komisyon {g}. Bölgede "proje satan emlakçı" diye bilinir oldun.', cash: 14000, aw: 5, rep: 2 } }],
  },
  {
    id: 'lv_ch_eml_proje_durdu',
    chain: true,
    lines: ['emlak'],
    title: 'İnşaat durdu',
    icon: '🚧',
    text: 'Belediye ruhsatı askıya aldı, inşaat durdu. Ön satış yaptığın alıcılar seni arıyor.',
    ch: [
      { l: 'Alıcılara dürüstçe anlat', tone: 'good', out: { t: 'Alıcılar kızgın ama sana güvendiler; masraf gitti.', rep: 1, stress: 5 } },
      {
        l: 'Masrafını müteahhitten iste',
        out: [
          { t: 'Müteahhit masrafın yarısını ödedi: {g}.', cash: 3000 },
          { t: 'Müteahhit "ben de battım" dedi.', stress: 3, tone: 'bad' },
        ],
      },
    ],
  },
  {
    id: 'lv_ch_eml_kiraci',
    lines: ['emlak'],
    title: 'Kefilsiz kiracı',
    icon: '🏠',
    text: 'Genç bir çift: "Kefilimiz yok ama ikimizin de düzenli maaşı var." Ev sahibi kararı sana bıraktı.',
    ch: [
      {
        l: 'Güven, sözleşmeyi yap',
        tone: 'good',
        out: [
          { p: 0.75, t: 'Komisyonunu aldın: {g}. Çift çok mutlu.', cash: 3000, then: 'lv_ch_eml_kiraci_iyi', in: [60, 100] },
          { p: 0.25, t: 'Komisyonunu aldın: {g}. Çift çok mutlu.', cash: 3000, then: 'lv_ch_eml_kiraci_kotu', in: [40, 80] },
        ],
      },
      { l: 'Kefil şart', out: { t: 'Çift başka bir emlakçıya gitti.' } },
    ],
  },
  {
    id: 'lv_ch_eml_kiraci_iyi',
    chain: true,
    lines: ['emlak'],
    title: 'Ev sahibi memnun',
    icon: '😊',
    text: 'Ev sahibi aradı: "Kiracılar ayın birinde kirayı yatırıyor, evi de pırıl pırıl tutuyorlar. Diğer dairemi de sana vereceğim."',
    ch: [{ l: 'Yeni portföyü al', tone: 'good', out: { t: 'Yeni daire portföyüne girdi; komisyon: {g}.', cash: 3000, reg: 3, rep: 2 } }],
  },
  {
    id: 'lv_ch_eml_kiraci_kotu',
    chain: true,
    lines: ['emlak'],
    title: 'Kira ödenmiyor',
    icon: '😠',
    text: 'Ev sahibi kızgın: "Kiracılar üç aydır ödemiyor, sen getirdin bunları!"',
    ch: [
      {
        l: 'Arabuluculuk yap',
        out: [
          { p: 0.6, t: 'Çiftle oturup ödeme planı yaptınız; ev sahibi yatıştı.', rep: 1, stress: 4, tone: 'good' },
          { p: 0.4, t: 'Tahliye davası açıldı; ev sahibi seninle çalışmayı bıraktı.', rep: -3, stress: 5, tone: 'bad' },
        ],
      },
      { l: 'Komisyonu iade et', out: { t: 'Komisyonu iade ettin: {g}. Ev sahibi en azından dürüst olduğunu söyledi.', cash: -3000, rep: 1 } },
    ],
  },
];
