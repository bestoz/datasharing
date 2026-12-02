export const MALE_NAMES = ['Ahmet', 'Mehmet', 'Mustafa', 'Ali', 'Hüseyin', 'Hasan', 'İbrahim', 'Murat', 'Emre', 'Burak', 'Can', 'Oğuz', 'Serkan', 'Kemal', 'Yusuf', 'Ömer', 'Furkan', 'Enes', 'Berk', 'Kaan', 'Tuncay', 'Cengiz', 'Erdem', 'Halil', 'Recep', 'Selim', 'Tarık', 'Volkan', 'Yasin', 'Zeki', 'Barış', 'Sinan', 'Gökhan', 'Hakan', 'Onur'];
export const FEMALE_NAMES = ['Ayşe', 'Fatma', 'Emine', 'Zeynep', 'Elif', 'Merve', 'Esra', 'Büşra', 'Derya', 'Gülşen', 'Hatice', 'Selin', 'Ebru', 'Sibel', 'Özge', 'Nur', 'Seda', 'Pınar', 'Tuğba', 'Yasemin', 'Aslı', 'Melek', 'Gamze', 'Ceren', 'Dilek', 'Hande', 'İrem', 'Kübra', 'Leyla', 'Sevgi'];
export const SURNAMES = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Erdoğan', 'Korkmaz', 'Güneş', 'Aktaş', 'Bulut', 'Tekin', 'Ateş', 'Uçar', 'Karaca'];

export const STAFF_TRAITS = ['Güler yüzlü', 'Çalışkan', 'Biraz tembel', 'Dakik', 'Geveze', 'Titiz', 'Sinirli', 'Hızlı', 'Yavaş ama özenli', 'Müşteriyle arası iyi', 'Telefona gömülü', 'Hırslı', 'Sessiz', 'Esprili'];

export const NEIGHBOR_TRADES: { trade: string; title: string }[] = [
  { trade: 'Berber', title: 'Usta' },
  { trade: 'Eczane', title: 'Eczacı' },
  { trade: 'Terzi', title: 'Usta' },
  { trade: 'Emlakçı', title: 'Emlakçı' },
  { trade: 'Kırtasiye', title: '' },
  { trade: 'Ayakkabı Tamircisi', title: 'Usta' },
  { trade: 'Çay Ocağı', title: '' },
  { trade: 'Nalbur', title: '' },
  { trade: 'Kuyumcu', title: '' },
  { trade: 'Lostra Salonu', title: '' },
  { trade: 'Tuhafiye', title: '' },
  { trade: 'Fotoğrafçı', title: '' },
  { trade: 'Saatçi', title: 'Usta' },
  { trade: 'Anahtarcı', title: 'Usta' },
  { trade: 'Pastane', title: '' },
  { trade: 'Oto Yedek Parça', title: '' },
];

export const COMPETITOR_NAMES: Record<string, string[]> = {
  bakkal: ['Yıldız Market', 'Güven Market', 'Bereket Gıda', 'Öz Kardeşler Market', 'Doğan Bakkal', 'Can Market', 'Huzur Market', 'Pınar Tekel', 'Çınar Market'],
  manav: ['Taze Manav', 'Bahçe Meyve Sebze', 'Yeşil Manav', 'Bereket Manav', 'Köy Manavı', 'Doğa Manav'],
  cigkofte: ['Urfa Sofrası Çiğ Köfte', 'Acılı Ahmet Usta', 'Kardeşler Çiğ Köfte', 'Lezzet Çiğ Köfte', 'İsotçu Mehmet'],
  kahve: ['Dostlar Kıraathanesi', 'Çınaraltı Kahvesi', 'Köşe Kafe', 'Mola Kafe', 'Demlik Çay Evi', 'Kahve Durağı'],
  kuafor: ['Makas Kuaför', 'Usta Berber', 'Stil Kuaför', 'Şık Kuaför', 'Ayna Güzellik', 'Tarz Berber'],
  firin: ['Has Fırın', 'Taş Fırın', 'Çıtır Simit', 'Bereket Fırını', 'Sabah Fırını', 'Altın Başak'],
  doner: ['Usta Dönerci', 'Bursa Döner', 'Ateş Döner', 'Kral Döner', 'Lezzet Durağı', 'Meşhur Dönerci'],
  kasap: ['Has Kasap', 'Güven Et', 'Kardeşler Kasap', 'Usta Kasap', 'Köy Kasabı'],
  kuruyemis: ['Fıstık Kuruyemiş', 'Kavurma Evi', 'Çerez Dünyası', 'Antep Kuruyemiş', 'Lezzet Kuruyemiş'],
  telefon: ['Mobil Dünya', 'Tekno Telefon', 'Ekran Tamir', 'GSM Merkezi', 'Hat Noktası'],
  cicekci: ['Gül Çiçekçilik', 'Lale Çiçek', 'Papatya Çiçek Evi', 'Orkide Çiçekçilik'],
  waffle: ['Waffle Durağı', 'Çikolata Evi', 'Tatlı Köşe', 'Waffle Sokağı'],
  balikci: ['Reis Balıkçılık', 'Deniz Balık', 'Karadeniz Balıkçısı', 'Mavi Balık'],
  lokanta: ['Ev Yemekleri Ana Mutfak', 'Usta Lokantası', 'Tencere Lokanta', 'Sofra Lokantası', 'Kardeşler Lokantası'],
};

export const CHAIN_NAMES: Record<string, string[]> = {
  bakkal: ['Tasarruf Market (zincir)', 'Ucuzluk Market A.Ş.', 'HızlıMarket (zincir)'],
  manav: ['Taze Bahçe Zinciri'],
  cigkofte: ['Çiğköftem Diyarı (zincir)', 'İsot Express (zincir)'],
  kahve: ['Global Kahve Co. (zincir)', 'Fincan & Co. (zincir)'],
  kuafor: ['Kuaför Express (zincir)'],
  firin: ['Ekmek Dünyası (zincir)'],
  doner: ['Dönerland (zincir)', 'Tavuk Express (zincir)'],
  kasap: ['Et Dünyası (zincir)'],
  kuruyemis: ['Çerezland (zincir)'],
  telefon: ['TeknoPark Mağazaları (zincir)'],
  cicekci: ['Çiçek Sepeti Butik (zincir)'],
  lokanta: ['Sofra Express (zincir)'],
  waffle: ['WaffleLand (zincir)'],
  balikci: ['Balık Dünyası (zincir)'],
};

export const NAME_IDEAS: Record<string, string[]> = {
  bakkal: ['Köşe Market', 'Bereket Bakkal', 'Günaydın Market', 'Kardeşler Gıda', 'Huzur Tekel', 'Mahalle Market 7/24'],
  manav: ['Bahçeden Manav', 'Taze Taze Manav', 'Bostan Manav', 'Köyden Gelsin'],
  cigkofte: ['Acılı Usta Çiğ Köfte', 'İsot Kardeşler', 'Mahalle Çiğ Köftecisi', 'Urfa Usulü'],
  kahve: ['Çınar Kıraathanesi', 'Dostlar Kahvesi', 'Mahalle Kahvesi', 'Demli Çay Evi'],
  kuafor: ['Makas Sanat', 'Usta Eller Kuaför', 'Tarz Berber', 'Ayna Kuaför'],
  firin: ['Taş Fırın', 'Sıcak Simit', 'Mahalle Fırını', 'Altın Başak'],
  doner: ['Usta Dönerci', 'Çark Döner', 'Mahalle Dönercisi', 'Ateş Döner'],
  kasap: ['Usta Kasap', 'Has Et', 'Mahalle Kasabı', 'Bereket Et'],
  kuruyemis: ['Kavurma Evi', 'Fıstık Usta', 'Çerezci Baba', 'Mahalle Kuruyemiş'],
  telefon: ['Tekno Usta', 'Mobil Nokta', 'Ekran Doktoru', 'Hat Durağı'],
  cicekci: ['Gül Bahçesi', 'Papatya Çiçekçilik', 'Lale Devri', 'Çiçek Sepeti'],
  waffle: ['Waffle Keyfi', 'Çikolata Durağı', 'Tatlı Sokak', 'Waffle Kardeşler'],
  balikci: ['Reis’in Yeri', 'Hamsi Durağı', 'Mavi Tekne', 'Taze Balık'],
  lokanta: ['Ana Eli Lokanta', 'Tencere Yemekleri', 'Esnaf Sofrası', 'Usta Lokantası'],
};
