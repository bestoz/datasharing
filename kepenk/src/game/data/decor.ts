// Dekorasyon stilleri, eklentiler, kampanyalar, hikâyeler

export interface DecorStyle {
  id: string;
  name: string;
  desc: string;
  cost: number; // başlangıç fiyatlarıyla temel maliyet
  appeal: [number, number, number, number, number]; // PP1..PP5
  palette: { wall: string; awning: string; awning2: string; sign: string; signText: string; floor: string; trim: string };
}

export const DECOR_STYLES: DecorStyle[] = [
  {
    id: 'klasik',
    name: 'Klasik Esnaf',
    desc: 'Tahta raflar, eski tabela, duvarda nazarlık. Mahalle sıcaklığı.',
    cost: 60000,
    appeal: [1.12, 1.1, 1.0, 0.85, 0.72],
    palette: { wall: '#d8c8a8', awning: '#c0392b', awning2: '#f5f0e6', sign: '#2c3e50', signText: '#f1c40f', floor: '#8b6b4a', trim: '#5d4037' },
  },
  {
    id: 'modern',
    name: 'Modern Minimal',
    desc: 'Beyaz yüzeyler, cam vitrin, sade logo.',
    cost: 120000,
    appeal: [0.85, 0.95, 1.1, 1.15, 1.1],
    palette: { wall: '#ecf0f1', awning: '#34495e', awning2: '#34495e', sign: '#ffffff', signText: '#2c3e50', floor: '#bdc3c7', trim: '#7f8c8d' },
  },
  {
    id: 'retro',
    name: 'Retro / Nostaljik',
    desc: '70’ler Türkiye’si: Yeşilçam afişleri, eski radyo, mozaik.',
    cost: 110000,
    appeal: [0.98, 1.02, 1.1, 1.1, 1.05],
    palette: { wall: '#f6d7a7', awning: '#e67e22', awning2: '#16a085', sign: '#16a085', signText: '#fdf2e9', floor: '#a0522d', trim: '#784212' },
  },
  {
    id: 'endustriyel',
    name: 'Endüstriyel',
    desc: 'Tuğla duvar, metal borular, Edison ampuller.',
    cost: 150000,
    appeal: [0.8, 0.9, 1.1, 1.18, 1.15],
    palette: { wall: '#a04a33', awning: '#2d2d2d', awning2: '#2d2d2d', sign: '#1b1b1b', signText: '#f39c12', floor: '#555555', trim: '#333333' },
  },
  {
    id: 'dogal',
    name: 'Doğal / Bohem',
    desc: 'Ahşap, bitkiler, keten. Sakin ve “instagramlık”.',
    cost: 135000,
    appeal: [0.85, 0.95, 1.06, 1.15, 1.2],
    palette: { wall: '#e8dcc4', awning: '#6b8e23', awning2: '#f5f0e6', sign: '#6b4f2c', signText: '#f5f0e6', floor: '#9c7c54', trim: '#556b2f' },
  },
  {
    id: 'luks',
    name: 'Lüks',
    desc: 'Mermer, pirinç detaylar, yumuşak ışık. Zenginler bayılır, dar gelirli içeri girmeye çekinir.',
    cost: 280000,
    appeal: [0.6, 0.75, 0.95, 1.22, 1.42],
    palette: { wall: '#1f1f2e', awning: '#111111', awning2: '#c9a227', sign: '#111111', signText: '#c9a227', floor: '#e5e0d8', trim: '#c9a227' },
  },
];

export const DECOR_MAP = Object.fromEntries(DECOR_STYLES.map((d) => [d.id, d]));

export interface AddonDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  cost: number; // tek seferlik (başlangıç fiyatlarıyla)
  monthly: number; // aylık
  lines?: string[]; // sadece bu iş kolları
  minTier?: number;
}

export const ADDONS: AddonDef[] = [
  { id: 'kamera', name: 'Güvenlik Kamerası', icon: '📹', desc: 'Raf hırsızlığını ve çalışan kaçağını azaltır, delil sağlar.', cost: 25000, monthly: 500 },
  { id: 'alarm', name: 'Alarm Sistemi', icon: '🚨', desc: 'Gece hırsızlık riskini ciddi düşürür.', cost: 18000, monthly: 1200 },
  { id: 'kepenk', name: 'Çelik Kepenk', icon: '🔒', desc: 'Gece zorla girişi ve cam kırılmasını zorlaştırır.', cost: 35000, monthly: 0 },
  { id: 'sigorta', name: 'İşyeri Sigortası', icon: '🛡️', desc: 'Hırsızlık, su baskını, yangın ve deprem hasarının %70’ini karşılar.', cost: 0, monthly: 3500 },
  { id: 'jenerator', name: 'Jeneratör', icon: '🔌', desc: 'Elektrik kesintisinde dükkan çalışmaya devam eder.', cost: 45000, monthly: 0 },
  { id: 'klima', name: 'Klima', icon: '❄️', desc: 'Sıcak havada müşteri kaçmaz, ürünler daha az bozulur.', cost: 40000, monthly: 1500 },
  { id: 'pos', name: 'Akıllı Kasa & Stok Yazılımı', icon: '🧾', desc: 'Kasa açıklarını ve stok kaçaklarını yakalar, sipariş tahminini iyileştirir.', cost: 30000, monthly: 1500 },
  { id: 'oturma', name: 'Dış Mekan Oturma Alanı', icon: '🪑', desc: 'Kapasite ve çekicilik artar. Zabıta kaldırım işgalinden sorun çıkarabilir.', cost: 40000, monthly: 2500, lines: ['kahve', 'cigkofte', 'doner', 'lokanta', 'firin'] },
  { id: 'tekel', name: 'Tekel Satış Belgesi', icon: '🚬', desc: 'Sigara ve alkol satabilirsin. Yıllık harç var.', cost: 20000, monthly: 1000, lines: ['bakkal'] },
  { id: 'sadakat', name: 'Sadakat Kartı Programı', icon: '💳', desc: 'Müdavim kazanırsın: itibar daha sağlam, cironun %2’si indirim olarak gider.', cost: 20000, monthly: 1000 },
  { id: 'eksoz', name: 'Havalandırma & Davlumbaz', icon: '🌬️', desc: 'Komşu şikâyetlerini ve hijyen cezası riskini azaltır.', cost: 30000, monthly: 0, lines: ['doner', 'lokanta', 'firin', 'cigkofte'] },
];
export const ADDON_MAP = Object.fromEntries(ADDONS.map((a) => [a.id, a]));

export interface SignDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  aw: number; // günlük bilinirlik katkısı
  appeal: [number, number, number, number, number];
  monthly: number;
}

export const SIGNS: SignDef[] = [
  { id: 'boya', name: 'Boyalı Sac Tabela', desc: 'Usta işi, el boyası. Ucuz ve samimi.', cost: 8000, aw: 0, appeal: [1.03, 1.02, 1, 0.97, 0.94], monthly: 0 },
  { id: 'kutu', name: 'Işıklı Kutu Tabela', desc: 'Gece de görünür. Klasik esnaf tabelası.', cost: 30000, aw: 0.1, appeal: [1.01, 1.01, 1.02, 1.01, 0.99], monthly: 600 },
  { id: 'led', name: 'LED Kayan Yazı', desc: '“KAMPANYA! TAZE EKMEK!” Dikkat çeker, biraz kiç.', cost: 45000, aw: 0.17, appeal: [1.05, 1.04, 1, 0.94, 0.88], monthly: 900 },
  { id: 'kutuharf', name: 'Kutu Harf (pleksi)', desc: 'Kurumsal ve şık. Zincir havası.', cost: 55000, aw: 0.14, appeal: [0.98, 1, 1.03, 1.05, 1.05], monthly: 700 },
  { id: 'neon', name: 'Neon Tabela', desc: 'Gençlerin fotoğraf çektiği cinsten.', cost: 70000, aw: 0.16, appeal: [0.95, 0.99, 1.05, 1.07, 1.04], monthly: 1000 },
  { id: 'ahsap', name: 'Ahşap Oyma', desc: 'Butik ve zanaatkâr. Seçkin semtlerde sevilir.', cost: 50000, aw: 0.08, appeal: [0.95, 0.99, 1.04, 1.08, 1.1], monthly: 0 },
];
export const SIGN_MAP = Object.fromEntries(SIGNS.map((x) => [x.id, x]));

export interface CampaignDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  cost: number;
  days: number;
  boost: number;
  discount: number;
  awareness: number;
  neighbors?: number;
  scope: 'shop' | 'brand';
  minPP?: number;
  risky?: boolean;
  requires?: string;
}

export const CAMPAIGNS: CampaignDef[] = [
  { id: 'ilan', name: 'El İlanı Dağıtımı', icon: '📄', desc: 'Mahalleye el ilanı ve kapı askısı. Ucuz, yavaş ama etkili.', cost: 6000, days: 14, boost: 1.04, discount: 0, awareness: 10, scope: 'shop' },
  { id: 'indirim', name: '%15 İndirim Haftası', icon: '🏷️', desc: 'Müşteri akını. Marj erir. Fiyat hassas mahallede çok etkili.', cost: 3000, days: 7, boost: 1.3, discount: 0.15, awareness: 6, scope: 'shop' },
  { id: 'birealana', name: '1 Alana 1 Bedava', icon: '🎁', desc: 'Seçili ürünlerde kampanya. Kuyruk olur, kâr düşer.', cost: 5000, days: 5, boost: 1.45, discount: 0.3, awareness: 10, scope: 'shop' },
  { id: 'sosyal', name: 'Sosyal Medya Reklamı', icon: '📱', desc: 'Hedefli dijital reklam. Genç ve alım gücü yüksek semtlerde daha etkili.', cost: 18000, days: 14, boost: 1.1, discount: 0, awareness: 15, scope: 'shop' },
  { id: 'influencer', name: 'Influencer İşbirliği', icon: '🤳', desc: 'Ünlü bir yerel hesap dükkanını paylaşır. Patlayabilir de, sönebilir de.', cost: 45000, days: 10, boost: 1.15, discount: 0, awareness: 22, scope: 'shop', risky: true },
  { id: 'sponsor', name: 'Mahalle Takımına Sponsorluk', icon: '⚽', desc: 'Amatör takımın formasına adın yazılır. Komşular ve mahalle seni sever.', cost: 25000, days: 30, boost: 1.05, discount: 0, awareness: 12, neighbors: 8, scope: 'shop' },
  { id: 'acilis', name: 'Davullu Zurnalı Etkinlik', icon: '🥁', desc: 'Lokum, şerbet, davul zurna! Bir günde herkes seni tanır.', cost: 15000, days: 3, boost: 1.25, discount: 0.05, awareness: 18, neighbors: -3, scope: 'shop' },
  { id: 'billboard', name: 'Şehir Billboard Reklamı', icon: '🪧', desc: 'Markanın şehirdeki tüm dükkanlarına bilinirlik.', cost: 250000, days: 30, boost: 1.08, discount: 0, awareness: 12, scope: 'brand', requires: 'brand' },
  { id: 'tv', name: 'Ulusal TV Reklamı', icon: '📺', desc: 'Türkiye çapında marka bilinirliği. Pahalı ama zincirler için şart.', cost: 2500000, days: 45, boost: 1.1, discount: 0, awareness: 15, scope: 'brand', requires: 'anonim' },
];
export const CAMPAIGN_MAP = Object.fromEntries(CAMPAIGNS.map((c) => [c.id, c]));

export interface Backstory {
  id: string;
  title: string;
  text: string;
  min: number;
  max: number;
  debt: number;
  credit: number;
}

export const BACKSTORIES: Backstory[] = [
  { id: 'kidem', title: 'Kıdem tazminatı', text: 'On iki yıl çalıştığın fabrika kapandı. Tazminatı aldın, “bir daha kimsenin emrinde çalışmayacağım” dedin.', min: 650000, max: 950000, debt: 0, credit: 55 },
  { id: 'miras', title: 'Babadan kalan birikim', text: 'Rahmetli baban “esnaflık şereflidir evladım” derdi. Bıraktığı birikimle onun hayalini gerçekleştiriyorsun.', min: 800000, max: 1300000, debt: 0, credit: 50 },
  { id: 'altin', title: 'Düğün altınları', text: 'Düğünde takılan altınları bozdurdun. Aile “batırırsan bir daha yüzümüze bakma” dedi.', min: 450000, max: 750000, debt: 0, credit: 45 },
  { id: 'gurbet', title: 'Gurbetten dönüş', text: 'Almanya’da yıllarca çalıştın, döviz biriktirdin. Memlekete dönüp kendi işini kuruyorsun.', min: 1100000, max: 1600000, debt: 0, credit: 40 },
  { id: 'kredi', title: 'Birikim + ihtiyaç kredisi', text: 'Biraz birikimin vardı, üstüne kredi çektin. Taksitler her ay kapıda.', min: 700000, max: 1000000, debt: 350000, credit: 50 },
  { id: 'emekli', title: 'Emekli ikramiyesi', text: 'Emekli oldun ama evde oturmak sana göre değil. İkramiyeyle yeni bir sayfa açıyorsun.', min: 700000, max: 1050000, debt: 0, credit: 65 },
  { id: 'piyango', title: 'Yılbaşı piyangosu', text: 'Amorti değil, gerçek ikramiye! Herkes borç istemeye başlamadan bir dükkan açmaya karar verdin.', min: 1500000, max: 2200000, debt: 0, credit: 45 },
  { id: 'ortak', title: 'Kuzenle ortaklıktan ayrılık', text: 'Kuzeninle ortak dükkanınızı devrettiniz. Payını aldın, kırgınlıkla yola tek devam ediyorsun.', min: 550000, max: 900000, debt: 0, credit: 50 },
];

export const LEGAL_FORMS = {
  sahis: { name: 'Şahıs Şirketi', cost: 0, accountant: 6000, taxNote: 'Gelir vergisi (kademeli %15–40)' },
  limited: { name: 'Limited Şirket', cost: 80000, accountant: 15000, taxNote: 'Kurumlar vergisi %25' },
  anonim: { name: 'Anonim Şirket (A.Ş.)', cost: 300000, accountant: 45000, taxNote: 'Kurumlar vergisi %25, bağımsız denetim' },
  holding: { name: 'Holding', cost: 2000000, accountant: 150000, taxNote: 'Kurumlar vergisi %25, grup yapısı' },
} as const;
