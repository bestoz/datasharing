// İş koluna uymayan olay metinlerini bulur: her iş kolu için her olayı üretir, metin ve sonuçları tarar
import { newGame } from '../src/game/engine/init';
import { advanceDay } from '../src/game/engine/tick';
import { EVENTS, triggerEvent, resolveEvent } from '../src/game/engine/events';
import { setSeed } from '../src/game/engine/util';
import { LINES } from '../src/game/data/lines';
import { CITIES } from '../src/game/data/cities';
import { LINE_EVENT_DATA } from '../src/game/engine/lineEvents';
const LINE_OF = new Map(LINE_EVENT_DATA.map((e) => [e.id, e.lines]));

const SERVICE = ['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'];
const ESYA = ['telefon', 'kirtasiye', 'butik', 'nalbur', 'cicekci'];
const FOOD = ['cigkofte', 'doner', 'lokanta', 'pide', 'waffle', 'baklava', 'kahve', 'firin'];
const W = '(?<![a-zçğıöşüâ])';
const RAF = `${W}raf(?!ine)[a-zçğıöşü]*`;
const BAD_SERVICE = new RegExp(`alışveriş|poşet|${RAF}|${W}koli|${W}stok|${W}mal(ı|ın|la|lar[a-zçğıöşü]*)?(?![a-zçğıöşü])|vitrin|son kullanma|çürü|tadım|tadına|etiket|${W}ekmek(?! yediğimiz)|yiyecek|menü`, 'i');
const BAD_FOOD = new RegExp(`alışveriş|${RAF}|etiket|poşetlerini`, 'i');
const BAD_ESYA = new RegExp(`son kullanma|SKT|tadım|tadına|yiyecek|menü|mutfak|porsiyon|yemeğini`, 'i');
const KIDS = /çocuk/i;
const OK_PHRASES = /mal varlığı|mal oldu|iyi çocuk|kitap( ve gazete)? rafı|Üniversiteli bir çocuk|çocukları(na|n)?\b|Çocuklar yurt|Çocuk iş hayatından|bayram çocukları|Bayram çocukları|mahallenin çocukları|küçük bir çocuk|diye bir çocuk|tır mal|ithal mal|Kaybolan çocuk|kaybolan çocuk|Çocukların sevinç|Okul servisindeki çocuklar|Kitap rafı|Rafın ilk kitapları|boyacı çocuk|Okul çağında bir çocuk|Çocuk montları/gi;
const BAD_NOGOODS = /tedarik|toptan|kamyon|malın|stok|sevkiyat/i;
const hits: Record<string, Set<string>> = {};
/** olayın şansı hangi iş kollarında 0'dan büyük (iş koluna göre kapatılmış olayları ayırmak için) */
const openFor: Record<string, Set<string>> = {};
const nbFor = (lineId: string) => CITIES[0].neighborhoods.find((n) => n.pp === 3)!.id;
for (const line of LINES) {
  const group = SERVICE.includes(line.id) ? 'hizmet' : FOOD.includes(line.id) ? 'yemek' : ESYA.includes(line.id) ? 'esya' : 'perakende';
  if (group === 'perakende') continue;
  const re = line.id === 'emlak' ? new RegExp(BAD_SERVICE.source + '|' + BAD_NOGOODS.source, 'i') : group === 'hizmet' ? BAD_SERVICE : group === 'yemek' ? BAD_FOOD : BAD_ESYA;
  const kidsCheck = ['oto', 'emlak', 'kuru', 'ayakkabi', 'nalbur'].includes(line.id);
  setSeed(7);
  const base = newGame({ ownerName: 'Ayşe Demir', gender: 'kadin', backstoryId: 'miras', startCash: 3e6, startDebt: 0, cityId: 'istanbul', nbId: nbFor(line.id), lineId: line.id, shopName: 'Test', decorStyle: 'klasik', companyName: 'Test', sign: 'boya' } as never);
  for (let d = 0; d < 120; d++) {
    base.pendingEvents = [];
    advanceDay(base);
  }
  base.pendingEvents = [];
  const snap = JSON.stringify(base);
  for (const def of EVENTS) {
    for (let rep = 0; rep < 3; rep++) {
      const s = JSON.parse(snap);
      setSeed(rep * 97 + def.id.length);
      const sh = def.scope === 'shop' ? s.shops[0] : undefined;
      try {
        if (!triggerEvent(s, def.id, sh, {}, true, true)) continue;
      } catch {
        continue;
      }
      const ev = s.pendingEvents[0];
      if (!ev) continue;
      // olay olmaması gereken iş kolunda tetiklenebiliyor mu? (chance 0 ise oyunda gelmez)
      const ch = def.chance ? def.chance(s, sh, { weekday: 1, month: 3, special: [], weekend: false } as never) : 1;
      const own = LINE_OF.get(def.id);
      const gated = own ? !own.includes(line.id) : !!def.chance && !(ch > 0);
      if (own && gated) continue;
      if (!gated) (openFor[def.id] ??= new Set()).add(line.id);
      const texts = [ev.title, ev.text, ...ev.choices.map((c: { label: string; hint?: string }) => `${c.label} ${c.hint ?? ''}`)];
      for (let i = 0; i < ev.choices.length; i++) {
        const u = JSON.parse(JSON.stringify(s));
        try {
          resolveEvent(u, ev.uid, i);
          texts.push(u.pendingEvents[0]?.result ?? '');
        } catch {
          /* yok say */
        }
      }
      for (const t0 of texts) {
        // deyimler ve iş kolundan bağımsız sahneler (mal varlığı, iyi çocuk, kitap rafı…) sorun değil
        const t = t0 && t0.replace(OK_PHRASES, '');
        const m = t && (t.match(re) || (kidsCheck ? t.match(KIDS) : null));
        if (m) (hits[`${def.id} [${group}]${gated ? ' ~' : ''}`] ??= new Set()).add(`${line.id}: …${t.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + 50)}…`);
      }
    }
  }
}
// şansı bu iş kolunda 0 olup başka iş kollarında açık olan olaylar zaten iş koluna göre kapatılmış: atla.
// Hiçbir iş kolunda açık değilse (tarih, semt koşulu…) elle bakılsın diye "(koşullu)" yazılır.
// Bu durumda şansı 0 çıkan ama koduna bakınca iş koluna göre kapatıldığı görülen olaylar
// (tarih, hava ya da semt koşulu yüzünden tarayıcı ayırt edemiyor). sevkiyat/toptancı olayları
// sadece sipariş veren ya da tedarikçi değiştiren dükkanda çıkar: emlakta hiç gelmez.
const KNOWN_GATED = new Set(['mac_gunu', 'okul_acilis', 'sevgililer_gul', 'sigara_zammi', 'vadeli_teklif', 't_turist', 'tr_derbi', 'iftar_menu', 'tr_sanayi_toplu', 'tr_hastane_gece', 'semsiye_firsat']);
const NO_ORDERS = new Set(['sevkiyat_gecikme', 'toptanci_tuzak']);
for (const k of Object.keys(hits)) {
  const id0 = k.split(' ')[0];
  if (KNOWN_GATED.has(id0) || (NO_ORDERS.has(id0) && [...hits[k]].every((x) => x.startsWith('emlak')))) {
    delete hits[k];
    continue;
  }
  if (!k.endsWith(' ~')) continue;
  const id = k.split(' ')[0];
  if (openFor[id]?.size) delete hits[k];
}
for (const [k, v] of Object.entries(hits).sort()) {
  console.log(k.replace(' ~', ' (koşullu)'));
  for (const x of [...v].slice(0, 2)) console.log('   ', x);
}
console.log('sorunlu olay:', Object.keys(hits).length);
