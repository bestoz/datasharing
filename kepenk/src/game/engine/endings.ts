import { getCity, getNb } from '../data/cities';
import { getLine } from '../data/lines';
import type { EndingResult, GameState } from '../types';
import { netWorth, overdraftLimit, realValue } from './finance';
import { ek, fmtSpan, fmtTL, P } from './util';
import { askidaName } from './lineText';
import { abroadCountries, ABROAD_MAP } from './abroad';

interface EndingDef {
  title: string;
  subtitle: string;
  good: boolean;
  icon: string;
  story: (s: GameState) => string[];
}

const firstLine = (s: GameState) => {
  const f = s.flags.first as { name: string; nb: string; city: string; line: string } | undefined;
  const leg = s.flags.legacy as { gen: number; parent: string } | undefined;
  if (leg && f) return `${s.owner.name}, ${ek(leg.parent.split(' ')[0], 'den')} devraldığı “${f.name}” ile ${ek(f.city, 'in')} ${f.nb} semtinde ailenin ${leg.gen}. kuşağı olarak tezgaha geçmişti.`;
  if (!f) return `${s.owner.name} bir zamanlar küçük bir dükkanla yola çıkmıştı.`;
  return `${s.owner.name}, ${ek(f.city, 'in')} ${f.nb} semtinde “${f.name}” adlı küçük bir ${getLine(f.line).tiers[0].name.toLowerCase()} ile yola çıkmıştı.`;
};

const yearsText = (s: GameState) => fmtSpan(s.day);

function careerLines(s: GameState): string[] {
  const out: string[] = [];
  const cities = new Set([...s.shops.map((x) => x.cityId)]);
  out.push(`${yearsText(s)} boyunca toplam ${s.stats.shopsOpened} dükkan açtın, ${s.stats.shopsClosed} tanesini kapattın. En büyük olduğun anda ${s.peakShops} dükkanın vardı.`);
  if (s.company.brand.registered) out.push(`“${s.company.brand.name}” markası Türkiye'de %${Math.round(s.company.brand.national)} bilinirliğe ulaştı.`);
  if (cities.size > 1) out.push(`${cities.size} farklı şehirde kepenk açtın: ${[...cities].map((c) => getCity(c).name).join(', ')}.`);
  if (s.company.privateLabels.length) out.push(`Kendi markalı ${s.company.privateLabels.length} ürünün raflarda yer aldı.`);
  if (s.company.franchises.length) out.push(`${s.company.franchises.length} franchise şuben vardı.`);
  if (s.flags.comeback) out.push('Bir ara iflasın kıyısına geldin ama toparlanmayı bildin. Bu hikâyenin en gururlu kısmı belki de buydu.');
  if (s.stats.thievesCaught >= 3) out.push(`${s.stats.thievesCaught} hırsız yakaladın. Mahallede adın “şerif”e çıktı.`);
  if (s.owner.criminalRecord >= 1) out.push('Sicilinde birkaç leke kaldı. Her şey dürüstçe olmadı.');
  if (s.partners.length) out.push(`Ortakların: ${s.partners.map((p) => p.name).join(', ')}.`);
  if (s.owner.hospitalizations) out.push('Sağlığın bu yolda bedel ödedi.');
  return out;
}

const grade = (s: GameState) => {
  const real = realValue(s, netWorth(s));
  if (real >= 500e6) return 'efsane';
  if (real >= 100e6) return 'zengin';
  if (real >= 20e6) return 'basarili';
  if (real >= 3e6) return 'orta';
  return 'mutevazi';
};

// mahalle sonu: oyuncunun gerçekten yaptıklarını say (çiçekçiye "askıda ekmek bıraktın" deme)
function mahalleLine(s: GameState) {
  const askida = s.shops.find((x) => x.askidaEkmek && askidaName(x.lineId));
  const did = ['Mahalleni tanıdın', ...(s.shops.some((x) => x.veresiye) ? ['veresiye yazdın'] : []), ...(askida ? [`${askidaName(askida.lineId)!.toLocaleLowerCase('tr')} bıraktın`] : []), 'komşunun derdine koştun'];
  return `Büyük zincirlerin peşinden koşmadın. ${did.join(', ')}.`;
}

export const ENDINGS: Record<string, EndingDef> = {
  iflas_erken: {
    title: 'Erken Kepenk',
    subtitle: 'İlk yılı göremeden',
    good: false,
    icon: '🥀',
    story: (s) => [
      firstLine(s),
      s.flags.legacy
        ? 'Ama ticaret acımasızdı. Kira, maaşlar, tedarikçi borçları… Devraldığın ilk yıl dolmadan hesaplar tutmaz oldu; ailenin yıllardır açık tuttuğu kepenk senin elinde indi.'
        : 'Ama ticaret acımasızdı. Kira, maaşlar, tedarikçi borçları… Daha ilk yılın dolmadan hesaplar tutmaz oldu.',
      'Kepengi son kez indirirken komşu esnaf omzuna dokundu: “Herkes bir kere batar evlat. Asıl mesele yeniden açmak.”',
      'Belki bir gün, daha akıllıca, yeniden…',
    ],
  },
  iflas: {
    title: 'Kepenk İndi',
    subtitle: 'İflas',
    good: false,
    icon: '📉',
    story: (s) => [firstLine(s), ...careerLines(s), 'Ama borçlar büyüdü, nakit tükendi. İcra memurları dükkanları mühürlerken yıllarının emeği bir tutanağa sığdı.', 'Konkordato, haciz, uykusuz geceler… Yine de öğrendiklerin kimsenin elinden alınamaz.'],
  },
  tefeci: {
    title: 'Tefeci Kıskacı',
    subtitle: 'Kara para çarkında',
    good: false,
    icon: '🕴️',
    story: (s) => [firstLine(s), 'Bankalar kapıyı kapatınca mahallenin “tanıdığına” gittin. Aylık %12 faiz önce kurtarıcı gibi geldi.', 'Sonra tehditler, kırık camlar, gece telefonları… Dükkanlarını tefeciye devrederek kurtulabildin. Geriye sadece canın kaldı.', 'Ders: Hiçbir ticaret, tefecinin faizini kaldırmaz.'],
  },
  hapis: {
    title: 'Parmaklıklar Ardında',
    subtitle: 'Kayıt dışının bedeli',
    good: false,
    icon: '⛓️',
    story: (s) => [firstLine(s), ...careerLines(s), 'Fişsiz satışlar, rüşvetler, kaçak mallar… Her seferinde “bir şey olmaz” dedin. Ta ki savcılık dosyası kalınlaşana kadar.', 'Mahkeme hapis cezası verdi. Dükkanlar kayyuma, şirket tasfiyeye gitti. Ziyaret günlerinde eski komşun bazen simit getiriyor.'],
  },
  firari: {
    title: 'Firari Esnaf',
    subtitle: 'Gece yarısı uçağı',
    good: false,
    icon: '✈️',
    story: (s) => [firstLine(s), ...careerLines(s), 'Dava kapıya dayanınca bir valiz, bir pasaport ve gece yarısı uçağı… Şimdi uzak bir şehirde, başkasının dükkanında tezgahtarlık yapıyorsun.', 'Hakkında yakalama kararı var. Memleketin kokusunu her gün özlüyorsun.'],
  },
  saglik: {
    title: 'Önce Sağlık',
    subtitle: 'Bedenin “dur” dedi',
    good: false,
    icon: '🩺',
    story: (s) => [firstLine(s), ...careerLines(s), 'Her sabah ilk kepengi açan, her gece son kepengi kapatan sendin. Bedenin bunu ikinci kez hatırlattığında dinledin.', `İşleri devrettin. Elinde ${fmtTL(netWorth(s))} değerinde bir birikim ve yeni bir hayat var. Artık sabahları kuş sesiyle uyanıyorsun.`],
  },
  mahalle: {
    title: 'Mahallenin Efsanesi',
    subtitle: 'Ahilik ruhu yaşıyor',
    good: true,
    icon: '🏅',
    story: (s) => [
      firstLine(s),
      mahalleLine(s),
      ...careerLines(s),
      'Kepengi çocuklarına devrettiğin gün bütün çarşı kapının önündeydi. Duvarda senin fotoğrafın asılı: “Kurucu — Mahallenin Emektarı”.',
    ],
  },
  exit: {
    title: 'Büyük Satış',
    subtitle: 'Bir ömrün karşılığı',
    good: true,
    icon: '💼',
    story: (s) => [firstLine(s), ...careerLines(s), `Ve bir gün dev bir grup kapını çaldı. İmzayı atarken elin titredi: payına düşen ${fmtTL((s.flags.exitAmount as number) ?? netWorth(s))}.`, 'Şimdi Bodrum’da denize bakan bir evde, sabahları ilk dükkanının fotoğrafına bakıp gülümsüyorsun.'],
  },
  halka_arz: {
    title: 'Gong Çaldı',
    subtitle: 'Borsa İstanbul’da işlem görüyorsun',
    good: true,
    icon: '🔔',
    story: (s) => [firstLine(s), ...careerLines(s), 'Borsa İstanbul’daki törende gongu çaldığında aklına ilk günkü bomboş dükkan geldi.', `${s.company.name} artık halka açık bir şirket. Piyasa değeri ${fmtTL(netWorth(s) * 2.5)}. Bakkal çırağıyken hayalini bile kuramazdın.`],
  },
  yurtdisi: {
    title: 'Sınırları Aştın',
    subtitle: 'Türk markası dünyada',
    good: true,
    icon: '🌍',
    story: (s) => [firstLine(s), ...careerLines(s), `${s.company.abroad.map((a) => ABROAD_MAP[a.cityKey].name).join(', ')}… “${s.company.brand.name}” tabelası artık dünyanın dört bir yanında yanıyor. Gurbetçiler önünde fotoğraf çektiriyor.`, 'Mahallenden dünyaya uzanan bir hikâye bu. Gazeteler seni “esnaflıktan küresel markaya” başlığıyla yazıyor.'],
  },
  marka: {
    title: 'Rafların Sultanı',
    subtitle: 'Ürünlerin her markette',
    good: true,
    icon: '🏭',
    story: (s) => [firstLine(s), ...careerLines(s), 'Fabrikandan çıkan ürünler artık rakip zincirlerin raflarında bile. Kendi markanı üretmek, satmaktan büyük bir zaferdi.', 'Fabrikanın kapısında ilk dükkanının tabelası asılı duruyor.'],
  },
  turkiye: {
    title: 'Türkiye’nin Dört Bir Yanı',
    subtitle: 'Edirne’den Diyarbakır’a',
    good: true,
    icon: '🗺️',
    story: (s) => [firstLine(s), ...careerLines(s), 'Haritaya baktığında artık her bölgede bir iğne var. Şirketinin adı, girdiğin her şehirde bir esnafa ilham oluyor.'],
  },
  emekli: {
    title: 'Kepengi Devrettin',
    subtitle: 'Kendi isteğinle emeklilik',
    good: true,
    icon: '🌅',
    story: (s) => {
      const g = grade(s);
      const tail = {
        efsane: 'Bir imparatorluk kurdun ve zirvede bırakmayı bildin.',
        zengin: 'Rahat bir emeklilik ve çocuklarına güçlü bir şirket bıraktın.',
        basarili: 'Alnının akıyla, hatırı sayılır bir birikimle köşene çekildin.',
        orta: 'Büyük servet yapmadın ama kimseye muhtaç olmadan emekli oldun.',
        mutevazi: 'Mütevazı bir son… ama esnaflık onuru her şeyden değerli.',
      }[g];
      return [firstLine(s), ...careerLines(s), `Net servetin: ${fmtTL(netWorth(s))}.`, tail];
    },
  },
  zaman: {
    title: 'Yirmi Yıl Sonra',
    subtitle: 'Bir ömür, bir tezgah',
    good: true,
    icon: '⏳',
    story: (s) => {
      const g = grade(s);
      const tail = {
        efsane: 'Yirmi yılda bir efsane yazdın. Ekonomi kitaplarında vaka olarak okutuluyorsun.',
        zengin: 'Yirmi yılın sonunda güçlü bir şirketin, saygın bir adın var.',
        basarili: 'İnişli çıkışlı yirmi yıl… ama sonunda kazanan sensin.',
        orta: 'Yirmi yıl boyunca ayakta kaldın. Bu ülkede bu bile başarı.',
        mutevazi: 'Yirmi yıl geçti. Hâlâ aynı mahallede, aynı kepengi açıyorsun. Belki de mutluluk buydu.',
      }[g];
      return [firstLine(s), ...careerLines(s), `Net servetin: ${fmtTL(netWorth(s))}.`, tail];
    },
  },
  kumar: {
    title: 'Hepsi Tek Sepette',
    subtitle: 'Bir yatırıma her şeyini gömdün',
    good: false,
    icon: '🕳️',
    story: (s) => [
      firstLine(s),
      ...careerLines(s),
      `Sonra o teklif geldi. Bütün birikimini, üstüne bankadan çektiğin krediyi tek bir yatırıma yatırdın: ${fmtTL((s.flags.megaLost as number) ?? 0)}.`,
      'Para geri gelmedi. Krediler, icra takipleri ve ardından tek tek kapanan kepenkler… Esnaflığın ilk kuralını unutmuştun: Kazancını işine yatır, şansına değil.',
    ],
  },
  sifir: {
    title: 'Başladığın Yere Döndün',
    subtitle: 'Elde avuçta bir şey kalmadı',
    good: false,
    icon: '🔄',
    story: (s) => [firstLine(s), ...careerLines(s), 'Dükkanlar birer birer kapandı. Elinde yeni bir dükkan açacak kadar bile para kalmadı.', 'Şimdi bir başkasının dükkanında çalışıyorsun. Ama tezgahın arkasından müşteriye “hoş geldin” derken o eski kıvılcım hâlâ gözlerinde.'],
  },
};

export function finishGame(s: GameState, id: string) {
  if (s.ending) return;
  let key = id;
  if (id === 'iflas' && s.day < 365) key = 'iflas_erken';
  const def = ENDINGS[key] ?? ENDINGS.zaman;
  const nw = netWorth(s);
  const real = realValue(s, nw);
  const score = Math.round(Math.max(0, real) / 100000 + s.peakShops * 15 + (def.good ? 200 : 0) + Math.min(100, s.day / 36.5) - s.owner.criminalRecord * 50);
  const res: EndingResult = {
    id: key,
    title: `${def.icon} ${def.title}`,
    subtitle: def.subtitle,
    story: def.story(s),
    good: def.good,
    day: s.day,
    netWorth: nw,
    realNetWorth: real,
    shops: s.shops.length,
    score,
  };
  s.ending = res;
  s.pendingEvents = [];
}

export function cheapestOpening(s: GameState) {
  return P(s, 350000);
}

export function checkEndings(s: GameState) {
  if (s.ending) return;
  const limit = overdraftLimit(s);
  if (s.cash < -limit * 2.2 || s.overdraftStrikes >= 3) return finishGame(s, 'iflas');
  if (s.loans.some((l) => l.kind === 'tefeci' && l.missed >= 3)) return finishGame(s, 'tefeci');
  if (s.owner.criminalRecord >= 5) return finishGame(s, 'hapis');
  // dükkansız ve parasız: ama büyük bir yatırımın sonucu bekleniyorsa onu görmeden bitirme
  const awaiting = s.scheduled.some((x) => x.defId === 'mega_sonuc');
  if (!s.shops.length && s.cash < cheapestOpening(s) && !s.pendingEvents.some((e) => !e.soft) && !awaiting) return finishGame(s, s.cash < 0 ? 'iflas' : 'sifir');
  if (s.day >= 365 * 20) return finishGame(s, 'zaman');
}

// Oyuncunun seçebileceği büyük finaller
export function finaleOptions(s: GameState) {
  const real = realValue(s, netWorth(s));
  const cities = new Set(s.shops.map((x) => x.cityId)).size;
  const corp = s.company.legalForm === 'anonim' || s.company.legalForm === 'holding';
  const b2bReal = ((s.flags.lastB2B as number) ?? 0) / s.econ.priceIndex;
  return [
    { id: 'halka_arz', label: '🔔 Halka arz ol', can: s.company.legalForm === 'holding' && s.shops.length >= 15 && real >= 250e6, req: 'Holding + 15 dükkan + 250 Mn₺ reel net değer' },
    { id: 'yurtdisi', label: '🌍 Dünya markası ol', can: abroadCountries(s) >= 3 && s.company.abroad.filter((a) => a.lastProfitUsd > 0).length >= 2, req: '3 farklı ülkede şube (en az 2’si kârda)' },
    { id: 'marka', label: '🏭 Ürünlerinle rafları fethet', can: s.company.production >= 3 && b2bReal >= 1.5e6, req: 'Fabrika + aylık 1,5 Mn₺ (reel) dış satış' },
    { id: 'turkiye', label: '🗺️ Türkiye’ye yayıldın', can: corp && cities >= 8 && s.shops.length >= 15, req: 'A.Ş. + 8 şehir + 15 dükkan' },
    { id: 'emekli', label: '🌅 Emekli ol, kepengi devret', can: s.day >= 365 * 3, req: 'En az 3 yıl esnaflık' },
  ];
}

export const describeNb = (id: string) => {
  const nb = getNb(id);
  return `${nb.name} (${getCity(nb.cityId).name})`;
};
