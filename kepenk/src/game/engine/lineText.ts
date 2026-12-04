// Olay metinlerinde iş koluna uygun sözcükler: oto yıkamada "alışveriş", berberde "poşet" geçmesin
import { isServiceLine } from '../data/lines';

const FOOD = new Set(['cigkofte', 'doner', 'lokanta', 'pide', 'waffle', 'baklava', 'kahve', 'firin']);
export const isFoodLine = (id: string) => FOOD.has(id);

const DID: Record<string, string> = {
  kuafor: 'saçını yaptırdı',
  oto: 'arabasını yıkattı',
  kuru: 'kıyafetlerini teslim aldı',
  ayakkabi: 'ayakkabısını tamirden aldı',
  emlak: 'kira sözleşmesini imzaladı',
  kahve: 'çayını içti',
  lokanta: 'yemeğini yedi',
  firin: 'ekmeğini aldı',
  waffle: 'waffle’ını aldı',
  baklava: 'tatlısını aldı',
};
const CARRY: Record<string, string> = {
  kuafor: 'Teşekkür et, kapıya kadar uğurla',
  oto: 'Teşekkür et, arabanın camlarını bir kez daha sil',
  kuru: 'Teşekkür et, askıları arabasına kadar taşı',
  ayakkabi: 'Teşekkür et, ayakkabılarını kutusuna koyup eline ver',
  emlak: 'Teşekkür et, kapıya kadar uğurla',
  kahve: 'Teşekkür et, kapıya kadar uğurla',
  lokanta: 'Teşekkür et, kapıya kadar uğurla',
};

// "Askıda" geleneği: ihtiyaç sahibi için önceden ödenen ürün. Yalnızca mahalle gıda esnafında ve birkaç dükkanda anlamlı
const ASKIDA: Record<string, string> = {
  bakkal: 'Askıda ekmek',
  firin: 'Askıda ekmek',
  manav: 'Askıda meyve-sebze',
  lokanta: 'Askıda yemek',
  doner: 'Askıda yemek',
  cigkofte: 'Askıda dürüm',
  pide: 'Askıda pide',
  kahve: 'Askıda çay',
  kirtasiye: 'Askıda kırtasiye',
  petshop: 'Askıda mama',
};
/** bu iş kolunda askıda uygulamasının adı; anlamsızsa (çiçekçi, telefoncu, emlakçı...) null */
export const askidaName = (lineId: string): string | null => ASKIDA[lineId] ?? null;
// Veresiye: mahallelinin sık uğradığı esnaf. Çiçekçi, telefoncu, emlakçı, oto yıkama gibi yerlerde yazılmaz
const VERESIYE = new Set(['bakkal', 'manav', 'kasap', 'firin', 'kuruyemis', 'nalbur', 'kirtasiye', 'kahve', 'lokanta', 'kuafor', 'balikci', 'kuru', 'ayakkabi']);
export const hasVeresiye = (lineId: string) => VERESIYE.has(lineId);
/** çiçek solar ama son kullanma tarihi olmaz */
export const wiltLine = (lineId: string) => lineId === 'cicekci';

/** İş koluna göre kalıp sözcükler */
export function lt(lineId: string) {
  const svc = isServiceLine(lineId);
  const food = FOOD.has(lineId);
  return {
    svc,
    food,
    /** "X ___" müşterinin yaptığı iş */
    did: DID[lineId] ?? (food ? 'siparişini aldı' : 'alışverişini yaptı'),
    /** dükkana uğrayıp oyalanan komşu */
    visit: lineId === 'emlak' ? 'ilanlara bakmaya geldi' : DID[lineId] ?? (food ? 'siparişini aldı' : 'alışverişini yaptı'),
    /** siftah: güler yüzle uğurlama */
    carry: CARRY[lineId] ?? (food ? 'Teşekkür et, paketini kapıya kadar götür' : 'Teşekkür et, poşetlerini kapıya kadar taşı'),
    /** "gelini de ___ geldi" */
    came: svc ? 'işini yaptırmaya' : food ? 'yemeğe' : 'alışverişe',
    /** dükkanın camı / vitrini (belirtme hâli) */
    windowAcc: svc ? 'camlarını' : 'vitrinini',
    windowIn: svc ? 'kapısının önünde' : 'vitrininde',
    windowClean: svc ? 'Camları her gün sildir' : 'Vitrini her gün sildir',
    windowDone: svc ? 'Camlar pırıl pırıl.' : 'Vitrin pırıl pırıl.',
    /** devrilen eşya */
    fall: svc ? 'Bir sandalye devrildi' : food ? 'Bir masa devrildi' : 'Bir raf devrildi',
    /** "rafları dolaştı" yerine */
    look: food ? 'menüye baktı' : 'rafları dolaştı',
    /** ticaret denetimi maddesi */
    priceList: svc ? 'Fiyat listesi ile kasa fiyatı aynı' : food ? 'Menü fiyatları ile kasa fiyatı aynı' : 'Raf etiketleri ile kasa fiyatı aynı',
    /** malın kendisi */
    goods: svc || food ? 'malzeme' : 'mal',
    storage: food ? 'dolap' : svc ? 'dolap' : 'raf',
    /** "onlara göre ___ evladım" */
    stockFor: svc ? 'hizmet ver' : food ? 'menü yap' : 'mal koy',
    /** "refakatçiler artık ___" */
    regulars: svc ? 'hep sana geliyor' : food ? 'yemeğini senden alıyor' : 'alışverişini senden yapıyor',
    /** pazarlık: hesabı görünce */
    haggle: svc ? 'hesabı görünce kaşlarını kaldırdı' : food ? 'hesabı görünce kaşlarını kaldırdı' : 'poşetini tezgaha koydu',
    /** satın almadan gitti */
    leftNo: svc ? 'bir şey yaptırmadan gitti' : 'bir şey almadan gitti',
    /** "herkese ___ diyecek" */
    recommend: lineId === 'emlak' ? 'ev arayan oraya gitsin' : lineId === 'kahve' ? 'çayınızı orada için' : svc ? 'işinizi orada yaptırın' : food ? 'yemeğinizi oradan alın' : 'alışverişinizi oradan yapın',
    /** dedikoducu komşu tezgaha yaslanır */
    lean: svc ? 'Bekleme koltuğuna yerleşti' : 'Tezgaha yaslandı',
    /** gece sarhoşu bir şeye çarpar */
    bump: svc ? 'bekleme köşesindeki sehpayı devirdi, camı kırıldı' : food ? 'masaya çarptı, birkaç bardak kırıldı' : 'rafa çarptı, birkaç şişe kırıldı',
    /** "iki müşteri ___ çıktı" */
    abandon: svc ? 'sırasını bırakıp' : food ? 'yemeğini yarım bırakıp' : 'alışverişi bırakıp',
    /** şantiye işçileri müşteri olunca */
    workers: lineId === 'oto' ? 'İşçiler de kamyonetlerini artık sana yıkatıyor.' : lineId === 'kuafor' ? 'İşçiler de cumartesi tıraşına artık sana geliyor.' : food || GROCERY.has(lineId) ? 'İşçiler de öğle yemeğini artık senden alıyor.' : 'İşçiler de artık senin müşterin.',
    /** kitap rafı fikri uyar mı (çocuklu aileler gelen dükkanlar) */
    family: ['bakkal', 'manav', 'firin', 'kirtasiye', 'kuruyemis', 'petshop', 'waffle', 'baklava', 'cicekci'].includes(lineId),
    /** bekleme yapılan hizmet işleri */
    waiting: ['kuafor', 'oto', 'kuru', 'ayakkabi'].includes(lineId),
  };
}

/** Apartmanın toplu alışverişini yapan kapıcıya uyan işler */
export const GROCERY = new Set(['bakkal', 'manav', 'firin', 'kasap', 'kuruyemis', 'balikci']);
