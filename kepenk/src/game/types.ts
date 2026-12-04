// ===== Kepenk: temel tipler =====

export type PP = 1 | 2 | 3 | 4 | 5;

export interface Neighborhood {
  id: string;
  name: string;
  district: string;
  rent: number; // başlangıç fiyatlarıyla küçük dükkan aylık kira (TL)
  pp: PP; // alım gücü
  traffic: 1 | 2 | 3 | 4 | 5; // yaya trafiği
  crime: 1 | 2 | 3 | 4 | 5; // hırsızlık riski
  prestige: 1 | 2 | 3 | 4 | 5;
  competition: 1 | 2 | 3 | 4 | 5;
  flood: 0 | 1 | 2 | 3; // su baskını riski
  renewal: 0 | 1 | 2 | 3; // kentsel dönüşüm riski
  tourism?: number; // 0..1 turizm etkisi
  students?: number; // 0..1 öğrenci etkisi
  note: string;
  x: number; // harita konumu (0..100)
  y: number;
}

export interface WaterShape {
  // harita için su alanları (yüzde koordinat çokgen)
  points: [number, number][];
}

export interface City {
  id: string;
  name: string;
  plate: string;
  demand: number; // talep çarpanı
  cost: number; // kurulum/ maliyet çarpanı
  climate: 'akdeniz' | 'karadeniz' | 'ic' | 'marmara' | 'ege' | 'guneydogu';
  quake: number; // deprem riski 0..3
  summer: number; // yaz turizm etkisi (çarpan farkı)
  lineAffinity: Record<string, number>;
  alcohol: number; // alkol talep çarpanı
  desc: string;
  lat: number;
  lon: number;
  water: WaterShape[];
  neighborhoods: Neighborhood[];
}

export interface CategoryDef {
  id: string;
  name: string;
  price: number; // başlangıç piyasa birim fiyatı
  cost: number; // maliyet / fiyat oranı (standart tedarikçi)
  share: number; // müşterinin bu kategoriden alma olasılığı
  units: number; // alındığında adet
  perish: number; // günlük bozulma oranı
  service?: boolean; // stoksuz hizmet
  minTier?: number;
  maxTier?: number;
  premium?: number; // 0..1 lüks oranı
  imported?: boolean;
  tekel?: boolean; // tekel ruhsatı gerekir
  alcohol?: boolean;
  pl?: boolean; // kendi markan üretilebilir
  deal?: boolean; // büyük ve seyrek işlem (komisyon): ya olur ya olmaz
  unit: string;
}

export interface TierDef {
  name: string;
  cost: number; // bu seviyeye yükseltme maliyeti (tier0 = açılış ekipman maliyeti)
  capacity: number; // günlük max müşteri (fiziksel)
  rentMult: number;
  appeal: number;
  minRep: number;
  ppAffinity: [number, number, number, number, number];
  icon: string;
}

export interface LineDef {
  id: string;
  name: string;
  short: string;
  icon: string;
  desc: string;
  difficulty: 1 | 2 | 3;
  potential: number; // orta mahallede günlük potansiyel müşteri
  perStaff: number; // personel başı günlük müşteri
  utilities: number; // aylık fatura (tier0)
  decorImportance: number; // 0..1.5
  wearRate: number; // ekipman yıpranma
  staffRole: string;
  equipment: string; // ana ekipman adı
  chainName: string;
  plIdeas: string[];
  weekend: number;
  rainEffect: number; // yağmurda talep çarpanı
  heatEffect: number; // sıcakta
  pandemic: number; // salgında talep (kısıtlama)
  seasonal: Partial<Record<string, number>>; // özel günler
  tiers: TierDef[];
  categories: CategoryDef[];
}

export interface ProductState {
  enabled: boolean;
  stock: number;
  avgCost: number;
  priceMult: number;
  avgSales: number;
  targetDays: number;
  soldToday: number;
  lostToday: number;
}

export type StaffRole = 'cirak' | 'personel' | 'usta' | 'guvenlik' | 'temizlik' | 'mudur';
export type ExecRole = 'bolge' | 'pazarlama' | 'finans' | 'satinalma' | 'ik';

export interface Staff {
  id: string;
  name: string;
  role: StaffRole;
  skill: number; // 1..5
  honesty: number; // 0..100 gizli
  morale: number; // 0..100
  wage: number; // aylık işveren maliyeti
  hiredDay: number;
  sickUntil: number;
  trainingUntil: number;
  ref: 'Güçlü' | 'Orta' | 'Zayıf' | 'Yok';
  age: number;
  trait: string;
  insured: boolean; // SGK kaydı
  student: boolean; // öğrenci / yarı zamanlı
  expYears: number;
  prevJob: string;
}

export interface Executive {
  id: string;
  role: ExecRole;
  name: string;
  skill: number;
  wage: number;
  hiredDay: number;
}

export interface Neighbor {
  id: string;
  name: string;
  trade: string;
  relation: number;
  lastAction: number;
  side: 'sol' | 'sag' | 'karsi';
}

export interface ActiveCampaign {
  id: string;
  kind: string;
  until: number;
  boost: number; // çekicilik çarpanı
  discount: number; // fiyat indirimi oranı
}

export interface Order {
  id: string;
  arriveDay: number;
  items: Record<string, { qty: number; unitCost: number }>;
  supplierId: string;
  delayed?: boolean;
}

export interface Review {
  id: string;
  day: number;
  stars: number;
  text: string;
  author: string;
  replied: boolean;
  fake?: boolean;
}

export interface B2BContract {
  id: string;
  client: string;
  value: number; // aylık reel değer (başlangıç fiyatlarıyla)
  risk: number; // 0..1 ödeme riski
  since: number;
  late: number;
}

export interface ShopDayStat {
  day: number;
  customers: number;
  revenue: number;
  profit: number;
  turned: number;
  potential: number;
  share: number;
}

export interface Shop {
  id: string;
  name: string;
  lineId: string;
  cityId: string;
  nbId: string;
  tier: number;
  openedDay: number;
  rent: number; // güncel aylık kira (tier çarpanı dahil)
  rentAnniversary: number; // bir sonraki kira artışı günü
  flagsHalf?: boolean; // altı aylık kira güncellemesi yapıldı mı
  decor: { style: string; condition: number };
  equipment: { level: number; condition: number; brokenUntil: number; broken: boolean };
  addons: string[];
  depts: string[]; // satın alınmış reyon/bölümler (kategori id)
  sign: string; // tabela tipi
  signFont: string; // normal | kalin | buyuk | egik | golge
  signFg: string; // yazı rengi ('' = dekora uygun)
  signBg: string; // zemin rengi ('' = dekora uygun)
  awareness: number;
  reputation: number;
  products: Record<string, ProductState>;
  supplierId: string;
  autoOrder: boolean;
  orders: Order[];
  staff: Staff[];
  candidates: Staff[];
  candidatesDay: number;
  hours: 0 | 1 | 2; // eski kayıtlar için
  open?: number; // açılış saati (0-23)
  close?: number; // kapanış saati (1-24)
  sundayOpen: boolean;
  sktPolicy: 0 | 1 | 2; // 0 sıkı, 1 normal, 2 gevşek
  stockPolicy: 0 | 1 | 2; // az, normal, bol
  veresiye: boolean;
  askidaEkmek: boolean;
  trafficMod: number; // geçici trafik çarpanı (yol çalışması vb.)
  trafficModUntil: number;
  priceShock: number; // geçici fiyat algısı cezası
  regulars?: number; // müdavim oranı 0-100: rakibe karşı kalkan
  landlordMood: number; // 0..100
  campaigns: ActiveCampaign[];
  neighbors: Neighbor[];
  expiredRisk: number;
  hiddenLoss: number;
  stats: ShopDayStat[];
  month: { revenue: number; cogs: number; customers: number; profit: number };
  lastMonth: { revenue: number; cogs: number; customers: number; profit: number };
  closedUntil: number;
  closedReason: string;
  usesBrand: boolean;
  relocateDeadline: number; // kentsel dönüşüm vb. (0 = yok)
  windowsBroken: boolean;
  /** kepenkteki sprey boya: karalama (n kat) ya da sanatsal kepenk resmi */
  graffiti?: { kind: 'tag' | 'mural'; n: number; seed: number };
  flooded: number; // su hasarı günleri
  invested: number; // toplam yatırım (değer hesabı)
  lastTheft: number;
  register: number; // gün içi kasadaki para
  reviews: Review[];
  rating: number; // 1..5
  reviewCount: number;
  reviewBoostUntil: number;
  platforms: string[];
  social: { manager: '' | 'patron' | 'cocuk' | 'ajans'; followers: number; since: number; lastPost: string };
  compliance: Record<string, number>; // yıllık: geçerlilik günü; aylık abonelik: 1
  b2b: { vans: number; contracts: B2BContract[]; offers: B2BContract[]; offersDay: number };
}

export interface Competitor {
  id: string;
  name: string;
  lineId: string;
  cityId: string;
  nbId: string;
  priceLevel: number;
  quality: number;
  reputation: number;
  isChain: boolean;
  health: number;
  campaignUntil: number;
  inspected: boolean;
  openedDay: number;
  share: number;
  owner?: string; // dükkan sahibi
  persona?: 'agresif' | 'kurnaz' | 'centilmen' | 'yorgun' | 'kurumsal';
  rel?: number; // seninle arası (0-100)
  met?: boolean; // tanıştınız mı
  cutUntil?: number; // fiyat kırma süresi
  pactUntil?: number; // seninle fiyat anlaşması
}

export interface SupplierRel {
  relation: number;
  discount: number;
  discountUntil: number;
  lastNegotiation: number;
  angryUntil: number;
}

export interface Loan {
  id: string;
  kind: 'esnaf' | 'ticari' | 'yatirim' | 'tefeci' | 'akraba';
  name: string;
  principal: number;
  balance: number;
  monthlyRate: number;
  monthsLeft: number;
  installment: number;
  missed: number;
  takenDay: number;
}

export type Weather = 'gunesli' | 'bulutlu' | 'yagmur' | 'saganak' | 'kar' | 'sicak' | 'firtina';

export interface Economy {
  phase: 'buyume' | 'normal' | 'durgunluk' | 'kriz';
  phaseMonths: number;
  inflation: number; // aylık oran
  usd: number;
  usdLag: number;
  usdStart: number;
  rate: number; // yıllık politika faizi
  priceIndex: number; // satış fiyat endeksi
  costIndex: number; // maliyet endeksi
  minWage: number; // asgari ücret işveren maliyeti
  demand: number; // talep çarpanı
  pandemic: number; // 0 yok, >0 kalan gün
  pandemicStage: 0 | 1 | 2; // 1 kısıtlama, 2 normalleşme
  electionDay: number; // bir sonraki seçim günü
  electionEffectUntil: number;
  quakeUntil: number;
  weather: Record<string, Weather>;
  temp: Record<string, number>;
  /** ons altın, dolar (eski kayıtlarda yok) */
  goldUsd?: number;
  /** borsa endeksi, puan (eski kayıtlarda yok) */
  bist?: number;
  history: { day: number; inflation: number; usd: number; rate: number; phase: string; gold?: number; bist?: number }[];
}

/** Bir yatırım aracındaki varlık: adet ve kalan adetin toplam alış maliyeti (TL) */
export interface Holding {
  units: number;
  cost: number;
}
export type AssetId = 'mevduat' | 'dolar' | 'altin' | 'borsa';
export type Portfolio = Record<AssetId, Holding>;

export interface PrivateLabel {
  id: string;
  lineId: string;
  categoryId: string;
  name: string;
  quality: number; // 2..5
  launchedDay: number;
}

export interface Franchise {
  id: string;
  lineId: string;
  cityId: string;
  nbName: string;
  quality: number;
  royalty: number;
  openedDay: number;
}

export interface Partner {
  id: string;
  name: string;
  kind: 'aile' | 'mahalle' | 'melek' | 'fon';
  share: number; // şirketteki pay (0..1)
  invested: number;
  mood: number; // 0..100
  persona: string;
  joinedDay: number;
  lastDemand: number;
}

export interface AbroadShop {
  id: string;
  cityKey: string;
  lineId: string;
  openedDay: number;
  awareness: number;
  quality: number;
  lastProfitUsd: number;
}

export interface Company {
  name: string;
  legalForm: 'sahis' | 'limited' | 'anonim' | 'holding';
  brand: { registered: boolean; name: string; color: string; awareness: Record<string, number>; national: number };
  privateLabels: PrivateLabel[];
  production: 0 | 1 | 2 | 3; // 0 yok,1 fason,2 atölye,3 fabrika
  importLicense: boolean;
  franchises: Franchise[];
  ownership: number;
  creditScore: number;
  abroad: AbroadShop[];
  execs: Executive[];
  execCandidates: Executive[];
  esnafOdasi: boolean;
}

export interface Owner {
  name: string;
  gender: 'kadin' | 'erkek';
  backstory: string;
  shopId: string | null;
  stress: number;
  health: number;
  hospitalizations: number;
  experience: number;
  awayUntil: number;
  awayReason: string;
  reputation: number; // kişisel esnaf itibarı
  criminalRecord: number;
}

export interface EventChoiceView {
  label: string;
  hint?: string;
  disabled?: boolean;
  tone?: 'good' | 'bad' | 'risky' | 'neutral';
}

export interface EventInstance {
  uid: string;
  defId: string;
  shopId?: string;
  ctx: Record<string, any>;
  title: string;
  text: string;
  icon: string;
  choices: EventChoiceView[];
  result?: string;
  resultTone?: 'good' | 'bad' | 'neutral';
  day: number;
  /** küçük an: oyunu durdurmaz, köşede kart olarak bekler */
  soft?: boolean;
  /** bu gün gelince cevap verilmemişse varsayılan seçimle kendiliğinden geçer */
  expires?: number;
}

export interface ScheduledEvent {
  day: number;
  defId: string;
  shopId?: string;
  ctx: Record<string, any>;
}

export interface LogEntry {
  id?: string;
  day: number;
  title?: string;
  text: string;
  type: 'info' | 'good' | 'bad' | 'event' | 'money' | 'news';
  shopId?: string;
  deltas?: { label: string; text: string; good: boolean }[];
  tab?: string; // haberden açılacak dükkan bölümü
}

export interface MonthReport {
  day: number; // ay başlangıcı günü
  label: string;
  revenue: number;
  cogs: number;
  waste: number;
  theft: number;
  rent: number;
  wages: number;
  utilities: number;
  marketing: number;
  repairs: number;
  fines: number;
  interest: number;
  tax: number;
  other: number;
  income: number;
  investment: number;
  profit: number;
  cashEnd: number;
  netWorth: number;
}

export type MonthAcc = Omit<MonthReport, 'day' | 'label' | 'profit' | 'cashEnd' | 'netWorth'>;

export interface EndingResult {
  id: string;
  title: string;
  subtitle: string;
  story: string[];
  good: boolean;
  day: number;
  netWorth: number;
  realNetWorth: number;
  shops: number;
  score: number;
}

export interface GameState {
  version: number;
  seed: number;
  day: number;
  owner: Owner;
  company: Company;
  cash: number;
  homeCityId: string;
  shops: Shop[];
  closedShops: { name: string; lineId: string; day: number; reason: string }[];
  competitors: Competitor[];
  suppliers: Record<string, SupplierRel>;
  loans: Loan[];
  partners: Partner[];
  econ: Economy;
  /** birikim ve yatırım (eski kayıtlarda yok) */
  invest?: Portfolio;
  log: LogEntry[];
  history: { day: number; cash: number; netWorth: number; revenue: number }[];
  monthly: MonthReport[];
  month: MonthAcc;
  payables: { rent: number; wages: number; utilities: number; other: number };
  pendingEvents: EventInstance[];
  scheduled: ScheduledEvent[];
  cooldowns: Record<string, number>;
  flags: Record<string, any>;
  ending: EndingResult | null;
  taxPolicy: 0 | 1 | 2;
  evadedTax: number;
  audits: number;
  overdraftStrikes: number;
  nextId: number;
  peakShops: number;
  peakNetWorth: number;
  stats: { totalRevenue: number; eventsSeen: number; thievesCaught: number; shopsOpened: number; shopsClosed: number };
}

export interface NewGameSetup {
  ownerName: string;
  gender: 'kadin' | 'erkek';
  backstoryId: string;
  startCash: number;
  startDebt: number;
  /** açılışta çekilen esnaf kredisi (startCash'e dahil) */
  startLoan?: number;
  cityId: string;
  nbId: string;
  lineId: string;
  shopName: string;
  decorStyle: string;
  companyName: string;
  sign: string;
  signFont?: string;
  signFg?: string;
  signBg?: string;
  difficulty?: 'kolay' | 'normal' | 'zor';
}
