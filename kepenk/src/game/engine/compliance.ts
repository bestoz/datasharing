// Resmi denetimler ve evrak/uyum yükümlülükleri
import { getLine } from '../data/lines';
import { lt } from './lineText';
import type { EventChoiceView, GameState, Shop } from '../types';
import { hasRole } from './demand';
import type { EventDef } from './events';
import { chance, clamp, fmtTL, P, spend, ek } from './util';
import { shopHours, staffing } from './hours';

export interface ComplianceDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  kind: 'yillik' | 'aylik';
  cost: number;
  lines?: string[];
  minStaff?: number;
}

const WEIGH = ['manav', 'kasap', 'kuruyemis', 'balikci', 'bakkal', 'baklava'];
const FRY = ['lokanta', 'doner', 'balikci', 'firin', 'waffle', 'pide'];
const FOOD = ['cigkofte', 'kahve', 'firin', 'doner', 'lokanta', 'kasap', 'manav', 'waffle', 'balikci', 'bakkal', 'kuruyemis', 'pide', 'baklava'];

export const COMPLIANCE: ComplianceDef[] = [
  { id: 'ruhsat', name: 'İşyeri Açma ve Çalışma Ruhsatı', icon: '📜', desc: 'Belediyeden alınır, açılışta verildi. Taşınınca yenilenmeli.', kind: 'yillik', cost: 0 },
  { id: 'yangin', name: 'Yangın Tüpü Dolumu & Kontrolü', icon: '🧯', desc: 'Yıllık dolum. İtfaiye denetiminde sorulur. Yangın hasarını da azaltır.', kind: 'yillik', cost: 3000 },
  { id: 'terazi', name: 'Terazi Damga Muayenesi', icon: '⚖️', desc: 'Ölçü-Ayar: tartı aletleri her yıl muayene edilir.', kind: 'yillik', cost: 1500, lines: WEIGH },
  { id: 'hijyen', name: 'Hijyen Eğitimi Sertifikaları', icon: '🧼', desc: 'Gıda ile çalışan personel için zorunlu eğitim.', kind: 'yillik', cost: 4000, lines: [...FOOD, 'kuafor'] },
  { id: 'reklam', name: 'İlan & Reklam Vergisi (tabela)', icon: '🪧', desc: 'Belediyeye yıllık tabela vergisi. Büyük/ışıklı tabela daha pahalı.', kind: 'yillik', cost: 2500 },
  { id: 'isg', name: 'İSG Hizmeti (OSGB)', icon: '🦺', desc: 'İş güvenliği uzmanı ve işyeri hekimi hizmeti. 2+ çalışanda zorunlu.', kind: 'aylik', cost: 2500, minStaff: 2 },
  { id: 'atikyag', name: 'Atık Yağ Sözleşmesi', icon: '🛢️', desc: 'Kızartma yağını lisanslı firmaya teslim etmek zorunlu.', kind: 'aylik', cost: 800, lines: FRY },
];
export const COMPLIANCE_MAP = Object.fromEntries(COMPLIANCE.map((c) => [c.id, c]));

export function complianceFor(s: GameState, sh: Shop) {
  return COMPLIANCE.filter((c) => (!c.lines || c.lines.includes(sh.lineId)) && (!c.minStaff || sh.staff.length >= c.minStaff || c.kind === 'aylik'));
}

export function isCompliant(s: GameState, sh: Shop, id: string) {
  const d = COMPLIANCE_MAP[id];
  if (!d) return true;
  if (id === 'ruhsat') return (sh.compliance.ruhsat ?? 1) !== 0;
  if (d.minStaff && sh.staff.length < d.minStaff) return true;
  if (d.kind === 'aylik') return sh.compliance[id] === 1;
  return (sh.compliance[id] ?? sh.openedDay + 365) > s.day;
}

export function complianceCost(s: GameState, sh: Shop, id: string) {
  const d = COMPLIANCE_MAP[id];
  const mult = id === 'reklam' ? ({ boya: 0.6, kutu: 1, led: 1.6, kutuharf: 1.4, neon: 1.5, ahsap: 1 } as Record<string, number>)[sh.sign] ?? 1 : 1;
  return Math.round(P(s, d.cost) * (1 + sh.tier * 0.5) * mult);
}

export function renewCompliance(s: GameState, shopId: string, id: string) {
  const sh = s.shops.find((x) => x.id === shopId);
  const d = COMPLIANCE_MAP[id];
  if (!sh || !d) return { ok: false, msg: 'Geçersiz' };
  if (d.kind === 'aylik') {
    sh.compliance[id] = sh.compliance[id] === 1 ? 0 : 1;
    return { ok: true, msg: sh.compliance[id] ? `${d.name} başladı (aylık ${fmtTL(complianceCost(s, sh, id))}).` : `${d.name} iptal edildi.` };
  }
  const cost = complianceCost(s, sh, id);
  if (s.cash < cost) return { ok: false, msg: 'Para yok.' };
  spend(s, cost, 'other');
  sh.compliance[id] = Math.max(s.day, sh.compliance[id] ?? 0) + 365;
  return { ok: true, msg: `${d.name} yenilendi (1 yıl).` };
}

export function complianceMonthly(s: GameState, sh: Shop) {
  let t = 0;
  for (const d of COMPLIANCE) if (d.kind === 'aylik' && sh.compliance[d.id] === 1 && (!d.lines || d.lines.includes(sh.lineId))) t += complianceCost(s, sh, d.id);
  return t;
}

// ---------- Denetim olayları ----------
const C = (label: string, hint?: string, tone?: EventChoiceView['tone'], disabled?: boolean): EventChoiceView => ({ label, hint, tone, disabled });

interface Inspector {
  id: string;
  who: string;
  icon: string;
  lines?: string[];
  items: (s: GameState, sh: Shop) => { ok: boolean; label: string }[];
  fine: number;
  chance: number;
}

const INSPECTORS: Inspector[] = [
  {
    id: 'd_zabita',
    who: 'Belediye zabıta ekipleri',
    icon: '👮',
    fine: 9000,
    chance: 0.0012,
    items: (s, sh) => [
      { ok: isCompliant(s, sh, 'ruhsat'), label: 'İşyeri ruhsatı' },
      { ok: isCompliant(s, sh, 'reklam'), label: 'Tabela ilan-reklam vergisi' },
      { ok: sh.decor.condition > 30 || chance(0.6), label: lt(sh.lineId).svc ? 'Görünür fiyat tarifesi' : lt(sh.lineId).food ? 'Menü ve görünür fiyat tarifesi' : 'Fiyat etiketleri ve görünür tarife' },
    ],
  },
  {
    id: 'd_itfaiye',
    who: 'İtfaiye yangın güvenliği ekibi',
    icon: '🚒',
    fine: 12000,
    chance: 0.0007,
    items: (s, sh) => [
      { ok: isCompliant(s, sh, 'yangin'), label: 'Dolu ve kontrollü yangın tüpü' },
      { ok: sh.equipment.condition > 35 || chance(0.5), label: 'Elektrik tesisatı güvenliği' },
    ],
  },
  {
    id: 'd_saglik',
    who: 'İl Sağlık Müdürlüğü denetçileri',
    icon: '🩺',
    lines: ['kuafor'],
    fine: 15000,
    chance: 0.0015,
    items: (s, sh) => [
      { ok: isCompliant(s, sh, 'hijyen'), label: 'Personel hijyen sertifikaları' },
      { ok: sh.decor.condition > 45 || hasRole(s, sh, 'temizlik'), label: 'Makas/jilet sterilizasyonu' },
      { ok: sh.tier < 2 || sh.depts.length === 0 || chance(0.7), label: 'Cihazlar için sağlık izni' },
    ],
  },
  {
    id: 'd_olcu',
    who: 'Ölçü-Ayar memurları',
    icon: '⚖️',
    lines: WEIGH,
    fine: 7000,
    chance: 0.001,
    items: (s, sh) => [{ ok: isCompliant(s, sh, 'terazi'), label: 'Damgalı ve muayeneli terazi' }],
  },
  {
    id: 'd_isg',
    who: 'Çalışma Bakanlığı iş müfettişi',
    icon: '🦺',
    fine: 25000,
    chance: 0.0008,
    items: (s, sh) => [
      { ok: isCompliant(s, sh, 'isg'), label: 'İş güvenliği uzmanı / işyeri hekimi' },
      { ok: sh.staff.every((x) => x.insured), label: 'Tüm çalışanlar kayıtlı' },
      { ok: staffing(s, sh).otPerHead <= 2 || chance(0.5), label: 'Fazla mesai sınırına uyulması' },
    ],
  },
  {
    id: 'd_cevre',
    who: 'Çevre İl Müdürlüğü',
    icon: '🛢️',
    lines: FRY,
    fine: 20000,
    chance: 0.0009,
    items: (s, sh) => [{ ok: isCompliant(s, sh, 'atikyag'), label: 'Lisanslı firmayla atık yağ sözleşmesi' }],
  },
  {
    id: 'd_tekel',
    who: 'Tütün ve alkol denetim ekibi',
    icon: '🚬',
    lines: ['bakkal'],
    fine: 30000,
    chance: 0.0012,
    items: (s, sh) => [
      { ok: !sh.addons.includes('tekel') || shopHours(sh).close <= 22 || chance(0.9), label: '22:00’den sonra alkol satışı yapılmaması' },
      { ok: !sh.addons.includes('tekel') || chance(0.85), label: '18 yaş altına satış yapılmaması' },
    ],
  },
  {
    id: 'd_ticaret',
    who: 'Ticaret İl Müdürlüğü fiyat denetimi',
    icon: '🏷️',
    fine: 18000,
    chance: 0.0009,
    items: (s, sh) => {
      const maxP = Math.max(...Object.values(sh.products).map((p) => p.priceMult));
      return [
        { ok: !(maxP > 1.6 && (s.econ.phase === 'kriz' || s.econ.pandemicStage > 0)), label: 'Fahiş fiyat artışı yapılmaması' },
        { ok: sh.decor.condition > 25 || chance(0.6), label: lt(sh.lineId).priceList },
      ];
    },
  },
  {
    id: 'd_fis',
    who: 'Vergi dairesi fiş kontrol ekibi (sivil)',
    icon: '🧾',
    fine: 15000,
    chance: 0.001,
    items: (s) => [{ ok: s.taxPolicy === 0 || chance(s.taxPolicy === 1 ? 0.55 : 0.2), label: 'Her satışa fiş/fatura' }],
  },
];

export const COMPLIANCE_EVENTS: EventDef[] = INSPECTORS.map((ins) => ({
  id: ins.id,
  scope: 'shop' as const,
  cooldown: 220,
  chance: (s: GameState, sh?: Shop) => (sh && (!ins.lines || ins.lines.includes(sh.lineId)) ? ins.chance * (1 + sh.tier * 0.3) : 0),
  prepare: (s: GameState, sh?: Shop) => {
    const res = ins.items(s, sh!);
    const fails = res.filter((r) => !r.ok).map((r) => r.label);
    const fine = Math.round(P(s, ins.fine) * fails.length * (1 + sh!.tier * 0.5));
    return { passes: res.filter((r) => r.ok).map((r) => r.label), fails, fine };
  },
  build: (s: GameState, c: Record<string, any>, sh?: Shop) => {
    const list = [...c.passes.map((x: string) => `✅ ${x}`), ...c.fails.map((x: string) => `❌ ${x}`)].join('\n');
    if (!c.fails.length)
      return { title: `Denetim: ${ins.who}`, icon: ins.icon, text: `${ins.who} ${ek(sh!.name, 'e')} geldi ve kontrol etti:\n${list}\n\nHer şey tamam!`, choices: [C('👍 Çay ikram et, uğurla')] };
    return {
      title: `Denetim: ${ins.who}`,
      icon: ins.icon,
      text: `${ins.who} ${ek(sh!.name, 'e')} geldi ve kontrol etti:\n${list}\n\nEksikler için idari para cezası: ${fmtTL(c.fine)}.`,
      choices: [
        C(`💳 Cezayı öde, eksikleri tamamla`, 'Eksik evraklar hemen yenilenir.', 'neutral'),
        C('⚖️ İtiraz et', s.company.esnafOdasi ? 'Esnaf odası avukatı destek olur.' : 'Şansın düşük.', 'risky'),
        C('🙏 Süre iste', '%40 sadece uyarı. Olmazsa ceza artar.', 'risky'),
      ],
    };
  },
  resolve: (s: GameState, c: Record<string, any>, i: number, sh?: Shop): [string, ('good' | 'bad' | 'neutral')?] => {
    if (!c.fails.length) {
      sh!.reputation = clamp(sh!.reputation + 1, 0, 100);
      return ['Denetim temiz geçti.', 'good'];
    }
    const fix = () => {
      for (const d of complianceFor(s, sh!)) {
        if (isCompliant(s, sh!, d.id)) continue;
        if (d.kind === 'aylik') sh!.compliance[d.id] = 1;
        else {
          spend(s, complianceCost(s, sh!, d.id), 'other');
          sh!.compliance[d.id] = s.day + 365;
        }
      }
    };
    if (i === 0) {
      spend(s, c.fine, 'fines');
      fix();
      return ['Ceza ödendi, eksikler tamamlandı.', 'neutral'];
    }
    if (i === 1) {
      spend(s, P(s, 5000), 'fines');
      if (chance(s.company.esnafOdasi ? 0.5 : 0.2)) {
        fix();
        return ['İtirazın kabul edildi. Sadece eksikleri tamamladın.', 'good'];
      }
      spend(s, c.fine, 'fines');
      fix();
      return ['İtiraz reddedildi.', 'bad'];
    }
    if (chance(0.4)) {
      fix();
      return ['Memur anlayışlı çıktı: “Bir hafta süre, sonra tekrar geleceğim.” Eksikleri tamamladın.', 'good'];
    }
    spend(s, c.fine * 1.5, 'fines');
    fix();
    if (ins.id === 'd_tekel' && sh!.addons.includes('tekel')) {
      sh!.addons = sh!.addons.filter((x) => x !== 'tekel');
      return ['Ceza katlandı ve tekel satış belgen iptal edildi! Yeniden başvurman gerekecek.', 'bad'];
    }
    return ['Süre verilmedi, ceza artırıldı.', 'bad'];
  },
}));

void getLine;
