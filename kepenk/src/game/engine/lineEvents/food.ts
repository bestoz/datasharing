// Yemek işleri: çiğ köfte, döner, lokanta, pide, waffle, baklava, kıraathane/kafe, fırın
import { and, or, soon, W, type LEv } from './kit';

const bayram = or(soon('bayram', 3), soon('kurban', 3));

export const FOOD_EVENTS: LEv[] = [
  // ================= ÇİĞ KÖFTE =================
  {
    id: 'lv_cig_aci',
    lines: ['cigkofte'],
    title: '"Acısız olsun ama"',
    icon: '🌶️',
    text: [
      '{yasli} tezgaha eğildi: "Evladım midem kaldırmıyor, bana acısız yapar mısın? Torunlar da yiyecek." Arkada sıra var.',
      'Küçük çocuğuyla gelen {adF} Hanım soruyor: "Çocuk da yiyecek, hiç acı koymadan ayrı yoğurabilir misiniz?"',
      'Üniversiteli bir grup gülüşerek geldi: "Abi bize en acısından, ama bir kişiye de acısız. O korkak!"',
    ],
    ch: [
      { l: 'Ayrı bir kap acısız yoğur', h: 'Biraz vakit alır, sıra uzar.', tone: 'good', out: [{ t: 'Acısız çiğ köfteyi beğendiler. "Bundan sonra hep buradan" dediler.', reg: 3, rep: 1, tone: 'good' }, { p: 0.4, t: 'Sırada bekleyen iki kişi söylenerek çıktı ama acısız isteyenler çok memnun.', reg: 2, cash: -300, tone: 'neutral' }] },
      { l: 'Ayranla, nar ekşisiyle acıyı kır', h: 'Pratik çözüm.', out: { t: 'Nar ekşisini bol tuttun, ayranı da ikram ettin. İdare etti.', rep: 1, cash: -150, tone: 'neutral' } },
      { l: '"Tarifimiz böyle, kusura bakma"', out: { t: 'Başka yere gittiler. Usta tarifinden taviz vermedi.', rep: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_cig_yogurma',
    lines: ['cigkofte'],
    title: 'Yoğurmaktan kollar tutuldu',
    icon: '💪',
    text: [
      'Bugün kırk kilo yoğruldu. {eleman} bileklerini ovuşturuyor: "{hitap}, bu iş böyle gitmez. Yoğurma makinesi alsak?"',
      'Akşam kapanışta omuzların sızlıyor. Yan sokaktaki çiğ köfteci makineye geçmiş, "tadı aynı" diyor.',
    ],
    ch: [
      { l: 'Yoğurma makinesi al', cost: 9000, h: 'Hız ve sağlık. Bazı müdavimler "elde yoğrulmuyor" diyebilir.', out: [{ t: 'Makine gürül gürül çalışıyor. Ekip rahatladı, sıra hızlandı.', equip: 15, morale: 8, stress: -4, tone: 'good' }, { p: 0.35, t: 'Hız arttı ama eski bir müdavim "eskisinin tadı yok" diye söylendi.', equip: 15, morale: 6, reg: -2, tone: 'neutral' }] },
      { l: 'Elde yoğurmaya devam, sıra usulü', h: 'Gelenek sürer, yorgunluk da.', out: { t: '"Usta eli" lafı mahallede yayıldı ama ekip yorgun.', rep: 2, morale: -5, stress: 3, tone: 'neutral' } },
      { l: 'Sabahları yoğurmaya bir yardımcı çağır', cost: 3000, out: { t: 'Gündelik bir yardımcı bulundu. Bu ay işler rahatladı.', morale: 5, stress: -2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_cig_isot',
    lines: ['cigkofte'],
    title: 'İsot fiyatı uçtu',
    icon: '🫑',
    harsh: true,
    text: [
      'Urfa\'dan haber var: kuraklık yüzünden isot rekoltesi düştü, fiyatlar %40 arttı. Toptancı "şimdi alırsan eski fiyattan veririm" diyor.',
      'Toptancın aradı: "İsot yok gibi, Maraş biberi de pahalandı. Depoda son çuvallar, ister misin?"',
    ],
    ch: [
      { l: 'Üç aylık isotu şimdi stokla', cost: 7000, h: 'Sonraki aylarda kazandırır.', out: { t: 'Depo doldu. Rakipler zam yaparken sen eski maliyetten devam ediyorsun.', boost: 0.06, days: 75, tone: 'good' } },
      { l: 'Ucuz pul biberle karıştır', h: 'Maliyet düşer, tadı değişebilir.', tone: 'risky', out: [{ t: 'Kimse fark etmedi, maliyet korundu.', cash: 2500, tone: 'good' }, { p: 1.2, t: 'Müdavimler "bu ne, acısı başka" dedi. Bir de kötü yorum düştü.', rep: -4, reg: -3, tone: 'bad' }] },
      { l: 'Fiyatlara küçük zam yap', out: { t: 'Dürüme 10 lira zam geldi. Söylenen oldu ama anlayışla karşılandı.', cash: 1500, reg: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_cig_mac',
    lines: ['cigkofte', 'doner', 'pide'],
    title: 'Maç gecesi toplu sipariş',
    icon: '⚽',
    when: W.haftasonu,
    text: [
      'Telefon çaldı: "Abi biz {nb} gençlik kulübüyüz, maç izliyoruz. Kırk kişilik sipariş, yarım saate yetişir mi?"',
      '{adM} aradı: "Derbi var, evde yirmi beş kişiyiz. Ne varsa gönder, hesabı sonra kapatırız."',
    ],
    ch: [
      { l: 'Kabul et, herkes tezgaha', h: 'Ciro patlar, dükkandaki müşteri bekler.', tone: 'good', out: [{ t: 'Siparişler yetişti, maç başlamadan teslim. Kasaya {g} girdi.', cash: 4500, stress: 4, tone: 'good' }, { p: 0.3, t: 'Yetiştirdin ama dükkandaki müşteriler bekledi, biri söylenerek çıktı. Yine de {g} kazanç.', cash: 3500, rep: -1, stress: 6, tone: 'neutral' }] },
      { l: 'Peşin öde koşuluyla kabul et', out: [{ t: 'Parayı IBAN\'dan attılar, sipariş gitti: {g}.', cash: 4000, stress: 3, tone: 'good' }, { p: 0.5, t: '"Peşin mi? Biz başka yere sorarız" deyip kapattılar.', tone: 'neutral' }] },
      { l: 'Yetiştiremeyiz, kibarca reddet', out: { t: 'Sipariş başka dükkana gitti. Dükkanda sakin bir akşam.', stress: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_cig_challenge',
    lines: ['cigkofte'],
    title: 'En acı çiğ köfte meydan okuması',
    icon: '🔥',
    text: [
      'Takipçisi çok bir yerel fenomen mesaj attı: "Sizde en acı çiğ köfte challenge çekelim mi? Videoda adınız geçer."',
      'Gençler sosyal medyada "acı meydan okuması" başlatmış. Senin dükkanda da çekim yapmak istiyorlar.',
    ],
    ch: [
      { l: 'Özel acı tarif hazırla, çekime ev sahipliği yap', cost: 2500, tone: 'good', out: [{ t: 'Video patladı! Gençler "o acıyı ben de deneyeceğim" diye akın ediyor.', aw: 9, boost: 0.1, days: 25, tone: 'good' }, { p: 0.25, t: 'Video çok izlendi ama bir genç fenalaştı, yorumlarda "sorumsuz dükkan" yazanlar var.', aw: 7, rep: -3, tone: 'neutral' }] },
      { l: 'Sadece bedava dürüm ver, abartmasınlar', out: { t: 'Kısa bir paylaşım yaptılar. Birkaç yeni yüz geldi.', aw: 3, cash: -200, tone: 'neutral' } },
      { l: 'Böyle şeylere gerek yok', out: { t: 'Fenomen başka dükkana gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_cig_etli',
    lines: ['cigkofte'],
    title: '"Eskiden etli yapardınız"',
    icon: '🥩',
    text: [
      '{yasli} göz kırptı: "Bana etlisinden yap evladım, kimseye söylemem. Eskiden Urfa\'da hep etli yerdik."',
      'Bir müşteri ısrar ediyor: "Etli çiğ köfte satsanız kuyruk olur. Gizli gizli yapıyorlar başka yerde."',
    ],
    ch: [
      { l: '"Yasak, sağlığınız için yapmıyoruz" de', tone: 'good', out: { t: 'Kızmadı, "helal olsun dürüst esnafsın" dedi.', rep: 2, tone: 'good' } },
      { l: 'Gizlice az miktar yap', tone: 'risky', h: 'Yakalanırsan ağır ceza.', out: [{ t: 'Müşteri çok memnun kaldı, fazladan bahşiş bıraktı.', cash: 800, tone: 'neutral' }, { p: 0.5, t: 'Bir şikayet üzerine il tarım ekibi geldi. Ağır ceza kesildi, mahallede konuşuluyor.', cash: -14000, rep: -8, tone: 'bad' }] },
      { l: 'Ona özel "usta işi" bol cevizli tarif yap', out: { t: 'Cevizli, bol nar ekşili versiyonu çok sevdi. "Etliyi aratmadı" dedi.', reg: 2, cash: -150, tone: 'good' } },
    ],
  },
  {
    id: 'lv_cig_narEksisi',
    lines: ['cigkofte'],
    title: 'Köyden nar ekşisi',
    icon: '🍷',
    text: [
      'Hatay\'dan gelen {adF} Teyze bidonlarla ev yapımı nar ekşisi getirdi: "Fabrikanınki glikoz şurubu evladım, bunu dene."',
      'Pazarcı bir amca köy usulü kaynatılmış nar ekşisi satıyor. Normalden pahalı ama kokusu bambaşka.',
    ],
    ch: [
      { l: 'Ev yapımına geç, tezgaha "köy nar ekşisi" yaz', cost: 2500, tone: 'good', out: { t: 'Fark hemen anlaşıldı. "Bu nar ekşisi nereden?" diye soran çok.', rep: 3, aw: 2, tone: 'good' } },
      { l: 'Birkaç şişe al, ayrıca sat', cost: 1000, out: [{ t: 'Şişeler iki günde bitti, üstüne kâr kaldı: {g}.', cash: 1800, tone: 'good' }, { p: 0.4, t: 'Şişelerin yarısı satıldı, kalanı dükkanda kullanıldı.', cash: 600, tone: 'neutral' }] },
      { l: 'Fabrikasyondan şaşma', out: { t: 'Teyze omuz silkti, karşıdakine gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_cig_lavas',
    lines: ['cigkofte', 'doner'],
    title: 'Lavaş bitti',
    icon: '🫓',
    text: [
      'Öğle kalabalığı tam başlarken lavaşçı aradı: "Fırın arızalandı, bugün lavaş yok!"',
      'Lavaş servisi gelmedi. Tezgahta son iki paket kaldı, saat daha on iki.',
    ],
    ch: [
      { l: 'Yandaki fırından pahalıya ekmek al', cost: 1200, out: { t: 'Ekmek arası verdin, kimse aç dönmedi.', rep: 1, tone: 'neutral' } },
      { l: 'Porsiyon ve tabakla devam et', out: [{ t: 'Çoğu müşteri tabakla idare etti, bazıları gitti.', cash: -800, tone: 'neutral' }, { p: 0.5, t: '"Dürümsüz çiğ köfte mi olur" deyip giden çok oldu.', cash: -1800, rep: -1, tone: 'bad' }] },
      { l: '{eleman} motorla başka lavaşçıya gitsin', if: W.eleman, out: { t: 'Yarım saatte döndü, sıra biraz uzadı ama kurtardınız.', morale: -2, rep: 1, tone: 'good' } },
    ],
  },

  // ================= DÖNER =================
  {
    id: 'lv_don_ocak',
    lines: ['doner'],
    title: 'Döner ocağı tekliyor',
    icon: '🔥',
    harsh: true,
    text: [
      'Öğle saatinde döner ocağının alevi bir yanıp bir sönüyor. Et bir tarafı kızarmıyor, {eleman} endişeli.',
      'Sabah ocak yakılırken gaz kokusu geldi. Ayar vanası eskimiş gibi.',
    ],
    ch: [
      { l: 'Servisi hemen çağır, ocağı kapat', cost: 3500, tone: 'good', out: { t: 'Usta vanayı değiştirdi. Bir saat kayıp ama içine sindi.', equip: 12, cash: -800, tone: 'good' } },
      { l: 'Akşama kadar idare et', tone: 'risky', out: [{ t: 'Gün kazasız bitti. Akşam ustayı çağırdın.', cash: -3500, equip: 8, tone: 'neutral' }, { p: 0.35, t: 'Et yarım pişti, iki müşteri geri getirdi. Bir de kötü yorum yazıldı.', rep: -4, cash: -3500, tone: 'bad' }] },
      { l: 'Yeni ocak al, eskisini yedek tut', cost: 12000, out: { t: 'Yeni ocak harlı yanıyor, et çok daha güzel kızarıyor.', equip: 25, rep: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_don_yaprak',
    lines: ['doner'],
    title: 'Yaprak döner mi, kıyma mı?',
    icon: '🥙',
    text: [
      'Usta {eleman} bir fikirle geldi: "{hitap}, kıymayı bırakıp yaprak döner açalım. Masraf artar ama müşteri farkı anlar."',
      'Müdavimlerden {adM} lafı dolandırmadan söyledi: "Kıyma döner yemekten sıkıldık, yaprak açsan her gün gelirim."',
    ],
    ch: [
      { l: 'Yaprak dönere geç', cost: 6000, h: 'Kalite artar, maliyet biraz yükselir.', tone: 'good', out: [{ t: 'İlk hafta tadına bakan geri geldi. "Bu mahallenin en iyi dönerci" lafı başladı.', rep: 5, reg: 3, tone: 'good' }, { p: 0.3, t: 'Kalite arttı ama fiyat farkını sevmeyenler oldu. Yine de itibarın yükseldi.', rep: 3, reg: -1, tone: 'neutral' }] },
      { l: 'Önce cuma günleri dene', cost: 1500, out: { t: 'Cuma yaprak döneri kısa sürede bitti. Talep olduğu belli.', rep: 2, aw: 2, tone: 'good' } },
      { l: 'Kıymadan şaşmayalım', out: { t: 'Fiyatlar uygun kaldı, işler eskisi gibi.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_don_gece',
    lines: ['doner', 'pide', 'cigkofte'],
    title: 'Gece yarısı acıkanlar',
    icon: '🌙',
    when: W.ogrenci,
    text: [
      'Kepengi indirmek üzereyken yurttan bir grup öğrenci geldi: "Abi ne olur, sınavdan çıktık, açlıktan ölüyoruz!"',
      'Gece on ikiye geliyor. Kapıda beş altı genç: "Yarım saat daha açık kalır mısın, hepimiz yiyeceğiz."',
    ],
    ch: [
      { l: 'Kepengi kaldır, hepsini doyur', out: { t: 'Gece yarısı kasaya {g} girdi. Gruba "gece kurtarıcısı" diye anılıyorsun.', cash: 1800, aw: 3, stress: 3, tone: 'good' } },
      { l: 'Ne kaldıysa yarı fiyatına ver', out: { t: 'Tezgahta kalanlar bitti, israf olmadı. Öğrenciler çok mutlu.', cash: 700, reg: 2, tone: 'good' } },
      { l: '"Yarın erken açarız"', out: { t: 'Gençler başka yere yürüdü.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_don_usta_transfer',
    lines: ['doner', 'lokanta', 'pide', 'baklava'],
    title: 'Ustana göz koydular',
    icon: '🧑‍🍳',
    when: W.eleman,
    text: [
      '{rakip} senin ustan {eleman} ile konuşmuş: "Bizde iki maaş fazlası var." {eleman} sana dürüstçe anlattı.',
      'Duydun ki {rakip} ustana iş teklif etmiş. {eleman} kararsız, gözlerini kaçırıyor.',
    ],
    ch: [
      { l: 'Maaşına zam yap, kalmasını iste', cost: 4500, tone: 'good', out: { t: '{eleman} elini sıktı: "Burası ekmek yediğim yer." Ekip moralli.', morale: 10, tone: 'good' } },
      { l: 'Sadakatine güven, para verme', tone: 'risky', out: [{ t: '{eleman} kaldı: "Para her şey değil {hitap}."', morale: 2, tone: 'good' }, { p: 0.6, t: '{eleman} gitmedi ama küskün. Moral düştü, işler ağırlaştı.', morale: -12, rep: -1, tone: 'bad' }] },
      { l: 'Ortaklık payı teklif et: kârdan prim', out: { t: 'Kârdan pay alacağını duyunca {eleman} canla başla çalışmaya başladı.', morale: 14, cash: -1500, tone: 'good' } },
    ],
  },
  {
    id: 'lv_don_et',
    lines: ['doner', 'pide', 'lokanta'],
    title: 'Ete zam geldi',
    icon: '🐄',
    harsh: true,
    text: [
      'Et ve Süt Kurumu fiyatları %15 artırdı. Toptancı faturayı uzatırken "daha da artacak" dedi.',
      'Besicilerden haber kötü: yem pahalı, kesim azaldı. Kırmızı et bir haftada %12 zamlandı.',
    ],
    ch: [
      { l: 'Fiyatları zamla aynı oranda artır', out: { t: 'Fiyat tahtası değişti. Söylenen oldu ama kâr marjın korundu.', reg: -2, cash: 1200, tone: 'neutral' } },
      { l: 'Bir süre zammı sen karşıla', tone: 'good', h: 'Kâr azalır, müşteri unutmaz.', out: { t: '"Her yer zam yaptı, burası yapmadı" lafı yayıldı.', cash: -4500, rep: 3, reg: 3, tone: 'good' } },
      { l: 'Porsiyonları biraz küçült', tone: 'risky', out: [{ t: 'Pek fark eden olmadı.', cash: 2000, tone: 'neutral' }, { p: 1.3, t: '"Eskiden dolu dolu koyuyordu" diye yorum yazıldı.', rep: -4, reg: -2, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_don_fabrika',
    lines: ['doner', 'lokanta', 'pide'],
    title: 'Fabrikadan öğle yemeği teklifi',
    icon: '🏭',
    text: [
      'Yakındaki tekstil atölyesinin müdürü geldi: "Altmış işçimiz var. Her gün öğlene paket yemek, aylık ödeme. Yapar mısın?"',
      'Şantiye şefi {adM} Bey: "Kırk kişiyiz, her öğlen sıcak yemek lazım. Fiyat uygunsa uzun soluklu çalışırız."',
    ],
    ch: [
      { l: 'Anlaş, düzenli iş', h: 'Ciro artar, tempo da.', tone: 'good', out: [{ t: 'İlk ayın ödemesi zamanında geldi. Kasaya düzenli para giriyor.', cash: 6000, boost: 0.05, days: 60, stress: 4, tone: 'good' }, { p: 0.3, t: 'İş güzel başladı ama ikinci ay ödeme gecikti. Yine de kârdasın.', cash: 3000, stress: 6, tone: 'neutral' }] },
      { l: 'Yüksek fiyat iste, az kişiye bak', out: [{ t: 'Pazarlık sonrası anlaştınız. Az ama kârlı iş.', cash: 3500, tone: 'good' }, { p: 0.6, t: '"Bu fiyata başkası var" dediler, anlaşma olmadı.', tone: 'neutral' }] },
      { l: 'Kapasitemiz yetmez, geç', out: { t: 'Teklif başka dükkana gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_don_duman',
    lines: ['doner', 'pide', 'balikci', 'lokanta'],
    title: 'Komşular kokudan şikayetçi',
    icon: '💨',
    text: [
      'Üst kattaki {adF} Hanım aşağı indi: "Perdelerim yağ kokuyor! Bacanıza filtre takmazsanız belediyeye yazacağım."',
      'Apartman yöneticisi kapıda: "Duman ve koku yüzünden üç daire şikayet etti. Bir çözüm bulmamız lazım."',
    ],
    ch: [
      { l: 'Filtreli davlumbaz taktır', cost: 8000, tone: 'good', out: { t: 'Koku büyük ölçüde kesildi. Komşular teşekkür etti.', nbr: 6, rep: 2, equip: 5, tone: 'good' } },
      { l: 'Komşulara tatlı götür, idare etsinler', cost: 600, out: [{ t: 'Gönülleri alındı, şimdilik ses yok.', nbr: 3, tone: 'neutral' }, { p: 0.5, t: 'Tatlıyı aldılar ama iki hafta sonra zabıta geldi, uyarı yazdı.', cash: -3000, nbr: -2, tone: 'bad' }] },
      { l: 'Dükkan önceden de vardı, umursama', tone: 'risky', out: [{ t: 'Şikayetler bir süre sonra sustu.', nbr: -3, tone: 'neutral' }, { p: 1.2, t: 'Belediye ceza kesti, komşularla aran iyice bozuldu.', cash: -6000, nbr: -8, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_don_iskender',
    lines: ['doner'],
    title: 'Bursalı müşterinin itirazı',
    icon: '🍽️',
    when: W.buyuk,
    text: [
      'Bursalı bir müşteri İskender\'i yarıda bıraktı: "Bu tereyağı yakılmamış, domates sosu salça gibi. Bursa\'da böyle yapılmaz."',
      'Bir müşteri yorum bıraktı: "İskender diye satılan şey hayal kırıklığı. Yoğurdu ekşi, tereyağı yok."',
    ],
    ch: [
      { l: 'Tarifi baştan düzelt, kaliteli tereyağı al', cost: 3500, tone: 'good', out: { t: 'Yeni İskender\'i deneyen Bursalı geri geldi: "İşte şimdi oldu!"', rep: 4, reg: 2, tone: 'good' } },
      { l: 'Hesabı alma, özür dile', out: { t: 'Müşteri yumuşadı: "Bir daha gelirim, düzeltin ama."', cash: -400, rep: 1, tone: 'neutral' } },
      { l: '"Herkes beğeniyor" de', out: { t: 'Müşteri dudak bükerek çıktı. Akşam bir yıldızlı yorum düştü.', rep: -3, tone: 'bad' } },
    ],
  },

  // ================= LOKANTA =================
  {
    id: 'lv_lok_artan',
    lines: ['lokanta'],
    title: 'Tencerede yemek kaldı',
    icon: '🍲',
    text: [
      'Kapanışa yarım saat var, tencerelerde bir hayli kuru fasulye, pilav ve türlü kaldı.',
      'Bugün yağmur yüzünden az kişi geldi. Ocakta yarım tencere etli nohut, bir tepsi börek duruyor.',
    ],
    ch: [
      { l: 'Camiye, muhtaçlara dağıt', tone: 'good', out: { t: 'İmam efendi teşekkür etti. Mahallede "hayır sahibi lokantacı" diye anılıyorsun.', rep: 3, aw: 2, tone: 'good' } },
      { l: 'Yarın "dünün yemeği" diye indirimle sat', tone: 'risky', out: [{ t: 'Ucuz tabak hemen bitti, israf olmadı: {g}.', cash: 900, tone: 'neutral' }, { p: 0.5, t: 'Bir müşteri "bayat yemek satıyorlar" diye yazdı.', rep: -3, risk: 6, tone: 'bad' }] },
      { l: 'Ekibe paylaştır, eve götürsünler', if: W.eleman, out: { t: 'Çalışanlar evlerine sıcak yemek götürdü, moralleri yerinde.', morale: 6, tone: 'good' } },
    ],
  },
  {
    id: 'lv_lok_defter',
    lines: ['lokanta', 'kahve'],
    title: 'Esnafın veresiye defteri',
    icon: '📒',
    text: [
      'Çarşı esnafından {adM} usta geldi: "Bizim beş kişi her gün burada yiyor. Ay sonu topluca ödesek, deftere yazsan?"',
      'Komşu dükkanlar öneriyor: "Esnaf olarak aylık hesap açalım, her gün para saymak zor oluyor."',
    ],
    ch: [
      { l: 'Defter aç, ay sonu toplu tahsil', tone: 'good', out: [{ t: 'Esnaf her gün geliyor. Ay sonu hesaplar kapandı: {g}.', cash: 3500, reg: 4, nbr: 4, tone: 'good' }, { p: 0.25, t: 'Çoğu ödedi ama biri "ayın 15\'inde öderim" diye uzattı.', cash: 1500, reg: 3, nbr: 2, tone: 'neutral' }] },
      { l: 'Sadece güvendiğin üç dükkana aç', out: { t: 'Küçük ama sağlam bir müşteri çevresi oldu.', reg: 2, nbr: 2, tone: 'good' } },
      { l: 'Peşin çalışıyoruz', out: { t: 'Esnaf biraz bozuldu ama anlayışla karşıladı.', nbr: -2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_lok_cenaze',
    lines: ['lokanta', 'pide', 'firin'],
    title: 'Taziye yemeği siparişi',
    icon: '🕊️',
    text: [
      'Mahallenin yaşlılarından {yasli} vefat etmiş. Ailesi geldi: "Taziyeye gelenlere yemek verelim, 150 kişilik olur mu?"',
      'Cami cemaatinden haber: yarın öğle namazından sonra lokma ve yemek dağıtılacak, aile senden istiyor.',
    ],
    ch: [
      { l: 'Üstlen, özenle hazırla', h: 'Yoğun bir gün, iyi kazanç.', tone: 'good', out: { t: 'Yemekler zamanında, sıcacık dağıtıldı. Aile çok teşekkür etti: {g}.', cash: 5000, rep: 3, stress: 4, tone: 'good' } },
      { l: 'Maliyetine yap, kâr alma', tone: 'good', out: { t: 'Aile ağladı: "Allah razı olsun." Mahalle bu jesti konuşuyor.', cash: 800, rep: 6, nbr: 3, tone: 'good' } },
      { l: 'Kapasitemiz yetmez', out: { t: 'Aile başka bir yere yöneldi.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_lok_asci',
    lines: ['lokanta'],
    title: 'Aşçı kazanın başında yok',
    icon: '👨‍🍳',
    when: W.eleman,
    harsh: true,
    text: [
      'Sabah yedide aşçın {eleman} aradı: "Annem hastaneye kaldırıldı, bugün gelemiyorum." Tencereler soğuk.',
      '{eleman} sabah gelmedi, telefonu da kapalı. Öğlene üç saat var, menüde sekiz çeşit yemek yazıyor.',
    ],
    ch: [
      { l: 'Önlüğü sen bağla, menüyü daralt', out: { t: 'Dört çeşitle idare ettin. Yorucu ama gün kurtuldu.', stress: 7, cash: -1000, tone: 'neutral' } },
      { l: 'Gündelikçi aşçı çağır', cost: 2500, out: [{ t: 'Gelen usta işini bildi, müşteri farkı anlamadı.', tone: 'good' }, { p: 0.4, t: 'Gelen aşçının yemekleri tuzlu oldu, şikayet geldi.', rep: -2, tone: 'bad' }] },
      { l: 'Önce sen idare et, {eleman} gününü kesme', tone: 'good', out: { t: 'Akşam {eleman} aradı, ailevi bir sıkıntısı varmış. Gününü kesmediğini duyunca çok duygulandı; ekip bunu unutmayacak.', morale: 10, cash: -1500, stress: 4, tone: 'good' } },
    ],
  },
  {
    id: 'lv_lok_cuma',
    lines: ['lokanta'],
    title: 'Cuma fasulye geleneği',
    icon: '🫘',
    text: [
      'Müdavimlerden {yasli} önerdi: "Eskiden cuma namazından sonra kuru fasulye pilav yenirdi. Sen de başlatsana."',
      '{eleman} fikir attı: "Her gün aynı menü yerine haftanın her günü bir klasik yapalım: cuma fasulye, çarşamba mantı…"',
    ],
    ch: [
      { l: 'Haftalık klasik menü tahtası as', cost: 800, tone: 'good', out: { t: 'Cuma günleri kuyruk oluyor! "Fasulye günü" mahallede gelenek oldu.', reg: 4, aw: 3, boost: 0.06, days: 45, tone: 'good' } },
      { l: 'Sadece cuma fasulyesi yap', out: { t: 'Cumaları dükkan doluyor.', reg: 2, tone: 'good' } },
      { l: 'Menü böyle iyi', out: { t: 'Değişiklik yapmadın.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_lok_tup',
    lines: ['lokanta', 'pide', 'kahve', 'waffle'],
    title: 'Tüp bitti, öğle kalabalığı geliyor',
    icon: '🧯',
    text: [
      'Saat on bir buçuk. Ocak söndü: tüp bitmiş, yedek de boş çıktı. Tüpçü "bir saate gelirim" diyor.',
      'Ocakların biri tükürür gibi yanıyor, gaz azalmış. Öğle yemeği yarım saat sonra.',
    ],
    ch: [
      { l: 'Komşudan ödünç tüp iste', out: [{ t: 'Komşu esnaf tüpünü getirdi: "Yarın sen bize çay ısmarlarsın."', nbr: 2, tone: 'good' }, { p: 0.4, t: 'Komşunun da tüpü yokmuş. Öğle yarım saat gecikti.', cash: -1200, tone: 'bad' }] },
      { l: 'Acil tüpçüye fazla ver, hemen gelsin', cost: 600, out: { t: 'Tüp on dakikada geldi.', tone: 'neutral' } },
      { l: 'Doğalgaza geçmek için başvur', cost: 7000, h: 'Bir daha bu dert olmaz.', out: { t: 'Doğalgaz bağlandı. Hem ucuz hem dertsiz.', equip: 10, stress: -2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_lok_belediye',
    lines: ['lokanta', 'doner'],
    title: 'Belediye ekiplerine yemek ihalesi',
    icon: '📄',
    text: [
      'Belediye temizlik ekiplerinin öğle yemeği için küçük bir ihale açılmış. Şartname ağır ama iş düzenli.',
      'Zabıta amiri yemekte söyledi: "Ekiplerin yemeği için teklif topluyoruz, sen de ver."',
    ],
    ch: [
      { l: 'Teklif dosyası hazırla', cost: 1500, tone: 'risky', out: [{ t: 'İhaleyi kazandın! Altı aylık düzenli iş: {g} ilk ödeme.', cash: 8000, boost: 0.04, days: 120, stress: 3, tone: 'good' }, { p: 1.4, t: 'İhaleyi daha düşük fiyat veren bir firma aldı.', tone: 'neutral' }] },
      { l: 'Zahmetine değmez', out: { t: 'İhaleye girmedin.', tone: 'neutral' } },
    ],
  },

  // ================= PİDE =================
  {
    id: 'lv_pide_odun',
    lines: ['pide', 'firin'],
    title: 'Odun pahalandı',
    icon: '🪵',
    text: [
      'Odun tedarikçisi fiyatı ikiye katladı: "Orman izinleri kısıldı, meşe bulunmuyor."',
      'Bu kış odun hem pahalı hem nemli geliyor. Fırın geç ısınıyor, hamurlar bekliyor.',
    ],
    ch: [
      { l: 'Pahalı da olsa meşe odunu al', cost: 4000, h: 'Taş fırın lezzeti korunur.', out: { t: '"Odun ateşinde pişmiş" lezzetinden taviz vermedin. Müdavimler fark ediyor.', rep: 2, reg: 2, tone: 'good' } },
      { l: 'Doğalgazlı fırına dönüştür', cost: 15000, out: [{ t: 'Isı sabit, maliyet düştü. Çoğu müşteri farkı anlamadı.', equip: 15, cash: 2000, tone: 'good' }, { p: 0.5, t: 'Maliyet düştü ama eski müdavimler "odun kokusu yok" diye söyleniyor.', equip: 15, reg: -3, tone: 'neutral' }] },
      { l: 'Ucuz, nemli odunla idare et', tone: 'risky', out: [{ t: 'Biraz duman oldu ama idare ettiniz.', tone: 'neutral' }, { p: 0.6, t: 'Pideler hamur kaldı, iki iade geldi. Fırın da isten karardı.', rep: -3, equip: -6, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_pide_evden',
    lines: ['pide', 'firin'],
    title: '"Evden getirdik, pişirir misin?"',
    icon: '🥘',
    text: [
      '{adF} Hanım elinde koca bir tepsiyle geldi: "Kıymasını evde hazırladım, sadece fırınında pişir. Eskiden fırınlar pişirirdi."',
      'Mahalleden iki kadın tepsi tepsi börek ve güveç getirdi: "Bayram için, fırınında pişirir misin evladım?"',
    ],
    ch: [
      { l: 'Küçük bir ücretle pişir', out: { t: 'Tepsiler kızarıp gitti. Mahallede "eski usul fırın" lafı yayıldı.', cash: 400, reg: 3, aw: 2, tone: 'good' } },
      { l: 'Bedava pişir, hatır için', tone: 'good', out: { t: 'Kadınlar dualar etti, ertesi gün ailece pide yemeye geldiler.', reg: 4, rep: 2, tone: 'good' } },
      { l: 'Fırın yoğun, kabul edemeyiz', out: { t: 'Kadınlar biraz bozuldu.', reg: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_pide_karadeniz',
    lines: ['pide'],
    title: 'Karadenizli müşterinin hükmü',
    icon: '🌊',
    text: [
      'Trabzonlu bir müşteri pidesini inceledi: "Bu pide değil uşağum! Kuymak gibi tereyağı, köy peyniri olacak, ucunda yumurta."',
      'Rizeli {adM} Bey her hafta geliyor ama hep söyleniyor: "Bir gün de bizim usul kaşarlı yumurtalı yapsan…"',
    ],
    ch: [
      { l: 'Menüye "Karadeniz usulü" pide ekle', cost: 2000, tone: 'good', out: { t: 'Yeni pide tuttu! Karadenizli müşteriler arkadaşlarını getiriyor.', rep: 3, aw: 3, boost: 0.05, days: 40, tone: 'good' } },
      { l: 'Ona özel bir tane yap', out: { t: '"Hah, işte şimdi pide oldu" dedi, bahşiş bıraktı.', reg: 2, cash: 200, tone: 'good' } },
      { l: '"Bizim usul böyle"', out: { t: 'Müşteri omuz silkti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_pide_motor',
    lines: ['pide', 'doner', 'cigkofte', 'lokanta'],
    title: 'Paket servis motoru kaza yaptı',
    icon: '🛵',
    harsh: true,
    when: W.eleman,
    text: [
      'Kuryen {eleman} aradı, sesi titriyor: "Abi kaygan yolda düştüm, ben iyiyim ama motor ve paketler perişan."',
      'Yağmurlu akşam: paket servis motoru kavşakta bir araca sürtmüş. Kuryende sıyrıklar var, motorun farı kırık.',
    ],
    ch: [
      { l: 'Hastaneye götür, motoru tamir ettir', cost: 4500, tone: 'good', out: { t: '{eleman} birkaç günde toparlandı. "Patron gibi patron" diyor.', morale: 8, tone: 'good' } },
      { l: 'Siparişleri yeniden hazırla, gönder', cost: 1200, out: { t: 'Müşteriler geç ama sıcak yemeğine kavuştu.', rep: 1, tone: 'neutral' } },
      { l: 'Masrafı kuryenin maaşından kes', tone: 'bad', out: { t: '{eleman} sesini çıkarmadı ama ekibin morali yerle bir.', morale: -14, cash: 1500, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_pide_cuma',
    lines: ['pide', 'firin'],
    title: 'Cuma çıkışı hayır lokması',
    icon: '🕌',
    text: [
      'Cami derneğinden {adM} Bey: "Cumadan sonra cemaate lahmacun dağıtacağız, hayır sahibi bir aile ödüyor. 200 tane çıkar mı?"',
      'Bir hayırsever geldi: "Rahmetli babam için cuma çıkışı pide dağıtılsın istiyorum. Siz hazırlar mısınız?"',
    ],
    ch: [
      { l: 'Kabul et, sabahtan hazırlan', tone: 'good', out: { t: 'Cemaat afiyetle yedi, hayırsever çok memnun kaldı: {g}.', cash: 4000, aw: 3, stress: 3, tone: 'good' } },
      { l: 'Sen de yarısını hayra kat', tone: 'good', out: { t: 'Hayırsever duygulandı. Cami çıkışında herkes adını anıyor.', cash: 1500, rep: 5, aw: 3, tone: 'good' } },
      { l: 'Bu kadarını yetiştiremeyiz', out: { t: 'Sipariş başka fırına gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_pide_kiyma',
    lines: ['pide', 'doner'],
    title: 'Şüpheli ucuz kıyma',
    icon: '⚠️',
    text: [
      'Tanımadığın bir kamyonetçi: "Kıymayı piyasanın yarı fiyatına veririm, faturasız ama malım temiz."',
      'Yeni bir tedarikçi kartvizit bıraktı: "Her şey yarı fiyat." Faturasında menşei yazmıyor.',
    ],
    ch: [
      { l: 'Kesinlikle hayır', tone: 'good', out: { t: 'Kamyonetçi homurdanarak gitti. İki hafta sonra bir lokantada at eti skandalı haberlerde.', rep: 1, tone: 'good' } },
      { l: 'Bir kere dene', tone: 'risky', out: [{ t: 'Maliyetin düştü, kimse bir şey fark etmedi: {g}.', cash: 2500, risk: 8, tone: 'neutral' }, { p: 0.8, t: 'Tarım il müdürlüğü numune aldı: et karışık çıktı! Ağır ceza ve gazetede adın.', cash: -18000, rep: -12, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_pide_tas',
    lines: ['pide', 'firin'],
    title: 'Fırın taşı çatladı',
    icon: '🧱',
    harsh: true,
    text: [
      'Sabah fırını yakarken bir çıtırtı duydun: taban taşı ortadan çatlamış. Pideler bir taraftan yanıyor.',
      '{eleman} küreği bıraktı: "{hitap}, taş çatlamış. Böyle pişirirsek altları kömür olur."',
    ],
    ch: [
      { l: 'Ustayı çağır, taşı yenilet', cost: 9000, h: 'İki gün kapalı.', out: { t: 'Yeni ateş tuğlası döşendi. Fırın eskisinden iyi.', equip: 20, close: 2, tone: 'good' } },
      { l: 'Çatlak tarafı kullanmadan devam et', tone: 'risky', out: [{ t: 'Yarım fırınla idare ettiniz, sıra uzadı.', cash: -2000, equip: -5, tone: 'neutral' }, { p: 0.5, t: 'Çatlak büyüdü, fırın bir hafta kapandı.', cash: -9000, close: 5, equip: 10, tone: 'bad' }] },
    ],
  },

  // ================= WAFFLE =================
  {
    id: 'lv_waf_cikolata',
    lines: ['waffle'],
    title: 'Çikolata mı, kakaolu krema mı?',
    icon: '🍫',
    text: [
      'Toptancı yeni katalog getirdi: Belçika çikolatası pahalı, "kakaolu krema" yarı fiyatına. "Kimse farkı anlamaz" diyor.',
      'Bir müşteri waffle\'ı yerken yüzünü buruşturdu: "Bu çikolata değil, yağlı krema."',
    ],
    ch: [
      { l: 'Gerçek Belçika çikolatasına geç', cost: 5000, tone: 'good', out: { t: '"Çikolatası gerçek" lafı yayıldı, fotoğraf paylaşan çok.', rep: 4, aw: 3, tone: 'good' } },
      { l: 'İkisini de sun, fiyat farkıyla', out: { t: 'Müşterilerin çoğu "premium çikolata"yı seçiyor. Fark kâra dönüştü.', cash: 1800, rep: 1, tone: 'good' } },
      { l: 'Ucuz kremayla devam', tone: 'risky', out: [{ t: 'Maliyet düşük kaldı.', cash: 1200, tone: 'neutral' }, { p: 0.8, t: 'Bir yemek sayfası "sahte çikolata" diye paylaştı. Puanın düştü.', rep: -5, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_waf_fenomen',
    lines: ['waffle', 'baklava', 'kahve', 'butik', 'cicekci'],
    title: 'Fenomen bedava istiyor',
    icon: '📸',
    text: [
      '{ad} adında, 80 bin takipçili biri kapıda: "Bana bir {urun} hediye ederseniz hikayede paylaşırım."',
      'Bir sosyal medya fenomeni mesaj attı: "İşbirliği yapalım mı? Ürünleriniz karşılığında tanıtım."',
    ],
    ch: [
      { l: 'Hediye et, güzel paylaşsın', cost: 600, out: [{ t: 'Paylaşım iyi gitti, gençler "o dükkan" diye gelmeye başladı.', aw: 6, boost: 0.06, days: 20, tone: 'good' }, { p: 0.6, t: 'Hikaye 24 saat durdu, birkaç kişi geldi o kadar.', aw: 2, tone: 'neutral' }] },
      { l: 'Ücretli, profesyonel anlaşma yap', cost: 4000, out: [{ t: 'Profesyonel çekim yapıldı, video viral oldu!', aw: 10, boost: 0.1, days: 30, tone: 'good' }, { p: 0.5, t: 'Video güzeldi ama beklenen etkiyi yapmadı.', aw: 4, tone: 'neutral' }] },
      { l: 'Kibarca reddet', out: { t: 'Fenomen dudak büktü, "bu devirde reklamsız olmaz" dedi.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_waf_sahil',
    lines: ['waffle', 'kahve', 'balikci'],
    title: 'Yaz akşamı kalabalığı',
    icon: '🌅',
    when: W.yaz,
    text: [
      'Yaz akşamları sahil ve park dolup taşıyor. {eleman} soruyor: "Kapanışı gece yarısına uzatsak mı?"',
      'Hava sıcak, akşam yürüyüşçüleri çok. Belediye kaldırım işgaline yaz boyunca izin vermiş.',
    ],
    ch: [
      { l: 'Dışarıya masa koy, geç kapat', cost: 2500, tone: 'good', out: { t: 'Masalar bir an bile boş kalmıyor. Yaz cirosu uçtu.', boost: 0.12, days: 45, stress: 4, morale: -3, tone: 'good' } },
      { l: 'Sadece hafta sonları uzat', out: { t: 'Hafta sonları dolu, ekip yorulmadı.', boost: 0.05, days: 45, tone: 'good' } },
      { l: 'Saatler aynı kalsın', out: { t: 'Kalabalık başka dükkanlara aktı.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_waf_alerji',
    lines: ['waffle', 'baklava', 'firin'],
    title: 'Fındık alerjisi',
    icon: '🥜',
    text: [
      'Bir anne kızını gösterdi: "Fındık alerjisi var, hiç bulaşmadan hazırlayabilir misiniz? Yoksa hastanelik oluyoruz."',
      'Genç bir adam sordu: "Fıstık ve fındık alerjim var. Aynı tezgahta mı hazırlıyorsunuz?"',
    ],
    ch: [
      { l: 'Ayrı tezgah ve temiz aletle hazırla', tone: 'good', out: { t: 'Anne çok rahatladı. Alerjisi olan aileler arasında adın geçmeye başladı.', rep: 3, reg: 2, tone: 'good' } },
      { l: '"Garanti veremeyiz" de, dürüst ol', out: { t: 'Teşekkür edip gittiler. Dürüstlüğünü takdir ettiler.', rep: 1, tone: 'neutral' } },
      { l: '"Bir şey olmaz" deyip hazırla', tone: 'bad', out: [{ t: 'Şanslıydınız, bir şey olmadı.', tone: 'neutral' }, { p: 0.6, t: 'Çocuk kaşındı, acile gittiler. Aile şikayetçi oldu.', rep: -8, cash: -5000, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_waf_cilek',
    lines: ['waffle'],
    title: 'Kışın çilek pahası',
    icon: '🍓',
    when: W.kis,
    text: [
      'Kış ortası, çileğin kilosu üç katına çıktı. Müşteriler hâlâ "bol çilekli" istiyor.',
      'Seradan gelen çilekler hem pahalı hem tatsız. Toptancı "ithal var, daha da pahalı" diyor.',
    ],
    ch: [
      { l: 'Kış menüsü: muz, kestane, portakal', cost: 800, tone: 'good', out: { t: 'Kış tatları tuttu! Kestane kremalı yenilik çok sevildi.', rep: 2, aw: 2, tone: 'good' } },
      { l: 'Çileği pahalı da olsa al, fiyatı artır', out: { t: 'Çilek sevenler zamlı fiyata razı.', cash: 800, reg: -1, tone: 'neutral' } },
      { l: 'Az çilek koy, fiyatı koru', out: { t: '"Çilek dediğin üç tane" yorumu geldi.', rep: -2, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_waf_dogumgunu',
    lines: ['waffle', 'baklava', 'firin'],
    title: 'Doğum günü siparişi',
    icon: '🎂',
    text: [
      '{adF} Hanım: "Oğlumun doğum günü cumartesi, otuz çocuk gelecek. Hepsine özel hazırlar mısınız?"',
      'Bir okul öğretmeni aradı: "Sınıfımızda üç çocuğun doğum günü var, ortak kutlama yapacağız."',
    ],
    ch: [
      { l: 'Kabul et, süsleyip götür', cost: 800, tone: 'good', out: { t: 'Çocuklar bayıldı, veliler kartını istedi: {g}.', cash: 3200, aw: 4, tone: 'good' } },
      { l: 'Sadece dükkandan teslim', out: { t: 'Sipariş hazır alındı: {g}.', cash: 2200, tone: 'good' } },
      { l: 'Cumartesi zaten yoğunuz', out: { t: 'Başka bir yere sipariş verdiler.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_waf_yenitat',
    lines: ['waffle', 'kahve', 'baklava'],
    title: 'Trend tat fikri',
    icon: '✨',
    text: [
      '{eleman} telefonunu uzattı: "{hitap}, her yerde Dubai çikolatası var. Biz de yapsak, sıra olur!"',
      'Gençler sürekli soruyor: "Lotuslu var mı? Fıstık kremalı?" Rakip menüye eklemiş.',
    ],
    ch: [
      { l: 'Hemen menüye ekle', cost: 3500, out: [{ t: 'Trend tuttu! Fotoğraf çekmek için kuyruk var.', aw: 6, boost: 0.1, days: 30, tone: 'good' }, { p: 0.4, t: 'İlk hafta yoğun, sonra trend söndü. Malzeme elde kaldı.', aw: 3, cash: -1500, tone: 'neutral' }] },
      { l: 'Önce hafta sonu dene', cost: 1000, out: { t: 'Hafta sonu bitti, talep olduğu belli oldu.', aw: 2, cash: 1200, tone: 'good' } },
      { l: 'Klasiklerimizle devam', out: { t: 'Trend kaçtı ama klasikler satıyor.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_waf_makine',
    lines: ['waffle'],
    title: 'Waffle makinesi ısınmıyor',
    icon: '⚡',
    harsh: true,
    text: [
      'Makinelerin biri yarım pişiriyor, rezistans gitmiş olabilir. Kuyruk uzuyor.',
      'Sabah açılışta ikinci makine hiç ısınmadı. Tek makineyle akşamı çıkarmak zor.',
    ],
    ch: [
      { l: 'Yeni makine al', cost: 7000, tone: 'good', out: { t: 'Yeni makine daha hızlı, kuyruk eridi.', equip: 20, tone: 'good' } },
      { l: 'Tamirciye götür', cost: 2000, out: [{ t: 'Rezistans değişti, makine çalışıyor.', equip: 10, tone: 'good' }, { p: 0.4, t: 'Tamirci üç gün tuttu, tek makineyle idare ettiniz.', equip: 8, cash: -1500, tone: 'neutral' }] },
      { l: 'Tek makineyle idare et', out: { t: 'Sıra uzadı, beklemekten sıkılan gitti.', cash: -2000, rep: -1, tone: 'bad' } },
    ],
  },

  // ================= BAKLAVA =================
  {
    id: 'lv_bak_bayram',
    lines: ['baklava'],
    title: 'Bayram öncesi sipariş yağmuru',
    icon: '🎁',
    when: bayram,
    w: 6,
    cd: 25,
    text: [
      'Bayrama iki gün var. Telefon susmuyor: kilo kilo baklava, şöbiyet, sarma siparişi. Tepsiler yetmiyor.',
      'Bayram arifesi! Kapıda sıra sokağa taştı. {eleman} "{hitap}, şerbet yetişmiyor" diye bağırıyor.',
    ],
    ch: [
      { l: 'Gece mesaisi, ekstra usta çağır', cost: 4000, tone: 'good', out: { t: 'Bütün siparişler yetişti. Bayram kasası: {g}.', cash: 14000, stress: 8, morale: -4, tone: 'good' } },
      { l: 'Kapasite kadar al, gerisini reddet', out: { t: 'Herkese yetişemedin ama işçilik kusursuz: {g}.', cash: 7000, rep: 1, tone: 'good' } },
      { l: 'Herkese evet de, yetiştiremezsen bakarız', tone: 'risky', out: [{ t: 'Bir mucize oldu, hepsi yetişti: {g}.', cash: 15000, stress: 12, tone: 'good' }, { p: 1.2, t: 'Siparişlerin yarısı gecikti, şerbeti çekmemiş baklava gitti. Şikayet yağdı.', cash: 8000, rep: -6, stress: 12, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bak_fistik',
    lines: ['baklava', 'kuruyemis'],
    title: 'Antep fıstığı rekor kırdı',
    icon: '🟢',
    harsh: true,
    text: [
      'Gaziantep\'ten haber: rekolte düşük, fıstığın kilosu bir haftada %35 arttı.',
      'Toptancı fıstık faturasını uzattı: "Kusura bakma, ihracat talebi var, fiyat her gün değişiyor."',
    ],
    ch: [
      { l: 'Kaliteden ödün verme, fiyata yansıt', out: { t: 'Fiyat arttı ama müşteri kaliteyi biliyor.', reg: -1, cash: 1000, tone: 'neutral' } },
      { l: 'Cevizli çeşitleri öne çıkar', tone: 'good', out: { t: 'Cevizli baklava kampanyası tuttu, fıstık maliyeti dengelendi.', cash: 1500, aw: 2, tone: 'good' } },
      { l: 'Boyalı ucuz fıstık kullan', tone: 'risky', out: [{ t: 'Maliyet düştü, fark edilmedi.', cash: 3000, tone: 'neutral' }, { p: 1.5, t: '"Fıstığı boyalı" diye ifşa edildin! Gaziantepli müşteriler yerden yere vurdu.', rep: -10, reg: -4, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bak_usta',
    lines: ['baklava', 'firin'],
    title: 'Eski usta hamur açmayı öğretmek istiyor',
    icon: '👴',
    text: [
      'Emekli baklava ustası {yasli} uğradı: "Kırk kat yufkayı oklavayla açmayı bilen kalmadı. Sana öğreteyim, ücretini de istemem, ama çırağın olsun."',
      'Gaziantepli bir usta mahalleye taşınmış: "Haftada iki gün gelir, ekibine incecik hamur açmayı öğretirim."',
    ],
    ch: [
      { l: 'Kabul et, ustaya hediyesini ver', cost: 3000, tone: 'good', out: { t: 'Hamurlar tül gibi oldu. "Burada baklava ağızda dağılıyor" diyorlar.', rep: 5, morale: 6, tone: 'good' } },
      { l: 'Sadece bir gün gelsin', out: { t: 'Birkaç püf noktası öğrendiniz.', rep: 2, tone: 'good' } },
      { l: 'Hazır yufkayla devam', out: { t: 'Usta üzüldü: "Zanaat ölüyor evladım."', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_kurumsal',
    lines: ['baklava', 'kuruyemis'],
    title: 'Şirketten toplu hediye siparişi',
    icon: '🏢',
    text: [
      'Bir şirketin satın almacısı aradı: "Müşterilerimize hediye, 200 kutu. Logomuzu kutuya basabilir misiniz?"',
      'Yılbaşı öncesi bir banka şubesi kurumsal hediye istiyor: "Faturalı, zamanında teslim şart."',
    ],
    ch: [
      { l: 'Logolu kutu bastır, teslim et', cost: 4000, tone: 'good', out: [{ t: 'Teslimat kusursuz. Şirket "her bayram sizden" dedi: {g}.', cash: 12000, aw: 3, stress: 5, tone: 'good' }, { p: 0.3, t: 'Teslimat yetişti ama ödeme 60 gün vadeli çıktı. Yine de kâr: {g}.', cash: 7000, stress: 6, tone: 'neutral' }] },
      { l: 'Logosuz, standart kutuyla teklif ver', out: [{ t: 'Kabul ettiler: {g}.', cash: 6000, tone: 'good' }, { p: 0.6, t: '"Logolu istiyoruz" deyip başka yere verdiler.', tone: 'neutral' }] },
      { l: 'Bu kadar büyük iş bize göre değil', out: { t: 'Teklifi geri çevirdin.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_serbet',
    lines: ['baklava'],
    title: '"Şerbeti çok ağır"',
    icon: '🍯',
    text: [
      'Bir müşteri yorumladı: "Baklava şerbete boğulmuş, bir dilimden sonra yenmiyor."',
      '{yasli}: "Evladım şerbet çok koyu, eskiden böyle değildi. Biraz hafiflet."',
    ],
    ch: [
      { l: 'Tarifi hafiflet, tadım günü yap', cost: 1200, tone: 'good', out: { t: 'Hafif şerbetli baklava çok beğenildi.', rep: 3, aw: 2, tone: 'good' } },
      { l: '"Az şerbetli" seçeneği sun', out: { t: 'Müşteriler kendi tercihini seçebiliyor, memnuniyet arttı.', rep: 2, tone: 'good' } },
      { l: 'Değiştirme, usta tarifi', out: { t: 'Şerbet sevenler memnun, sevmeyenler gelmiyor.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_vitrin',
    lines: ['baklava', 'kasap', 'balikci'],
    title: 'Sıcakta ürünler bozuluyor',
    icon: '🌡️',
    when: W.yaz,
    harsh: true,
    text: [
      'Sıcaklık 38 derece. Vitrindeki ürünler terlemeye başladı, eski soğutucu yetmiyor.',
      'Elektrik kesintisi sonrası soğutucu geç toparlandı. Bazı ürünlerin rengi döndü.',
    ],
    ch: [
      { l: 'Yeni soğutmalı vitrin al', cost: 14000, tone: 'good', out: { t: 'Ürünler her zaman taze görünüyor. Fire azaldı.', equip: 20, risk: -10, tone: 'good' } },
      { l: 'Bozulanları at, eskisiyle devam', cost: 2000, out: { t: 'Kaybı kabullendin, ürünler sağlıklı kaldı.', risk: -4, tone: 'neutral' } },
      { l: 'İndirimle hemen sat', tone: 'risky', out: [{ t: 'Ucuza da olsa satıldı.', cash: 800, tone: 'neutral' }, { p: 0.6, t: 'Bir müşteri midesi bozulduğunu söyleyip şikayet etti.', rep: -5, risk: 10, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bak_soz',
    lines: ['baklava', 'cicekci'],
    title: 'Kız isteme siparişi',
    icon: '💍',
    text: [
      'Heyecanlı bir genç geldi: "Yarın kız istemeye gidiyoruz. En güzelinden, gümüş tepside olsun. Annem çok titizdir."',
      '{adF} Hanım: "Oğlumun söz merasimi var. Kurdeleli, özel paketli, isimli bir şey olsun."',
    ],
    ch: [
      { l: 'Özel tepsi ve süsleme yap', cost: 700, tone: 'good', out: { t: 'Kız evi tepsiye bayılmış! Düğün siparişini de sana vereceklermiş: {g}.', cash: 3500, aw: 3, reg: 2, tone: 'good' } },
      { l: 'Standart paket yeter', out: { t: 'Sipariş teslim edildi: {g}.', cash: 1800, tone: 'neutral' } },
    ],
  },

  // ================= KIRAATHANE / KAFE =================
  {
    id: 'lv_kah_tavla',
    lines: ['kahve'],
    title: 'Tavla turnuvası',
    icon: '🎲',
    text: [
      'Müdavimlerden {yasli}: "Mahallenin en iyi tavlacısı kim, bir turnuva yapalım. Ödül olarak bir ay bedava çay koy."',
      'Gençler ve emekliler arasında tavla atışması büyüdü. Herkes "turnuva olsun" diyor.',
    ],
    ch: [
      { l: 'Turnuva düzenle, kupa al', cost: 1500, tone: 'good', out: { t: 'Final gecesi kıraathane tıklım tıklım! Çay ocağı hiç durmadı: {g}.', cash: 2500, aw: 5, reg: 4, tone: 'good' } },
      { l: 'Sadece bir pazar akşamı yapın', out: { t: 'Küçük ama keyifli bir akşam oldu.', reg: 2, cash: 600, tone: 'good' } },
      { l: 'Kumar havası olmasın', out: { t: 'Turnuva fikri unutuldu.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kah_emekli',
    lines: ['kahve'],
    title: 'Bir çayla bütün gün',
    icon: '🫖',
    text: [
      'Emekliler sabah dokuzda geliyor, akşama kadar tek çayla oturuyor. Masalar dolu ama kasa boş.',
      'Gençler oturacak yer bulamayıp gidiyor; köşedeki masalarda aynı amcalar saatlerdir okey oynuyor.',
    ],
    ch: [
      { l: 'Masa başı en az iki çay kuralı', tone: 'risky', out: [{ t: 'Çoğu itiraz etmedi, kasa toparlandı.', cash: 1500, reg: -2, tone: 'neutral' }, { p: 0.6, t: 'Amcalar küstü, başka kahveye geçtiler. Mahalle "parayı seviyor" dedi.', reg: -6, rep: -3, tone: 'bad' }] },
      { l: 'Emeklilere sabah indirimli çay saati', tone: 'good', out: { t: 'Sabahlar dolu, öğleden sonra masalar gençlere kaldı.', reg: 3, cash: 600, tone: 'good' } },
      { l: 'Kıraathane budur, karışma', out: { t: 'Amcalar mutlu. Mahallenin buluşma yeri olmaya devam ediyorsun.', reg: 2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kah_tv',
    lines: ['kahve'],
    title: 'Derbi öncesi televizyon bozuldu',
    icon: '📺',
    harsh: true,
    text: [
      'Akşam derbi var, kıraathanenin televizyonunda çizgiler çıkmaya başladı. Müdavimler şimdiden yer kaptı.',
      'Maç yayınına bir saat var, uydu alıcısı yanmış. Kapıda forma giymiş otuz kişi.',
    ],
    ch: [
      { l: 'Hemen büyük ekran al', cost: 9000, tone: 'good', out: { t: 'Dev ekranda maç izlendi, çay ocağı sabaha kadar yandı: {g}.', cash: 3500, equip: 15, aw: 3, tone: 'good' } },
      { l: 'Komşudan projeksiyon ödünç al', out: [{ t: 'Duvara yansıtılan maç bambaşka bir keyif verdi.', nbr: 2, cash: 1500, tone: 'good' }, { p: 0.5, t: 'Görüntü bulanıktı, yarısı karşı kahveye gitti.', cash: -1500, tone: 'bad' }] },
      { l: 'Radyodan dinletelim', out: { t: 'Eski günler gibi oldu ama çoğu gitti.', cash: -2000, reg: -1, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_kah_laptop',
    lines: ['kahve'],
    title: 'Bilgisayarla gelen öğrenciler',
    icon: '💻',
    when: W.buyuk,
    text: [
      'Kafe öğrencilerle dolu. Herkes laptopunu açmış, bir kahveyle dört saat ders çalışıyor.',
      'Prizlerin hepsi dolu, masalarda kitaplar. Yeni gelen müşteri oturacak yer bulamıyor.',
    ],
    ch: [
      { l: 'Çalışma köşesi yap, saatlik paket sat', cost: 2500, tone: 'good', out: { t: '"Kahve + çalışma" paketi tuttu, sınav dönemi kasa doldu.', reg: 4, cash: 2000, tone: 'good' } },
      { l: 'Wi-fi\'yi iki saatle sınırla', out: { t: 'Sirkülasyon arttı, birkaç öğrenci söylendi.', cash: 1200, reg: -1, tone: 'neutral' } },
      { l: 'Bırak, öğrenci sevsin', out: { t: 'Öğrenciler buraya bağlandı ama ciro yerinde sayıyor.', reg: 2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kah_barista',
    lines: ['kahve'],
    title: 'Barista kursu',
    icon: '☕',
    when: and(W.buyuk, W.eleman),
    text: [
      '{eleman} heyecanla geldi: "Üç günlük barista kursu var, latte art öğretiyorlar. Gönderir misin?"',
      'Kahve çekirdeği tedarikçisi eğitim veriyor: "Ekibine espresso ayarını öğretelim, fiyatı uygun."',
    ],
    ch: [
      { l: 'Kursa gönder', cost: 3000, tone: 'good', out: { t: '{eleman} köpükle kalp, lale çizmeye başladı. Fotoğrafı çekilmeyen fincan kalmadı.', rep: 3, aw: 3, morale: 8, tone: 'good' } },
      { l: 'İnternetten öğrensin', out: { t: 'Biraz gelişti ama tutarsız.', rep: 1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kah_sigara',
    lines: ['kahve'],
    title: 'İçeride sigara içiliyor',
    icon: '🚭',
    harsh: true,
    text: [
      'Kış geldi, müdavimler içeride sigara yakmaya başladı. "Dışarısı buz gibi, bir tane içip bırakacağız."',
      'Bir müşteri fotoğraf çekip "içeride sigara içiliyor" diye şikayet edeceğini söyledi.',
    ],
    ch: [
      { l: 'Kuralı uygula, ısıtmalı dış alan yap', cost: 4500, tone: 'good', out: { t: 'Dışarıya ısıtıcı ve branda kuruldu, kimse küsmedi.', rep: 2, equip: 5, tone: 'good' } },
      { l: 'Sert ol: içeride yasak', out: { t: 'Bazı amcalar söylendi ama kural yerleşti.', reg: -2, rep: 1, tone: 'neutral' } },
      { l: 'Görmezden gel', tone: 'risky', out: [{ t: 'Bir şey olmadı… şimdilik.', tone: 'neutral' }, { p: 1.1, t: 'Denetim ekibi geldi: işletmeye ve içenlere ceza yazıldı.', cash: -9000, rep: -3, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_kah_cay',
    lines: ['kahve', 'lokanta'],
    title: 'Çayın demi kaçtı',
    icon: '🍵',
    text: [
      '{yasli} bardağı kaldırıp ışığa tuttu: "Bu çay tavşan kanı değil, su gibi. Rize çayından mı bu?"',
      'Müdavimler fısıldaşıyor: son aldığın ucuz çay paketleri demlenmiyor, acı ve renksiz.',
    ],
    ch: [
      { l: 'Kaliteli Rize çayına dön', cost: 2000, tone: 'good', out: { t: 'Çaylar yine tavşan kanı. Amcalar ikinci bardağı söylüyor.', reg: 3, rep: 2, tone: 'good' } },
      { l: 'Demliği değiştir, daha çok çay koy', cost: 500, out: { t: 'Biraz düzeldi.', reg: 1, tone: 'neutral' } },
      { l: 'Ucuz çaya devam', out: { t: '"Bu kahvenin çayı içilmez" lafı çıktı.', reg: -3, tone: 'bad' } },
    ],
  },

  // ================= FIRIN =================
  {
    id: 'lv_fir_hamurkar',
    lines: ['firin'],
    title: 'Sabah dörtte hamurkar yok',
    icon: '⏰',
    harsh: true,
    text: [
      'Saat dört. Hamurkar {eleman} gelmedi, telefonu kapalı. Altıda ilk ekmekler çıkmalı.',
      'Gece yağan kar yüzünden hamurkar yolda kaldı. Fırın soğuk, hamur yoğrulmamış.',
    ],
    ch: [
      { l: 'Kolları sıva, hamuru sen yoğur', out: { t: 'Ellerin hamur, gözlerin uykusuz ama ekmekler zamanında çıktı.', stress: 8, rep: 1, tone: 'neutral' } },
      { l: 'Komşu fırından ekmek al, sat', cost: 2000, out: { t: 'Tezgah boş kalmadı ama "bugünkü ekmek farklı" diyenler oldu.', rep: -1, tone: 'neutral' } },
      { l: 'İlk fırını geç çıkar', out: { t: 'Sabah müşterileri ekmeksiz döndü.', cash: -2500, reg: -2, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_fir_bayat',
    lines: ['firin'],
    title: 'Bayat ekmek ne olacak?',
    icon: '🥖',
    text: [
      'Akşam kapanışta tezgahta seksen ekmek kaldı. Her gün böyle oluyor.',
      'Yağmurlu bir gün, beklenen satış olmadı. Sepetler dolu ekmekle duruyor.',
    ],
    ch: [
      { l: 'Askıda ekmek yap, muhtaçlara ver', tone: 'good', out: { t: 'Askıdaki ekmekler sabah bitti. Mahalle bu fırını seviyor.', rep: 3, aw: 2, tone: 'good' } },
      { l: 'Galeta ve kıtır yap, sat', cost: 1500, out: { t: 'Kıtır ekmekler yeni gözde ürün oldu, israf bitti.', cash: 2000, tone: 'good' } },
      { l: 'Hayvan yemi için çiftçiye ver', out: { t: 'Çiftçi karşılığında köy yumurtası getirdi.', cash: 400, nbr: 1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_fir_simitci',
    lines: ['firin'],
    title: 'Seyyar simitçinin teklifi',
    icon: '🥯',
    text: [
      'Tablasıyla dolaşan {adM}: "Her sabah 200 simit alırım, sen de bana toptan fiyat ver."',
      'Üç seyyar simitçi birlikte geldi: "Bize düzenli simit verirsen her gün peşin öderiz."',
    ],
    ch: [
      { l: 'Toptan fiyatla anlaş', tone: 'good', out: { t: 'Sabahları fırın erken boşalıyor, kasa peşin doluyor: {g}.', cash: 3000, aw: 2, stress: 2, tone: 'good' } },
      { l: 'Az iskontoyla anlaş', out: [{ t: 'Pazarlıkla anlaştınız: {g}.', cash: 2000, tone: 'good' }, { p: 0.5, t: 'Simitçi "bu fiyata olmaz" deyip karşı fırına gitti.', tone: 'neutral' }] },
      { l: 'Kendi simitçini çıkar', cost: 2500, out: { t: 'Kendi tablanla mahallede dolaşıyorsun, adın her köşede.', aw: 5, cash: 1500, tone: 'good' } },
    ],
  },
  {
    id: 'lv_fir_un',
    lines: ['firin'],
    title: 'Una zam geldi',
    icon: '🌾',
    harsh: true,
    text: [
      'Un fabrikası çuval fiyatını %20 artırdı. Ekmek fiyatı belediye tarifesinde, kafana göre artıramıyorsun.',
      'Buğday hasadı kötü geçmiş. Toptancı "un daha da pahalanacak, stok yap" diyor.',
    ],
    ch: [
      { l: 'İki aylık un stokla', cost: 8000, out: { t: 'Zam dalgası geldiğinde depon doluydu. Maliyetin sabit kaldı.', boost: 0.04, days: 60, cash: 3000, tone: 'good' } },
      { l: 'Ekmeği küçült, gramajı düşür', tone: 'risky', out: [{ t: 'Pek fark eden olmadı.', cash: 1500, tone: 'neutral' }, { p: 1.0, t: 'Zabıta tartıp ceza yazdı: "Gramaj eksik!"', cash: -6000, rep: -4, tone: 'bad' }] },
      { l: 'Zammı yut, beklemede kal', out: { t: 'Bu ay kâr azaldı.', cash: -2500, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_fir_okul',
    lines: ['firin', 'waffle'],
    title: 'Okul kantininden teklif',
    icon: '🏫',
    when: W.okul,
    text: [
      'Karşıdaki ilkokulun kantincisi: "Her sabah 150 poğaça ve simit alırım, okul açık olduğu sürece."',
      'Okul aile birliği başkanı geldi: "Teneffüslerde çocuklara sağlıklı atıştırmalık lazım. Bizimle çalışır mısın?"',
    ],
    ch: [
      { l: 'Anlaş, sabah ilk iş teslim', tone: 'good', out: { t: 'Çocuklar seni tanıyor, veliler de akşam uğruyor: {g}.', cash: 3500, aw: 4, stress: 2, tone: 'good' } },
      { l: 'Sağlıklı, şekersiz ürün ekle', cost: 1500, out: { t: 'Veliler bu hassasiyeti çok sevdi.', cash: 2500, rep: 3, tone: 'good' } },
      { l: 'Kapasite yok', out: { t: 'Kantinci başka yere gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_fir_kandil',
    lines: ['firin'],
    title: 'Kandil simidi günü',
    icon: '🌙',
    when: soon('kandil', 1),
    w: 8,
    cd: 40,
    text: [
      'Yarın kandil. Mahallede herkes kandil simidi soruyor; geçen yıl yetiştiremeyenler olmuş.',
      '{yasli}: "Kandilde lokma ve kandil simidi dağıtacağız, yirmi tepsi lazım."',
    ],
    ch: [
      { l: 'Gece fırını yak, bol bol yap', cost: 1500, tone: 'good', out: { t: 'Kandil simitleri sıcak sıcak dağıldı: {g}.', cash: 4500, aw: 2, stress: 4, tone: 'good' } },
      { l: 'Normal miktarda yap', out: { t: 'Öğlene kadar bitti, kalanlar elinde boş döndü: {g}.', cash: 1500, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_fir_glutensiz',
    lines: ['firin', 'pide', 'waffle'],
    title: 'Glutensiz ürün isteyen anne',
    icon: '🌾',
    text: [
      '{adF} Hanım: "Kızım çölyak hastası. Glutensiz bir şey bulmak için şehrin öbür ucuna gidiyorum. Siz yapamaz mısınız?"',
      'Doktor raporuyla gelen bir genç: "Glutensiz ürün yaparsanız her hafta alırım, birçok arkadaşım da öyle."',
    ],
    ch: [
      { l: 'Ayrı tezgahta glutensiz üretim başlat', cost: 6000, tone: 'good', out: { t: 'Çölyaklı aileler duydu, şehrin dört yanından geliyorlar.', reg: 5, aw: 4, rep: 3, tone: 'good' } },
      { l: 'Haftada bir gün sipariş usulü', cost: 1500, out: { t: 'Küçük ama sadık bir müşteri grubu oluştu.', reg: 2, cash: 800, tone: 'good' } },
      { l: 'Bulaşma riski var, yapamayız', out: { t: 'Anne anlayışla karşıladı.', tone: 'neutral' } },
    ],
  },
];
