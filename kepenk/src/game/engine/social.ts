// Dükkanın sosyal medya hesabı (Fotogram & TıkTık)
import { getNb } from '../data/cities';
import { getLine } from '../data/lines';
import type { GameState, Shop } from '../types';
import { addLog, chance, clamp, ek, fmtNum, P, pick, randInt, spend, uid } from './util';

export const SOCIAL_MANAGERS = {
  patron: { name: 'Kendin çek', icon: '🤳', monthly: 0, desc: 'Bedava ama her gün video çekmek yorar (stres). Kalite orta.', skill: 0.9, viral: 0.04, cringe: 0.08 },
  cocuk: { name: 'Kızın/oğlun yönetsin', icon: '🧑‍🎤', monthly: 2500, desc: 'Genç işi: trendleri bilir, viral şansı yüksek. Ama bazen utandırıcı videolar çekebilir, sıkılıp bırakabilir.', skill: 1.1, viral: 0.1, cringe: 0.12 },
  ajans: { name: 'Sosyal medya ajansı', icon: '📈', monthly: 18000, desc: 'Profesyonel içerik, düzenli büyüme, düşük risk. Viral olmak daha zor.', skill: 1.35, viral: 0.05, cringe: 0.02 },
} as const;
export type SocialManager = keyof typeof SOCIAL_MANAGERS;

export function setSocial(s: GameState, shopId: string, m: SocialManager | '') {
  const sh = s.shops.find((x) => x.id === shopId);
  if (!sh) return { ok: false, msg: 'Yok' };
  sh.social.manager = m;
  if (m && !sh.social.since) sh.social.since = s.day;
  return { ok: true, msg: m ? `Hesap artık ${SOCIAL_MANAGERS[m].name.toLowerCase()} ile yönetiliyor.` : 'Sosyal medya hesabı donduruldu.' };
}

export const socialMonthly = (s: GameState, sh: Shop) => (sh.social.manager ? P(s, SOCIAL_MANAGERS[sh.social.manager].monthly) * (sh.social.manager === 'ajans' ? 1 + sh.tier * 0.3 : 1) : 0);

const VIDEOS: Record<string, string[]> = {
  bakkal: ['“Bakkal amcanın günlük rutini”', '“Veresiye defterinden en komik notlar”', '“1990 fiyatlarıyla alışveriş”'],
  manav: ['“Mevsimin en tatlı karpuzu hangisi?”', '“Manav abiyle meyve seçme sanatı”'],
  cigkofte: ['“Acı challenge: 10 dürüm!”', '“Usta çiğ köfteyi böyle yoğuruyor”'],
  kahve: ['“Köpük sanatı denemesi”', '“Okey masasında efsane el”', '“Latte art fail compilation”'],
  kuafor: ['“Önce/sonra dönüşüm”', '“Fön makinesiyle ASMR”', '“Müşteri ‘sadece uçlardan’ dedi…”'],
  firin: ['“Sabah 4’te taş fırından ilk ekmek”', '“Simit nasıl şekil alır?”'],
  doner: ['“Döner ustasının bıçak şovu”', '“Gece 2’de döner kuyruğu”'],
  kasap: ['“Kasapla et kesim rehberi”', '“Sucuk nasıl yapılır?”'],
  kuruyemis: ['“Kavurma makinesinden taze fıstık sesi”', '“Lokum testi: hangisi daha iyi?”'],
  telefon: ['“Ekranı paramparça telefonu 10 dakikada tamir”', '“En dayanıklı kılıf testi”'],
  cicekci: ['“1 dakikada buket yapımı”', '“Sevgililer gününde çiçekçi olmak”'],
  lokanta: ['“Esnaf lokantasında 1 gün”', '“Ustanın kuru fasulye sırrı”'],
  waffle: ['“Dev waffle challenge”', '“Çikolata şelalesi ASMR”'],
  balikci: ['“Hamsi nasıl temizlenir?”', '“Balıkçı reisin sabah hali”'],
  kirtasiye: ['“Okul listesindeki en saçma malzeme”', '“Kalem koleksiyonumuz”'],
  baklava: ['“40 kat yufka nasıl açılır?”', '“Şerbet dökülme anı ASMR”'],
  pide: ['“Ustanın pide atma şovu”', '“Taş fırından çıkan lahmacun”'],
  oto: ['“Çamurdan pırıl pırıla dönüşüm”', '“Köpük yağmuru ASMR”'],
  butik: ['“Bugünün kombini”', '“Yeni sezon geldi!”'],
  petshop: ['“Dükkanın kedisi Pamuk”', '“Mama testi: hangisini sevdi?”'],
  nalbur: ['“Musluk nasıl değişir? 1 dakikada”', '“Ustaların en sevdiği alet”'],
  ayakkabi: ['“30 yıllık ayakkabı yeniden doğdu”', '“Ustanın el emeği: pençe nasıl atılır?”'],
  emlak: ['“Haftanın kiralık dairesi”', '“Mahallede metrekare fiyatları ne durumda?”'],
  kuru: ['“İmkânsız leke çıkarma”', '“Gelinlik temizliği nasıl yapılır?”'],
};

/** Haftalık paylaşım sonucu */
export function weeklySocial(s: GameState, sh: Shop) {
  const m = sh.social.manager;
  if (!m) return;
  const cfg = SOCIAL_MANAGERS[m];
  const nb = getNb(sh.nbId);
  const youth = (nb.students ?? 0) + nb.pp * 0.06;
  const video = pick(VIDEOS[sh.lineId] ?? ['“Dükkanda bir gün”']);
  const platform = chance(0.5) ? 'TıkTık' : 'Fotogram';
  if (m === 'patron') s.owner.stress = clamp(s.owner.stress + 1.2, 0, 100);
  if (m === 'cocuk' && chance(0.03)) {
    sh.social.manager = '';
    addLog(s, `🙄 ${sh.name}: Çocuğun “artık sıkıldım” deyip hesabı bıraktı.`, 'info', sh.id);
    return;
  }
  const r = Math.random();
  if (r < cfg.viral * (1 + youth)) {
    const gain = randInt(5000, 60000);
    sh.social.followers += gain;
    sh.awareness = clamp(sh.awareness + 15, 0, 100);
    sh.campaigns.push({ id: uid(s, 'cm'), kind: 'viral', until: s.day + 12, boost: 1.3, discount: 0 });
    sh.social.lastPost = `🔥 ${platform}: ${video} VİRAL oldu! +${fmtNum(gain)} takipçi`;
    addLog(s, `🔥 ${sh.name}: ${ek(platform, 'de')} ${video} viral oldu! Kapıda kuyruk var.`, 'good', sh.id);
    return;
  }
  if (r < (cfg.viral + cfg.cringe) * (1 + youth * 0.5)) {
    sh.reputation = clamp(sh.reputation - (m === 'cocuk' ? 4 : 2), 0, 100);
    sh.social.followers = Math.max(0, sh.social.followers - randInt(50, 600));
    const why = m === 'cocuk' ? pick(['Çocuğun dans videosunda ürünleri devirdi', 'Müşteriyi izinsiz çekip paylaştı, şikayet geldi', 'Rakip dükkanla dalga geçen video tepki çekti']) : pick(['Video yanlış anlaşıldı, yorumlar karıştı', 'Fiyat etiketleri görününce “pahalı” yorumları yağdı']);
    sh.social.lastPost = `😬 ${platform}: ${why}`;
    addLog(s, `😬 ${sh.name}: ${why}. Biraz itibar kaybı.`, 'bad', sh.id);
    return;
  }
  const gain = Math.round(randInt(20, 400) * cfg.skill * (1 + youth) * (1 + sh.social.followers / 20000));
  sh.social.followers += gain;
  sh.awareness = clamp(sh.awareness + 0.8 * cfg.skill, 0, 100);
  sh.social.lastPost = `${platform}: ${video} — +${fmtNum(gain)} takipçi`;
}

/** Takipçilerin çekiciliğe etkisi */
export function socialFactor(sh: Shop, pp: number) {
  const f = Math.log10(1 + sh.social.followers) / 5; // 100k ≈ 1
  return 1 + Math.min(0.15, f * 0.12 * (pp >= 3 ? 1.2 : 0.9));
}

void getLine;
void spend;
