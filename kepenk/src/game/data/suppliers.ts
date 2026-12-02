// Tedarikçiler: her iş kolu için 4 tip tedarikçi şablonu

export interface SupplierDef {
  id: string;
  lineId: string;
  name: string;
  contact: string;
  persona: 'sert' | 'samimi' | 'kurumsal' | 'kurnaz';
  priceMult: number;
  quality: number; // 1..5
  reliability: number; // 0..1 zamanında teslim
  lead: number; // gün
  freshness: number; // bozulma çarpanı
  maxDiscount: number;
  requires?: 'multi' | 'limited';
  desc: string;
}

type T = Omit<SupplierDef, 'id' | 'lineId' | 'name' | 'contact' | 'desc'>;
const TEMPLATES: Record<'ucuz' | 'standart' | 'premium' | 'dagitici', T> = {
  ucuz: { persona: 'kurnaz', priceMult: 0.9, quality: 2, reliability: 0.78, lead: 2, freshness: 1.35, maxDiscount: 0.06 },
  standart: { persona: 'samimi', priceMult: 1.0, quality: 3, reliability: 0.9, lead: 1, freshness: 1.0, maxDiscount: 0.08 },
  premium: { persona: 'kurumsal', priceMult: 1.14, quality: 4.3, reliability: 0.95, lead: 1, freshness: 0.75, maxDiscount: 0.06 },
  dagitici: { persona: 'sert', priceMult: 0.88, quality: 3.3, reliability: 0.96, lead: 2, freshness: 0.95, maxDiscount: 0.1, requires: 'multi' },
};

const NAMES: Record<string, [string, string, string][]> = {
  // [ad, yetkili, açıklama] sırası: ucuz, standart, premium, dağıtıcı
  bakkal: [
    ['Ucuzcu Toptan Gıda', 'Cevdet', 'Fiyatı iyi ama SKT’si yakın mal sıkıştırmayı sever.'],
    ['Kardeşler Toptan', 'Hüseyin Abi', 'Mahallenin bildik toptancısı, sözünün eri.'],
    ['Seçkin Gurme Tedarik', 'Selin Hanım', 'Kaliteli, şık ürünler. Fiyatı da ona göre.'],
    ['Anadolu Bölge Distribütörü', 'Murat Bey', 'Büyük hacimle çalışır, küçük esnafı pek takmaz.'],
  ],
  manav: [
    ['Hal’den Ramazan Abi', 'Ramazan Abi', 'Sabah 4’te halde. Ucuz ama ezik mal karıştırır.'],
    ['Ege Sebze Meyve Kooperatifi', 'Ayşe Hanım', 'Üretici kooperatifi, güvenilir ve taze.'],
    ['Organik Çiftlik Tedarik', 'Deniz Bey', 'Sertifikalı organik. Pahalı ama kalitesi tartışılmaz.'],
    ['Hal Komisyoncusu Büyük Toptan', 'Kadir Bey', 'Tır tır mal. Pazarlıkta çetin.'],
  ],
  cigkofte: [
    ['Ucuz Bulgur & Baharat', 'Nevzat', 'Ucuz ama isotun ayarı her seferinde farklı.'],
    ['Urfa Baharat Evi', 'Halil Usta', 'Gerçek Urfa isotu, tanıdık tedarikçi.'],
    ['Usta İşi Gurme Baharat', 'Emine Hanım', 'Seçme bulgur, nar ekşisi, el yapımı sos.'],
    ['Gıda Dağıtım A.Ş.', 'Burak Bey', 'Zincirlere mal veren dağıtıcı.'],
  ],
  kahve: [
    ['Ucuzcu Çay & Kahve', 'İsmail', 'Çayı biraz talaşlı ama hesaplı.'],
    ['Rize Çay & Kahve Toptan', 'Temel Abi', 'Taze Rize çayı, sohbeti bol.'],
    ['Nitelikli Kahve Kavurucusu', 'Ece Hanım', 'Tek köken çekirdekler, barista eğitimi verir.'],
    ['İçecek Dağıtım Grubu', 'Serkan Bey', 'Her şey tek kalemde, ödeme vadesi sıkı.'],
  ],
  kuafor: [
    ['Ucuz Kozmetik Toptan', 'Erhan', 'Boyalar ucuz ama markası belirsiz.'],
    ['Kuaför Malzemeleri Deposu', 'Sevgi Hanım', 'Sektörün bilinen tedarikçisi.'],
    ['Profesyonel Saç Ürünleri', 'Kerem Bey', 'Salon tipi profesyonel ürünler.'],
    ['Kozmetik Distribütörü', 'Gülşen Hanım', 'Büyük salonlara özel fiyat.'],
  ],
  firin: [
    ['Ucuz Un & Maya', 'Fikret', 'Unun proteini düşük, ekmek çabuk bayatlar.'],
    ['Değirmen Un Fabrikası', 'Ali Rıza Bey', 'Köklü değirmen, düzenli teslimat.'],
    ['Taş Değirmen Özel Unlar', 'Zeynep Hanım', 'Ata tohumu, taş değirmen unu.'],
    ['Unlu Mamul Tedarik A.Ş.', 'Onur Bey', 'Büyük fırın zincirlerinin tedarikçisi.'],
  ],
  doner: [
    ['Ucuz Et Kombinası', 'Remzi', 'Fiyat cazip, menşei sorma.'],
    ['Usta Et & Tavuk', 'Yusuf Usta', 'Dönercilerin bildik tedarikçisi.'],
    ['Çiftlik Et Gurme', 'Levent Bey', 'Kendi çiftliğinden, kalite garantili.'],
    ['Et Entegre Dağıtım', 'Tolga Bey', 'Endüstriyel hacim, sabit kalite.'],
  ],
  kasap: [
    ['Ucuz Besici', 'Hamdi', 'Hayvanın yaşı belirsiz.'],
    ['Et Borsası Toptancısı', 'Mustafa Abi', 'Borsadan alır, güvenilirdir.'],
    ['Kuzu Çiftliği', 'Hakan Bey', 'Meralarda yetişmiş, premium et.'],
    ['Et ve Süt Entegre', 'Cem Bey', 'Büyük entegre tesis, düzenli tedarik.'],
  ],
  kuruyemis: [
    ['Ucuz Kuruyemiş Toptan', 'Sabri', 'Çekirdeği iri, fıstığı küflü olabilir.'],
    ['Antep Kuruyemiş Toptan', 'Mehmet Ali Usta', 'Antep’ten taze kavrulmuş.'],
    ['Gurme Kuruyemiş Seçme', 'Nur Hanım', 'Seçme iri boy, vakumlu.'],
    ['Kuruyemiş İhracat Grubu', 'Barış Bey', 'İhracatçıdan direkt, büyük hacim.'],
  ],
  telefon: [
    ['Çarşı Aksesuar Toptan', 'Volkan', 'Ucuz ama arıza oranı yüksek.'],
    ['Teknoloji Toptan Merkezi', 'Emre Bey', 'Bilinen distribütör.'],
    ['Orijinal Ürün Yetkili Satıcı', 'Pınar Hanım', 'Faturalı, garantili orijinal ürün.'],
    ['Elektronik Dağıtım A.Ş.', 'Kaan Bey', 'Kurumsal, büyük alım şart.'],
  ],
  cicekci: [
    ['Çiçek Hali Ucuz Tezgah', 'Bayram', 'Ucuz ama çiçek iki günde solar.'],
    ['Çiçek Mezat Toptancısı', 'Melek Hanım', 'Mezattan günlük taze çiçek.'],
    ['Seracılık Premium', 'Orhan Bey', 'Kendi serasından uzun ömürlü çiçek.'],
    ['Çiçek Lojistik Grubu', 'Derya Hanım', 'Soğuk zincirli büyük dağıtım.'],
  ],
  waffle: [
    ['Ucuz Tatlı Malzemeleri', 'Tuncay', 'Çikolatası bitkisel yağlı, ama ucuz.'],
    ['Pastacılık Malzemeleri Toptan', 'Seda Hanım', 'Sektörün bildik tedarikçisi.'],
    ['Gurme Çikolata & Meyve', 'Arda Bey', 'Gerçek Belçika çikolatası, taze meyve.'],
    ['Tatlı Zinciri Lojistik', 'Ozan Bey', 'Zincirlere hazır karışım ve sos.'],
  ],
  balikci: [
    ['Hal’in Sonundaki Tekne', 'Kaptan Rıfat', 'Ucuz ama balık dünden kalma olabilir.'],
    ['Su Ürünleri Hali Komisyoncusu', 'Temel Reis', 'Sabah 5’te halde, taze mal.'],
    ['Kooperatif Taze Av', 'Nesrin Hanım', 'Kıyı balıkçılarından günlük av.'],
    ['Su Ürünleri Entegre A.Ş.', 'Eren Bey', 'Kültür balığı tesisinden toplu tedarik.'],
  ],
  kirtasiye: [
    ['Ucuz Kırtasiye Toptan', 'Sinan', 'Kalemi çabuk biter, defteri ince.'],
    ['Okul Malzemeleri Deposu', 'Nermin Hanım', 'Okulların bildik tedarikçisi.'],
    ['Kaliteli Kırtasiye Dağıtım', 'Tamer Bey', 'Markalı, dayanıklı ürünler.'],
    ['Ofis Ürünleri Distribütörü', 'Gökhan Bey', 'Toplu alımda iyi fiyat.'],
  ],
  baklava: [
    ['Ucuz Fıstık & Un', 'Ramiz', 'Fıstığın rengi solgun, ucuz.'],
    ['Antep Tatlı Malzemeleri', 'Mehmet Usta', 'Gerçek Antep fıstığı, güvenilir.'],
    ['Seçme Boz Fıstık', 'Hülya Hanım', 'En iyi fıstık, en iyi tereyağı.'],
    ['Tatlı Hammadde A.Ş.', 'Kerim Bey', 'Büyük tatlı zincirlerinin tedarikçisi.'],
  ],
  pide: [
    ['Ucuz Kıyma & Un', 'Sabahattin', 'Kıymanın yağı fazla.'],
    ['Pideci Malzemeleri Toptan', 'Hasan Usta', 'Pidecilerin güvendiği toptancı.'],
    ['Köy Kaşarı & Taze Kıyma', 'Zehra Hanım', 'Köy kaşarı, dana kıyma.'],
    ['Gıda Dağıtım Grubu', 'Selim Bey', 'Toplu tedarik, düzenli teslim.'],
  ],
  oto: [
    ['Ucuz Kimyasal', 'Cemil', 'Köpüğü bol, boyaya zarar verebilir.'],
    ['Oto Kimya Toptan', 'Serdar Bey', 'Sektörün bildik markası.'],
    ['Profesyonel Detailing Ürünleri', 'Aslı Hanım', 'Seramik ve cila için en iyisi.'],
    ['Oto Bakım Distribütörü', 'Utku Bey', 'Zincir yıkamacılara toplu satış.'],
  ],
  butik: [
    ['Merter Ucuz Toptan', 'Fikri', 'Ucuz ama dikişi zayıf.'],
    ['Laleli Tekstil Toptan', 'Gülsüm Hanım', 'Sezonluk modeller, makul kalite.'],
    ['Tasarım Atölyesi', 'Ece Hanım', 'Butik tasarımlar, kaliteli kumaş.'],
    ['Hazır Giyim Distribütörü', 'Can Bey', 'Büyük hacim, markalı ürün.'],
  ],
  petshop: [
    ['Ucuz Mama Deposu', 'Yalçın', 'Mamanın içeriği şüpheli.'],
    ['Pet Ürünleri Toptan', 'Seda Hanım', 'Petshopların bildik tedarikçisi.'],
    ['Premium Pet Dağıtım', 'Barış Bey', 'Veteriner onaylı premium ürünler.'],
    ['Pet Market Distribütörü', 'Ozan Bey', 'Büyük zincirlere toplu tedarik.'],
  ],
  nalbur: [
    ['Ucuz Hırdavat İthalatçısı', 'Rıfat', 'Vidası yalama olur, ucuzdur.'],
    ['Perpa Hırdavat Toptan', 'Kemal Usta', 'Ustaların bildiği toptancı.'],
    ['Markalı Yapı Malzemeleri', 'Fatma Hanım', 'Garantili, kaliteli ürünler.'],
    ['Yapı Malzemeleri Distribütörü', 'Ahmet Bey', 'Yapı marketlere toplu satış.'],
  ],
  ayakkabi: [
    ['Ucuz Deri & Kösele', 'Cemal', 'Ucuz ama kösele çabuk aşınıyor.'],
    ['Kunduracılar Çarşısı Toptan', 'Recep Usta', 'Ustaların yıllardır aldığı yer.'],
    ['İtalyan Deri & Yapıştırıcı', 'Selin Hanım', 'Kaliteli malzeme, pahalı.'],
    ['Ayakkabı Malzemesi Distribütörü', 'Tuncay Bey', 'Atölyelere toplu tedarik.'],
  ],
  emlak: [
    ['Ucuz İlan Sitesi Paketi', 'Barış', 'Ucuz ama ilanlar az görünüyor.'],
    ['Emlak Portalı Standart Paket', 'Gizem Hanım', 'Sektörün bildik ilan paketi.'],
    ['Profesyonel Fotoğraf & Sanal Tur', 'Kaan Bey', 'İlanların vitrin gibi görünür.'],
    ['Kurumsal Portföy Ağı', 'Nermin Hanım', 'Büyük ofislerin kullandığı ağ.'],
  ],
  kuru: [
    ['Ucuz Kimyasal & Askı', 'Bekir', 'Kimyasalı kumaşı yıpratabilir.'],
    ['Kuru Temizleme Malzemeleri', 'Nurten Hanım', 'Sektörün bildik tedarikçisi.'],
    ['Ekolojik Temizlik Ürünleri', 'Deniz Bey', 'Kumaşa nazik, çevre dostu.'],
    ['Tekstil Bakım Distribütörü', 'Halil Bey', 'Büyük merkezlere toplu tedarik.'],
  ],
  lokanta: [
    ['Ucuz Hal & Kasap', 'Necati', 'Ucuz ama tazeliği şüpheli.'],
    ['Esnaf Toptan Gıda', 'Hasan Usta', 'Lokantacıların güvendiği toptancı.'],
    ['Köyden Taze Gurme', 'Fadime Hanım', 'Köy tereyağı, ev salçası, gerçek tat.'],
    ['Yemek Sanayi Tedarik', 'Oğuz Bey', 'Toplu yemek firmalarının tedarikçisi.'],
  ],
};

export const SUPPLIERS: SupplierDef[] = Object.entries(NAMES).flatMap(([lineId, arr]) =>
  (['ucuz', 'standart', 'premium', 'dagitici'] as const).map((k, i) => ({
    id: `${lineId}-${k}`,
    lineId,
    name: arr[i][0],
    contact: arr[i][1],
    desc: arr[i][2],
    ...TEMPLATES[k],
  })),
);

export const SUPPLIER_MAP: Record<string, SupplierDef> = Object.fromEntries(SUPPLIERS.map((s) => [s.id, s]));
export const suppliersFor = (lineId: string) => SUPPLIERS.filter((s) => s.lineId === lineId);
