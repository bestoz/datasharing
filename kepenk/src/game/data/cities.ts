import type { City, Neighborhood } from '../types';

// Not: Semt değerleri oyun dengesi için genellenmiş tahminlerdir; gerçek
// mahallelerin birebir yansıması değildir.
type NB = Omit<Neighborhood, 'id'> & { id?: string };

const slug = (s: string) =>
  s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const nbs = (cityId: string, list: NB[]): Neighborhood[] =>
  list.map((n) => ({ ...n, id: `${cityId}-${n.id ?? slug(n.name)}` }));

export const CITIES: City[] = [
  {
    id: 'istanbul',
    name: 'İstanbul',
    plate: '34',
    demand: 1.2,
    cost: 1.0,
    climate: 'marmara',
    quake: 3,
    summer: 0.05,
    lineAffinity: { kahve: 1.1, telefon: 1.1, balikci: 1.15, waffle: 1.1, emlak: 1.2 },
    alcohol: 1.1,
    desc: 'Dev pazar, dev kiralar. Her semt ayrı bir dünya. Rekabet acımasız.',
    lat: 41.01,
    lon: 28.98,
    water: [
      { points: [[0, 88], [30, 86], [48, 84], [56, 86], [70, 90], [100, 88], [100, 100], [0, 100]] }, // Marmara
      { points: [[52, 0], [58, 0], [57, 20], [56, 40], [57, 55], [56, 70], [58, 86], [52, 86], [51, 70], [52, 55], [50, 40], [52, 20]] }, // Boğaz
      { points: [[51, 68], [44, 64], [38, 60], [36, 62], [44, 67], [51, 72]] }, // Haliç
    ],
    neighborhoods: nbs('istanbul', [
      { name: 'Nişantaşı', district: 'Şişli', rent: 144000, pp: 5, traffic: 5, crime: 2, prestige: 5, competition: 4, flood: 0, renewal: 0, note: 'Lüks markalar, seçici müşteri. Prestij burada kazanılır.', x: 44, y: 52 },
      { name: 'Bebek', district: 'Beşiktaş', rent: 160000, pp: 5, traffic: 3, crime: 1, prestige: 5, competition: 3, flood: 1, renewal: 0, tourism: 0.2, note: 'Boğaz kıyısı, kahve ve gurme ürün cenneti.', x: 50, y: 34 },
      { name: 'Moda', district: 'Kadıköy', rent: 96000, pp: 4, traffic: 5, crime: 2, prestige: 4, competition: 5, flood: 1, renewal: 1, students: 0.3, note: 'Genç, kalabalık, kafe kültürü güçlü. Rakip çok.', x: 61, y: 80 },
      { name: 'Beşiktaş Çarşı', district: 'Beşiktaş', rent: 88000, pp: 4, traffic: 5, crime: 2, prestige: 4, competition: 5, flood: 1, renewal: 1, students: 0.3, note: 'Maç günleri tıklım tıklım, öğrenci ve beyaz yaka.', x: 49, y: 58 },
      { name: 'Ataşehir', district: 'Ataşehir', rent: 72000, pp: 4, traffic: 3, crime: 2, prestige: 4, competition: 3, flood: 0, renewal: 0, note: 'Plazalar ve siteler. Öğle arası yoğun.', x: 74, y: 70 },
      { name: 'Bakırköy', district: 'Bakırköy', rent: 80000, pp: 4, traffic: 4, crime: 2, prestige: 4, competition: 4, flood: 2, renewal: 1, note: 'Köklü çarşı, aile müşterisi, alım gücü iyi.', x: 28, y: 83 },
      { name: 'Üsküdar', district: 'Üsküdar', rent: 56000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 1, renewal: 2, note: 'Muhafazakar, istikrarlı, aile mahallesi.', x: 60, y: 63 },
      { name: 'Aksaray', district: 'Fatih', rent: 52000, pp: 2, traffic: 5, crime: 4, prestige: 2, competition: 5, flood: 1, renewal: 2, tourism: 0.3, note: 'Durmayan kalabalık, turist ve yolcu. Dikkat ister.', x: 40, y: 73 },
      { name: 'Tarlabaşı', district: 'Beyoğlu', rent: 36000, pp: 1, traffic: 4, crime: 5, prestige: 1, competition: 3, flood: 0, renewal: 3, note: 'Kira ucuz, hırsızlık ve kentsel dönüşüm riski yüksek.', x: 45, y: 63 },
      { name: 'Bağcılar', district: 'Bağcılar', rent: 32000, pp: 2, traffic: 4, crime: 4, prestige: 1, competition: 4, flood: 2, renewal: 2, note: 'Kalabalık işçi mahallesi. Ucuz olan satar.', x: 20, y: 62 },
      { name: 'Esenyurt', district: 'Esenyurt', rent: 28000, pp: 2, traffic: 4, crime: 4, prestige: 1, competition: 4, flood: 2, renewal: 1, note: 'Hızla büyüyen, genç nüfus. Fiyat hassasiyeti çok yüksek.', x: 8, y: 60 },
      { name: 'Avcılar', district: 'Avcılar', rent: 34000, pp: 2, traffic: 4, crime: 3, prestige: 2, competition: 4, flood: 1, renewal: 3, students: 0.35, note: 'Üniversite öğrencileri ve eski binalar. Deprem ve kentsel dönüşüm riski yüksek.', x: 19, y: 76 },
      { name: 'Beylikdüzü', district: 'Beylikdüzü', rent: 44000, pp: 3, traffic: 3, crime: 2, prestige: 3, competition: 3, flood: 1, renewal: 1, note: 'Yeni siteler, genç aileler ve AVM’ler. Düzenli, planlı bir semt.', x: 10, y: 83 },
      { name: 'Büyükçekmece', district: 'Büyükçekmece', rent: 38000, pp: 3, traffic: 2, crime: 1, prestige: 3, competition: 2, flood: 1, renewal: 0, tourism: 0.3, note: 'Sahil kasabası havası. Yazın hareketli, kışın sakin.', x: 3, y: 71 },
      { name: 'Başakşehir', district: 'Başakşehir', rent: 48000, pp: 3, traffic: 3, crime: 1, prestige: 3, competition: 3, flood: 0, renewal: 0, note: 'Planlı yeni yerleşim, aile ve siteler.', x: 13, y: 48 },
      { name: 'Ümraniye', district: 'Ümraniye', rent: 52000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 1, renewal: 1, note: 'Plazalar ile kalabalık çarşı bir arada.', x: 70, y: 56 },
      { name: 'Maltepe', district: 'Maltepe', rent: 54000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 1, renewal: 2, students: 0.2, note: 'Sahil parkı, üniversite ve aileler.', x: 72, y: 84 },
      { name: 'Kartal', district: 'Kartal', rent: 46000, pp: 3, traffic: 4, crime: 2, prestige: 2, competition: 4, flood: 1, renewal: 2, note: 'Köklü çarşı, metro ile canlanan merkez.', x: 82, y: 85 },
      { name: 'Pendik', district: 'Pendik', rent: 40000, pp: 2, traffic: 4, crime: 3, prestige: 2, competition: 3, flood: 1, renewal: 2, note: 'Kalabalık ve hızlı büyüyen, fiyat hassas.', x: 93, y: 84 },
      { name: 'Sultangazi', district: 'Sultangazi', rent: 24000, pp: 1, traffic: 3, crime: 3, prestige: 1, competition: 2, flood: 1, renewal: 2, note: 'Rakip az, kira düşük ama müşteri cebi dar.', x: 22, y: 38 },
    ]),
  },
  {
    id: 'ankara',
    name: 'Ankara',
    plate: '06',
    demand: 1.0,
    cost: 0.85,
    climate: 'ic',
    quake: 1,
    summer: -0.08,
    lineAffinity: { lokanta: 1.1, kahve: 1.05, balikci: 0.7 },
    alcohol: 1.0,
    desc: 'Memur şehri: maaş günleri canlı, yazın öğrenciler gidince sakin.',
    lat: 39.93,
    lon: 32.86,
    water: [{ points: [[36, 90], [44, 88], [47, 94], [40, 98], [34, 96]] }],
    neighborhoods: nbs('ankara', [
      { name: 'Kızılay', district: 'Çankaya', rent: 56000, pp: 3, traffic: 5, crime: 3, prestige: 3, competition: 5, flood: 1, renewal: 1, students: 0.35, note: 'Şehrin kalbi. Öğrenci ve memur kalabalığı.', x: 50, y: 56 },
      { name: 'Tunalı Hilmi', district: 'Çankaya', rent: 68000, pp: 4, traffic: 4, crime: 2, prestige: 4, competition: 4, flood: 0, renewal: 0, students: 0.2, note: 'Kafeler, butikler. Alım gücü yüksek gençler.', x: 55, y: 64 },
      { name: 'Çayyolu', district: 'Çankaya', rent: 52000, pp: 4, traffic: 2, crime: 1, prestige: 4, competition: 2, flood: 0, renewal: 0, note: 'Siteler bölgesi. Araçla gelen aile müşterisi.', x: 22, y: 76 },
      { name: 'Bahçelievler', district: 'Çankaya', rent: 44000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 0, renewal: 1, students: 0.25, note: '7. Cadde canlılığı, dengeli müşteri.', x: 40, y: 58 },
      { name: 'Keçiören', district: 'Keçiören', rent: 24000, pp: 2, traffic: 4, crime: 3, prestige: 2, competition: 4, flood: 1, renewal: 2, note: 'Kalabalık, esnaf kültürü güçlü.', x: 52, y: 24 },
      { name: 'Mamak', district: 'Mamak', rent: 18000, pp: 1, traffic: 3, crime: 4, prestige: 1, competition: 3, flood: 1, renewal: 3, note: 'Ucuz kira, dönüşüm alanları çok.', x: 78, y: 54 },
      { name: 'Ulus', district: 'Altındağ', rent: 28000, pp: 2, traffic: 4, crime: 4, prestige: 2, competition: 4, flood: 1, renewal: 2, tourism: 0.1, note: 'Tarihi çarşı, toptancılar. Hareketli ama riskli.', x: 52, y: 44 },
      { name: 'Eryaman', district: 'Etimesgut', rent: 28000, pp: 3, traffic: 3, crime: 2, prestige: 2, competition: 3, flood: 0, renewal: 0, note: 'Yeni yerleşim, genç aileler.', x: 12, y: 54 },
    ]),
  },
  {
    id: 'izmir',
    name: 'İzmir',
    plate: '35',
    demand: 1.05,
    cost: 0.9,
    climate: 'ege',
    quake: 3,
    summer: 0.1,
    lineAffinity: { kahve: 1.1, manav: 1.1, cicekci: 1.05, balikci: 1.2, emlak: 1.1 },
    alcohol: 1.3,
    desc: 'Kordon, boyoz, gevrek. Rahat müşteri ama kaliteye düşkün.',
    lat: 38.42,
    lon: 27.14,
    water: [{ points: [[0, 40], [20, 38], [35, 40], [48, 44], [52, 50], [46, 54], [36, 52], [24, 56], [10, 58], [0, 60]] }],
    neighborhoods: nbs('izmir', [
      { name: 'Alsancak', district: 'Konak', rent: 72000, pp: 4, traffic: 5, crime: 2, prestige: 4, competition: 5, flood: 2, renewal: 1, students: 0.2, note: 'Kordon boyu, gece hayatı, prestij.', x: 56, y: 46 },
      { name: 'Karşıyaka Çarşı', district: 'Karşıyaka', rent: 56000, pp: 3, traffic: 5, crime: 2, prestige: 3, competition: 5, flood: 2, renewal: 1, note: 'Kalabalık çarşı, sadık semt müşterisi.', x: 56, y: 26 },
      { name: 'Bornova Küçükpark', district: 'Bornova', rent: 48000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 1, renewal: 1, students: 0.5, note: 'Üniversite öğrencileri. Yazın sessiz.', x: 80, y: 38 },
      { name: 'Göztepe', district: 'Karabağlar', rent: 60000, pp: 4, traffic: 3, crime: 1, prestige: 4, competition: 3, flood: 1, renewal: 1, note: 'Sakin, varlıklı, deniz manzaralı.', x: 40, y: 64 },
      { name: 'Kemeraltı', district: 'Konak', rent: 40000, pp: 2, traffic: 5, crime: 3, prestige: 2, competition: 5, flood: 2, renewal: 2, tourism: 0.3, note: 'Tarihi çarşı, pazarlık kültürü, turist.', x: 52, y: 56 },
      { name: 'Buca', district: 'Buca', rent: 28000, pp: 2, traffic: 3, crime: 3, prestige: 2, competition: 3, flood: 1, renewal: 2, students: 0.3, note: 'Geniş, kalabalık, fiyat hassas.', x: 74, y: 68 },
      { name: 'Bayraklı', district: 'Bayraklı', rent: 36000, pp: 3, traffic: 3, crime: 2, prestige: 3, competition: 3, flood: 1, renewal: 2, note: 'Yeni plazalar ile eski mahalleler bir arada.', x: 68, y: 32 },
      { name: 'Çiğli', district: 'Çiğli', rent: 24000, pp: 2, traffic: 3, crime: 3, prestige: 1, competition: 2, flood: 2, renewal: 1, note: 'Sanayi işçileri, rakip az.', x: 40, y: 14 },
      { name: 'Urla', district: 'Urla', rent: 48000, pp: 4, traffic: 2, crime: 1, prestige: 4, competition: 2, flood: 0, renewal: 0, tourism: 0.5, note: 'Bağ evleri, yazlıkçılar. Yazın patlar.', x: 6, y: 72 },
    ]),
  },
  {
    id: 'bursa',
    name: 'Bursa',
    plate: '16',
    demand: 0.95,
    cost: 0.8,
    climate: 'marmara',
    quake: 2,
    summer: 0,
    lineAffinity: { doner: 1.2, firin: 1.05 },
    alcohol: 0.9,
    desc: 'Sanayi parası, köklü esnaf. İskender diyarı.',
    lat: 40.19,
    lon: 29.06,
    water: [{ points: [[0, 0], [100, 0], [100, 8], [70, 12], [50, 14], [30, 10], [0, 12]] }],
    neighborhoods: nbs('bursa', [
      { name: 'FSM Bulvarı', district: 'Nilüfer', rent: 44000, pp: 4, traffic: 4, crime: 1, prestige: 4, competition: 4, flood: 0, renewal: 0, students: 0.2, note: 'Modern Bursa. Kafe ve restoranlar.', x: 26, y: 56 },
      { name: 'Heykel & Çarşı', district: 'Osmangazi', rent: 36000, pp: 2, traffic: 5, crime: 3, prestige: 3, competition: 5, flood: 1, renewal: 2, tourism: 0.2, note: 'Tarihi çarşı, han ve bedestenler.', x: 50, y: 50 },
      { name: 'Yıldırım', district: 'Yıldırım', rent: 20000, pp: 2, traffic: 3, crime: 3, prestige: 1, competition: 3, flood: 1, renewal: 2, note: 'Kalabalık işçi semti.', x: 72, y: 52 },
      { name: 'Mudanya', district: 'Mudanya', rent: 32000, pp: 3, traffic: 2, crime: 1, prestige: 3, competition: 2, flood: 1, renewal: 0, tourism: 0.4, note: 'Sahil kasabası. Yazın canlanır.', x: 38, y: 18 },
      { name: 'Görükle', district: 'Nilüfer', rent: 24000, pp: 2, traffic: 3, crime: 2, prestige: 2, competition: 3, flood: 0, renewal: 0, students: 0.6, note: 'Üniversite kasabası. Dönem içi dolu, yazın boş.', x: 8, y: 70 },
    ]),
  },
  {
    id: 'antalya',
    name: 'Antalya',
    plate: '07',
    demand: 1.0,
    cost: 0.9,
    climate: 'akdeniz',
    quake: 1,
    summer: 0.35,
    lineAffinity: { manav: 1.1, kahve: 1.05, balikci: 1.1, waffle: 1.15, emlak: 1.25 },
    alcohol: 1.3,
    desc: 'Turizm şehri: yaz cennet, kış sessiz. İthal ürün turistlere gider.',
    lat: 36.89,
    lon: 30.71,
    water: [{ points: [[0, 82], [20, 80], [40, 84], [55, 80], [75, 84], [100, 82], [100, 100], [0, 100]] }],
    neighborhoods: nbs('antalya', [
      { name: 'Konyaaltı', district: 'Konyaaltı', rent: 52000, pp: 4, traffic: 3, crime: 1, prestige: 4, competition: 3, flood: 1, renewal: 0, tourism: 0.6, note: 'Sahil, oteller, yabancı yerleşik.', x: 20, y: 70 },
      { name: 'Lara', district: 'Muratpaşa', rent: 56000, pp: 4, traffic: 3, crime: 1, prestige: 4, competition: 3, flood: 1, renewal: 0, tourism: 0.6, note: 'Lüks oteller, varlıklı aileler.', x: 82, y: 70 },
      { name: 'Kaleiçi', district: 'Muratpaşa', rent: 48000, pp: 3, traffic: 5, crime: 2, prestige: 4, competition: 4, flood: 0, renewal: 1, tourism: 0.9, note: 'Tarihi merkez, turist akını. Kışın hayalet şehir.', x: 50, y: 72 },
      { name: 'Muratpaşa Merkez', district: 'Muratpaşa', rent: 36000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 2, renewal: 1, tourism: 0.2, note: 'Yerli halkın çarşısı.', x: 58, y: 54 },
      { name: 'Kepez', district: 'Kepez', rent: 20000, pp: 2, traffic: 3, crime: 3, prestige: 1, competition: 3, flood: 2, renewal: 2, note: 'Kalabalık, uygun kira, turizm çalışanları.', x: 44, y: 32 },
    ]),
  },
  {
    id: 'eskisehir',
    name: 'Eskişehir',
    plate: '26',
    demand: 0.9,
    cost: 0.75,
    climate: 'ic',
    quake: 1,
    summer: -0.2,
    lineAffinity: { kahve: 1.25, cigkofte: 1.25, doner: 1.15, waffle: 1.3, balikci: 0.6, kirtasiye: 1.25 },
    alcohol: 1.2,
    desc: 'Öğrenci şehri: dönem içi dolu, yaz tatilinde yarı yarıya boşalır.',
    lat: 39.78,
    lon: 30.52,
    water: [{ points: [[0, 46], [30, 44], [50, 48], [70, 44], [100, 46], [100, 49], [70, 47], [50, 51], [30, 47], [0, 49]] }],
    neighborhoods: nbs('eskisehir', [
      { name: 'İki Eylül Caddesi', district: 'Tepebaşı', rent: 28000, pp: 3, traffic: 5, crime: 2, prestige: 3, competition: 5, flood: 1, renewal: 1, students: 0.6, note: 'Öğrenci kalabalığı, kafe yoğunluğu.', x: 48, y: 38 },
      { name: 'Odunpazarı', district: 'Odunpazarı', rent: 24000, pp: 3, traffic: 4, crime: 1, prestige: 4, competition: 3, flood: 0, renewal: 0, tourism: 0.4, note: 'Tarihi evler, hafta sonu turisti.', x: 55, y: 64 },
      { name: 'Batıkent', district: 'Tepebaşı', rent: 18000, pp: 2, traffic: 3, crime: 2, prestige: 2, competition: 3, flood: 0, renewal: 1, note: 'Toplu konutlar, aile mahallesi.', x: 26, y: 26 },
      { name: 'Şirintepe', district: 'Tepebaşı', rent: 12000, pp: 1, traffic: 3, crime: 3, prestige: 1, competition: 2, flood: 1, renewal: 3, note: 'En ucuz kira, en dar cep.', x: 72, y: 26 },
      { name: 'Vişnelik', district: 'Odunpazarı', rent: 22000, pp: 4, traffic: 2, crime: 1, prestige: 3, competition: 2, flood: 0, renewal: 0, note: 'Sakin, alım gücü yüksek siteler.', x: 74, y: 72 },
    ]),
  },
  {
    id: 'gaziantep',
    name: 'Gaziantep',
    plate: '27',
    demand: 0.95,
    cost: 0.72,
    climate: 'guneydogu',
    quake: 2,
    summer: -0.05,
    lineAffinity: { doner: 1.25, lokanta: 1.3, kuruyemis: 1.4, kasap: 1.15, balikci: 0.5, baklava: 1.6, pide: 1.25, ayakkabi: 1.1 },
    alcohol: 0.5,
    desc: 'Gastronomi başkenti. Baklava, fıstık, kebap. Rekabet lezzetle olur.',
    lat: 37.07,
    lon: 37.38,
    water: [],
    neighborhoods: nbs('gaziantep', [
      { name: 'Bakırcılar Çarşısı', district: 'Şahinbey', rent: 24000, pp: 2, traffic: 5, crime: 2, prestige: 3, competition: 5, flood: 1, renewal: 1, tourism: 0.4, note: 'Tarihi çarşı, gastronomi turisti.', x: 55, y: 56 },
      { name: 'İbrahimli', district: 'Şehitkamil', rent: 32000, pp: 4, traffic: 3, crime: 1, prestige: 4, competition: 3, flood: 0, renewal: 0, note: 'Yeni ve varlıklı yerleşim.', x: 32, y: 28 },
      { name: 'Gazimuhtar Paşa', district: 'Şehitkamil', rent: 36000, pp: 3, traffic: 4, crime: 2, prestige: 3, competition: 4, flood: 0, renewal: 1, note: 'Şehrin ana bulvarı.', x: 46, y: 42 },
      { name: 'Karataş', district: 'Şahinbey', rent: 14000, pp: 1, traffic: 3, crime: 3, prestige: 1, competition: 2, flood: 1, renewal: 2, note: 'Ucuz, kalabalık, fiyat odaklı.', x: 74, y: 76 },
    ]),
  },
  {
    id: 'trabzon',
    name: 'Trabzon',
    plate: '61',
    demand: 0.9,
    cost: 0.75,
    climate: 'karadeniz',
    quake: 1,
    summer: 0.15,
    lineAffinity: { firin: 1.2, kasap: 1.1, manav: 1.05, balikci: 1.5, pide: 1.3 },
    alcohol: 0.8,
    desc: 'Yağmur eksik olmaz. Körfez turisti yazın gelir. Hamsi ve pide memleketi.',
    lat: 41.0,
    lon: 39.72,
    water: [{ points: [[0, 0], [100, 0], [100, 18], [80, 22], [60, 20], [40, 24], [20, 20], [0, 22]] }],
    neighborhoods: nbs('trabzon', [
      { name: 'Meydan', district: 'Ortahisar', rent: 32000, pp: 3, traffic: 5, crime: 2, prestige: 3, competition: 5, flood: 2, renewal: 1, tourism: 0.3, note: 'Şehrin merkezi, her şey burada.', x: 50, y: 40 },
      { name: 'Boztepe', district: 'Ortahisar', rent: 22000, pp: 3, traffic: 3, crime: 1, prestige: 3, competition: 2, flood: 1, renewal: 1, tourism: 0.3, note: 'Manzara, çay bahçeleri.', x: 56, y: 62 },
      { name: 'Akçaabat', district: 'Akçaabat', rent: 20000, pp: 2, traffic: 3, crime: 1, prestige: 2, competition: 3, flood: 2, renewal: 1, note: 'Köftesiyle ünlü sahil ilçesi.', x: 14, y: 32 },
      { name: 'Yomra', district: 'Yomra', rent: 14000, pp: 2, traffic: 2, crime: 1, prestige: 2, competition: 2, flood: 2, renewal: 0, note: 'Havalimanı yanı, sakin.', x: 84, y: 34 },
    ]),
  },
  {
    id: 'konya',
    name: 'Konya',
    plate: '42',
    demand: 0.95,
    cost: 0.72,
    climate: 'ic',
    quake: 1,
    summer: -0.05,
    lineAffinity: { lokanta: 1.2, firin: 1.2, kasap: 1.1, balikci: 0.55, pide: 1.35, ayakkabi: 1.15 },
    alcohol: 0.3,
    desc: 'Etli ekmek ve tutumlu müşteri. Alkol satışı zor, aile işi kültürü güçlü.',
    lat: 37.87,
    lon: 32.48,
    water: [],
    neighborhoods: nbs('konya', [
      { name: 'Zafer', district: 'Selçuklu', rent: 28000, pp: 3, traffic: 5, crime: 2, prestige: 3, competition: 5, flood: 0, renewal: 1, note: 'Çarşı merkezi.', x: 50, y: 50 },
      { name: 'Bosna Hersek', district: 'Selçuklu', rent: 24000, pp: 3, traffic: 3, crime: 1, prestige: 3, competition: 3, flood: 0, renewal: 0, students: 0.4, note: 'Üniversite civarı, yeni siteler.', x: 40, y: 26 },
      { name: 'Meram', district: 'Meram', rent: 22000, pp: 3, traffic: 3, crime: 1, prestige: 3, competition: 3, flood: 0, renewal: 1, note: 'Bağlık bahçelik, aile müşterisi.', x: 28, y: 68 },
      { name: 'Karatay', district: 'Karatay', rent: 14000, pp: 2, traffic: 3, crime: 2, prestige: 2, competition: 3, flood: 1, renewal: 2, note: 'Tarihi ve kalabalık, fiyat odaklı.', x: 72, y: 52 },
    ]),
  },
  {
    id: 'diyarbakir',
    name: 'Diyarbakır',
    plate: '21',
    demand: 0.9,
    cost: 0.68,
    climate: 'guneydogu',
    quake: 2,
    summer: -0.05,
    lineAffinity: { firin: 1.2, kasap: 1.2, lokanta: 1.15, balikci: 0.5 },
    alcohol: 0.4,
    desc: 'Kahvaltı kültürü ve kalabalık aileler. Maliyetler düşük, Sur’da turist var.',
    lat: 37.91,
    lon: 40.24,
    water: [{ points: [[88, 0], [92, 0], [90, 30], [94, 60], [91, 100], [87, 100], [90, 60], [86, 30]] }],
    neighborhoods: nbs('diyarbakir', [
      { name: 'Ofis', district: 'Yenişehir', rent: 24000, pp: 3, traffic: 5, crime: 2, prestige: 3, competition: 5, flood: 0, renewal: 1, students: 0.2, note: 'Şehrin modern merkezi.', x: 42, y: 40 },
      { name: 'Kayapınar', district: 'Kayapınar', rent: 22000, pp: 3, traffic: 3, crime: 2, prestige: 3, competition: 3, flood: 0, renewal: 0, note: 'Yeni yerleşim, geniş caddeler.', x: 18, y: 50 },
      { name: 'Sur', district: 'Sur', rent: 12000, pp: 1, traffic: 4, crime: 3, prestige: 2, competition: 3, flood: 1, renewal: 3, tourism: 0.3, note: 'Tarihi surlar, turist ama dar cepler.', x: 64, y: 58 },
      { name: 'Bağlar', district: 'Bağlar', rent: 11000, pp: 1, traffic: 4, crime: 3, prestige: 1, competition: 3, flood: 1, renewal: 2, note: 'Çok kalabalık, çok ucuz.', x: 34, y: 68 },
    ]),
  },
];

export const CITY_MAP: Record<string, City> = Object.fromEntries(CITIES.map((c) => [c.id, c]));
export const NB_MAP: Record<string, Neighborhood & { cityId: string }> = Object.fromEntries(
  CITIES.flatMap((c) => c.neighborhoods.map((n) => [n.id, { ...n, cityId: c.id }])),
);
export const getCity = (id: string) => CITY_MAP[id];
export const getNb = (id: string) => NB_MAP[id];

// Türkiye haritası (pixel harita için kaba sınır çokgeni) [boylam, enlem]
export const TURKEY_OUTLINE: [number, number][] = [
  [26.0, 41.7], [26.6, 41.95], [27.5, 42.05], [28.0, 41.95], [29.1, 41.25], [30.0, 41.15], [31.4, 41.3],
  [32.5, 41.8], [33.5, 42.0], [35.0, 42.05], [35.2, 41.7], [36.0, 41.6], [36.6, 41.35], [37.5, 41.1],
  [38.5, 40.95], [39.7, 41.05], [40.6, 41.0], [41.5, 41.5], [42.5, 41.4], [43.5, 41.1], [43.7, 40.5],
  [44.8, 39.7], [44.3, 39.4], [44.4, 38.4], [44.8, 37.2], [44.3, 37.0], [42.3, 37.1], [41.0, 37.1],
  [40.0, 36.8], [38.2, 36.9], [37.0, 36.65], [36.6, 36.2], [36.0, 35.8], [35.8, 36.4], [36.1, 36.9],
  [35.5, 36.6], [34.6, 36.8], [33.6, 36.15], [32.5, 36.1], [31.0, 36.8], [30.6, 36.85], [30.4, 36.2],
  [29.7, 36.15], [28.9, 36.7], [28.0, 36.6], [27.4, 37.0], [27.2, 37.6], [26.4, 38.2], [26.8, 38.7],
  [26.7, 39.3], [26.1, 39.5], [26.3, 40.05], [27.5, 40.35], [29.0, 40.4], [29.9, 40.75], [29.0, 40.98],
  [28.0, 40.97], [27.0, 40.6], [26.6, 40.3], [26.2, 40.6], [26.0, 40.75], [26.6, 41.3],
];
