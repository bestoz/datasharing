// Eşya perakende: telefoncu, çiçekçi, kırtasiye, butik, petshop, nalbur
import { gun, soon, W, type LEv } from './kit';

export const RETAIL_EVENTS: LEv[] = [
  // ================= TELEFONCU =================
  {
    id: 'lv_tel_calinti',
    lines: ['telefon'],
    title: 'Ucuz ikinci el telefon',
    icon: '📱',
    text: [
      'Genç biri son model bir telefonu tezgaha koydu: "Kutusu yok, faturası yok ama sıfır gibi. Yarı fiyatına veririm, acil para lazım."',
      'Bir adam üç telefonu birden satmak istiyor. Ekran kilitleri açık değil, "unuttum" diyor.',
    ],
    ch: [
      { l: 'IMEI sorgula, faturasızsa alma', tone: 'good', out: [{ t: 'IMEI kayıp-çalıntı listesinde çıktı! Adam koşarak kaçtı, polise bildirdin.', rep: 2, tone: 'good' }, { p: 0.6, t: 'Faturası olmadığı için almadın. Adam söylenerek gitti.', tone: 'neutral' }] },
      { l: 'Al, sıfırlayıp sat', tone: 'risky', out: [{ t: 'Telefon iki günde satıldı, iyi kâr: {g}.', cash: 3500, tone: 'neutral' }, { p: 1.2, t: 'Polis geldi: telefon çalıntıymış. El koyma, ifade ve "çalıntı mal satan dükkan" dedikodusu.', cash: -6000, rep: -7, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_tel_ekran',
    lines: ['telefon'],
    title: 'Orijinal mi, çin malı mı?',
    icon: '🔧',
    text: [
      'Müşteri ekran değişimi için fiyat soruyor: "Orijinal ne kadar, muadil ne kadar? Fark ediyor mu?"',
      'Tedarikçi yeni muadil ekranlar getirdi: "Orijinalin üçte biri, kimse anlamaz."',
    ],
    ch: [
      { l: 'İkisini de sun, farkı dürüstçe anlat', tone: 'good', out: { t: '"Kandırmayan telefoncu" ünü yayıldı, tamir işleri arttı.', rep: 3, reg: 3, tone: 'good' } },
      { l: 'Muadili orijinal diye tak', tone: 'risky', out: [{ t: 'Fark edilmedi, kâr: {g}.', cash: 2200, tone: 'neutral' }, { p: 1.2, t: 'Ekran iki haftada renk attı. Müşteri tüketici hakem heyetine gitti.', cash: -3500, rep: -6, tone: 'bad' }] },
      { l: 'Sadece orijinal çalışırız', out: { t: 'Fiyatı yüksek bulan gitti, kalan memnun.', reg: 1, cash: -500, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_tel_lansman',
    lines: ['telefon'],
    title: 'Yeni model çıktı',
    icon: '🆕',
    when: W.buyuk,
    text: [
      'Yeni amiral gemisi telefon bugün satışa çıktı. Gençler soruyor: "Kılıfı geldi mi? Ekran koruyucusu?"',
      'Yeni model lansmanı yapıldı. Distribütör "ön sipariş verirsen öncelik veririm" diyor.',
    ],
    ch: [
      { l: 'Aksesuar stoğunu hemen doldur', cost: 3500, tone: 'good', out: [{ t: 'Yeni modelin kılıfını mahallede ilk sen sattın: {g}.', cash: 6000, aw: 3, tone: 'good' }, { p: 0.35, t: 'Model beklenen ilgiyi görmedi, kılıfların yarısı kaldı.', cash: 2000, tone: 'neutral' }] },
      { l: 'Önce talebi gör', out: { t: 'İlk haftayı rakipler kaptı, sonra sen de getirdin.', cash: 800, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_tel_veri',
    lines: ['telefon'],
    title: 'Fotoğrafları kurtarabilir misin?',
    icon: '💾',
    text: [
      '{adF} Hanım ağlamaklı: "Telefon suya düştü, açılmıyor. İçinde rahmetli annemin son fotoğrafları var."',
      'Bir baba bozuk telefonu uzattı: "Çocuğumun doğduğu günün videoları içinde. Ne olur kurtarın."',
    ],
    ch: [
      { l: 'Saatlerce uğraş, kartı söküp verileri kurtar', h: 'Zahmetli ama iyi ücret.', tone: 'good', out: [{ t: 'Fotoğraflar kurtuldu! Müşteri ağladı, herkese seni anlatıyor: {g}.', cash: 1500, rep: 4, aw: 3, stress: 3, tone: 'good' }, { p: 0.35, t: 'Bütün gece uğraştın ama anakart çok hasarlıydı. Kurtaramadın.', stress: 4, tone: 'neutral' }] },
      { l: 'Veri kurtarma firmasına yönlendir', out: { t: 'Firmaya yönlendirdin, komisyon aldın.', cash: 500, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_tel_hat',
    lines: ['telefon'],
    title: 'Hat kampanyası hedefi',
    icon: '📶',
    text: [
      'Operatör bölge müdürü: "Bu ay yirmi yeni hat açarsan prim veririz. Açamazsan bayilik puanın düşer."',
      'Operatörün yeni kampanyası var: faturalıya geçene telefon taksiti. Hedef ağır.',
    ],
    ch: [
      { l: 'Kapıya stant kur, tanıtım yap', cost: 1500, out: [{ t: 'Hedef tuttu! Prim yattı: {g}.', cash: 4500, aw: 2, tone: 'good' }, { p: 0.5, t: 'On beş hat açılabildi, prim çıkmadı ama yeni müşteriler geldi.', aw: 2, tone: 'neutral' }] },
      { l: 'Müşterilere ihtiyaçları olmayan hat sat', tone: 'risky', out: [{ t: 'Hedef tuttu: {g}.', cash: 4000, tone: 'neutral' }, { p: 1.0, t: 'Kandırılan müşteriler şikayet etti, operatör uyarı yazdı.', rep: -5, reg: -3, tone: 'bad' }] },
      { l: 'Zorlamayalım', out: { t: 'Puanın biraz düştü.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_tel_yasli',
    lines: ['telefon'],
    title: '"WhatsApp\'ı kurar mısın?"',
    icon: '👴',
    text: [
      '{yasli} elinde yeni telefonuyla: "Torunum aldı ama hiçbir şey bilmiyorum. Görüntülü konuşmayı kurar mısın?"',
      'Yaşlı bir çift gelmiş: "E-Devlet şifresi, bankanın uygulaması… Biz bunları yapamıyoruz evladım."',
    ],
    ch: [
      { l: 'Oturt, sabırla öğret', tone: 'good', out: { t: 'Yarım saat sürdü ama torunuyla görüntülü konuşunca gözleri doldu. Arkadaşlarını da gönderdi.', reg: 4, rep: 3, tone: 'good' } },
      { l: '"Kurulum ücreti" al, kur', out: { t: 'İşini yaptın, ücretini aldın.', cash: 400, tone: 'neutral' } },
      { l: 'Meşgulüm', out: { t: 'Amca dükkandan çıkarken mahcup oldu.', reg: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_tel_gumruk',
    lines: ['telefon'],
    title: 'Kayıt dışı telefon kapanıyor',
    icon: '📵',
    harsh: true,
    text: [
      'Yurt dışından getirdiğin telefonların bir kısmının kayıt süresi doluyor. Müşteriler "hat çekmiyor" diye geri geliyor.',
      'BTK yeni IMEI kontrolü başlattı. Geçen ay sattığın iki telefon kapandı, müşteriler kapıda.',
    ],
    ch: [
      { l: 'Paralarını iade et', cost: 4000, tone: 'good', out: { t: 'Zarar ettin ama müşteriler "dürüst adam" dedi.', rep: 3, tone: 'good' } },
      { l: 'Kayıt ücretini ortak öde', cost: 2000, out: { t: 'Yarı yarıya anlaştınız, telefonlar açıldı.', rep: 1, tone: 'neutral' } },
      { l: '"Bizden çıktı, garanti bitti"', out: { t: 'Müşteriler sosyal medyada ifşa etti.', rep: -6, reg: -3, tone: 'bad' } },
    ],
  },

  // ================= ÇİÇEKÇİ =================
  {
    id: 'lv_cic_sevgili',
    lines: ['cicekci'],
    title: 'Sevgililer Günü telaşı',
    icon: '🌹',
    when: soon('sevgililer', 3),
    w: 6,
    cd: 60,
    text: [
      'Sevgililer Günü yaklaşıyor. Hollanda\'dan kırmızı gülün dalı üç katına çıktı, ama siparişler şimdiden yağıyor.',
      '14 Şubat\'a üç gün var. Toptancı: "Gül istiyorsan şimdi al, yarın bulamazsın."',
    ],
    ch: [
      { l: 'Bol gül al, gece mesaisi yap', cost: 6000, tone: 'good', out: [{ t: 'Buketler kapış kapış! Yılın en iyi günü: {g}.', cash: 14000, aw: 4, stress: 8, tone: 'good' }, { p: 0.3, t: 'Satış iyi ama son gün fazla güller elde kaldı: {g}.', cash: 8000, stress: 8, tone: 'neutral' }] },
      { l: 'Ön siparişe göre al', cost: 3000, out: { t: 'Risk yok, kazanç iyi: {g}.', cash: 7000, stress: 4, tone: 'good' } },
      { l: 'Kuruyan gülleri spreyle canlandır', tone: 'risky', out: [{ t: 'Uzaktan güzel duruyordu: {g}.', cash: 6000, tone: 'neutral' }, { p: 1.0, t: 'Güller ertesi gün boynunu büktü. Sevgililer günü hediyesi rezil olan çiftler yorum yağdırdı.', cash: 3000, rep: -7, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_cic_celenk',
    lines: ['cicekci'],
    title: 'Açılış çelengi siparişi',
    icon: '💐',
    text: [
      'Caddede yeni bir mağaza açılıyor. Sahibi: "Yarın sabah açılış var, on çelenk lazım. İsimleri yazarız."',
      'Bir holding yeni şubesini açıyor. Satın almacı: "Bütün tedarikçilerimizin çelengini siz hazırlayın."',
    ],
    ch: [
      { l: 'Gece hazırla, sabah dik', cost: 2000, tone: 'good', out: { t: 'Çelenkler caddeyi süsledi, üstlerinde senin dükkanın adı: {g}.', cash: 6000, aw: 4, stress: 4, tone: 'good' } },
      { l: 'Yapay çiçekli çelenk öner', out: { t: 'Daha ucuz oldu, müşteri razı: {g}.', cash: 3000, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_cic_cenaze',
    lines: ['cicekci'],
    title: 'Cenaze çelengi gecenin yarısında',
    icon: '🖤',
    text: [
      'Gece on birde telefon çaldı: "Babamız vefat etti, yarın öğle cenaze var. Çelenk yetişir mi?"',
      'Bir şirketten acil sipariş: "Genel müdürümüzün annesi vefat etmiş, yarın sabah camiye çelenk."',
    ],
    ch: [
      { l: 'Kalk, dükkanı aç, hazırla', tone: 'good', out: { t: 'Sabah çelenk camideydi. Aile bu inceliği unutmayacak: {g}.', cash: 2500, rep: 3, stress: 4, tone: 'good' } },
      { l: 'Sabah erkenden hazırla', out: [{ t: 'Yetişti, aile teşekkür etti: {g}.', cash: 2000, tone: 'good' }, { p: 0.35, t: 'Trafik yüzünden çelenk cenaze çıkışına yetişmedi. Aile kırgın.', rep: -3, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_cic_kuruma',
    lines: ['cicekci'],
    title: 'Çiçekler solmaya başladı',
    icon: '🥀',
    text: [
      'Kova kova lilyum geldi ama satış durgun. Üç gün sonra boyunlarını bükecekler.',
      'Soğuk dolap arızalandı, kesme çiçekler hızla solmaya başladı.',
    ],
    ch: [
      { l: 'Hastaneye, huzurevine bağışla', tone: 'good', out: { t: 'Huzurevindeki yaşlılar çiçekleri görünce sevindi. Yerel gazeteye haber oldu.', rep: 3, aw: 3, tone: 'good' } },
      { l: '"Günün buketi" indirimiyle sat', out: { t: 'Ucuz buketler hızla gitti: {g}.', cash: 1200, aw: 1, tone: 'good' } },
      { l: 'Kurut, kuru çiçek aranjmanı yap', cost: 500, out: { t: 'Kuru çiçek aranjmanları yeni moda oldu: {g}.', cash: 2000, tone: 'good' } },
    ],
  },
  {
    id: 'lv_cic_anneler',
    lines: ['cicekci'],
    title: 'Anneler Günü',
    icon: '👩‍👧',
    when: soon('anneler', 3),
    w: 6,
    cd: 60,
    text: [
      'Anneler Günü yaklaşıyor. Saksı çiçeği ve orkide talebi patladı.',
      'Okullardan sipariş: "Çocuklar annelerine verecek, yüz tane küçük saksı lazım."',
    ],
    ch: [
      { l: 'Orkide ve saksı stokla', cost: 4500, tone: 'good', out: { t: 'Hepsi satıldı, kasa doldu: {g}.', cash: 9000, aw: 3, stress: 5, tone: 'good' } },
      { l: 'Okul siparişine özel fiyat ver', out: { t: 'Çocuklar çiçekleri annelerine verdi, veliler dükkanı öğrendi: {g}.', cash: 3500, aw: 4, tone: 'good' } },
    ],
  },
  {
    id: 'lv_cic_dugun',
    lines: ['cicekci'],
    title: 'Düğün süslemesi teklifi',
    icon: '💒',
    when: W.yaz,
    text: [
      'Bir düğün salonu: "Bu sezon gelin arabası ve masa süslerini siz yapar mısınız? Haftada üç düğün."',
      'Bir çift geldi: "Kır düğünü yapıyoruz, bütün süslemeyi size bırakmak istiyoruz."',
    ],
    ch: [
      { l: 'Sezonluk anlaşma yap', cost: 3000, tone: 'good', out: [{ t: 'Her hafta sonu düğün, kasa dolu: {g}.', cash: 9000, aw: 4, stress: 6, tone: 'good' }, { p: 0.3, t: 'İşler iyi ama bir gelin arabasının süsü yolda dağıldı. Gelin ağladı: {g}.', cash: 6000, rep: -2, stress: 6, tone: 'neutral' }] },
      { l: 'Tek düğün, özenle yap', out: { t: 'Fotoğraflar harika çıktı, çift herkese seni önerdi: {g}.', cash: 3500, aw: 3, tone: 'good' } },
    ],
  },
  {
    id: 'lv_cic_hastane',
    lines: ['cicekci'],
    title: 'Hastaneye çiçek yasağı',
    icon: '🏥',
    harsh: true,
    text: [
      'Yakındaki hastane enfeksiyon riski yüzünden odalara çiçek sokmayı yasakladı. Satışının yarısı oradan geliyordu.',
      'Hastane girişine "Çiçek kabul edilmez" tabelası asıldı. Ziyaretçiler kapıdan dönüyor.',
    ],
    ch: [
      { l: 'Hastane için çikolata ve balon paketi hazırla', cost: 1500, tone: 'good', out: { t: 'Çiçek yerine "geçmiş olsun paketi" tuttu.', cash: 1500, aw: 2, tone: 'good' } },
      { l: 'Eve teslimat ağırlığa geç', out: { t: '"Hastaneden çıkınca evine" servisi küçük de olsa iş getirdi.', cash: 500, tone: 'neutral' } },
      { l: 'Bekle, kural gevşer', out: { t: 'Satışlar bir süre düştü.', cash: -2000, tone: 'bad' } },
    ],
  },

  // ================= KIRTASİYE =================
  {
    id: 'lv_kir_liste',
    lines: ['kirtasiye'],
    title: 'Okul malzeme listesi',
    icon: '📝',
    when: soon('okul', 10),
    w: 4,
    cd: 60,
    text: [
      'Okullar açılıyor! Veliler ellerinde öğretmenin listesiyle kuyrukta: "Şu marka defter, şu renk dosya."',
      'Karşıdaki ilkokulun öğretmeni listeyi sana getirdi: "Velilere sizin dükkanı söyleyeceğim, hazırlayın."',
    ],
    ch: [
      { l: 'Listeye göre hazır paketler yap', cost: 4000, tone: 'good', out: { t: 'Hazır paketler kapışıldı, veliler sıra beklemedi: {g}.', cash: 8000, aw: 4, stress: 5, tone: 'good' } },
      { l: 'Normal servis, gelen alsın', out: { t: 'Kuyruk uzadı ama satış iyi: {g}.', cash: 4500, stress: 4, tone: 'good' } },
      { l: 'Öğretmene "komisyon" teklif et', tone: 'risky', out: [{ t: 'Bütün sınıf senden aldı: {g}.', cash: 6000, tone: 'neutral' }, { p: 0.8, t: 'Veliler durumu öğrendi, okul müdürü şikayetçi oldu.', rep: -6, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_kir_fotokopi',
    lines: ['kirtasiye'],
    title: 'Fotokopi makinesi kağıt sıkıştırıyor',
    icon: '🖨️',
    harsh: true,
    text: [
      'Sınav haftası. Fotokopi makinesi her on sayfada bir kağıt sıkıştırıyor, öğrenciler sıra oldu.',
      'Toner bitti, yedek gelmedi. Bir öğretmen yüz kopya bekliyor.',
    ],
    ch: [
      { l: 'Yeni makine al', cost: 12000, tone: 'good', out: { t: 'Yeni makine dakikada altmış sayfa basıyor. Fotokopi işi patladı.', equip: 20, cash: 2000, tone: 'good' } },
      { l: 'Teknisyen çağır', cost: 1500, out: { t: 'Makine toparlandı.', equip: 8, tone: 'neutral' } },
      { l: 'Komşu kırtasiyeye yönlendir', out: { t: 'Öğrenciler oraya gitti, bazıları da orada kaldı.', cash: -1000, reg: -2, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_kir_korsan',
    lines: ['kirtasiye'],
    title: 'Korsan kitap teklifi',
    icon: '📚',
    text: [
      'Bir adam koli açtı: "Test kitapları, yarı fiyatına. Fotokopi baskı ama kimse anlamaz."',
      'Öğrenciler soruyor: "Abi şu yayının kitabını fotokopiyle çoğaltır mısın? Orijinali çok pahalı."',
    ],
    ch: [
      { l: 'Reddet', tone: 'good', out: { t: 'Korsancıyı kapıdan çevirdin.', rep: 1, tone: 'good' } },
      { l: 'Al, raf altında sat', tone: 'risky', out: [{ t: 'Öğrenciler kapıştı: {g}.', cash: 3000, tone: 'neutral' }, { p: 1.1, t: 'Yayınevinin avukatları ve polis baskın yaptı: el koyma ve tazminat.', cash: -9000, rep: -5, tone: 'bad' }] },
      { l: 'İkinci el kitap rafı aç', cost: 500, out: { t: 'Öğrenciler eski kitaplarını getirip değiştiriyor. Ucuz ve yasal.', reg: 3, aw: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_kir_proje',
    lines: ['kirtasiye'],
    title: 'Gece yarısı proje ödevi',
    icon: '🎨',
    when: W.okul,
    text: [
      'Akşam dokuzda bir anne nefes nefese: "Yarın teslim proje ödevi var! Fon kartonu, strafor, sim… Ne varsa."',
      'Kepengi kapatırken bir baba geldi: "Oğlumun maket ödevi yarına, malzeme lazım. Ne olur."',
    ],
    ch: [
      { l: 'Kepengi aç, yardım et', tone: 'good', out: { t: 'Malzemeleri seçtin, bir de nasıl yapılacağını anlattın. Aile sana minnettar.', cash: 600, reg: 3, rep: 1, tone: 'good' } },
      { l: '"Proje paketi" yap, hazır sat', cost: 800, out: { t: 'Hazır proje paketleri her hafta satılıyor: {g}.', cash: 1800, tone: 'good' } },
      { l: 'Kapattık', out: { t: 'Anne başka yer aradı.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kir_ofis',
    lines: ['kirtasiye'],
    title: 'Ofislere toptan malzeme',
    icon: '🗂️',
    when: W.buyuk,
    text: [
      'Yakındaki bir muhasebe bürosu: "Aylık kağıt, toner, dosya ihtiyacımızı sizden alalım. Fatura kesin, ay sonu öderiz."',
      'Bir hukuk bürosu ve iki ofis toplu malzeme teklifi istedi.',
    ],
    ch: [
      { l: 'Kurumsal anlaşma yap', tone: 'good', out: [{ t: 'Düzenli ve ödemesi zamanında bir müşteri: {g}.', cash: 4000, boost: 0.04, days: 60, tone: 'good' }, { p: 0.3, t: 'Ödemeler gecikmeli de olsa geldi: {g}.', cash: 2500, stress: 3, tone: 'neutral' }] },
      { l: 'Sadece peşin', out: [{ t: 'Peşin anlaştınız: {g}.', cash: 2000, tone: 'good' }, { p: 0.5, t: 'Başka tedarikçi buldular.', tone: 'neutral' }] },
    ],
  },
  {
    id: 'lv_kir_karne',
    lines: ['kirtasiye'],
    title: 'Karne hediyesi',
    icon: '🎁',
    when: gun('karne'),
    w: 4,
    cd: 60,
    text: [
      'Karne günü! Veliler "çocuğa güzel bir hediye" peşinde: kalem seti, boya takımı, oyuncak.',
      'Okul müdürü: "Takdir alan öğrencilere hediye vereceğiz, otuz paket hazırlar mısınız?"',
    ],
    ch: [
      { l: 'Hediye paketleri hazırla, vitrine diz', cost: 2000, tone: 'good', out: { t: 'Karne hediyeleri kapışıldı: {g}.', cash: 4500, aw: 3, tone: 'good' } },
      { l: 'Okulun siparişini indirimli al', out: { t: 'Okulla bağın güçlendi: {g}.', cash: 2000, rep: 2, tone: 'good' } },
    ],
  },

  // ================= BUTİK =================
  {
    id: 'lv_but_iade',
    lines: ['butik'],
    title: 'Giyilmiş elbise iadesi',
    icon: '👗',
    text: [
      'Bir müşteri abiyeyi geri getirdi: "Olmadı, iade edeceğim." Etiketi yeniden takılmış, koltuk altında parfüm kokusu var.',
      'Düğün sonrası pazartesi: üç kadın aynı hafta abiye iade etmeye geldi. Hepsinde makyaj izi var.',
    ],
    ch: [
      { l: 'Kibarca reddet, kanıtı göster', out: [{ t: 'Müşteri mahcup oldu, gitti.', tone: 'neutral' }, { p: 0.5, t: 'Müşteri bağırdı, kötü yorum yazdı ama haklıydın.', rep: -2, tone: 'neutral' }] },
      { l: 'İade al, tartışma', out: { t: 'Elbiseyi kuru temizlemeye verdin, indirimde satarsın.', cash: -1500, rep: 1, tone: 'neutral' } },
      { l: '"Kiralık abiye" hizmeti başlat', cost: 2500, tone: 'good', out: { t: 'Tek gecelik abiye kiralama tuttu! Düğün sezonunda yoğun talep.', cash: 2500, aw: 4, tone: 'good' } },
    ],
  },
  {
    id: 'lv_but_sezon',
    lines: ['butik'],
    title: 'Sezon sonu stok',
    icon: '🏷️',
    text: [
      'Sezon kapanıyor, raflarda geçen sezondan kalan kazaklar ve montlar. Yeni koleksiyon gelmek üzere.',
      'Depo dolu: satılmayan pantolonlar, beden kırıkları. Yeni ürünlere yer yok.',
    ],
    ch: [
      { l: 'Büyük indirim günleri yap', out: { t: 'Kalabalık geldi, depo boşaldı. Kâr az ama nakit girdi: {g}.', cash: 3000, aw: 3, tone: 'good' } },
      { l: 'Outlet satıcısına toptan ver', out: { t: 'Hepsi tek seferde gitti: {g}.', cash: 2000, tone: 'neutral' } },
      { l: 'Depoda sakla, gelecek sezon sat', out: { t: 'Depo dolu kaldı, yeni ürünler sığmıyor.', cash: -800, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_but_taklit',
    lines: ['butik'],
    title: 'Taklit marka teklifi',
    icon: '👜',
    text: [
      'Bir toptancı katalog açtı: "Birebir marka çantalar, etiketi bile aynı. Gerçeğin onda biri."',
      'Müşteriler soruyor: "Şu markanın kopyası yok mu? Herkeste var."',
    ],
    ch: [
      { l: 'Reddet, yerli tasarımcı ürünlerine yer aç', cost: 2000, tone: 'good', out: { t: 'Yerli tasarım köşesi ilgi gördü.', rep: 3, aw: 2, tone: 'good' } },
      { l: 'Al, sat', tone: 'risky', out: [{ t: 'Hızla satıldı: {g}.', cash: 4000, tone: 'neutral' }, { p: 1.0, t: 'Marka avukatları ve polis geldi: el koyma, dava ve ağır tazminat.', cash: -12000, rep: -6, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_but_kabin',
    lines: ['butik'],
    title: 'Kabinden çıkan etiketsiz kazak',
    icon: '🕵️',
    text: [
      'Kabinin köşesinde koparılmış alarm etiketi buldun. Bir müşteri az önce aceleyle çıktı.',
      'Akşam sayımında iki parça eksik çıktı. Kabinlerde kopartılmış etiketler var.',
    ],
    ch: [
      { l: 'Kamera ve kabin sayacı sistemi kur', cost: 4500, tone: 'good', out: { t: 'Kabine giren parça sayılıyor, kayıplar bitti.', equip: 8, tone: 'good' } },
      { l: 'Kabin girişinde parça kontrolü yap', out: { t: 'Kayıp azaldı, bazı müşteriler "şüpheli gibi bakıyorlar" diye bozuldu.', rep: -1, tone: 'neutral' } },
      { l: 'Önemli değil, devam', out: { t: 'Hırsızlık devam etti.', cash: -2500, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_but_stil',
    lines: ['butik'],
    title: 'Kişisel stil danışmanlığı',
    icon: '✨',
    when: W.zengin,
    text: [
      'Bir iş kadını: "Toplantılara ne giyeceğimi bilmiyorum. Bana komple bir gardırop hazırlar mısınız?"',
      'Varlıklı bir müşteri: "Kızım mezuniyete gidiyor. Saç, ayakkabı, çanta, elbise; hepsini siz seçin."',
    ],
    ch: [
      { l: 'Birebir stil seansı yap', tone: 'good', out: { t: 'Müşteri bayıldı, arkadaş çevresini getirdi: {g}.', cash: 5000, reg: 3, aw: 3, tone: 'good' } },
      { l: 'Standart öneri ver', out: { t: 'Birkaç parça aldı: {g}.', cash: 2000, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_but_online',
    lines: ['butik'],
    title: 'Online mağaza teklifi',
    icon: '🛍️',
    text: [
      'Bir pazaryeri temsilcisi: "Ürünlerinizi internette satalım, kargo bizden. Komisyon %20."',
      'Müşteriler Instagram\'dan soruyor: "Bunun bedeni var mı, kargo yapıyor musunuz?"',
    ],
    ch: [
      { l: 'Online satışa başla', cost: 3000, out: [{ t: 'Siparişler gelmeye başladı, şehir dışından müşteriler bile var.', boost: 0.06, days: 90, aw: 4, stress: 4, tone: 'good' }, { p: 0.4, t: 'Siparişler geldi ama iadeler de çok: kâr ince.', aw: 3, stress: 5, cash: -800, tone: 'neutral' }] },
      { l: 'Sadece Instagram\'dan sipariş al', out: { t: 'Küçük ama sadık bir online müşteri kitlesi oluştu.', aw: 2, cash: 800, tone: 'good' } },
      { l: 'Mağaza deneyimi yeter', out: { t: 'Yüz yüze satışa devam.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_but_tadilat',
    lines: ['butik', 'kuru'],
    title: 'Paça kısaltma ricası',
    icon: '🪡',
    text: [
      'Müşteri pantolonu beğendi ama: "Boyum kısa, paçasını kısaltır mısınız? Yoksa almam."',
      'Abiyeyi alan kadın: "Belinden biraz daraltmak lazım. Siz yapıyor musunuz, nereye götüreyim?"',
    ],
    ch: [
      { l: 'Terziyle anlaş, ücretsiz tadilat sun', cost: 1500, tone: 'good', out: { t: '"Ücretsiz tadilat" kartı satışları artırdı.', reg: 3, boost: 0.04, days: 60, tone: 'good' } },
      { l: 'Ücretli yap', out: { t: 'Tadilat da küçük bir gelir oldu.', cash: 600, tone: 'neutral' } },
    ],
  },

  // ================= PETSHOP =================
  {
    id: 'lv_pet_kedi',
    lines: ['petshop'],
    title: 'Kapıya bırakılmış yavru kediler',
    icon: '🐱',
    text: [
      'Sabah kepengi açtın, kapının önünde karton kutu. İçinde beş tane miyavlayan yavru kedi.',
      'Biri gece dükkanın önüne bir sepet köpek yavrusu bırakmış. Not: "Bakamıyoruz, sahiplendirin."',
    ],
    ch: [
      { l: 'Veterinere götür, sahiplendirme ilanı aç', cost: 1500, tone: 'good', out: { t: 'Yavrular aşılandı, hepsi bir haftada yuva buldu. Sahiplenenler de müşterin oldu.', rep: 4, reg: 3, aw: 3, tone: 'good' } },
      { l: 'Belediye barınağını ara', out: { t: 'Barınak yavruları aldı.', tone: 'neutral' } },
      { l: 'Yavruları sat', tone: 'bad', out: [{ t: 'Satıldılar, ama bunu gören hayvanseverler hiç hoş karşılamadı.', cash: 1500, rep: -4, tone: 'bad' }, { p: 0.5, t: 'Hayvan hakları derneği "terk edilmiş yavruları satan petshop" diye paylaştı.', rep: -8, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_pet_mama',
    lines: ['petshop'],
    title: 'İthal mamaya zam',
    icon: '🦴',
    harsh: true,
    text: [
      'Döviz arttı, ithal mamanın torbası bir haftada %30 zamlandı. Müşteriler "kedim başka mama yemiyor" diye dertli.',
      'Distribütör aradı: "İthal mama gümrükte bekliyor, bir ay yok."',
    ],
    ch: [
      { l: 'Kaliteli yerli mamaya geçişi öner, deneme paketi ver', cost: 800, tone: 'good', out: { t: 'Çoğu müşteri yerli mamaya geçti, güveni sana.', reg: 3, rep: 2, tone: 'good' } },
      { l: 'Eski stoğu yeni fiyattan sat', out: { t: 'Kâr arttı, müşteriler söylendi.', cash: 2000, reg: -2, tone: 'neutral' } },
      { l: 'Eski stoğu eski fiyattan sat', tone: 'good', out: { t: '"Fırsatçılık yapmadı" lafı hayvansever gruplarda yayıldı.', reg: 3, rep: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_pet_sokak',
    lines: ['petshop'],
    title: 'Sokak hayvanlarına mama kabı',
    icon: '🐕',
    text: [
      'Mahalledeki hayvanseverler: "Dükkanın önüne mama ve su kabı koysak? Sokak kedileri için."',
      'Kış geldi, sokak köpekleri titriyor. Gönüllüler kulübe yapmak için yardım istiyor.',
    ],
    ch: [
      { l: 'Mama kabı koy, her gün doldur', cost: 600, tone: 'good', out: { t: 'Hayvanseverler seni sahiplendi, alışverişlerini senden yapıyorlar.', reg: 4, rep: 3, tone: 'good' } },
      { l: '"Askıda mama" kutusu kur', tone: 'good', out: { t: 'Müşteriler mama bağışlıyor, sen de satış yapıyorsun.', cash: 800, rep: 3, aw: 2, tone: 'good' } },
      { l: 'Komşular rahatsız olur', out: { t: 'Gönüllüler biraz kırıldı.', reg: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_pet_akvaryum',
    lines: ['petshop'],
    title: 'Akvaryum balıkları öldü',
    icon: '🐠',
    when: W.buyuk,
    harsh: true,
    text: [
      'Sabah akvaryumların birinde balıklar yüzeyde. Isıtıcı gece bozulmuş, su soğumuş.',
      'Akvaryum filtresi tıkandı, balıkların bir kısmı telef oldu.',
    ],
    ch: [
      { l: 'Ekipmanı yenile, balık uzmanı çağır', cost: 3500, tone: 'good', out: { t: 'Sistem yenilendi, kalan balıklar sağlıklı.', equip: 12, tone: 'good' } },
      { l: 'Kalan balıkları ucuza sat', out: { t: 'Kaybı azalttın.', cash: -1200, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_pet_veteriner',
    lines: ['petshop'],
    title: 'Veterinerle iş birliği',
    icon: '🩺',
    text: [
      'Yeni açılan veteriner kliniğinin hekimi: "Hastalarımı mamaya size yönlendireyim, siz de bize müşteri yollayın."',
      'Bir veteriner haftada bir gün dükkanında aşı ve muayene günü yapmayı teklif ediyor.',
    ],
    ch: [
      { l: 'Anlaş, karşılıklı yönlendirme', tone: 'good', out: { t: 'Klinikten gelen müşteriler düzenli mama alıyor.', reg: 3, aw: 3, tone: 'good' } },
      { l: 'Dükkanda aşı günü düzenle', cost: 1000, out: { t: 'Aşı günü kalabalık oldu, satışlar arttı: {g}.', cash: 2500, aw: 3, tone: 'good' } },
    ],
  },
  {
    id: 'lv_pet_egzotik',
    lines: ['petshop'],
    title: 'Egzotik hayvan teklifi',
    icon: '🦎',
    text: [
      'Bir adam kafes içinde papağan ve iguana getirdi: "Yurt dışından getirdim, belgesi yok. İyi fiyata veririm."',
      'Çocuklar soruyor: "Kaplumbağa var mı? Arkadaşımda varmış, su kaplumbağası!"',
    ],
    ch: [
      { l: 'Belgesiz hayvana kesin hayır', tone: 'good', out: { t: 'Adamı çevirdin, doğa koruma ekiplerine bildirdin.', rep: 2, tone: 'good' } },
      { l: 'Al, sat', tone: 'risky', out: [{ t: 'Meraklısı yüksek fiyata aldı: {g}.', cash: 4000, tone: 'neutral' }, { p: 1.1, t: 'CITES denetiminde yakalandın: el koyma ve ağır ceza.', cash: -12000, rep: -6, tone: 'bad' }] },
    ],
  },

  // ================= NALBUR =================
  {
    id: 'lv_nal_usta',
    lines: ['nalbur'],
    title: 'Ustaların sabah buluşması',
    icon: '👷',
    text: [
      'Sabah yedide boya ustaları, tesisatçılar dükkanın önünde. "Çay yok mu {hitap}? Bizim nalbur çay verir."',
      'Tadilat ustası {adM}: "Bütün işlerimi senden alırım ama bana usta indirimi yapmalısın."',
    ],
    ch: [
      { l: 'Ustalara çay ocağı kur, iskonto ver', cost: 1000, tone: 'good', out: { t: 'Sabahları dükkan usta kahvesi gibi. Toptan alımlar arttı.', reg: 4, cash: 2000, tone: 'good' } },
      { l: 'Sadece büyük alımda iskonto', out: { t: 'Bazı ustalar kaldı, bazıları gitti.', reg: 1, tone: 'neutral' } },
      { l: 'Herkese aynı fiyat', out: { t: 'Ustalar indirim yapan nalbura gitti.', reg: -2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_nal_deprem',
    lines: ['nalbur'],
    title: 'Deprem sonrası talep',
    icon: '🏚️',
    harsh: true,
    w: 0.6,
    text: [
      'Gece hafif bir deprem oldu. Sabah herkes dübel, sabitleme aparatı, çatlak dolgusu soruyor.',
      'Deprem sonrası insanlar dolapları duvara sabitlemek için akın etti. Raflar boşalıyor.',
    ],
    ch: [
      { l: 'Fiyatları sabit tut, stok getir', cost: 2500, tone: 'good', out: { t: 'Fırsatçılık yapmadın. Mahalle bunu unutmayacak: {g}.', cash: 3500, rep: 5, reg: 3, tone: 'good' } },
      { l: 'Talep var, fiyatları artır', out: [{ t: 'Kâr arttı: {g}.', cash: 5000, rep: -4, tone: 'neutral' }, { p: 0.6, t: '"Depremde fırsatçılık" diye şikayet edildin. Ticaret müdürlüğü ceza kesti.', cash: -5000, rep: -8, tone: 'bad' }] },
      { l: 'Yaşlılara ücretsiz montaj yardımı', tone: 'good', out: { t: 'Yaşlıların dolaplarını sen sabitledin. Gazete haber yaptı.', rep: 6, aw: 4, stress: 4, tone: 'good' } },
    ],
  },
  {
    id: 'lv_nal_kar',
    lines: ['nalbur'],
    title: 'Kar yağdı: kürek ve tuz',
    icon: '❄️',
    when: W.kar,
    w: 3,
    text: [
      'Gece yarım metre kar yağdı. Sabah herkes kar küreği, kaya tuzu, zincir soruyor.',
      'Borular dondu! Tesisat malzemesi ve ısıtıcı kablo için kuyruk var.',
    ],
    ch: [
      { l: 'Depodakini çıkar, toptancıdan ek iste', cost: 1500, tone: 'good', out: { t: 'Küreklerin hepsi satıldı: {g}.', cash: 4000, aw: 2, tone: 'good' } },
      { l: 'Kar fiyatına sat', out: { t: 'Kâr arttı ama söylenen çok: {g}.', cash: 3000, rep: -2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_nal_kalitesiz',
    lines: ['nalbur'],
    title: 'Ucuz elektrik kablosu',
    icon: '⚡',
    text: [
      'Tedarikçi ucuz kablo getirdi: "Kesiti biraz ince ama kimse ölçmez, yarı fiyat."',
      'Bir müşteri sordu: "Bu priz uzatma çok ucuz, güvenli mi?" Paketinde TSE yok.',
    ],
    ch: [
      { l: 'Sadece TSE belgeli satarım', tone: 'good', out: { t: 'Elektrikçiler artık sadece senden alıyor.', rep: 3, reg: 2, tone: 'good' } },
      { l: 'Ucuz kabloyu da koy', tone: 'risky', out: [{ t: 'Ucuz diye çok satıldı: {g}.', cash: 2500, tone: 'neutral' }, { p: 1.0, t: 'Bir evde kablo eriyip yangın çıktı. Bilirkişi raporunda adın geçti.', cash: -9000, rep: -8, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_nal_yapi',
    lines: ['nalbur'],
    title: 'İnşaat müteahhidi açık hesap istiyor',
    icon: '🏗️',
    text: [
      'Mahallede yeni bina yapan müteahhit: "Bütün hırdavatı senden alırım, ay sonu toplu ödeme. Aylık iyi para."',
      'Kentsel dönüşüm başladı, üç bina birden yapılıyor. Taşeron: "Açık hesap çalışalım."',
    ],
    ch: [
      { l: 'Açık hesap ver', tone: 'risky', out: [{ t: 'Ödemeler düzenli geldi, büyük kazanç: {g}.', cash: 9000, boost: 0.05, days: 60, tone: 'good' }, { p: 0.4, t: 'Müteahhit iki ay sonra kayıplara karıştı. Alacağın yandı.', cash: -6000, stress: 8, tone: 'bad' }] },
      { l: 'Çekle çalış, teminat al', out: [{ t: 'Teminatla anlaştınız, güvenli iş: {g}.', cash: 5000, tone: 'good' }, { p: 0.4, t: '"Teminat mı? Başka nalbur çok" dediler.', tone: 'neutral' }] },
      { l: 'Peşin çalışırım', out: { t: 'Müteahhit başka yere gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_nal_ogret',
    lines: ['nalbur'],
    title: '"Bunu nasıl takacağım?"',
    icon: '🔩',
    text: [
      '{adF} Hanım bir musluk bataryası aldı: "Usta çağırmak pahalı, kendim takacağım ama nasıl?"',
      'Genç bir çift ilk evine taşınmış: "Matkap, dübel, raf… Hiçbirini bilmiyoruz."',
    ],
    ch: [
      { l: 'Sabırla anlat, gerekirse tarif et', tone: 'good', out: { t: 'Kendi taktıktan sonra teşekküre geldiler. Bütün tadilat alışverişini senden yapacaklar.', reg: 4, rep: 2, tone: 'good' } },
      { l: 'Usta öner, komisyon al', out: { t: 'Usta işi bitirdi, sen de küçük bir pay aldın.', cash: 600, tone: 'neutral' } },
      { l: '"YouTube\'da var"', out: { t: 'Müşteri biraz bozuldu.', reg: -1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_nal_boya',
    lines: ['nalbur'],
    title: 'Bahar boya badana sezonu',
    icon: '🎨',
    when: W.bahar,
    text: [
      'Bahar geldi, herkes ev boyatıyor. Boya ve rulo için kuyruk var. Tonlama makinesi olsa iyi olurdu.',
      'Boya ustaları: "Renk karışımı yapamıyorsan müşteri boya mağazasına gidiyor."',
    ],
    ch: [
      { l: 'Boya tonlama makinesi al', cost: 9000, tone: 'good', out: { t: 'Her renk anında hazır. Boya satışları uçtu.', equip: 15, aw: 3, boost: 0.06, days: 60, tone: 'good' } },
      { l: 'Hazır renklerle idare et', out: { t: 'Hazır renkler satıldı: {g}.', cash: 1500, tone: 'neutral' } },
    ],
  },
];
