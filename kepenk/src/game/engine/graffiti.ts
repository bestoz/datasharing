// Tehlikeli semtlerde gece kepenge sprey boyayla yazı: temizlet, kendin sil, sanatçıya duvar resmi yaptır ya da bırak.
// Bırakılan karalama yenilerini çeker (kırık cam etkisi), sanatsal kepenk resmine ise genelde dokunulmaz.
import type { EventChoiceView, GameState, Shop } from '../types';
import { getNb } from '../data/cities';
import type { EventDef } from './events';
import { addLog, chance, clamp, fmtTL, P, pick, randInt, spend } from './util';

export type Graffiti = { kind: 'tag' | 'mural'; n: number; seed: number };

const TAGS = ['KAOS', 'REİS', 'NEO', 'ZEY', 'KRAL', 'BOMBA', 'GECE', 'ASİ', 'TUFAN', 'ŞİMŞEK'];

const scale = (s: GameState, sh: Shop, base: number) => Math.round(P(s, base) * (1 + sh.tier * 0.5));
export const cleanGraffitiCost = (s: GameState, sh: Shop) => scale(s, sh, 1200 + 500 * ((sh.graffiti?.n ?? 1) - 1));
export const muralCost = (s: GameState, sh: Shop) => scale(s, sh, 3500);
const lightCost = (s: GameState, sh: Shop) => scale(s, sh, 1500);

/** Talep çarpanı: karalama müşteriyi biraz kaçırır, sanatsal resim yoldan geçeni durdurur */
export function graffitiFactor(sh: Shop) {
  const g = sh.graffiti;
  if (!g) return 1;
  return g.kind === 'mural' ? 1.03 : 1 - 0.03 * clamp(g.n, 1, 3);
}

export function cleanGraffiti(s: GameState, shopId: string): { ok: boolean; msg: string } {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh?.graffiti || sh.graffiti.kind !== 'tag') return { ok: false, msg: 'Kepenk temiz.' };
  const cost = cleanGraffitiCost(s, sh);
  if (s.cash < cost) return { ok: false, msg: 'Temizlik parası yok.' };
  spend(s, cost, 'repairs');
  sh.graffiti = undefined;
  addLog(s, `🧽 ${sh.name}: kepenkteki sprey boya temizlendi.`, 'info', sh.id);
  return { ok: true, msg: 'Kepenk tertemiz.' };
}

const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });

export const GRAFFITI_EVENTS: EventDef[] = [
  {
    id: 'grafiti',
    scope: 'shop',
    cooldown: 45,
    chance: (s, sh) => {
      if (!sh || s.day < 20) return 0;
      const crime = getNb(sh.nbId).crime;
      if (crime < 3) return 0;
      const g = sh.graffiti;
      if (g?.kind === 'mural' || (g && g.n >= 3)) return 0;
      const light = s.flags[`gfLight-${sh.id}`] ? 0.4 : 1;
      return 0.004 * (crime - 2) * (g ? 1.6 : 1) * light;
    },
    prepare: (s, sh) => {
      if (!sh) return null;
      const prev = sh.graffiti?.n ?? 0;
      // keşfedildiği anda kepenkte: seçimden önce de sahnede görünür
      sh.graffiti = { kind: 'tag', n: prev + 1, seed: randInt(1, 1e6) };
      return { prev, tag: pick(TAGS), color: pick(['pembe', 'yeşil', 'sarı', 'mor', 'kırmızı', 'mavi']) };
    },
    build: (s, c, sh) => {
      const clean = cleanGraffitiCost(s, sh!);
      const mural = muralCost(s, sh!);
      const light = lightCost(s, sh!);
      const text =
        c.prev > 0
          ? `Eski yazıyı silmeyince yenileri de gelmiş. Sabah kepengin üstünde bir de ${c.color} sprey boyayla "${c.tag}" yazıyor, damlaları kaldırıma kadar inmiş.`
          : pick([
              `Sabah kepengi kaldırmaya geldin: gece biri sprey boyayla kocaman ${c.color} harflerle "${c.tag}" yazmış. Yanında bir de ok işareti.`,
              `Komşu esnaf aradı: "Kepengine gece yazı yazmışlar, ${c.color} sprey." Gelip bakınca gördün: "${c.tag}" ve birkaç karalama.`,
              `Gece mahallede gençler dolaşmış. Kepenginde ${c.color} spreyle "${c.tag}" yazıyor, kapı tarafına da imza atmışlar.`,
            ]);
      return {
        title: 'Kepenge sprey boya',
        icon: '🎨',
        text: `${text}\n\nKaralama müşteriye "bakımsız dükkan" izlenimi verir; bırakılırsa yenisi gelir.`,
        choices: [
          C(`Hemen temizlet (${fmtTL(clean)})`, 'Tiner ve yeni boya, kepenk tertemiz.', 'good', s.cash < clean),
          C('Kendin tinerle sil', 'Ucuz ama yorucu.', 'neutral'),
          C(`Sanatçıya kepenk resmi yaptır (${fmtTL(mural)})`, 'Mahallenin grafiticisi kepenge renkli bir resim yapsın: sanatsal resme genelde dokunulmaz.', 'good', s.cash < mural),
          C(`Temizlet, sensörlü lamba taktır (${fmtTL(clean + light)})`, 'Aydınlık kepenge daha az yazılır.', 'good', s.cash < clean + light),
          C('Bırak, nasılsa yine yazarlar', 'Müşteriyi biraz kaçırır, yenilerini çeker.', 'bad'),
        ],
      };
    },
    resolve: (s, c, i, sh) => {
      if (!sh) return ['Dükkan artık yok.', 'neutral'];
      if (i === 0) {
        spend(s, cleanGraffitiCost(s, sh), 'repairs');
        sh.graffiti = undefined;
        return ['Öğlene kadar kepenk eski haline döndü. Kimse bir şey fark etmedi.', 'good'];
      }
      if (i === 1) {
        spend(s, P(s, 250), 'repairs');
        s.owner.stress = clamp(s.owner.stress + 4, 0, 100);
        if (chance(0.3)) {
          sh.graffiti = { kind: 'tag', n: 1, seed: sh.graffiti?.seed ?? 1 };
          return ['İki saat tinerle uğraştın, kolların koptu. Yazı soldu ama hayalet gibi izi kaldı.', 'neutral'];
        }
        sh.graffiti = undefined;
        return ['Eldivenleri takıp sildin. Biraz yoruldun ama kepenk temiz.', 'good'];
      }
      if (i === 2) {
        spend(s, muralCost(s, sh), 'investment');
        sh.graffiti = { kind: 'mural', n: 0, seed: randInt(1, 1e6) };
        sh.awareness = clamp(sh.awareness + 4, 0, 100);
        sh.reputation = clamp(sh.reputation + 1, 0, 100);
        return ['Mahallenin grafiticisi iki gecede kepengi rengarenk bir resme çevirdi. Gece kapalıyken bile önünde fotoğraf çektiren var.', 'good'];
      }
      if (i === 3) {
        spend(s, cleanGraffitiCost(s, sh) + lightCost(s, sh), 'repairs');
        sh.graffiti = undefined;
        s.flags[`gfLight-${sh.id}`] = true;
        return ['Kepenk temizlendi, üstüne hareket sensörlü bir lamba takıldı. Gece gelen artık aydınlıkta kalıyor.', 'good'];
      }
      return [sh.graffiti && sh.graffiti.n > 1 ? 'Kepenk iyice karalamaya döndü. Geçenler başını çevirip bakıyor.' : 'Yazı kepenkte kaldı. Görünüm sekmesinden istediğin zaman temizletebilirsin.', 'bad'];
    },
  },
];
