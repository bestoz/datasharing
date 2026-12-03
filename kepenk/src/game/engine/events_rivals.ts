// Rakiplerin hikâyesi: kişiliğe göre tanışma, fiyat savaşı, eleman ayartma, dedikodu, yardımlaşma, devir
import type { EventChoiceView, GameState, Shop } from '../types';
import { hasGoods, isServiceLine } from '../data/lines';
import type { EventDef } from './events';
import { PERSONA, relChange, rivalFor } from './rivals';
import { buyCompetitor, buyoutCompetitorCost } from './actions';
import { chance, clamp, earn, ek, fmtTL, P, pick, spend, uid } from './util';

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });
const rep = (sh: Shop, d: number) => (sh.reputation = clamp(sh.reputation + d, 0, 100));
const aw = (sh: Shop, d: number) => (sh.awareness = clamp(sh.awareness + d, 0, 100));
const comp = (s: GameState, id: string) => s.competitors.find((x) => x.id === id);

export const RIVAL_EVENTS: EventDef[] = [
  {
    id: 'rv_tanisma',
    scope: 'shop',
    cooldown: 40,
    chance: (s, sh) => (sh && s.day >= 20 && rivalFor(s, sh, ['agresif', 'kurnaz', 'centilmen', 'yorgun'], (c) => !c.met) ? 0.006 : 0),
    prepare: (s, sh) => {
      const c = rivalFor(s, sh!, ['agresif', 'kurnaz', 'centilmen', 'yorgun'], (x) => !x.met);
      return c ? { id: c.id, name: c.name, owner: c.owner, persona: c.persona } : null;
    },
    build: (s, c, sh) => {
      const goods = !sh || hasGoods(sh.lineId);
      const lines: Record<string, string> = {
        agresif: `"Yeni geldin galiba. Bu sokakta fiyatı ben belirlerim, ona göre ayağını denk al."`,
        kurnaz: goods ? `"Hoş geldin komşu! Malı kimden alıyorsun, kaça alıyorsun? Merak ettim de, öylesine soruyorum."` : `"Hoş geldin komşu! Müşteriyi nereden buluyorsun, kaça çalışıyorsun? Merak ettim de, öylesine soruyorum."`,
        centilmen: `"Hoş geldin komşu, hayırlı olsun! Rekabet güzel şeydir, bereket hepimize yeter." Elinde bir kutu lokum var.`,
        yorgun: `"Otuz yıldır bu tezgahın başındayım evlat. Dizlerim tutmuyor artık. Gençler gelsin, iyi olur."`,
      };
      return {
        title: `${c.name}: ${c.owner}`,
        icon: '🤝',
        text: `Karşı köşedeki ${c.name} dükkanının sahibi ${c.owner} uğradı. ${PERSONA[c.persona as 'agresif'].desc}\n\n${lines[c.persona as string]}`,
        choices: [C('Çay ısmarla, hal hatır sor', 'Arayı iyi tutmak hep işe yarar.', 'good'), C('"Rekabet güzeldir, kolay gelsin"', '', 'neutral'), C('"Fiyatı müşteri belirler" de', 'Restleşme.', 'bad')],
      };
    },
    resolve: (s, c, i, sh) => {
      const rv = comp(s, c.id);
      if (!rv) return ['O gün dükkanı kapalıydı.', 'neutral'];
      rv.met = true;
      if (i === 0) {
        spend(s, P(s, 150), 'other');
        relChange(rv, rv.persona === 'agresif' ? 6 : 14);
        if (rv.persona === 'kurnaz') return [`${c.owner} çayını içerken ${sh && !hasGoods(sh.lineId) ? 'fiyatlarını ve müşterilerini' : 'tedarikçini'} öğrenmeye çalıştı, sen lafı çevirdin. Gülerek ayrıldı.`, 'neutral'];
        if (rv.persona === 'yorgun') return [`${c.owner} eski günleri anlattı. "Bir gün bu dükkanı sana bırakırım belki" dedi, şaka mı ciddi mi anlaşılmadı.`, 'good'];
        return [`${c.owner} ile iki çay içtiniz. Aranız iyi.`, 'good'];
      }
      if (i === 1) {
        relChange(rv, 4);
        return [`${c.owner} başını sallayıp gitti.`, 'neutral'];
      }
      relChange(rv, -15);
      return [`${c.owner} kaşlarını çattı: "Görürüz." Bu iş burada bitmez gibi.`, 'bad'];
    },
  },
  {
    id: 'rv_fiyat_kirdi',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && s.day >= 40 && rivalFor(s, sh, ['agresif', 'kurumsal'], (c) => (c.rel ?? 50) < 70 && !c.cutUntil) ? 0.004 : 0),
    prepare: (s, sh) => {
      const c = rivalFor(s, sh!, ['agresif', 'kurumsal'], (x) => (x.rel ?? 50) < 70 && !x.cutUntil);
      if (!c) return null;
      c.priceLevel = clamp(c.priceLevel - 0.1, 0.8, 1.35);
      c.cutUntil = s.day + 40;
      c.campaignUntil = s.day + 30;
      return { id: c.id, name: c.name, owner: c.owner };
    },
    build: (s, c) => ({
      title: `${c.name} fiyat kırdı`,
      icon: '🏷️',
      text: `${c.owner} kapısına kocaman afiş astı: "HER ŞEY %15 UCUZ!" Müşterilerinin bir kısmı oraya kayıyor. Mahallede herkes ne yapacağını merak ediyor.`,
      choices: [
        C('Bir ay sen de %10 indir', 'Müşteriyi tutar, kâr düşer.', 'neutral'),
        C('Kaliteyi ve hizmeti öne çıkar, el ilanı dağıt', `${fmtTL(P(s, 6000))}`, 'good'),
        C('Gidip yüzüne konuş', 'Arana göre sonuç verir.', 'risky'),
        C('Görmezden gel, nasılsa dayanamaz', '', 'neutral'),
      ],
    }),
    resolve: (s, c, i, sh) => {
      const rv = comp(s, c.id);
      if (i === 0) {
        sh!.campaigns.push({ id: uid(s, 'cm'), kind: 'karsi_indirim', until: s.day + 30, boost: 0.12, discount: 0.1 });
        if (rv) relChange(rv, -5);
        return ['Sen de indirimi astın. Müşteri kaçmadı ama bu ay kâr ince.', 'neutral'];
      }
      if (i === 1) {
        spend(s, P(s, 6000), 'marketing');
        aw(sh!, 5);
        rep(sh!, 2);
        return ['İlanlarda "Ucuz değil, iyi" yazdı. Kaliteyi bilen müşteri sende kaldı.', 'good'];
      }
      if (i === 2 && rv) {
        if ((rv.rel ?? 50) >= 45 && chance(0.6)) {
          rv.priceLevel = clamp(rv.priceLevel + 0.08, 0.8, 1.35);
          rv.cutUntil = 0;
          relChange(rv, 5);
          return [`${rv.owner} biraz utandı: "Haklısın, böyle olmaz, ikimiz de batarız." İndirimi geri çekti.`, 'good'];
        }
        relChange(rv, -12);
        return [`${rv.owner} sesini yükseltti: "Kimse bana fiyat öğretemez!" Arası iyice açıldı.`, 'bad'];
      }
      return ['Bekledin. Birkaç hafta sürecek gibi, bazı müşteriler gidip geliyor.', 'neutral'];
    },
  },
  {
    id: 'rv_eleman_ayartma',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh) => (sh && sh.staff.length > 0 && s.day >= 60 && rivalFor(s, sh, ['kurnaz', 'kurumsal'], (c) => (c.rel ?? 50) < 60) ? 0.0025 : 0),
    prepare: (s, sh) => {
      const c = rivalFor(s, sh!, ['kurnaz', 'kurumsal'], (x) => (x.rel ?? 50) < 60);
      if (!c || !sh!.staff.length) return null;
      const st = [...sh!.staff].sort((a, b) => b.skill - a.skill)[0];
      return { id: c.id, name: c.name, owner: c.owner, staffId: st.id, staff: st.name.split(' ')[0], wage: st.wage };
    },
    build: (s, c) => ({
      title: 'Elemanına göz koydular',
      icon: '🕵️',
      text: `${c.staff} çekinerek söyledi: "${c.owner} beni dükkanına çağırdı, %30 fazla maaş veriyor. Size sormadan karar vermek istemedim."`,
      choices: [C(`%20 zam yap (+${fmtTL(c.wage * 0.2)}/ay)`, '', 'good'), C(`${ek(c.owner, 'e')} gidip konuş`, 'Arana göre.', 'risky'), C('Gitmek istiyorsa gitsin', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      const st = sh!.staff.find((x) => x.id === c.staffId);
      const rv = comp(s, c.id);
      if (!st) return ['Konu kapandı.', 'neutral'];
      if (i === 0) {
        st.wage = Math.round(st.wage * 1.2);
        st.morale = clamp(st.morale + 15, 0, 100);
        return [`${c.staff} rahatladı: "Ben zaten burada kalmak istiyordum."`, 'good'];
      }
      if (i === 1 && rv) {
        if ((rv.rel ?? 50) >= 40 && chance(0.55)) {
          relChange(rv, -3);
          return [`${rv.owner} "Peki, alınma komşu" deyip geri adım attı. ${c.staff} kaldı.`, 'good'];
        }
        relChange(rv, -10);
        sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
        return [`${rv.owner} omuz silkti: "Eleman kimin işi iyiyse oraya gider." ${c.staff} ertesi gün karşıya geçti.`, 'bad'];
      }
      sh!.staff = sh!.staff.filter((x) => x.id !== st.id);
      if (rv) rv.reputation = clamp(rv.reputation + 4, 0, 100);
      return [`${c.staff} vedalaşıp karşı dükkana geçti. Rakibin artık daha güçlü.`, 'bad'];
    },
  },
  {
    id: 'rv_dedikodu',
    scope: 'shop',
    cooldown: 150,
    chance: (s, sh) => (sh && s.day >= 45 && rivalFor(s, sh, ['kurnaz'], (c) => (c.rel ?? 50) < 50) ? 0.003 : 0),
    prepare: (s, sh) => {
      const c = rivalFor(s, sh!, ['kurnaz'], (x) => (x.rel ?? 50) < 50);
      return c ? { id: c.id, name: c.name, owner: c.owner, what: pick(['malların bayatmış', 'tartıdan çalıyormuş', 'fiyatları gizlice artırmış', 'mutfağı pismiş']) } : null;
    },
    build: (s, c) => ({
      title: 'Mahallede dedikodu',
      icon: '🗣️',
      text: `Müdavimlerinden biri fısıldadı: "${c.owner} herkese senin ${c.what} diye anlatıyor. İnanan bile var."`,
      choices: [C('Dükkanı herkese aç, faturaları ve tartıyı göster', `${fmtTL(P(s, 3000))}`, 'good'), C(`${ek(c.owner, 'e')} gidip hesap sor`, 'Kavga çıkabilir.', 'risky'), C('Boş ver, iş konuşur', '', 'neutral')],
    }),
    resolve: (s, c, i, sh) => {
      const rv = comp(s, c.id);
      if (i === 0) {
        spend(s, P(s, 3000), 'marketing');
        rep(sh!, 3);
        aw(sh!, 3);
        if (rv) rv.reputation = clamp(rv.reputation - 5, 0, 100);
        return [`"Açık kapı günü" düzenledin. Herkes gördü, dedikodu tersine döndü: şimdi ${rv?.owner ?? 'rakibin'} konuşuluyor.`, 'good'];
      }
      if (i === 1 && rv) {
        relChange(rv, -15);
        if (chance(0.5)) {
          rep(sh!, -2);
          return [`Sokakta sesler yükseldi. Haklıydın ama kavga eden esnaf görüntüsü sana da zarar verdi.`, 'bad'];
        }
        return [`${rv.owner} inkâr etti ama dedikodu kesildi.`, 'neutral'];
      }
      rep(sh!, -3);
      return ['Dedikodu bir süre dolaştı, birkaç müşteri seni ziyaret etmeyi bıraktı.', 'bad'];
    },
  },
  {
    id: 'rv_yardim',
    scope: 'shop',
    cooldown: 120,
    chance: (s, sh) => (sh && s.day >= 40 && !isServiceLine(sh.lineId) && rivalFor(s, sh, ['centilmen', 'yorgun'], (c) => (c.rel ?? 50) >= 45) ? 0.003 : 0),
    prepare: (s, sh) => {
      const c = rivalFor(s, sh!, ['centilmen', 'yorgun'], (x) => (x.rel ?? 50) >= 45);
      return c ? { id: c.id, name: c.name, owner: c.owner } : null;
    },
    build: (s, c) => ({
      title: `${c.owner} yardım istiyor`,
      icon: '🫱',
      text: `${c.owner} telaşla geldi: "Kamyonum yolda kaldı, akşamki müşterilerime verecek malım yok. Bana biraz mal verir misin? Maliyetinden öderim, sözüm söz."`,
      choices: [C('Tabii, al götür', 'Komşuluk.', 'good'), C('Maliyetin üstüne %20 koyarak ver', 'Fırsat bu.', 'neutral'), C('Kusura bakma, veremem', '', 'bad')],
    }),
    resolve: (s, c, i) => {
      const rv = comp(s, c.id);
      if (!rv) return ['Başka yerden bulmuş.', 'neutral'];
      if (i === 0) {
        relChange(rv, 18);
        return [`${rv.owner} ertesi gün parayla birlikte bir tepsi tatlı getirdi. "Bunu unutmam" dedi.`, 'good'];
      }
      if (i === 1) {
        relChange(rv, -4);
        return [`${rv.owner} ödedi ama yüzü asıktı.`, 'neutral'];
      }
      relChange(rv, -12);
      return [`${rv.owner} sessizce çıktı. Mahallede "o yardım etmedi" lafı dolaşıyor.`, 'bad'];
    },
  },
  {
    id: 'rv_devir',
    scope: 'shop',
    cooldown: 200,
    chance: (s, sh) => (sh && s.day >= 120 && rivalFor(s, sh, ['yorgun'], (c) => c.health < 60 && (c.rel ?? 50) >= 40 && !c.isChain) ? 0.0025 : 0),
    prepare: (s, sh) => {
      const c = rivalFor(s, sh!, ['yorgun'], (x) => x.health < 60 && (x.rel ?? 50) >= 40 && !x.isChain);
      if (!c) return null;
      c.health = Math.min(c.health, 40);
      const price = Math.round(buyoutCompetitorCost(s, c.id) * ((c.rel ?? 50) >= 70 ? 0.75 : 0.9));
      return { id: c.id, name: c.name, owner: c.owner, price };
    },
    build: (s, c) => ({
      title: `${c.owner} emekli oluyor`,
      icon: '🗝️',
      text: `${c.owner} bir akşam kapını çaldı: "Bıraktım evlat, artık torunlarla vakit geçireceğim. Dükkanı, müşterilerimi, tabelamı sana devretmek isterim. Yabancıya bırakmam. ${fmtTL(c.price)} verirsen anahtar senin."`,
      choices: [
        C(`Devral, şuben olsun (${fmtTL(c.price)})`, 'Müşterileri ve dükkanı seninle.', 'good', s.cash < c.price),
        C('Devral ve kapat, müşterileri bana gelsin', 'Rakip azalır.', 'neutral', s.cash < c.price),
        C('Teşekkür et, şimdilik değil', '', 'neutral'),
      ],
    }),
    resolve: (s, c, i) => {
      const rv = comp(s, c.id);
      if (!rv) return ['Dükkanı başkasına satmış.', 'neutral'];
      if (i === 2) {
        relChange(rv, 3);
        return [`${rv.owner} anlayışla gülümsedi. "Kapım hep açık" dedi.`, 'neutral'];
      }
      rv.health = Math.min(rv.health, 40);
      const full = buyoutCompetitorCost(s, rv.id);
      const res = buyCompetitor(s, rv.id, i === 0);
      if (!res.ok) return [`Devir olmadı: ${res.msg}`, 'bad'];
      if (full > c.price) earn(s, full - c.price, 'income'); // dostluk indirimi
      return [i === 0 ? `Anahtarı teslim aldın. ${rv.owner} son kez tezgahı sildi, gözleri doldu. Artık ${rv.name} senin.` : `Dükkanı devralıp kapattın. ${ek(rv.owner ?? rv.name, 'in')} müşterileri artık sana geliyor.`, 'good'];
    },
  },
];
