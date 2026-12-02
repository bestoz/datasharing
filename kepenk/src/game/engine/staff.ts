import { getLine } from '../data/lines';
import { FEMALE_NAMES, MALE_NAMES, STAFF_TRAITS, SURNAMES } from '../data/names';
import type { ExecRole, Executive, GameState, Shop, Staff, StaffRole } from '../types';
import { chance, clamp, gauss, pick, randInt, uid } from './util';

export const ROLE_INFO: Record<StaffRole, { name: string; icon: string; desc: string; wage: number; minTier: number }> = {
  cirak: { name: 'Çırak / Part-time', icon: '🧑‍🎓', desc: 'Öğrenci ya da yarı zamanlı. Ucuz, yarım kapasite.', wage: 0.55, minTier: 0 },
  personel: { name: 'Personel', icon: '🧑‍💼', desc: 'Tezgah, kasa, servis. İşin belkemiği.', wage: 1.0, minTier: 0 },
  usta: { name: 'Usta / Uzman', icon: '🧑‍🍳', desc: 'Deneyimli. Kalite ve itibar getirir.', wage: 1.4, minTier: 0 },
  guvenlik: { name: 'Güvenlik Görevlisi', icon: '💂', desc: 'Hırsızlığı ciddi azaltır.', wage: 1.05, minTier: 1 },
  temizlik: { name: 'Temizlik Görevlisi', icon: '🧹', desc: 'Dükkan bakımlı kalır, hijyen denetimlerinde rahatsın.', wage: 0.95, minTier: 1 },
  mudur: { name: 'Mağaza Müdürü', icon: '👔', desc: 'Sen yokken dükkanı yönetir: kaçakları önler, küçük krizleri çözer.', wage: 2.1, minTier: 1 },
};

export const EXEC_INFO: Record<ExecRole, { name: string; icon: string; desc: string; wage: number }> = {
  bolge: { name: 'Bölge Müdürü', icon: '🗺️', desc: 'Şubeleri denetler. Stresini azaltır, müdürlerin verimini artırır. (4+ dükkan)', wage: 4 },
  satinalma: { name: 'Satın Alma Müdürü', icon: '📦', desc: 'Tüm alımlarda %3 ek indirim. (3+ dükkan)', wage: 3 },
  pazarlama: { name: 'Pazarlama Müdürü', icon: '📣', desc: 'Kampanyalar %30 daha etkili, marka bilinirliği hızlı artar. (Ltd.+)', wage: 3.5 },
  finans: { name: 'Finans Müdürü', icon: '📊', desc: 'Kredi faizleri düşer, yasal vergi planlamasıyla %6 tasarruf. (Ltd.+)', wage: 4 },
  ik: { name: 'İK Müdürü', icon: '🤝', desc: 'Tüm personelin morali yükselir, istifa ve kaçak azalır. (8+ dükkan)', wage: 3 },
};

export function roleName(role: StaffRole, lineId: string) {
  if (role === 'personel') return getLine(lineId).staffRole;
  if (role === 'usta') return lineId === 'kuafor' ? 'Usta Kuaför' : `Usta ${getLine(lineId).staffRole}`;
  return ROLE_INFO[role].name;
}

export function rolesAvailable(s: GameState, shop: Shop): StaffRole[] {
  return (Object.keys(ROLE_INFO) as StaffRole[]).filter((r) => {
    if (r === 'mudur') return shop.tier >= 1 || s.shops.length >= 2;
    return ROLE_INFO[r].minTier <= shop.tier;
  });
}

export function execAvailable(s: GameState, role: ExecRole) {
  const n = s.shops.length;
  const ltd = s.company.legalForm !== 'sahis';
  switch (role) {
    case 'bolge':
      return n >= 4;
    case 'satinalma':
      return n >= 3;
    case 'pazarlama':
    case 'finans':
      return ltd;
    case 'ik':
      return n >= 8;
  }
}

const CITY_WAGE: Record<string, number> = { istanbul: 1.08, ankara: 1.0, izmir: 1.02, antalya: 1.0 };

export function expectedWage(s: GameState, role: StaffRole, skill: number, cityId: string) {
  return Math.round(s.econ.minWage * ROLE_INFO[role].wage * (1 + 0.17 * (skill - 1)) * (CITY_WAGE[cityId] ?? 0.95));
}

/** Sigortasız çalıştırınca işverenin ödediği (SGK primi yok) */
export const UNINSURED_FACTOR = 0.8;
export const staffCost = (st: Staff) => (st.insured ? st.wage : st.wage * UNINSURED_FACTOR);

const PREV_JOBS: Record<StaffRole, string[]> = {
  cirak: ['Üniversite öğrencisi', 'Lise son sınıf, akşamları boş', 'Açıköğretim öğrencisi', 'Yaz tatilinde iş arıyor', 'Mahallenin çocuğu, ilk işi'],
  personel: ['Zincir markette kasiyerlik', 'Kafede garsonluk', 'Fabrikada vardiyalı işçi', 'Kargo firmasında dağıtım', 'Ev hanımı, işe dönüyor', 'Askerden yeni dönmüş', 'AVM’de satış danışmanı'],
  usta: ['20 yıllık esnaf, dükkanını kapatmış', 'Otel mutfağında şef yardımcısı', 'Rakip dükkanın eski ustası', 'Memleketinde kendi işini yapmış', 'Ünlü bir zincirde uzman'],
  guvenlik: ['Özel güvenlik sertifikalı', 'Emekli bekçi', 'AVM güvenliği'],
  temizlik: ['Hastane temizlik personeli', 'Plaza temizliği', 'Ev temizliği yapıyor'],
  mudur: ['Zincir mağaza müdürü', 'Otel resepsiyon şefi', 'Kendi işini batırmış, tecrübeli', 'İşletme mezunu, hırslı', 'Bölge sorumlusu'],
};

export function makeStaff(s: GameState, role: StaffRole, cityId: string, skillMean: number, opts: Partial<Staff> = {}): Staff {
  const female = chance(0.42);
  const name = `${pick(female ? FEMALE_NAMES : MALE_NAMES)} ${pick(SURNAMES)}`;
  let skill = Math.round(clamp(gauss(skillMean, 0.75), 1, 5));
  if (role === 'cirak') skill = Math.min(skill, 3);
  if (role === 'usta') skill = Math.max(skill, 3);
  if (role === 'mudur') skill = Math.max(skill, 2);
  const honesty = Math.round(clamp(gauss(66, 21), 5, 100));
  let ref: Staff['ref'];
  const r = Math.random();
  if (honesty > 72) ref = r < 0.6 ? 'Güçlü' : r < 0.9 ? 'Orta' : 'Yok';
  else if (honesty > 45) ref = r < 0.25 ? 'Güçlü' : r < 0.75 ? 'Orta' : 'Yok';
  else ref = r < 0.1 ? 'Güçlü' : r < 0.35 ? 'Orta' : r < 0.7 ? 'Zayıf' : 'Yok';
  const student = role === 'cirak' && chance(0.75);
  const age = student ? randInt(17, 24) : role === 'usta' ? randInt(30, 58) : role === 'mudur' ? randInt(28, 50) : randInt(19, 52);
  const expYears = role === 'cirak' ? randInt(0, 1) : Math.max(0, Math.round((age - 18) * (0.25 + skill * 0.1)));
  const wage = Math.round(expectedWage(s, role, skill, cityId) * (0.92 + Math.random() * 0.18));
  return {
    id: uid(s, 'st'),
    name,
    role,
    skill,
    honesty,
    morale: 70,
    wage,
    hiredDay: s.day,
    sickUntil: 0,
    trainingUntil: 0,
    ref,
    age,
    trait: pick(STAFF_TRAITS),
    insured: true,
    student,
    expYears,
    prevJob: pick(PREV_JOBS[role]),
    ...opts,
  };
}

/** Kapıya gelen iş arayanlar (haftalık ücretsiz havuz) */
export function refreshWalkIns(s: GameState, shop: Shop) {
  const roles = rolesAvailable(s, shop).filter((r) => r !== 'mudur');
  const n = randInt(2, 4);
  shop.candidates = Array.from({ length: n }, () => makeStaff(s, pick(roles.concat(['personel', 'personel', 'cirak'])), shop.cityId, 2.2));
  shop.candidatesDay = s.day;
}

/** Maaş teklif seviyesine göre ilan ver: 0 asgari, 1 iyi, 2 çok iyi, 3 sektör üstü */
export function postJobAd(s: GameState, shop: Shop, role: StaffRole, level: 0 | 1 | 2 | 3) {
  const mean = 1.6 + level * 0.95;
  const n = 3 + (level >= 2 ? 1 : 0);
  shop.candidates = Array.from({ length: n }, () => makeStaff(s, role, shop.cityId, mean));
  shop.candidatesDay = s.day;
}

export function makeExec(s: GameState, role: ExecRole): Executive {
  const female = chance(0.45);
  const skill = randInt(2, 5);
  return {
    id: uid(s, 'ex'),
    role,
    name: `${pick(female ? FEMALE_NAMES : MALE_NAMES)} ${pick(SURNAMES)}`,
    skill,
    wage: Math.round(s.econ.minWage * EXEC_INFO[role].wage * (1 + 0.2 * (skill - 3))),
    hiredDay: s.day,
  };
}

export function severance(s: GameState, st: Staff) {
  const years = (s.day - st.hiredDay) / 365;
  if (years < 1 || !st.insured) return 0;
  return Math.round(st.wage * Math.floor(years));
}
