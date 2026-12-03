// Gıda perakende: bakkal, manav, kasap, kuruyemişçi, balıkçı
import { and, gun, soon, W, type LEv } from './kit';

export const MARKET_EVENTS: LEv[] = [
  // ================= BAKKAL =================
  {
    id: 'lv_bak_emekli',
    lines: ['bakkal'],
    title: 'Emekli maaşı gecikti',
    icon: '📒',
    text: [
      'Maaşlar bankaya geç yatacakmış. {yasli} utana sıkıla soruyor: "Evladım ekmekle sütü deftere yazsan, ayın 20\'sinde öderim."',
      'Ayın sonu geldi, mahallenin emeklileri sıkışık. Üç kişi aynı gün "yazıver" dedi.',
    ],
    ch: [
      { l: 'Deftere yaz, mahalle senin', tone: 'good', out: [{ t: 'Maaşlar yatınca hepsi tek tek gelip ödedi. Mahallede itibarın arttı.', reg: 4, rep: 2, tone: 'good' }, { p: 0.3, t: 'Çoğu ödedi, biri hâlâ "haftaya" diyor.', reg: 3, cash: -600, tone: 'neutral' }] },
      { l: 'Sadece ekmek ve süt için yaz', out: { t: 'Temel ihtiyaçları karşıladın, kimse aç kalmadı.', reg: 2, rep: 1, tone: 'good' } },
      { l: '"Veresiye defterini kapattık"', out: { t: 'Yaşlılar başlarını önlerine eğip çıktı. Mahallede konuşuldu.', reg: -3, rep: -1, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_bak_kacak',
    lines: ['bakkal'],
    title: 'Bandrolsüz sigara teklifi',
    icon: '🚬',
    text: [
      'Kapının önünde duran bir minibüsçü: "Bandrolsüz sigara var, kutusu yarı fiyatına. Herkes alıyor, kimse bilmez."',
      'Tanımadığın biri sigara kolisi açtı: "Yurt dışından, gümrüksüz. Tezgahın altında sat, kârın üç katı."',
    ],
    ch: [
      { l: 'Kesinlikle hayır', tone: 'good', out: { t: 'Adamı kapıdan çevirdin. İki hafta sonra yan mahallede kaçak sigara baskını oldu.', rep: 1, tone: 'good' } },
      { l: 'Bir koli al, tezgah altında sat', tone: 'risky', h: 'Yakalanırsan tekel ruhsatı tehlikeye girer.', out: [{ t: 'Sessizce satıldı, cebe {g} girdi.', cash: 2500, tone: 'neutral' }, { p: 0.9, t: 'Kaçakçılık ekibi geldi, koliyi buldu. Ağır para cezası ve tutanak.', cash: -12000, rep: -6, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bak_damacana',
    lines: ['bakkal'],
    title: 'Damacana su servisi',
    icon: '💧',
    text: [
      'Apartman yöneticisi: "Bizim blokta otuz daire var, su bayisi geç geliyor. Sen getirsen hepsi senden alır."',
      'Yaşlı müşteriler damacanayı taşıyamıyor. {yasli}: "Evladım bir su getirecek biri lazım, parasını veririm."',
    ],
    ch: [
      { l: 'Su servisine başla, el arabası al', cost: 1500, tone: 'good', out: { t: 'Damacanalar kapı kapı gidiyor. Hem kâr hem müdavim.', reg: 4, cash: 2500, stress: 2, tone: 'good' } },
      { l: '{eleman} akşamları götürsün', if: W.eleman, out: { t: 'Akşam servisi başladı. {eleman} biraz yorgun ama bahşişler fena değil.', reg: 3, cash: 1500, morale: -2, tone: 'good' } },
      { l: 'Taşıma işine girmeyelim', out: { t: 'Su bayisi bu boşluğu doldurdu.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_fatura',
    lines: ['bakkal', 'kirtasiye', 'telefon'],
    title: 'Fatura ödeme noktası teklifi',
    icon: '🧾',
    text: [
      'Bir ödeme şirketinin temsilcisi geldi: "Fatura tahsilat noktası olun. İşlem başı komisyon, insanlar da size gelir."',
      'Mahalledeki fatura ödeme noktası kapandı. Yaşlılar "nerede ödeyeceğiz" diye soruyor.',
    ],
    ch: [
      { l: 'Cihazı kur, nokta ol', cost: 1200, tone: 'good', out: [{ t: 'Fatura ödemeye gelen, bir de alışveriş yapıyor. Trafik arttı.', aw: 4, reg: 2, cash: 1500, tone: 'good' }, { p: 0.3, t: 'Gelen çok ama komisyon kuruş. Kuyruk da işi yavaşlattı.', aw: 3, stress: 3, tone: 'neutral' }] },
      { l: 'Uğraşmaya değmez', out: { t: 'Temsilci başka dükkana gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_kart',
    lines: ['bakkal', 'kirtasiye'],
    title: 'Çocuklarda kart çılgınlığı',
    icon: '🃏',
    when: W.okul,
    text: [
      'Okulda futbolcu kartı çılgınlığı başladı. Çocuklar her teneffüs "abi kart geldi mi?" diye koşuyor.',
      'Çocuklar sakızın içinden çıkan çıkartmaları biriktiriyor. "Messi\'yi bulan kazanıyor" diyorlar.',
    ],
    ch: [
      { l: 'Toptancıdan çokça kart al', cost: 2000, out: [{ t: 'Kutular iki günde bitti! Çocuklar velileri de getiriyor: {g}.', cash: 3500, aw: 3, tone: 'good' }, { p: 0.4, t: 'Moda bir haftada geçti, kutuların yarısı rafta kaldı.', cash: 800, tone: 'neutral' }] },
      { l: 'Birkaç paket al, deneyelim', cost: 500, out: { t: 'Hızla satıldı, ufak bir kâr kaldı.', cash: 900, tone: 'good' } },
      { l: 'Çocukları kumar gibi şeylere alıştırmayalım', out: { t: 'Bir veli bunu duyunca teşekkür etti.', rep: 1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_dondurma',
    lines: ['bakkal'],
    title: 'Elektrik kesildi, dondurmalar eriyor',
    icon: '🍦',
    when: W.yaz,
    harsh: true,
    text: [
      'Trafo patlamış, elektrik dört saattir yok. Dondurma dolabının içi su olmaya başladı.',
      'Sıcak bir öğleden sonra elektrikler kesildi. Dondurucudaki dondurmalar yumuşuyor.',
    ],
    ch: [
      { l: 'Komşulara, çocuklara bedava dağıt', tone: 'good', out: { t: 'Mahallenin çocukları bayram etti. Kayıp oldu ama gönüller kazanıldı.', cash: -1500, rep: 3, aw: 2, tone: 'good' } },
      { l: 'Jeneratör kirala', cost: 1800, out: { t: 'Dolap kurtuldu, ürünler sağlam.', tone: 'neutral' } },
      { l: 'Elektrik gelince yeniden dondur, sat', tone: 'risky', out: [{ t: 'Kimse fark etmedi.', tone: 'neutral' }, { p: 0.7, t: 'Kristalleşmiş dondurmayı yiyen bir çocuk hastalandı. Veli şikayet etti.', rep: -5, risk: 8, cash: -2000, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bak_kargo',
    lines: ['bakkal', 'kirtasiye', 'telefon'],
    title: 'Kargo teslim noktası',
    icon: '📦',
    text: [
      'Bir kargo firması "teslim noktası olur musunuz?" diye sordu. Mahalleli paketlerini senden alacak.',
      'Kurye her gün "evde yok" diye paket bırakmaya çalışıyor. Mahalleli "bakkala bırakılsın" diye notlar asmış.',
    ],
    ch: [
      { l: 'Teslim noktası ol', tone: 'good', out: [{ t: 'Paket almaya gelenlerin çoğu bir şey de alıyor. Yeni yüzler tanıdın.', aw: 5, reg: 2, tone: 'good' }, { p: 0.3, t: 'Paketler köşeyi doldurdu, biri kaybolunca tartışma çıktı.', aw: 4, stress: 3, rep: -1, tone: 'neutral' }] },
      { l: 'Sadece tanıdıkların paketini tut', out: { t: 'Komşuluk hatırına küçük bir hizmet.', reg: 1, nbr: 1, tone: 'good' } },
      { l: 'Yer yok', out: { t: 'Kurye başka dükkana yöneldi.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_gece',
    lines: ['bakkal'],
    title: 'Gece açık kalma isteği',
    icon: '🌃',
    when: W.ogrenci,
    text: [
      'Öğrenciler soruyor: "Abi gece ikiye kadar açık kalsan? Gece acıkıyoruz, her yer kapalı."',
      'Mahallede gece açık tek bakkal kapandı. Gece vardiyasından dönenler kapalı kepenge bakıyor.',
    ],
    ch: [
      { l: 'Hafta sonları geç kapat', out: { t: 'Gece kalabalığı geldi. Atıştırmalık ve içecek satışı arttı.', boost: 0.05, days: 45, stress: 3, tone: 'good' } },
      { l: 'Gece camından satış yap', cost: 2000, h: 'Güvenli, ama ekip yorulur.', out: [{ t: 'Gece camı mahallenin kurtarıcısı oldu.', boost: 0.07, days: 60, stress: 4, tone: 'good' }, { p: 0.25, t: 'Bir gece sarhoş biri camı tekmeledi. Yine de satış iyi.', boost: 0.05, days: 60, decor: -6, tone: 'neutral' }] },
      { l: 'Gece riskli, kapat', out: { t: 'Saatlerin aynı kaldı.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bak_ekmek',
    lines: ['bakkal'],
    title: 'Fırının arabası gelmedi',
    icon: '🍞',
    text: [
      'Sabah yedi buçuk, ekmek kasası boş. Fırının arabası bozulmuş, "dokuzda gelir" diyorlar.',
      'Fırıncı ekmekleri yarım getirdi: "Un bitti, bugün bu kadar." Sabah kalabalığı kapıda.',
    ],
    ch: [
      { l: 'Kendin gidip fırından al', out: { t: 'Arabaya atlayıp ekmekleri getirdin. Sabahçılar ekmeksiz kalmadı.', stress: 3, reg: 1, tone: 'good' } },
      { l: 'Başka fırınla da anlaş', out: [{ t: 'Artık iki fırından ekmek geliyor, bir daha boş kalmaz.', rep: 1, tone: 'good' }, { p: 0.4, t: 'İki fırın derken bazı günler ekmek fazla geldi, bayat kaldı.', cash: -600, tone: 'neutral' }] },
      { l: '"Ekmek yok" kağıdı as', out: { t: 'Sabahçılar markete yürüdü. Bazıları alışkanlık edebilir.', cash: -800, reg: -2, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_bak_kapici',
    lines: ['bakkal', 'manav'],
    title: 'Sitenin kapıcısıyla anlaşma',
    icon: '🏢',
    when: W.zengin,
    text: [
      'Yan sitenin görevlisi {adM}: "Sakinler siparişi bana veriyor. Hepsini senden alırım, bana da bir şey bırakırsın artık."',
      'Lüks sitenin kapıcısı her sabah markete gidiyor. Ona "bana gelsen" dedin, "komisyon" diye güldü.',
    ],
    ch: [
      { l: 'Ufak bir komisyonla anlaş', out: [{ t: 'Her gün sepet sepet sipariş geliyor: {g}.', cash: 3000, reg: 3, tone: 'good' }, { p: 0.25, t: 'Siparişler geliyor ama kapıcı fiyatları sakinlere fazla söylemiş. Şikayet sana kaldı.', cash: 1500, rep: -2, tone: 'neutral' }] },
      { l: 'Komisyon yok, sakinlere doğrudan WhatsApp hattı aç', out: { t: 'Birkaç daire doğrudan sipariş vermeye başladı.', reg: 2, aw: 2, tone: 'good' } },
    ],
  },

  // ================= MANAV =================
  {
    id: 'lv_man_hal',
    lines: ['manav'],
    title: 'Halde sabah fırsatı',
    icon: '🚚',
    text: [
      'Sabah beşte haldesin. Bir komisyoncu: "Domates bol geldi, kasası yarı fiyat. Akşama kadar satarsan iyi kâr."',
      'Halde fiyatlar düştü: Antalya\'dan biber, patlıcan tır tır gelmiş. Kasalar yığılı.',
    ],
    ch: [
      { l: 'Kamyonet dolusu al', cost: 3500, h: 'Satamazsan çürür.', out: [{ t: 'Ucuz domates kapışıldı, mahalle kasa kasa aldı: {g}.', cash: 6000, aw: 2, tone: 'good' }, { p: 0.6, t: 'Yarısı satıldı, kalanı yumuşadı. Ancak maliyet çıktı.', cash: 3000, risk: 6, tone: 'neutral' }] },
      { l: 'Her zamanki kadar al', out: { t: 'İşler normal.', tone: 'neutral' } },
      { l: 'Komşu manavla ortak al, böl', cost: 1800, out: { t: 'Toplu alım iyi geldi, komşuyla da aran düzeldi: {g}.', cash: 3000, nbr: 3, tone: 'good' } },
    ],
  },
  {
    id: 'lv_man_don',
    lines: ['manav'],
    title: 'Zirai don: kayısı yok',
    icon: '❄️',
    when: W.bahar,
    harsh: true,
    text: [
      'Malatya\'yı don vurdu, kayısı ve kiraz rekoltesi yarıya indi. Hal fiyatları sabahtan iki katı.',
      'Ege\'de geç gelen don meyve bahçelerini kavurmuş. Toptancı "bu yaz meyve altın fiyatına" diyor.',
    ],
    ch: [
      { l: 'Meyveyi az al, sebzeye ağırlık ver', tone: 'good', out: { t: 'Tezgahı sebzeyle doldurdun. Meyve az ama zarar etmedin.', cash: -500, tone: 'neutral' } },
      { l: 'Pahalı da olsa meyveyi al, satış fiyatını artır', out: [{ t: 'Meyve isteyen aldı, kâr marjın korundu.', cash: 1200, reg: -1, tone: 'neutral' }, { p: 0.6, t: '"Bu fiyata kiraz mı yenir" diyen çok oldu. Elde kaldı.', cash: -2500, risk: 6, tone: 'bad' }] },
      { l: 'Çiftçiyle doğrudan anlaş', cost: 2500, out: { t: 'Köyden doğrudan aldın. Hem çiftçi kazandı hem sen.', cash: 3000, rep: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_man_karpuz',
    lines: ['manav'],
    title: '"Kes bakalım, kırmızı mı?"',
    icon: '🍉',
    when: W.yaz,
    text: [
      '{adM} karpuzu tıklattı: "Kes bakayım. Kırmızı değilse almam." Arkasından iki kişi daha aynı şeyi istiyor.',
      'Karpuz sezonu açıldı. Müşteriler hep aynı: "Garantili mi? Kesip göster."',
    ],
    ch: [
      { l: 'Kesme garantisi ver', tone: 'good', out: [{ t: 'Karpuzlar çıtır çıtır kırmızı çıktı. "Bu manavın karpuzu garanti" lafı yayıldı.', reg: 3, aw: 2, tone: 'good' }, { p: 0.35, t: 'İki karpuz beyaz çıktı, kesik karpuzları ucuza sattın.', reg: 2, cash: -500, tone: 'neutral' }] },
      { l: 'Diyarbakır karpuzu getir, fiyatı yüksek tut', cost: 2000, out: { t: 'Meşhur karpuzlar tezgahı süsledi: {g}.', cash: 3200, aw: 2, tone: 'good' } },
      { l: 'Kesmem, tıklatıp seç', out: { t: 'Bazıları söylendi ama satış oldu.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_man_koylu',
    lines: ['manav'],
    title: 'Köylü kadın tezgahın önüne serdi',
    icon: '👵',
    text: [
      'Köyden gelen {yasli} dükkanın önüne bezini serdi: tereyağı, köy yumurtası, yeşillik. Müşteriler ona yöneliyor.',
      'Sabahları bir köylü kadın kapının önünde ısırgan, kuzukulağı satıyor. Senin yeşillik tezgahın boş kalıyor.',
    ],
    ch: [
      { l: 'Ürünlerini sen satın al, tezgahına koy', cost: 1200, tone: 'good', out: { t: '"Köy ürünleri" köşesi kurdun. Kadın da kazandı, sen de.', reg: 3, rep: 2, cash: 1500, tone: 'good' } },
      { l: 'Kalsın, kimseye zararı yok', out: { t: 'Kadın dua etti. Mahalleli "vicdanlı esnaf" diyor.', rep: 2, cash: -300, tone: 'good' } },
      { l: 'Zabıtaya haber ver', tone: 'bad', out: { t: 'Kadın gözyaşları içinde toplandı. Görenler sana bakmadı bile.', rep: -5, reg: -2, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_man_ilac',
    lines: ['manav'],
    title: 'İlaçlı domates haberi',
    icon: '🧪',
    text: [
      'Haberlerde "yasaklı ilaç kalıntılı domates" çıktı. Müşteriler domatesi elinde evirip çeviriyor.',
      'Bir müşteri sordu: "Bu biberler nereden? Televizyonda ilaçlı sebze diyorlar."',
    ],
    ch: [
      { l: 'Kalıntı analizi yaptır, sonucu as', cost: 2500, tone: 'good', out: { t: 'Temiz çıktı! Sonuç kağıdını tezgaha astın, güven arttı.', rep: 4, reg: 3, tone: 'good' } },
      { l: 'Üreticinin adını, köyünü tezgaha yaz', out: { t: '"Kimin yetiştirdiği belli" ürünler daha çok satıldı.', rep: 2, tone: 'good' } },
      { l: 'Haber geçer, ses etme', out: { t: 'Bir hafta domates satışı düştü.', cash: -1200, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_man_tursu',
    lines: ['manav'],
    title: 'Turşu ve salça mevsimi',
    icon: '🫙',
    when: W.sonbahar,
    text: [
      'Kadınlar kışlık turşu ve salça hazırlığına başladı. "{hitap}, kasa kasa biber, lahana lazım" diyorlar.',
      'Mahallenin hanımları toplanmış, salça kaynatacaklar. Yirmi kasa domates soruyorlar.',
    ],
    ch: [
      { l: 'Hale git, kasa kasa getir', cost: 3000, tone: 'good', out: { t: 'Kasalar kapışıldı. Kışlık hazırlığın adresi sen oldun: {g}.', cash: 5500, reg: 3, tone: 'good' } },
      { l: 'Sipariş usulü, peşin al', out: { t: 'Sipariş toplayıp aldın, risk sıfır: {g}.', cash: 2500, tone: 'good' } },
      { l: 'Her zamanki kadar', out: { t: 'Toplu alıcılar pazara gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_man_curuk',
    lines: ['manav'],
    title: 'Yumuşayan meyveler',
    icon: '🍌',
    text: [
      'Kasalardaki muzlar karardı, şeftaliler yumuşadı. Yarın satılmaz.',
      'Sıcakta domateslerin bir kısmı patlamaya başladı. Tezgahın arkasında üç kasa bekliyor.',
    ],
    ch: [
      { l: 'Reçel yapan teyzelere ucuza ver', out: { t: 'Teyzeler kapıştı, israf olmadı. Bir kavanoz da sana getirdiler.', cash: 600, reg: 2, tone: 'good' } },
      { l: 'Hayvan barınağına, tavukçuya bağışla', tone: 'good', out: { t: 'Barınak gönüllüleri teşekkür etti.', rep: 2, tone: 'good' } },
      { l: 'Sağlamların arasına karıştır', tone: 'risky', out: [{ t: 'Fark edilmedi.', cash: 700, tone: 'neutral' }, { p: 1.2, t: 'Eve gidip poşeti açan müşteri geri geldi, bağırdı. Başkaları da duydu.', rep: -4, reg: -2, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_man_pazar',
    lines: ['manav'],
    title: 'Semt pazarı yan sokağa taşındı',
    icon: '⛺',
    harsh: true,
    text: [
      'Belediye semt pazarını yan sokağa taşıdı. Salı günleri müşteri pazara akıyor.',
      'Pazar kurulan günler dükkan boş. Pazarcılar "bir kilo üç kilo" diye bağırıyor.',
    ],
    ch: [
      { l: 'Pazar günü sen de tezgah aç', cost: 2000, out: [{ t: 'Pazarda tezgahın tuttu, mahalleli seni orada da buluyor.', cash: 2500, aw: 3, stress: 4, tone: 'good' }, { p: 0.4, t: 'Pazarcıların fiyatına yetişemedin, yorgunluk kâr bıraktı.', stress: 5, tone: 'neutral' }] },
      { l: 'Pazar günü kalite ve servisle öne çık', out: { t: '"Pazarın çürüğü yok, burada seçerek alıyorum" diyen sadık müşteriler oluştu.', reg: 2, cash: -800, tone: 'neutral' } },
      { l: 'Pazar günü kapat, dinlen', out: { t: 'Haftada bir gün dinlenmek iyi geldi.', stress: -4, cash: -1000, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_man_organik',
    lines: ['manav'],
    title: 'Organik sertifikası şüpheli',
    icon: '🌿',
    when: W.buyuk,
    text: [
      'Yeni bir tedarikçi "organik" etiketli ürünleri normal fiyatına veriyor. Sertifikası fotokopi.',
      'Bir müşteri organik reyonundaki elmayı gösterdi: "Bunun sertifikası var mı? Kontrol edebilir miyim?"',
    ],
    ch: [
      { l: 'Sertifikayı kurumdan doğrulat', cost: 800, tone: 'good', out: [{ t: 'Sertifika sahte çıktı! Tedarikçiyi bıraktın, riskten kurtuldun.', rep: 2, tone: 'good' }, { p: 0.6, t: 'Sertifika gerçek, ürünler gönül rahatlığıyla satılıyor.', rep: 2, cash: 1200, tone: 'good' }] },
      { l: 'Ucuz organik, sat gitsin', tone: 'risky', out: [{ t: 'İyi kâr kaldı: {g}.', cash: 2500, tone: 'neutral' }, { p: 0.8, t: 'Tüketici derneği "sahte organik" diye ifşa etti.', rep: -8, cash: -4000, tone: 'bad' }] },
    ],
  },

  // ================= KASAP =================
  {
    id: 'lv_kas_kurban',
    lines: ['kasap'],
    title: 'Kurban kesimi',
    icon: '🐑',
    when: soon('kurban', 4),
    w: 6,
    cd: 40,
    text: [
      'Kurban bayramı geliyor. Telefon susmuyor: "Kurbanımızı keser misin? Parçalayıp poşetler misin?"',
      'Mahalleli yine sorar oldu: "Bu bayram kesimi kime verelim? Sen yapsan içimiz rahat."',
    ],
    ch: [
      { l: 'Belediye kesim alanında hizmet ver', cost: 2500, tone: 'good', out: { t: 'Bayram boyunca sabahtan akşama kesim. Yorgunsun ama kasa dolu: {g}.', cash: 12000, rep: 3, stress: 10, tone: 'good' } },
      { l: 'Sadece parçalama ve paketleme yap', out: { t: 'Dükkanda parçalama tezgahı kurdun: {g}.', cash: 6000, stress: 5, tone: 'good' } },
      { l: 'Sokakta kaçak kesime git', tone: 'risky', out: [{ t: 'Para iyi oldu ama içine sinmedi: {g}.', cash: 9000, stress: 6, tone: 'neutral' }, { p: 0.8, t: 'Zabıta kaçak kesim yerini bastı, ceza ve tutanak.', cash: -6000, rep: -4, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_kas_onumde',
    lines: ['kasap'],
    title: '"Kıymayı önümde çek"',
    icon: '🥩',
    text: [
      '{adF} Hanım: "Hazır kıyma almam. O parçayı göster, yağını al, önümde çek."',
      'Bir müşteri vitrindeki hazır kıymaya baktı: "İçine ne kattığınız belli değil. Gözümün önünde çekin."',
    ],
    ch: [
      { l: '"Önünüzde çekeriz" tabelası as', tone: 'good', out: { t: 'Güven arttı, "her şeyi göz önünde" kasabı olarak anılıyorsun.', rep: 3, reg: 3, stress: 2, tone: 'good' } },
      { l: 'Bu müşteriye çek, diğerlerine hazır', out: { t: 'Müşteri memnun ayrıldı.', reg: 1, tone: 'neutral' } },
      { l: '"Kıymamız temiz, güvenin"', out: { t: 'Kadın dudak büktü, karşıdaki kasaba geçti.', reg: -2, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_kas_besici',
    lines: ['kasap'],
    title: 'Besiciden doğrudan alım',
    icon: '🐄',
    text: [
      'Köyden besici {adM}: "Danaları kesimhanede kestirip sana doğrudan veririm, aracı yok. Ama peşin isterim."',
      'Bir çiftlik sahibi "meraya salınmış, otla beslenmiş" danalarını öneriyor. Fiyatı iyi.',
    ],
    ch: [
      { l: 'Peşin öde, iki karkas al', cost: 9000, tone: 'good', out: [{ t: 'Et bambaşka! "Meralı dana" tabelası satışları uçurdu: {g}.', cash: 13000, rep: 3, tone: 'good' }, { p: 0.35, t: 'Et güzel ama iki gün geç geldi, müşteriler bekledi: {g}.', cash: 10000, tone: 'neutral' }] },
      { l: 'Önce bir karkas dene', cost: 4500, out: { t: 'Kalite yerinde, sonraki alımlar için anlaştınız: {g}.', cash: 6000, rep: 1, tone: 'good' } },
      { l: 'Toptancıdan devam', out: { t: 'Alışkanlık bozulmadı.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kas_mangal',
    lines: ['kasap'],
    title: 'Mangal sezonu açıldı',
    icon: '🔥',
    when: and(W.yaz, W.haftasonu),
    text: [
      'Hava ısındı, herkes piknikte. Cumartesi sabahı kapıda kuyruk: "Mangallık pirzola, köfte, kanat!"',
      'Bayram tatili ve güneşli hafta sonu: mahalle mangala hazırlanıyor.',
    ],
    ch: [
      { l: 'Hazır marine mangal paketleri hazırla', cost: 1500, tone: 'good', out: { t: '"Mangal paketi" kapış kapış gitti: {g}.', cash: 4500, aw: 3, tone: 'good' } },
      { l: 'Her zamanki gibi kesim yap', out: { t: 'Yoğun bir gün oldu: {g}.', cash: 2000, stress: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_kas_restoran',
    lines: ['kasap'],
    title: 'Restorandan vadeli toptan sipariş',
    icon: '🍽️',
    text: [
      'Yeni açılan bir et restoranı: "Haftada 100 kilo et alırız. Ödeme 45 gün vadeli, faturalı."',
      'Bir otelin aşçıbaşı geldi: "Düzenli bonfile ve kıyma lazım, ay sonu öderiz."',
    ],
    ch: [
      { l: 'Anlaş, büyük müşteri', tone: 'risky', out: [{ t: 'Ödemeler zamanında geldi, ciron büyüdü: {g}.', cash: 9000, boost: 0.04, days: 60, tone: 'good' }, { p: 0.4, t: 'İlk iki ay iyi gitti, sonra restoran batınca son faturan yandı.', cash: -5000, stress: 6, tone: 'bad' }] },
      { l: 'Peşin ya da haftalık ödeme şartı koy', out: [{ t: 'Haftalık ödemede anlaştınız, risksiz kazanç: {g}.', cash: 4500, tone: 'good' }, { p: 0.5, t: '"Sektörde vadesiz iş olmaz" dediler, gittiler.', tone: 'neutral' }] },
      { l: 'Mahalle müşterim yeter', out: { t: 'Teklifi geri çevirdin.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kas_sakatat',
    lines: ['kasap'],
    title: 'Kış geldi, paça ve işkembe',
    icon: '🥣',
    when: W.kis,
    text: [
      'Soğuklar başladı. {yasli}: "Evladım kelle paça, işkembe bulunmuyor. Sen getirsen ben her hafta alırım."',
      'Yan sokaktaki işkembeci: "Haftalık işkembe ve paça verirsen düzenli alırım."',
    ],
    ch: [
      { l: 'Sakatat tezgahı aç', cost: 1500, tone: 'good', out: { t: 'Kış boyu sakatat isteyen sana geliyor: {g}.', cash: 3000, reg: 3, tone: 'good' } },
      { l: 'Sipariş usulü getir', out: { t: 'Küçük ama düzenli bir iş oldu.', cash: 1200, reg: 1, tone: 'good' } },
      { l: 'Koku yapar, istemem', out: { t: 'İsteyenler başka kasaba yöneldi.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kas_dolap',
    lines: ['kasap', 'balikci'],
    title: 'Soğuk oda arızası',
    icon: '🧊',
    harsh: true,
    text: [
      'Sabah soğuk odanın kapısını açınca sıcak hava yüzüne vurdu. Termometre 11 derece gösteriyor.',
      'Kompresör gece durmuş. Dolaptaki ürünlerin bir kısmı soğukluğunu kaybetmiş.',
    ],
    ch: [
      { l: 'Acil servis çağır, ürünleri komşu dolaba taşı', cost: 4000, tone: 'good', out: { t: 'Ürünler kurtarıldı, kompresör değişti.', equip: 15, nbr: 1, tone: 'good' } },
      { l: 'Şüpheli ürünleri imha et', cost: 2500, out: { t: 'Zarar büyük ama vicdanın rahat.', risk: -10, rep: 1, tone: 'neutral' } },
      { l: 'Hızlı sat, bir şey olmaz', tone: 'risky', out: [{ t: 'Satıldı, sorun çıkmadı.', risk: 10, tone: 'neutral' }, { p: 1.2, t: 'Bir aile zehirlendi! Sağlık müdürlüğü dükkanı iki gün kapattı.', rep: -10, close: 2, cash: -6000, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_kas_az',
    lines: ['kasap'],
    title: '"Yarım kilo değil, iki yüz elli"',
    icon: '⚖️',
    harsh: true,
    text: [
      'Et fiyatları arttıkça müşteriler azalttı. {adF} Hanım: "250 gram kıyma, o kadar. Çocuklara köfte yapacağım."',
      'Kasaya bakınca fark ettin: kişi başı alınan et miktarı bir yılda yarıya inmiş.',
    ],
    ch: [
      { l: 'Ekonomik paketler hazırla: kemikli, tavuk, köftelik', tone: 'good', out: { t: '"Bütçe paketi" tuttu, az parayla et alan aileler sana geliyor.', reg: 4, rep: 2, tone: 'good' } },
      { l: 'Dar gelirlilere gün sonu indirimi', out: { t: 'Akşamları kalabalık oluyor, israf azaldı.', reg: 2, cash: -500, risk: -4, tone: 'good' } },
      { l: 'Kalite kasabıyım, ucuzluğa girmem', out: { t: 'Varlıklı müşterilerin kaldı, diğerleri azaldı.', reg: -2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_olcu_ayar',
    lines: ['kasap', 'balikci', 'manav', 'kuruyemis'],
    title: 'Ölçü ayar denetimi',
    icon: '⚖️',
    text: [
      'Ölçü ayar memurları kapıda: "Terazinizin damga süresi geçmiş olabilir, bir bakalım."',
      'Bir müşteri aldığı ürünü eczanede tartmış: "100 gram eksik çıktı, terazin mi bozuk?"',
    ],
    ch: [
      { l: 'Teraziyi damgalat, yenisini al', cost: 2500, tone: 'good', out: { t: 'Yeni damgalı terazi tezgahta, müşteri de görüyor.', rep: 2, equip: 5, tone: 'good' } },
      { l: 'Müşteriye farkı öde, özür dile', out: { t: 'Müşteri yumuşadı. Teraziyi ayarlattın.', cash: -400, rep: 1, tone: 'neutral' } },
      { l: '"Terazim doğru"', tone: 'risky', out: [{ t: 'Konu kapandı.', tone: 'neutral' }, { p: 0.8, t: 'Denetimde terazinin eksik tarttığı çıktı: idari para cezası.', cash: -5000, rep: -4, tone: 'bad' }] },
    ],
  },

  // ================= KURUYEMİŞ =================
  {
    id: 'lv_kur_kavurma',
    lines: ['kuruyemis'],
    title: 'Taze kavurma kokusu',
    icon: '🌰',
    text: [
      '{eleman} fikir verdi: "{hitap}, dükkanın önünde kavurma makinesi olsa, koku bütün caddeyi sarar."',
      'Karşı dükkan sabah çekirdek kavuruyor, sokak mis gibi kokuyor, müşteri oraya gidiyor.',
    ],
    ch: [
      { l: 'Kavurma makinesi al, vitrine koy', cost: 8000, tone: 'good', out: { t: 'Sıcak çekirdek kokusu caddeyi sardı, yoldan geçen dalıyor.', equip: 10, aw: 5, boost: 0.06, days: 60, tone: 'good' } },
      { l: 'Toptancıdan taze kavrulmuş al', cost: 1500, out: { t: 'Ürün tazelendi, şikayetler bitti.', rep: 1, tone: 'neutral' } },
      { l: 'Böyle iyi', out: { t: 'Değişiklik yok.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kur_mac',
    lines: ['kuruyemis', 'bakkal'],
    title: 'Derbi akşamı çekirdek',
    icon: '⚽',
    when: W.haftasonu,
    text: [
      'Akşam derbi var. Öğleden sonra herkes "bir kilo çekirdek, yarım kilo leblebi" diye geliyor.',
      'Milli maç akşamı! Mahalle kahveleri ve evler doluyor, çekirdek kapış kapış.',
    ],
    ch: [
      { l: 'Önceden paketle, kapıya tezgah kur', cost: 800, tone: 'good', out: { t: 'Hazır paketler kapıştı, sıra beklemeden aldılar: {g}.', cash: 2800, aw: 2, tone: 'good' } },
      { l: 'Normal servis', out: { t: 'Yoğun bir öğleden sonra: {g}.', cash: 1200, tone: 'good' } },
    ],
  },
  {
    id: 'lv_kur_yilbasi',
    lines: ['kuruyemis'],
    title: 'Yılbaşı çerez tabakları',
    icon: '🎄',
    when: gun('yilbasi'),
    w: 5,
    cd: 60,
    text: [
      'Yılbaşına günler kala herkes karışık kuruyemiş ve kuru meyve soruyor. Şirketler de tabak siparişi veriyor.',
      'Yılbaşı gecesi için ev partileri: "Bir tepsi lüks karışık, yanına lokum" siparişleri yağıyor.',
    ],
    ch: [
      { l: 'Süslü tabak ve kutu hazırla', cost: 2500, tone: 'good', out: { t: 'Tabaklar Instagram\'da paylaşıldı, yılbaşı kasası dolu: {g}.', cash: 7000, aw: 4, stress: 4, tone: 'good' } },
      { l: 'Sadece dökme satış', out: { t: 'İyi bir satış dönemi oldu: {g}.', cash: 3500, tone: 'good' } },
    ],
  },
  {
    id: 'lv_kur_kuf',
    lines: ['kuruyemis'],
    title: 'Fındıkta küf şüphesi',
    icon: '🦠',
    harsh: true,
    text: [
      'Depodaki fındık çuvalı nem kapmış. Bazı tanelerde yeşilimsi lekeler var.',
      'Bir müşteri fıstığı geri getirdi: "Acı tadı var, içi küflü gibi."',
    ],
    ch: [
      { l: 'Çuvalı imha et, depoya nem alıcı koy', cost: 3500, tone: 'good', out: { t: 'Zarar ettin ama küf riski sıfırlandı. Depo artık kuru.', risk: -10, equip: 5, tone: 'good' } },
      { l: 'Ayıkla, sağlamları sat', out: [{ t: 'Dikkatlice ayıklandı, sorun çıkmadı.', cash: -1000, tone: 'neutral' }, { p: 0.6, t: 'Gözden kaçan küflü taneler şikayete yol açtı.', rep: -4, risk: 6, tone: 'bad' }] },
      { l: 'Karıştır, kavur, sat', tone: 'risky', out: [{ t: 'Kimse fark etmedi.', cash: 1500, tone: 'neutral' }, { p: 1.4, t: 'Aflatoksin analizinde yakalandın! Ürün toplatma ve ağır ceza.', cash: -12000, rep: -10, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_kur_kahve',
    lines: ['kuruyemis'],
    title: 'Türk kahvesi değirmeni',
    icon: '☕',
    when: W.buyuk,
    text: [
      '{yasli}: "Eskiden kuruyemişçiler kahveyi önümüzde çekerdi, kokusu sokağı sarardı. Sende yok mu?"',
      'Kahve çekirdeği tedarikçisi taş değirmen öneriyor: "Taze çekilmiş kahve, paketliden iki kat satar."',
    ],
    ch: [
      { l: 'Taş değirmen al, taze çek', cost: 7000, tone: 'good', out: { t: 'Taze kahve kokusu dükkanın imzası oldu. Kahveciler bile senden alıyor.', equip: 8, rep: 3, reg: 3, tone: 'good' } },
      { l: 'Paketli kahveyle devam', out: { t: 'Satışlar aynı.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kur_ramazan',
    lines: ['kuruyemis', 'manav', 'bakkal'],
    title: 'Ramazan hurması',
    icon: '🌙',
    when: gun('ramazan'),
    w: 2,
    text: [
      'Ramazan başladı. Müşteriler iftarlık hurma, kuru kayısı, güllaç soruyor.',
      'Cami derneği iftar çadırı için toplu hurma istiyor: "Her akşam beş yüz kişi."',
    ],
    ch: [
      { l: 'Medine hurması dahil çeşit getir', cost: 3000, tone: 'good', out: { t: 'Hurma reyonu kapış kapış: {g}.', cash: 5000, aw: 2, tone: 'good' } },
      { l: 'İftar çadırına maliyetine ver', tone: 'good', out: { t: 'Cami cemaati adını duydu. Bayramlık alışverişlerini sana yaptılar.', rep: 4, reg: 3, cash: 500, tone: 'good' } },
      { l: 'Normal stok yeter', out: { t: 'Ramazan normal geçti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kur_karisim',
    lines: ['kuruyemis'],
    title: '"Karışığın içi hep fıstık"',
    icon: '🥜',
    text: [
      'Müşteri karışık paketi açıp döktü: "Bakın, yarısı yer fıstığı! Fındık kaç tane, saydım: yedi."',
      'Bir yorum düştü: "Lüks karışık dediler, leblebi ve yer fıstığı doldurmuşlar."',
    ],
    ch: [
      { l: 'Karışım oranını tabelaya yaz', tone: 'good', out: { t: '"Dürüst kuruyemişçi" lafı yayıldı.', rep: 3, cash: -800, tone: 'good' } },
      { l: 'Müşterinin istediği gibi karışım yap', out: { t: '"Kendi karışımını seç" köşesi müşterilerin hoşuna gitti.', reg: 2, rep: 1, tone: 'good' } },
      { l: 'Herkes böyle yapıyor', out: { t: 'Müşteri sinirle çıktı, yorum yazdı.', rep: -3, tone: 'bad' } },
    ],
  },

  // ================= BALIKÇI =================
  {
    id: 'lv_bal_hamsi',
    lines: ['balikci'],
    title: 'Hamsi bolluğu',
    icon: '🐟',
    when: gun('hamsi'),
    w: 2,
    text: [
      'Karadeniz\'den haber: tekneler dolu döndü, hamsinin kasası düştü. Toptancı "kamyon dolusu var" diyor.',
      'Hamsi bereketli geldi! Halde kasalar yığılmış, fiyat yerlerde.',
    ],
    ch: [
      { l: 'Bol al, "hamsi şenliği" yap', cost: 3000, tone: 'good', out: [{ t: 'Tezgah gümüş gibi parlıyor, kuyruk caddeye taştı: {g}.', cash: 6500, aw: 4, tone: 'good' }, { p: 0.3, t: 'Hamsi satıldı ama kalanı akşam yarı fiyata gitti: {g}.', cash: 3500, tone: 'neutral' }] },
      { l: 'Normal miktar al', out: { t: 'Hamsi her zamanki gibi satıldı.', cash: 800, tone: 'neutral' } },
      { l: 'Hamsiyi kızartıp ekmek arası sat', cost: 1500, out: { t: 'Kızarmış hamsi kokusu sokağı sardı: {g}.', cash: 4000, aw: 3, tone: 'good' } },
    ],
  },
  {
    id: 'lv_bal_yasak',
    lines: ['balikci'],
    title: 'Av yasağı başladı',
    icon: '🚫',
    when: gun('avyasagi'),
    harsh: true,
    text: [
      'Av yasağı başladı, tekneler limanda. Tezgahta sadece kültür balığı ve donuk ürün kaldı.',
      'Müşteri soruyor: "Barbun yok mu? Lüfer?" Yasak bitene kadar yok.',
    ],
    ch: [
      { l: 'Çiftlik levrek ve çipurayla devam et', out: { t: 'Kültür balığıyla yazı geçirdin, satış biraz düştü.', cash: -1000, tone: 'neutral' } },
      { l: 'Kaçak avlanan balık al', tone: 'risky', out: [{ t: 'Tezgah renklendi, iyi sattı: {g}.', cash: 3500, tone: 'neutral' }, { p: 1.1, t: 'Sahil güvenlik ve tarım ekibi kontrol yaptı: el koyma ve ağır ceza.', cash: -10000, rep: -6, tone: 'bad' }] },
      { l: 'Yaz menüsü: midye, kalamar, balık ekmek', cost: 2000, tone: 'good', out: { t: 'Yaz menüsü tuttu, yasak döneminde bile satışlar iyi.', cash: 2500, aw: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_bal_firtina',
    lines: ['balikci'],
    title: 'Fırtına: tekneler çıkmadı',
    icon: '🌊',
    when: W.kis,
    harsh: true,
    text: [
      'Üç gündür poyraz esiyor, tekneler denize açılamadı. Halde balık yok, olan da altın fiyatına.',
      'Lodos limanı kapattı. Toptancı: "Bu hafta balık bulamazsın, olanı da kapışıyorlar."',
    ],
    ch: [
      { l: 'Pahalı da olsa az balık al', cost: 2500, out: { t: 'Az ama taze balık tezgahta. Fiyat yüksek ama alan aldı.', cash: 2800, tone: 'neutral' } },
      { l: 'Dükkanı birkaç gün kapat, bakım yap', out: { t: 'Fırtına geçince temizlenmiş tezgahla açıldın.', close: 2, equip: 6, decor: 4, tone: 'neutral' } },
      { l: 'Dondurulmuşu "taze" diye sat', tone: 'risky', out: [{ t: 'Fark edilmedi.', cash: 2000, tone: 'neutral' }, { p: 1.2, t: 'Bir müşteri buz kristallerini fark etti, "sahtekar" diye bağırdı.', rep: -6, reg: -3, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bal_boy',
    lines: ['balikci'],
    title: 'Çinekop teklifi',
    icon: '🎣',
    text: [
      'Bir balıkçı tekneden kasa uzattı: "Çinekop, yavru lüfer. Boyu kısa ama lezzeti şahane, ucuza veririm."',
      'Tezgaha boy yasağı altındaki küçük balıklar teklif edildi. "Kimse ölçmez" diyorlar.',
    ],
    ch: [
      { l: 'Reddet, boy yasağına uy', tone: 'good', out: { t: 'Denizi koruyan balıkçı olarak anılıyorsun. Bilinçli müşteriler bunu takdir ediyor.', rep: 3, tone: 'good' } },
      { l: 'Al, ucuza sat', tone: 'risky', out: [{ t: 'Çabucak satıldı: {g}.', cash: 2500, tone: 'neutral' }, { p: 1.0, t: 'Kontrolde yakalandın: ceza ve el koyma.', cash: -7000, rep: -5, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_bal_temizle',
    lines: ['balikci'],
    title: '"Temizler misin?"',
    icon: '🔪',
    text: [
      'Müşteriler artık balığı temizlenmiş istiyor. Pullanmış, ayıklanmış, fileto. Sıra bekletiyor.',
      '{adF} Hanım: "Ben balık temizlemeyi bilmiyorum, yapamıyorum. Temizlerseniz her hafta alırım."',
    ],
    ch: [
      { l: 'Temizleme tezgahı kur, ücretsiz yap', cost: 2000, tone: 'good', out: { t: 'Temiz balık genç aileleri çekti.', reg: 4, aw: 2, stress: 2, tone: 'good' } },
      { l: 'Küçük bir ücret al', out: { t: 'İsteyen ödüyor, kimse itiraz etmedi.', cash: 1200, reg: 1, tone: 'good' } },
      { l: 'Sadece bütün satarız', out: { t: 'Bazı müşteriler marketin temiz balığına yöneldi.', reg: -2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bal_taze',
    lines: ['balikci'],
    title: '"Bu balık taze mi?"',
    icon: '👁️',
    text: [
      '{adM} Bey balığın solungacını açtı, gözüne baktı: "Bu dünden kalma. Gözü bulanık."',
      'Bir müşteri dükkanın ortasında yüksek sesle: "Bunlar dünkü balık, kokusundan belli!"',
    ],
    ch: [
      { l: 'Haklı, o kasayı tezgahtan kaldır', tone: 'good', out: { t: 'Dürüstlüğün takdir edildi. Bayat balık bir daha tezgaha çıkmadı.', rep: 3, cash: -1000, risk: -6, tone: 'good' } },
      { l: 'Sabah halde aldığın fişi göster', out: [{ t: 'Fiş bugünkü tarihli. Müşteri özür diledi.', rep: 2, tone: 'good' }, { p: 0.5, t: 'Fiş bugünkü ama bir kasa gerçekten dünkü. Müşteri haklı çıktı.', rep: -2, tone: 'bad' }] },
      { l: 'Tartışmaya gir', out: { t: 'Kavga çıktı, diğer müşteriler dağıldı.', rep: -4, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_bal_buz',
    lines: ['balikci'],
    title: 'Buz makinesi bozuldu',
    icon: '🧊',
    harsh: true,
    text: [
      'Sabah tezgahı kuracakken buz makinesinin çalışmadığını gördün. Balıklar buzsuz kalırsa öğlene dayanmaz.',
      'Sıcak bir gün, buz makinesi su kaçırıyor. Buz yarım geliyor.',
    ],
    ch: [
      { l: 'Buzhaneden torba torba buz al', cost: 800, out: { t: 'Gün kurtuldu, makine tamire gitti.', cash: -1500, tone: 'neutral' } },
      { l: 'Yeni buz makinesi al', cost: 8000, tone: 'good', out: { t: 'Yeni makine bol buz üretiyor, tezgah pırıl pırıl.', equip: 18, tone: 'good' } },
      { l: 'Balıkları erken, ucuza sat', out: { t: 'Öğlene kadar tezgah boşaldı ama kâr az.', cash: -1000, reg: 1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_bal_restoran',
    lines: ['balikci'],
    title: 'Meyhaneye sabah tedariki',
    icon: '🍽️',
    when: W.buyuk,
    text: [
      'Sahildeki meyhanenin sahibi: "Her sabah taze balık ve meze malzemesi lazım. Seçip getirirsen iyi öderim."',
      'Bir balık lokantası düzenli tedarikçi arıyor: "Kalite tutarsa uzun soluklu çalışırız."',
    ],
    ch: [
      { l: 'Anlaş, sabah ilk seçme balık onlara', tone: 'good', out: [{ t: 'Düzenli ve iyi ödeyen bir müşteri: {g}.', cash: 5000, stress: 3, tone: 'good' }, { p: 0.3, t: 'İş güzel ama mahalle müşterisi "iyi balıklar meyhaneye gidiyor" diye söyleniyor: {g}.', cash: 4500, reg: -2, tone: 'neutral' }] },
      { l: 'Haftada iki gün çalış', out: { t: 'Ölçülü bir iş birliği: {g}.', cash: 2500, tone: 'good' } },
      { l: 'Mahalleme yetiştirmekten fırsat yok', out: { t: 'Lokanta başka tedarikçi buldu.', tone: 'neutral' } },
    ],
  },
];
