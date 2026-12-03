// Hizmet işleri: kuaför, oto yıkama, kuru temizleme, ayakkabı tamircisi, emlakçı
import { soon, W, type LEv } from './kit';

export const SERVICE_EVENTS: LEv[] = [
  // ================= KUAFÖR =================
  {
    id: 'lv_kua_boya',
    lines: ['kuafor'],
    title: 'Boya yeşil çıktı',
    icon: '💇',
    harsh: true,
    text: [
      '{adF} Hanım aynaya baktı ve çığlık attı: sarıya açtırmak istediği saçlar yeşilimsi bir renk aldı.',
      'Röfle sonrası müşterinin saçı lekeli çıktı. Kadın ağlamaklı: "Yarın nişanım var!"',
    ],
    ch: [
      { l: 'Ücretsiz renk düzeltme ve bakım yap', cost: 1500, tone: 'good', out: [{ t: 'İki saat sonra saçlar istediği renkte. Müşteri teşekkür edip sarıldı.', rep: 2, reg: 1, tone: 'good' }, { p: 0.4, t: 'Renk düzeldi ama saç yıprandı. Müşteri kırgın gitti.', rep: -2, tone: 'neutral' }] },
      { l: 'Parasını iade et', out: { t: 'Müşteri başka kuaföre gitti, yorumu sert.', cash: -800, rep: -3, tone: 'bad' } },
      { l: '"Saçınız boyayı böyle aldı"', out: { t: 'Müşteri fotoğrafları paylaştı. "Bu kuaföre gitmeyin" yorumları geldi.', rep: -7, reg: -3, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_kua_gelin',
    lines: ['kuafor'],
    title: 'Gelin başı',
    icon: '👰',
    when: W.yaz,
    text: [
      'Bir gelin adayı geldi: "Düğünüm cumartesi. Saç, makyaj, gelin başı, nedimeler… Paket olarak ne olur?"',
      'Düğün sezonu! Bu hafta sonu üç gelin randevusu çakıştı.',
    ],
    ch: [
      { l: 'Gelin paketi yap, ekiple git', cost: 1000, tone: 'good', out: [{ t: 'Gelin fotoğrafları harika çıktı, nedimeler de randevu aldı: {g}.', cash: 5000, aw: 4, reg: 2, tone: 'good' }, { p: 0.25, t: 'Gelin çok memnun ama yoğunluktan iki randevu iptal oldu: {g}.', cash: 3500, stress: 5, tone: 'neutral' }] },
      { l: 'Sadece gelini al', out: { t: 'Tek gelin, kusursuz iş: {g}.', cash: 2500, tone: 'good' } },
    ],
  },
  {
    id: 'lv_kua_cirak',
    lines: ['kuafor', 'oto', 'ayakkabi'],
    title: 'Çırak olmak isteyen genç',
    icon: '🧑‍🎓',
    text: [
      'Mahalleden on yedi yaşında {ad}: "Okulu bıraktım, meslek öğrenmek istiyorum. Yanında çırak olabilir miyim?"',
      'Mesleki eğitim merkezinden yazı geldi: "Bir öğrencimize haftada üç gün staj yeri arıyoruz. Asgari ücretin bir kısmı devletten."',
    ],
    ch: [
      { l: 'Kabul et, işi öğret', cost: 1500, tone: 'good', out: { t: 'Genç hevesli çıktı, ekibe enerji kattı. Mahallede "meslek öğretiyor" diye anılıyorsun.', morale: 6, rep: 2, stress: -2, tone: 'good' } },
      { l: 'Önce okulunu bitirsin, yaz tatilinde gelsin', out: { t: 'Aile bu öğüdü çok sevdi.', rep: 1, tone: 'good' } },
      { l: 'Çırak işi zahmet', out: { t: 'Genç başka dükkana gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kua_sohbet',
    lines: ['kuafor'],
    title: 'Koltuktan kalkmayan sohbet',
    icon: '💬',
    text: [
      'Müdavimlerden {yasli} fönü bitti ama kalkmıyor. Bir saattir mahalle dedikodusu anlatıyor, koltuk boşalmıyor.',
      'Kuaförün bekleme köşesi kadınların buluşma yeri oldu. Çay içip saatlerce oturuyorlar, yeni gelen yer bulamıyor.',
    ],
    ch: [
      { l: 'Bekleme köşesini büyüt, çay ikram et', cost: 2000, tone: 'good', out: { t: 'Mahallenin hanımları burayı sevdi, sohbete gelen bakımını da yaptırıyor.', reg: 4, aw: 2, tone: 'good' } },
      { l: 'Kibarca randevu sistemi getir', out: { t: 'Koltuklar daha hızlı dönüyor. Birkaç müdavim "eskisi gibi değil" dedi.', cash: 1500, reg: -1, tone: 'neutral' } },
      { l: 'Ses etme, mahalle kültürü', out: { t: 'Ortam sıcak, kasa yerinde sayıyor.', reg: 2, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kua_keratin',
    lines: ['kuafor'],
    title: 'Formaldehitli keratin',
    icon: '⚗️',
    when: W.buyuk,
    text: [
      'Tedarikçi yeni keratin ürünü getirdi: "Çok ucuz, etkisi süper." Kutusunda içerik yazmıyor, kokusu göz yakıyor.',
      'Bir müşteri sordu: "Keratininizde formaldehit var mı? Hamileyim de."',
    ],
    ch: [
      { l: 'Sadece sertifikalı ürün kullan', cost: 2500, tone: 'good', out: { t: 'Biraz pahalı ama müşteriler güveniyor. "Sağlıklı keratin" diye anılıyorsun.', rep: 4, reg: 2, tone: 'good' } },
      { l: 'Ucuz ürünü kullan', tone: 'risky', out: [{ t: 'Kâr marjı arttı: {g}.', cash: 2500, tone: 'neutral' }, { p: 1.1, t: 'Bir çalışanın ve müşterinin gözleri yandı, hastaneye gittiler. Şikayet ve ceza.', cash: -6000, rep: -7, morale: -8, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_kua_bayram',
    lines: ['kuafor'],
    title: 'Bayram öncesi kuyruk',
    icon: '✂️',
    when: soon('bayram', 2),
    w: 5,
    cd: 40,
    text: [
      'Arife günü! Kapıda kuyruk var, herkes bayram için saç ve sakal tıraşı istiyor.',
      'Bayramdan bir gün önce randevular doldu, kapıdan "sırası olmayan" müşteriler bekliyor.',
    ],
    ch: [
      { l: 'Gece yarısına kadar çalış', tone: 'good', out: { t: 'Yorgun ama kasa dolu: {g}.', cash: 5000, stress: 6, morale: -3, tone: 'good' } },
      { l: 'Gündelik kuaför çağır', cost: 1500, out: { t: 'İki koltuk daha çalıştı, kimse geri dönmedi: {g}.', cash: 5500, stress: 3, tone: 'good' } },
      { l: 'Randevusu olanlarla sınırla', out: { t: 'Düzenli çalıştın: {g}.', cash: 2500, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_kua_cocuk',
    lines: ['kuafor'],
    title: 'Ağlayan çocuk, ilk tıraş',
    icon: '👦',
    text: [
      'Bir baba dört yaşındaki oğlunu getirdi: "İlk tıraşı. Ama makineyi görünce ağlıyor."',
      'Bir anne iki çocukla geldi: "Okul açılıyor, saçlarını kısaltın. Ama yerinde durmazlar."',
    ],
    ch: [
      { l: 'Çizgi film aç, sabırla kes, şeker ver', tone: 'good', out: { t: 'Çocuk sonunda gülerek kalktı. Aile ilk tıraş fotoğrafı çekti, artık burası "çocuk dostu kuaför".', reg: 3, aw: 2, tone: 'good' } },
      { l: 'Çocuk koltuğu ve oyuncak köşesi kur', cost: 2000, out: { t: 'Çocuklu aileler artık seni tercih ediyor.', reg: 4, aw: 3, tone: 'good' } },
      { l: 'Hızlıca kes, bitir', out: { t: 'Çocuk ağlayarak çıktı, aile memnun değil.', reg: -1, tone: 'neutral' } },
    ],
  },

  // ================= OTO YIKAMA =================
  {
    id: 'lv_oto_cizik',
    lines: ['oto'],
    title: '"Kapıyı siz çizdiniz!"',
    icon: '🚗',
    text: [
      'Müşteri arabasının etrafında dolaşıyor, sağ kapıda bir çizik gösterdi: "Bu yoktu! Siz yaptınız."',
      'Pasta cila sonrası bir müşteri tamponda ince çizikler buldu, yıkamacıları suçluyor.',
    ],
    ch: [
      { l: 'Giriş fotoğraflarını göster', h: 'Teslim alırken fotoğraf çekiyorsan kurtarır.', out: [{ t: 'Fotoğrafta çizik zaten vardı. Müşteri mahcup oldu.', rep: 1, tone: 'good' }, { p: 0.6, t: 'Fotoğraf çekilmemişti. Tartışma uzadı, müşteri kızgın gitti.', rep: -3, tone: 'bad' }] },
      { l: 'Rötuş masrafını öde', cost: 1500, out: { t: 'Müşteri sakinleşti, "işini biliyor" dedi.', rep: 1, tone: 'neutral' } },
      { l: 'Kamera sistemi ve teslim formu getir', cost: 4000, tone: 'good', out: { t: 'Artık her araç girişte kayıt altında. Bu tür tartışmalar bitti.', equip: 8, rep: 2, tone: 'good' } },
    ],
  },
  {
    id: 'lv_oto_yagmur',
    lines: ['oto'],
    title: 'Yıkatır yıkatmaz yağmur',
    icon: '🌧️',
    when: W.yagmur,
    text: [
      'Sabah on araba yıkadın, öğlen bulut patladı. Müşteriler arayıp "param boşa gitti" diyor.',
      'Hava tahmini bu hafta yağmur diyor. Randevular iptal ediliyor.',
    ],
    ch: [
      { l: '"Yağmur garantisi": 3 gün içinde ücretsiz tekrar', tone: 'good', out: { t: 'Garanti müşterilere güven verdi, randevular geri geldi.', reg: 3, cash: -800, tone: 'good' } },
      { l: 'İç temizlik kampanyası yap', out: { t: 'Yağmurlu günlerde iç temizlik tuttu: {g}.', cash: 1500, tone: 'good' } },
      { l: 'Yağmur dinince yine gelirler', out: { t: 'Hafta sakin geçti.', cash: -1200, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_oto_filo',
    lines: ['oto'],
    title: 'Şirket filosu anlaşması',
    icon: '🚐',
    text: [
      'Bir kargo şirketinin bölge müdürü: "Yirmi araçlık filomuz var, haftada bir yıkama. Aylık fatura."',
      'Bir taksi durağı başkanı: "Bizim otuz taksi var. İndirim yaparsan hepsi sana gelir."',
    ],
    ch: [
      { l: 'Anlaş, filo için sabah saatini ayır', tone: 'good', out: [{ t: 'Düzenli iş, sabahlar dolu: {g}.', cash: 5500, boost: 0.05, days: 60, stress: 3, tone: 'good' }, { p: 0.3, t: 'Filo geldi ama sabah sırası kalabalıklaştı, bireysel müşteriler bekledi: {g}.', cash: 4000, rep: -1, tone: 'neutral' }] },
      { l: 'Sadece akşam saatlerinde kabul et', out: { t: 'Boş saatleri doldurdun: {g}.', cash: 2500, tone: 'good' } },
      { l: 'İndirim yapamam', out: { t: 'Başka yıkamacıya gittiler.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_oto_su',
    lines: ['oto', 'kuru'],
    title: 'Su kesintisi',
    icon: '🚱',
    harsh: true,
    text: [
      'Belediye bütün gün su kesintisi duyurdu. Depodaki su öğlene kadar ancak yeter.',
      'Kuraklık yüzünden belediye "sanayi tipi su kullanımına" kısıtlama getirdi.',
    ],
    ch: [
      { l: 'Su tankeri getirt', cost: 2000, out: { t: 'Tanker geldi, iş durmadı.', tone: 'neutral' } },
      { l: 'Su geri dönüşüm sistemi kur', cost: 12000, tone: 'good', out: { t: 'Suyun yarısı geri kazanılıyor. Hem tasarruf hem "çevreci işletme" tabelası.', equip: 15, rep: 3, tone: 'good' } },
      { l: 'Günü kapat', out: { t: 'Bir gün kapalı kaldın.', close: 1, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_oto_luks',
    lines: ['oto'],
    title: 'Lüks araç detay temizliği',
    icon: '🏎️',
    when: W.zengin,
    text: [
      'Kapıya pahalı bir spor araba yanaştı. Sahibi: "Seramik kaplama ve detaylı iç temizlik istiyorum. En iyisini."',
      'Klasik otomobil kulübünden biri: "Fuar öncesi arabamızı parlatacak usta arıyoruz."',
    ],
    ch: [
      { l: 'Özel olarak sen ilgilen', tone: 'good', out: [{ t: 'Araba ayna gibi oldu. Sahibi kulüp arkadaşlarını getirdi: {g}.', cash: 4500, aw: 4, tone: 'good' }, { p: 0.25, t: 'Cila sırasında bir trim çizildi, masrafını sen karşıladın.', cash: -2000, rep: -2, tone: 'bad' }] },
      { l: 'Uzman detaylıcıyı çağır, kârı paylaş', out: { t: 'İş kusursuz, kâr ortaklaşa: {g}.', cash: 2500, aw: 2, tone: 'good' } },
      { l: 'Riskli, kabul etme', out: { t: 'Müşteri başka yere gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_oto_kopuk',
    lines: ['oto'],
    title: 'Köpük makinesi arızalandı',
    icon: '🫧',
    harsh: true,
    text: [
      'Köpük makinesinin pompası gürültüyle durdu. Sırada beş araba bekliyor.',
      'Basınçlı yıkama makinesinin hortumu patladı, su her yere fışkırıyor.',
    ],
    ch: [
      { l: 'Yeni pompa al, hemen tak', cost: 4500, tone: 'good', out: { t: 'Yeni pompa daha güçlü, yıkama hızlandı.', equip: 15, tone: 'good' } },
      { l: 'Elle yıka, idare et', out: { t: 'Kuyruk uzadı ama işler bitti.', stress: 4, cash: -800, tone: 'neutral' } },
      { l: 'Ucuz tamirci bul', cost: 1200, out: [{ t: 'Pompa düzeldi.', equip: 6, tone: 'neutral' }, { p: 0.5, t: 'İki gün sonra yine bozuldu.', equip: -4, cash: -1000, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_oto_bayram',
    lines: ['oto'],
    title: 'Bayram yolculuğu öncesi',
    icon: '🛣️',
    when: soon('bayram', 3),
    w: 4,
    cd: 40,
    text: [
      'Bayram tatili için herkes memleket yolunda. Araçlarını yıkatmak için sıra sokağa taştı.',
      'Arife günü: "Memlekete temiz arabayla gidelim" diyenler kapıda bekliyor.',
    ],
    ch: [
      { l: 'Ekstra eleman çağır, gece geç kapat', cost: 1500, tone: 'good', out: { t: 'Bayram kasası dolu: {g}.', cash: 5500, stress: 5, tone: 'good' } },
      { l: 'Normal hızda devam', out: { t: 'Sıra uzadı, bazıları gitti: {g}.', cash: 2500, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_oto_esya',
    lines: ['oto'],
    title: 'Koltuk altından çıkan zarf',
    icon: '✉️',
    text: [
      'İç temizlik yapan {eleman} koltuğun altından bir zarf çıkardı. İçinde epey nakit var.',
      'Bir aracın torpidosunda unutulmuş altın bilezik bulundu.',
    ],
    ch: [
      { l: 'Sahibine hemen teslim et', tone: 'good', out: { t: 'Araç sahibi gözyaşları içinde teşekkür etti, herkese anlatıyor. Güven ününe paha biçilmez.', rep: 5, aw: 3, reg: 2, tone: 'good' } },
      { l: 'Sorarsa veririz', tone: 'risky', out: [{ t: 'Müşteri aradı, verdin. Biraz gergin bir konuşma oldu.', rep: -1, tone: 'neutral' }, { p: 0.7, t: 'Müşteri kameralara bakıp polise gitti. "Hırsız yıkamacı" diye ifşa oldun.', rep: -10, cash: -3000, tone: 'bad' }] },
    ],
  },

  // ================= KURU TEMİZLEME =================
  {
    id: 'lv_ktm_gelinlik',
    lines: ['kuru'],
    title: 'Gelinlikte şarap lekesi',
    icon: '👰',
    text: [
      'Düğünden bir gün sonra genç bir kadın gelinliğini getirdi: "Kırmızı şarap döküldü. Kızıma saklayacaktım."',
      'Kiralık gelinlik dükkanı acil iş getirdi: "Yarın başka gelin giyecek, lekeyi çıkarın."',
    ],
    ch: [
      { l: 'Özel leke ustasıyla saatlerce çalış', cost: 800, tone: 'good', out: [{ t: 'Leke tamamen çıktı! Müşteri mutluluktan ağladı: {g}.', cash: 3000, rep: 3, aw: 2, tone: 'good' }, { p: 0.35, t: 'Leke açıldı ama hafif bir iz kaldı. Müşteri yine de teşekkür etti.', cash: 1500, tone: 'neutral' }] },
      { l: 'Riskli olduğunu söyle, imza al', out: { t: 'Müşteri riski kabul etti, iş temiz çıktı: {g}.', cash: 2000, tone: 'good' } },
    ],
  },
  {
    id: 'lv_ktm_kayip',
    lines: ['kuru'],
    title: 'Kayıp ceket',
    icon: '🧥',
    harsh: true,
    text: [
      '{adM} Bey fişini uzattı ama ceketi bulamıyorsunuz. "Takımımın ceketi, çok pahalı!"',
      'Sayımda bir müşterinin kaşmir paltosu yok. Başka bir müşteriye yanlışlıkla verilmiş olabilir.',
    ],
    ch: [
      { l: 'Bedelini öde', cost: 5000, tone: 'good', out: { t: 'Müşteri bu dürüstlükten etkilendi, müşterin olarak kaldı.', rep: 2, tone: 'good' } },
      { l: 'Önceki müşterileri tek tek ara', out: [{ t: 'Ceket bulundu! Yanlış askıya asılmış. Müşteri rahatladı.', rep: 1, stress: 3, tone: 'good' }, { p: 0.6, t: 'Bulunamadı. Müşteri kızgın, bedelini istedi.', cash: -5000, rep: -2, tone: 'bad' }] },
      { l: 'Barkodlu takip sistemi kur', cost: 3000, out: { t: 'Artık her parça barkodla takip ediliyor. Bu ilk ve son kayıptı.', equip: 8, cash: -4000, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ktm_hali',
    lines: ['kuru'],
    title: 'Bahar halı yıkama sezonu',
    icon: '🧶',
    when: W.bahar,
    text: [
      'Bahar temizliği başladı. Telefon susmuyor: "Halı alıyor musunuz? Evden gelip alır mısınız?"',
      'Apartman yöneticisi: "Blokta yirmi daire halı yıkatacak, toplu indirim yapar mısınız?"',
    ],
    ch: [
      { l: 'Kamyonet kirala, evden al-götür', cost: 2500, tone: 'good', out: { t: 'Halılar kapı kapı toplandı, kasa doldu: {g}.', cash: 6500, aw: 3, stress: 4, tone: 'good' } },
      { l: 'Halıcı ile anlaş, aracılık et', out: { t: 'Halıları sen topladın, halıcı yıkadı, komisyonun cebinde: {g}.', cash: 2500, tone: 'good' } },
    ],
  },
  {
    id: 'lv_ktm_kimyasal',
    lines: ['kuru'],
    title: 'Perkloretilen denetimi',
    icon: '⚗️',
    when: W.buyuk,
    text: [
      'Çevre müdürlüğü yeni kural getirdi: kuru temizleme makinelerinde solvent geri kazanım ünitesi şart.',
      'Komşu kafe şikayet etti: "Kuru temizlemenin kimyasal kokusu bize geliyor."',
    ],
    ch: [
      { l: 'Makineye kapalı devre ünite taktır', cost: 9000, tone: 'good', out: { t: 'Koku ve emisyon bitti. Denetim tam not verdi.', equip: 15, nbr: 4, rep: 2, tone: 'good' } },
      { l: 'Islak temizleme sistemine geçişi araştır', cost: 3000, out: { t: '"Çevreci temizleme" seçeneği müşterilerin ilgisini çekti.', rep: 2, aw: 2, tone: 'good' } },
      { l: 'Bir süre bekle', tone: 'risky', out: [{ t: 'Denetim gelmedi… henüz.', tone: 'neutral' }, { p: 1.0, t: 'Denetimde eksik bulundu: ceza ve bir hafta mühür.', cash: -6000, close: 3, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_ktm_otel',
    lines: ['kuru'],
    title: 'Otelden çamaşır teklifi',
    icon: '🏨',
    text: [
      'Yakındaki butik otelin müdürü: "Çarşaf, havlu ve personel kıyafetleri için düzenli iş. Her gün teslim."',
      'Bir restoran zinciri: "Garson önlükleri ve masa örtüleri; haftada üç kez."',
    ],
    ch: [
      { l: 'Anlaş', tone: 'good', out: [{ t: 'Her gün düzenli iş: {g}.', cash: 5000, boost: 0.05, days: 60, stress: 4, tone: 'good' }, { p: 0.3, t: 'Makineler aşırı yüklendi, bir arıza oldu. Yine de kârdasın: {g}.', cash: 3500, equip: -6, tone: 'neutral' }] },
      { l: 'Sadece personel kıyafetlerini al', out: { t: 'Hafif ama düzenli iş: {g}.', cash: 2500, tone: 'good' } },
      { l: 'Kapasitem yok', out: { t: 'Teklifi geri çevirdin.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ktm_unutulan',
    lines: ['kuru', 'ayakkabi'],
    title: 'Aylardır alınmayan emanetler',
    icon: '📦',
    text: [
      'Dükkanda altı aydır alınmayan elli parça var. Bazılarının sahibine ulaşılamıyor.',
      'Depo doldu: yıllardır gelmeyen müşterilerin emanetleri tozlanıyor.',
    ],
    ch: [
      { l: 'Son kez ara, sonra yardım kuruluşuna bağışla', tone: 'good', out: { t: 'Bir kısmı geldi aldı, kalanı ihtiyaç sahiplerine ulaştı. Dükkanda yer açıldı.', rep: 2, tone: 'good' } },
      { l: 'Sahipsizleri ikinci el olarak sat', tone: 'risky', out: [{ t: 'Satıldı, depo boşaldı: {g}.', cash: 1800, tone: 'neutral' }, { p: 0.5, t: 'Bir müşteri yıllar sonra geldi, eşyasını istedi. Tartışma büyüdü.', rep: -3, cash: -1500, tone: 'bad' }] },
      { l: 'Saklamaya devam', out: { t: 'Depo dolu kaldı.', tone: 'neutral' } },
    ],
  },

  // ================= AYAKKABI TAMİRCİSİ =================
  {
    id: 'lv_ayk_ozel',
    lines: ['ayakkabi'],
    title: 'Babadan kalma ayakkabı',
    icon: '👞',
    text: [
      '{yasli} bir çift eski deri ayakkabı getirdi: "Rahmetli babamındı, kırk yıllık. Tabanı gitti, ne olur kurtarın."',
      'Genç bir adam büyükbabasının çizmelerini getirdi: "Düğünümde giymek istiyorum, onarılır mı?"',
    ],
    ch: [
      { l: 'Ustalıkla elden geçir', tone: 'good', out: { t: 'Ayakkabılar yeniden hayat buldu. Müşteri gözyaşlarını tutamadı, hikayeyi paylaştı.', rep: 4, aw: 4, stress: 2, tone: 'good' } },
      { l: 'Hızlıca tabanını değiştir', out: { t: 'İşini gördü, ücretini aldın.', cash: 600, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ayk_okul',
    lines: ['ayakkabi'],
    title: 'Okul ayakkabısı yaması',
    icon: '👟',
    when: W.okul,
    text: [
      'Bir anne üç çocuğunun ayakkabısını getirdi: "Yenisini alamıyoruz, ucuza yamar mısınız?"',
      'Okul başladı, öğrenciler yırtık spor ayakkabılarla geliyor. Veliler "bir sezon daha dayansın" diyor.',
    ],
    ch: [
      { l: 'Ucuz ve sağlam yap, indirim uygula', tone: 'good', out: { t: 'Anne çok teşekkür etti, mahallede "hesaplı usta" diye anılıyorsun.', reg: 4, rep: 2, cash: 400, tone: 'good' } },
      { l: 'Normal fiyattan', out: { t: 'İşler yapıldı: {g}.', cash: 1000, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ayk_anahtar',
    lines: ['ayakkabi'],
    title: 'Gece yarısı kapıda kalan müşteri',
    icon: '🔑',
    when: W.gece,
    text: [
      'Gece on birde bir kadın kapıyı çaldı: "Anahtarımı kaybettim, kopyası da yok. Çilingir lazım."',
      'Kapanışa yakın bir adam: "Kapı kilidi kırıldı, yeni kilit takabilir misiniz? Gece kapı açık kalmasın."',
    ],
    ch: [
      { l: 'Çantanı al, git yardım et', tone: 'good', out: { t: 'Kapıyı açtın, kilidi değiştirdin. Mahallede "gece de yardım eden usta" oldun: {g}.', cash: 1500, rep: 3, stress: 2, tone: 'good' } },
      { l: 'Çilingir numarası ver', out: { t: 'Müşteri teşekkür etti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ayk_avm',
    lines: ['ayakkabi'],
    title: 'AVM\'de stand teklifi',
    icon: '🏬',
    text: [
      'Yakındaki AVM\'nin yöneticisi: "Hızlı ayakkabı tamiri ve anahtar standı açar mısınız? Kira uygun."',
      'Bir AVM yönetimi "hizmet köşesi" için tamirci arıyor. Ayakkabı, çanta, anahtar.',
    ],
    ch: [
      { l: 'Küçük stand aç', cost: 6000, out: [{ t: 'AVM kalabalığı yeni müşteri getirdi.', aw: 6, boost: 0.06, days: 90, stress: 4, tone: 'good' }, { p: 0.4, t: 'Stand gelir getiriyor ama kira ve ulaşım yoruyor.', aw: 4, stress: 6, tone: 'neutral' }] },
      { l: 'Dükkanıma bakarım', out: { t: 'Teklifi geri çevirdin.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ayk_cizme',
    lines: ['ayakkabi'],
    title: 'Kış öncesi çizme yağmuru',
    icon: '🥾',
    when: W.sonbahar,
    text: [
      'Kış yaklaşınca herkes dolaptaki çizmeleri çıkardı. Fermuar, taban, boya; tezgah çizmeyle doldu.',
      'Yağmurlar başladı, su alan botlar için kuyruk var.',
    ],
    ch: [
      { l: 'Ekstra çalış, su geçirmez bakım paketi sun', cost: 800, tone: 'good', out: { t: 'Sezon iyi geçti: {g}.', cash: 4000, aw: 2, stress: 4, tone: 'good' } },
      { l: 'Sırayla yap', out: { t: 'İşler iki hafta sürdü: {g}.', cash: 2000, tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_ayk_cirak_yok',
    lines: ['ayakkabi'],
    title: 'Meslek ölüyor',
    icon: '🪡',
    text: [
      'Belediyeden geldiler: "Eski meslekleri yaşatma projesi yapıyoruz. Atölyenizde kurs verir misiniz?"',
      'Yerel bir gazeteci: "Mahallenin son ayakkabı ustası" diye seninle röportaj yapmak istiyor.',
    ],
    ch: [
      { l: 'Kabul et, hikayeni anlat', tone: 'good', out: { t: 'Haber çıktı, gençler bile atölyeye uğruyor.', aw: 6, rep: 3, tone: 'good' } },
      { l: 'Vaktim yok', out: { t: 'Fırsat başkasına gitti.', tone: 'neutral' } },
    ],
  },

  // ================= EMLAKÇI =================
  {
    id: 'lv_eml_kapora',
    lines: ['emlak'],
    title: 'Kapora alındı, ev sahibi vazgeçti',
    icon: '🏠',
    harsh: true,
    text: [
      'Kiracı adayından kapora aldın. Ertesi gün ev sahibi aradı: "Akrabam oturacakmış, vazgeçtim."',
      'Satış için kapora verilmişti. Ev sahibi "daha yüksek teklif aldım" diye cayıyor.',
    ],
    ch: [
      { l: 'Kaporayı hemen iade et, özür dile', tone: 'good', out: { t: 'Müşteri kırgın ama güvenini kaybetmedi. Başka ev için yine sana geldi.', rep: 1, tone: 'good' } },
      { l: 'Ev sahibine cayma bedeli ödet', out: [{ t: 'Ev sahibi sözleşme gereği ödedi, müşteriye tazminat oldu.', rep: 2, cash: 1000, tone: 'good' }, { p: 0.5, t: 'Ev sahibi avukat tuttu, iş uzadı. Müşteri kızgın.', rep: -3, stress: 5, tone: 'bad' }] },
      { l: 'Kaporayı tut, "masraf" de', tone: 'bad', out: { t: 'Müşteri şikayetçi oldu, Ticaret İl Müdürlüğü yazı gönderdi.', cash: -3000, rep: -7, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_eml_ogrenci',
    lines: ['emlak'],
    title: 'Öğrenci evi sezonu',
    icon: '🎒',
    when: W.ogrenci,
    text: [
      'Üniversite kayıtları başladı. Aileler çocuklarıyla geliyor: "Okula yakın, eşyalı, güvenli ev arıyoruz."',
      'Yurtlar doldu! Öğrenci evlerine talep patladı, her gün onlarca telefon.',
    ],
    ch: [
      { l: 'Eşyalı daire portföyü hazırla, ailelere tur yap', cost: 1500, tone: 'good', out: { t: 'Sezon boyunca on iki daire kiraladın: {g}.', cash: 9000, aw: 4, stress: 5, tone: 'good' } },
      { l: 'Ev arkadaşı eşleştirme hizmeti sun', out: { t: 'Öğrenciler seni çok sevdi, sosyal medyada paylaştılar: {g}.', cash: 3500, aw: 5, tone: 'good' } },
      { l: 'Öğrenci evi uğraştırır', out: { t: 'Talep rakip emlakçılara gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_eml_ilan',
    lines: ['emlak'],
    title: 'Sahte ilan dolandırıcısı',
    icon: '🚨',
    text: [
      'Bir müşteri geldi: "İnternette sizin dükkanın adıyla bir ilan var. Adam kapora istedi, ödedim, telefonu kapalı!"',
      'Ofisine benzeyen sahte bir ilan sayfası açılmış. İnsanlar senin adınla dolandırılıyor.',
    ],
    ch: [
      { l: 'Savcılığa suç duyurusu, mağdura destek ol', tone: 'good', out: { t: 'Dolandırıcı yakalandı! Haberlerde adın "mağdurlara sahip çıkan emlakçı" olarak geçti.', rep: 4, aw: 4, stress: 4, tone: 'good' } },
      { l: 'Sitelere bildir, uyarı paylaş', out: { t: 'İlan kaldırıldı. Takipçilerin uyarıyı paylaştı.', rep: 1, aw: 2, tone: 'neutral' } },
      { l: 'Bizim işimiz değil', out: { t: 'Mağdurlar seni de suçladı.', rep: -4, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_eml_ekspertiz',
    lines: ['emlak'],
    title: 'Yüksek değerleme ricası',
    icon: '📋',
    text: [
      'Bir satıcı göz kırptı: "Bankaya ekspertizde evin değerini yüksek gösterirsen kredisi çıkar, sana da ayrıca bir şey veririm."',
      'Alıcı ve satıcı birlikte geldi: "Tapuda fiyatı düşük gösterelim, harç az olsun. Sen de ona göre komisyonu düşük yaz."',
    ],
    ch: [
      { l: 'Kesinlikle hayır', tone: 'good', out: { t: 'İşlemi kurallara göre yaptın. Bir hafta sonra yan ofis vergi denetimine takıldı.', rep: 2, tone: 'good' } },
      { l: 'Kabul et', tone: 'risky', out: [{ t: 'Ekstra para cebe girdi: {g}.', cash: 4000, tone: 'neutral' }, { p: 1.2, t: 'Vergi müfettişleri işlemi inceledi. Ceza ve yetki belgesi askıya alındı.', cash: -12000, rep: -8, close: 3, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_eml_donusum',
    lines: ['emlak'],
    title: 'Kentsel dönüşüm toplantısı',
    icon: '🏗️',
    text: [
      'Mahallede eski bir apartman dönüşüme girecek. Kat malikleri senden müteahhit bulmanı ve süreci yönetmeni istiyor.',
      'Bir müteahhit: "Bu sokaktaki üç binanın sahiplerini ikna edersen, her daire için komisyon."',
    ],
    ch: [
      { l: 'Şeffaf toplantılar yap, iki teklif al', cost: 2000, tone: 'good', out: [{ t: 'Malikler anlaştı, sözleşme imzalandı. Büyük komisyon: {g}.', cash: 12000, rep: 3, stress: 5, tone: 'good' }, { p: 0.5, t: 'Bir malik ikna olmadı, süreç uzadı. Emeğin karşılığı az: {g}.', cash: 2000, stress: 6, tone: 'neutral' }] },
      { l: 'Müteahhidin tarafını tut', tone: 'risky', out: [{ t: 'Anlaşma oldu, müteahhit bonus verdi: {g}.', cash: 9000, tone: 'neutral' }, { p: 0.8, t: 'Malikler müteahhitle gizli anlaştığını öğrendi. Mahallede adın kötüye çıktı.', rep: -8, nbr: -4, tone: 'bad' }] },
      { l: 'Dönüşüm işine girmem', out: { t: 'Fırsat başka ofise gitti.', tone: 'neutral' } },
    ],
  },
  {
    id: 'lv_eml_yabanci',
    lines: ['emlak'],
    title: 'Yabancı yatırımcı',
    icon: '🌍',
    when: W.turist,
    text: [
      'Körfez\'den bir yatırımcı ve tercümanı geldi: "Vatandaşlık için 400 bin dolarlık daire arıyoruz."',
      'Avrupalı emekli bir çift sahile yakın, deniz manzaralı daire istiyor.',
    ],
    ch: [
      { l: 'Tercüman tut, özel tur düzenle', cost: 2500, tone: 'good', out: [{ t: 'Satış tamamlandı! Yüklü komisyon: {g}.', cash: 15000, aw: 3, tone: 'good' }, { p: 0.6, t: 'Turdan memnun kaldılar ama "düşüneceğiz" deyip gittiler.', aw: 1, tone: 'neutral' }] },
      { l: 'Fiyatı yüksek söyle, farkı cebe at', tone: 'risky', out: [{ t: 'Fark edilmedi: {g}.', cash: 10000, tone: 'neutral' }, { p: 1.0, t: 'Yatırımcının avukatı fiyat farkını yakaladı. Dava ve rezalet.', cash: -8000, rep: -8, tone: 'bad' }] },
    ],
  },
  {
    id: 'lv_eml_kiraci',
    lines: ['emlak'],
    title: 'Kiracı-ev sahibi kavgası',
    icon: '⚖️',
    text: [
      'Ev sahibi aradı: "Kiracı kirayı üç aydır ödemiyor, sen bul dedin bu adamı!"',
      'Kiracı ofise geldi: "Ev sahibi kirayı %80 artırmak istiyor, yoksa çık diyor. Yasal mı bu?"',
    ],
    ch: [
      { l: 'Arabuluculuk yap, iki tarafı masaya oturt', tone: 'good', out: [{ t: 'Uzlaşma sağlandı. İki taraf da sana teşekkür etti.', rep: 3, stress: 3, tone: 'good' }, { p: 0.4, t: 'Uzlaşma olmadı, iş mahkemeye gidiyor. En azından denedin.', stress: 5, tone: 'neutral' }] },
      { l: 'Avukata yönlendir', out: { t: 'Konudan çekildin.', tone: 'neutral' } },
      { l: 'Ev sahibinin tarafını tut', out: { t: 'Kiracı sosyal medyada seni yerden yere vurdu.', rep: -3, tone: 'bad' } },
    ],
  },
  {
    id: 'lv_eml_faiz',
    lines: ['emlak'],
    title: 'Konut kredisi faizleri düştü',
    icon: '📉',
    w: 0.7,
    text: [
      'Bankalar konut kredisi faizlerini indirdi! Telefonlar susmuyor: "Kredi çıkar mı, ne kadar ev alabilirim?"',
      'Merkez bankası faizi düşürdü, kampanyalı konut kredileri başladı. Alıcılar harekete geçti.',
    ],
    ch: [
      { l: 'Bankayla anlaş, kredi danışmanlığı sun', cost: 1500, tone: 'good', out: { t: 'Satışlar hızlandı, iki daire bir haftada el değiştirdi: {g}.', cash: 9000, boost: 0.08, days: 45, tone: 'good' } },
      { l: 'Satılık portföyünü genişlet', out: { t: 'Yeni ilanlar ilgi gördü: {g}.', cash: 4000, aw: 2, tone: 'good' } },
    ],
  },
];
