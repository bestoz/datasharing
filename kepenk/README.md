# Kepenk: Esnaftan Holdinge 🏪

Türkiye'de geçen, karar odaklı bir **esnaflık ve işletmecilik simülasyonu** (web oyunu).
Bir şehir ve semt seç, küçük bir dükkanla başla: bakkal & tekel → mini market → süpermarket → market zinciri → holding → dünya markası. Ya da batırıp başladığın yere dön.

## Çalıştırma

```bash
cd kepenk
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörüne statik site (her yerde barındırılabilir)
```

## Öne çıkanlar

- **24 iş kolu:** Bakkal & Tekel, Manav, Çiğ Köfteci, Kıraathane → Kafe, Berber & Kuaför, Fırın & Simitçi, Dönerci, Kasap, Kuruyemişçi, Telefoncu, Çiçekçi, Esnaf Lokantası, Wafflecı, Balıkçı, Kırtasiye, Baklavacı, Pideci, Oto Yıkama, Butik, Pet Shop, Nalbur, Kuru Temizleme, Ayakkabı Tamircisi, Emlakçı. Her birinin 3 büyüme seviyesi, reyonları, sezonları ve riskleri var.
- **Çalışma saatleri:** Her işin olağan saati var (fırın sabah 5'te açılır, tekel gece yarısına kadar açıktır). Birkaç hafta sonra saatleri kendin belirlersin. Uzun saat fazla mesai ve yeterli personel ister.
- **Gece-gündüz:** Sahnede saat döner, kepenk açılış saatinde kalkar, kapanışta iner. Her şehrin kendi silüeti var.
- **10 şehir, ~60 gerçek semt:** kira, alım gücü, yaya yoğunluğu, hırsızlık, rakip sayısı, su baskını ve kentsel dönüşüm riski, müşteri profili (öğrenci, emekli, işçi, beyaz yaka, aile, turist).
- **Pixel art:** canvas ile prosedürel çizilen dükkan görünümü (tabela, tente, vitrin, personel, müşteriler, hava durumu, kırık cam, su baskını, kepenk) ve şehir & Türkiye haritası.
- **Ekonomi:** enflasyon, kur, faiz, kriz dönemleri, asgari ücret zamları, arka planda seçim dönemi etkisi, salgın, deprem, hava durumu.
- **Takvim:** Ramazan, Ramazan ve Kurban bayramları (her yıl kayar), kandiller, aşure, Sevgililer, Anneler, Babalar ve Öğretmenler Günü, yılbaşı, karne, okul açılışı, hamsi sezonu, av yasağı, Efsane Cuma.
- **~130 olay:** hırsız (ihbar / salıver / döv → bıçaklanma, camların kırılması), SKT ve hijyen denetimi, SGK, vergi, zabıta, itfaiye, ölçü-ayar, kentsel dönüşüm, ev sahibi, tefeci, haciz, amcanın dolandırıcılığı, ortak kavgası, toptancı değişikliği, araç deponun önüne park edince gelmeyen mal ve tezgah başı müşteri etkileşimleri…
- **Yönetim:** fiyat, tedarikçi ve pazarlık, personel (rol, yetenek, maaş teklifi, sigortalı/sigortasız), dekor, tabela, ekipman, eklentiler, kampanyalar, sosyal medya (çocuğun / ajans), Google tarzı yorumlar, paket servis platformları, toptan dağıtım (B2B), evrak & uyum.
- **Büyüme:** kredi (faizli taksit), KMH, ortaklar (aile / mahalle / yatırımcı / fon), şirketleşme, marka, kendi ürünün & fabrika, ithalat, franchise, yurt dışı şubeler.
- **Birden fazla son:** Erken Kepenk, İflas, Tefeci Kıskacı, Parmaklıklar Ardında, Firari, Önce Sağlık, Mahallenin Efsanesi, Büyük Satış, Gong Çaldı (halka arz), Dünya Markası, Rafların Sultanı, Türkiye'nin Dört Bir Yanı, Emeklilik, Yirmi Yıl Sonra, Başladığın Yere Döndün.
- **Kontroller:** durdur / 1x / 2x / 4x (Boşluk, 1, 2, 3), otomatik kayıt, 3 kayıt yuvası, dosyaya aktar / yükle.

## Kod yapısı

```
src/game/data      şehirler, iş kolları, tedarikçiler, dekor, isimler
src/game/engine    simülasyon (talep, ekonomi, günlük/aylık tur, olaylar, finans, şirket, sonlar)
src/ui             React arayüzü, pixel art (src/ui/pixel), ekranlar ve modallar
scripts/           denge (balance), hata ayıklama ve uzun süreli stres testleri (npx tsx scripts/…)
```

Not: Semt değerleri ve olaylar oyun dengesi için genellenmiş kurgudur. Marka ve platform adları (Tıkla Gelsin, SepetGo, Fotogram, TıkTık…) hayalidir.
