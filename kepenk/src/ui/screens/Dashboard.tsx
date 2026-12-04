import { useState } from 'react';
import { stripEmoji } from '../icons';
import { NewsList } from '../shared/News';
import { badgesEarned } from '../../game/engine/achievements';
import { useGame } from '../../store';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { getLine } from '../../game/data/lines';
import { lt } from '../../game/engine/lineText';
import { getNb } from '../../game/data/cities';
import { netWorth, overdraftLimit, totalDebt } from '../../game/engine/finance';
import { dateOf, fmtDate, fmtTL } from '../../game/engine/util';
import { upcomingSpecials } from '../../game/engine/economy';
import { COMPLIANCE_MAP, complianceFor, isCompliant } from '../../game/engine/compliance';
import { Bar, BarChart, Btn, GLOSSARY, Hint, LineChart, Money, Panel, Stat, Tag } from '../components';
import { adviceFor, statusSentences } from '../advisor';
import { activeCategories } from '../../game/engine/demand';
import type { GameState } from '../../game/types';
import { LineIcon } from '../pixel/LineIcon';
import { getScenario } from '../../game/engine/scenarios';
import { pathSummary } from '../../game/engine/paths';

export function alertsFor(g: GameState) {
  const out: { text: string; tone: 'bad' | 'warn' | 'info'; shopId?: string; tab?: string }[] = [];
  if (g.cash < 0) out.push({ text: `Kasa eksi (${fmtTL(g.cash)}). Limit ${fmtTL(overdraftLimit(g))}. Aşılırsa icra!`, tone: 'bad' });
  if (g.owner.stress > 80) out.push({ text: `Stresin çok yüksek (${Math.round(g.owner.stress)}). Tatil düşün. Sağlık krizi riski!`, tone: 'bad' });
  if (g.overdraftStrikes > 0) out.push({ text: `İcra uyarısı ${g.overdraftStrikes}/3!`, tone: 'bad' });
  for (const sh of g.shops) {
    if (sh.relocateDeadline) out.push({ text: `${sh.name}: ${sh.relocateDeadline - g.day} gün içinde taşınmalısın!`, tone: 'bad', shopId: sh.id, tab: 'ayar' });
    if (sh.equipment.broken) out.push({ text: `${sh.name}: ${getLine(sh.lineId).equipment} arızalı.`, tone: 'warn', shopId: sh.id, tab: 'gorunum' });
    const empty = activeCategories(g, sh).filter((c) => !c.service && sh.products[c.id].stock < 1 && sh.products[c.id].avgSales > 1).length;
    if (empty) out.push({ text: `${sh.name}: ${empty} ürün grubunda raf boş!`, tone: 'warn', shopId: sh.id, tab: 'urunler' });
    if (!sh.staff.length && g.owner.shopId !== sh.id) out.push({ text: `${sh.name}: Dükkanda kimse yok, açılamıyor!`, tone: 'bad', shopId: sh.id, tab: 'personel' });
    const uninsured = sh.staff.filter((s) => !s.insured).length;
    if (uninsured) out.push({ text: `${sh.name}: ${uninsured} sigortasız çalışan (SGK riski).`, tone: 'warn', shopId: sh.id, tab: 'personel' });
    const miss = complianceFor(g, sh).filter((c) => !isCompliant(g, sh, c.id));
    if (miss.length) out.push({ text: `${sh.name}: Eksik evrak: ${miss.map((m) => COMPLIANCE_MAP[m.id].name).join(', ')}`, tone: 'info', shopId: sh.id, tab: 'evrak' });
    if (sh.expiredRisk > 25) out.push({ text: `${sh.name}: Rafta tarihi geçmiş ürün riski yüksek!`, tone: 'warn', shopId: sh.id, tab: 'ayar' });
  }
  return out;
}

export function CareerLadder({ g }: { g: GameState }) {
  const maxTier = Math.max(0, ...g.shops.map((s) => s.tier));
  const branded = g.shops.filter((s) => s.usesBrand).length;
  const steps = [
    { label: 'İlk dükkan', done: g.stats.shopsOpened > 0 },
    { label: 'Dükkanı büyüt', done: maxTier >= 1 },
    { label: 'İkinci şube', done: g.peakShops >= 2 },
    { label: 'Limited şirket', done: g.company.legalForm !== 'sahis' },
    { label: 'Marka', done: g.company.brand.registered },
    { label: 'Zincir (3+ markalı)', done: branded >= 3 },
    { label: 'Kendi ürünün', done: g.company.privateLabels.length > 0 },
    { label: 'A.Ş.', done: g.company.legalForm === 'anonim' || g.company.legalForm === 'holding' },
    { label: 'Franchise', done: g.company.franchises.length > 0 },
    { label: 'Holding', done: g.company.legalForm === 'holding' },
    { label: 'Yurt dışı', done: g.company.abroad.length > 0 },
  ];
  const now = steps.findIndex((s) => !s.done);
  return (
    <div className="ladder">
      {steps.map((s, i) => (
        <span key={i} className="row" style={{ gap: 4 }}>
          <span className={`rung ${s.done ? 'done' : i === now ? 'now' : ''}`}>{s.label}</span>
          {i < steps.length - 1 && <span className="rung-a">›</span>}
        </span>
      ))}
    </div>
  );
}

export function Feed({ g, shopId, limit = 80 }: { g: GameState; shopId?: string; limit?: number }) {
  const items = g.log.filter((l) => !shopId || l.shopId === shopId || !l.shopId).slice(0, limit);
  return (
    <div className="feed">
      {items.map((l, i) => (
        <div key={i} className={`feed-i ${l.type}`}>
          <span className="fd">{fmtDate(l.day)}</span>
          <span>{stripEmoji(l.text)}</span>
        </div>
      ))}
    </div>
  );
}


/** Oyuncuyu çeken bir sonraki somut hedef */
function nextGoal(g: GameState): { title: string; why: string; pct?: number; detail?: string; btn?: { label: string; shopId?: string; tab?: string } } | null {
  const sh = g.shops[0];
  if (!sh) return null;
  const m = g.month;
  const monthProfit = m.revenue + m.income - (m.cogs + m.waste + m.theft + m.rent + m.wages + m.utilities + m.marketing + m.repairs + m.fines + m.interest + m.tax + m.other);
  const dom = dateOf(g.day).getUTCDate();
  const staffTotal = g.shops.reduce((t, x) => t + x.staff.length, 0);
  const last7 = sh.stats.slice(-7);
  const turned = last7.length ? last7.reduce((t, x) => t + x.turned, 0) / last7.length : 0;
  const served = last7.length ? last7.reduce((t, x) => t + x.customers, 0) / last7.length : 0;
  // ilk ay eleman dayatma: ancak sıra gerçekten kaçırıyorsa ya da patron yoruluyorsa öne çıkar
  const squeezed = turned >= 5 && turned / Math.max(1, served + turned) >= 0.06;
  if (staffTotal === 0 && g.day >= 5 && (g.monthly.length > 0 || squeezed || g.owner.stress >= 55)) {
    return {
      title: 'İlk elemanını al',
      why: turned >= 5 ? `Tek başına her müşteriye yetişemiyorsun. Günde ~${Math.round(turned)} kişi sırada beklemekten sıkılıp gidiyor. Kapıya gelen adaylara bir bak.` : 'Tek başına dükkanı çeviriyorsun. Bir eleman hem müşteriye yetişmeni sağlar hem de seni dinlendirir.',
      detail: `Bugüne kadar dükkanda tek başınasın · stresin ${Math.round(g.owner.stress)}/100`,
      btn: { label: 'Adaylara bak', shopId: sh.id, tab: 'personel' },
    };
  }
  if (!g.monthly.length)
    return { title: 'İlk ayı tamamla', why: `Ay sonunda kira ve maaşlar ödenir, ilk kâr-zarar tablon çıkar. ${sh?.lineId === 'emlak' ? 'İlanların güncel' : sh && lt(sh.lineId).goods === 'malzeme' ? 'Malzemen tam' : 'Rafların dolu'}, fiyatların makul olsun.`, pct: dom / 30, detail: `Ay sonuna ${Math.max(1, 31 - dom)} gün · bu ay şu ana kadar ${monthProfit >= 0 ? '+' : '−'}${fmtTL(Math.abs(monthProfit))}` };
  if (!g.monthly.some((x) => x.profit > 0))
    return { title: 'Bir ayı kârla kapat', why: 'Kâr eden dükkan büyüyebilir. Pahalıysan müşteri kaçar, ucuzsan kâr kalmaz. Danışmanın önerilerine göz at.', detail: `Bu ay şu ana kadar ${monthProfit >= 0 ? '+' : '−'}${fmtTL(Math.abs(monthProfit))}`, btn: { label: 'Fiyatlara bak', shopId: sh.id, tab: 'urunler' } };
  const maxTier = Math.max(...g.shops.map((x) => x.tier));
  if (maxTier < 1) {
    const big = g.shops.find((x) => x.tier === 0)!;
    const next = getLine(big.lineId).tiers[1];
    const cost = next.cost * g.econ.priceIndex;
    const pct = Math.min(1, Math.min(big.reputation / next.minRep, Math.max(0, g.cash) / cost, (g.day - big.openedDay) / 90));
    return { title: `Dükkanı büyüt: ${next.name}`, why: 'Daha büyük dükkan daha çok müşteri ve yeni reyonlar demek. İtibar, birikim ve en az 3 aylık tecrübe gerekir.', pct, detail: `İtibar ${Math.round(big.reputation)}/${next.minRep} · Kasa ${fmtTL(Math.max(0, g.cash))}/${fmtTL(cost)} · Tecrübe ${Math.min(3, Math.floor((g.day - big.openedDay) / 30))}/3 ay` };
  }
  if (g.peakShops < 2) {
    const target = 1_000_000 * g.econ.priceIndex;
    return { title: 'İkinci dükkanı aç', why: 'Bir şube daha açınca kazanç katlanır ama yönetmek zorlaşır. İyi bir müdür ya da güvendiğin bir çalışan şart.', pct: Math.min(1, Math.max(0, g.cash) / target), detail: `Kasa ${fmtTL(Math.max(0, g.cash))} / yaklaşık ${fmtTL(target)}` };
  }
  return null;
}

function NextGoal({ g }: { g: GameState }) {
  const openShop = useGame((s) => s.openShop);
  const sc = getScenario(g.flags.scenarioId as string | undefined);
  const scState = g.flags.scenarioState as string | undefined;
  if (sc && scState === 'active') {
    const r = sc.check(g);
    return (
      <div className="goal scen">
        <div className="goal-h">Senaryo · {sc.name}</div>
        <b className="goal-t">{sc.goal}</b>
        <p className="goal-w">{r.progress}</p>
        {r.pct !== undefined && (
          <div className="goal-bar">
            <div style={{ width: `${Math.round(Math.max(0.02, Math.min(1, r.pct)) * 100)}%` }} />
          </div>
        )}
      </div>
    );
  }
  const goal = nextGoal(g);
  if (!goal) return null;
  return (
    <div className="goal">
      <div className="goal-h">Sıradaki hedef</div>
      <b className="goal-t">{goal.title}</b>
      <p className="goal-w">{goal.why}</p>
      {goal.pct !== undefined && (
        <div className="goal-bar">
          <div style={{ width: `${Math.round(goal.pct * 100)}%` }} />
        </div>
      )}
      {goal.detail && <div className="goal-d">{goal.detail}</div>}
      {goal.btn && goal.btn.shopId && (
        <button className="chip go" onClick={() => openShop(goal.btn!.shopId!, goal.btn!.tab, true)}>
          {goal.btn.label} →
        </button>
      )}
    </div>
  );
}

export default function Dashboard() {
  const g = useGame((s) => s.game)!;
  const openShop = useGame((s) => s.openShop);
  const go = useGame((s) => s.go);
  const setPatron = useGame((s) => s.setPatron);
  const last = g.monthly[g.monthly.length - 1];
  const nw = netWorth(g);
  const staff = g.shops.reduce((a, s) => a + s.staff.length, 0);
  const hist = g.history.slice(-180);
  const months = g.monthly.slice(-6);
  const ups = upcomingSpecials(g.day, 30);
  const [liveId, setLiveId] = useState<string | null>(null);
  const live = g.shops.find((s) => s.id === liveId) ?? g.shops.find((s) => s.id === g.owner.shopId) ?? g.shops[0];
  const tips = adviceFor(g).slice(0, 3);
  const advise = useGame((st) => st.advise);
  const status = statusSentences(g);
  const profitMonths = months.filter((m) => m.profit >= 0).length;
  const hour = 8;
  void hour;
  const cashChange = hist.length > 1 ? hist[hist.length - 1].cash - hist[0].cash : 0;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="page-h">
        <div>
          <h1>
            Hayırlı işler, {g.owner.name.split(' ')[0]} {g.owner.gender === 'kadin' ? 'Hanım' : 'Bey'}
          </h1>
          <p>
            {g.shops.length} dükkan · {staff} çalışan · esnaflığının {Math.floor(g.day / 365) + 1}. yılı
            {' · '}
            <button className="link" onClick={() => setPatron(true)}>
              {Object.keys(badgesEarned(g)).length} rozet
            </button>
          </p>
          {pathSummary(g).length > 0 && (
            <p className="small muted" style={{ marginTop: 2 }}>
              Yolun: {pathSummary(g).join(' · ')}
            </p>
          )}
        </div>
      </div>
      {live && (
        <div className="grid split" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
          <div className="col" style={{ gap: 12 }}>
            <div className="scene-wrap" onClick={() => openShop(live.id, 'ozet')} style={{ cursor: 'pointer' }}>
              <ShopCanvas g={g} shop={live} />
              <div className="scene-badge">
                <Tag tone="info">Canlı · {live.name}</Tag>
                {live.stats.length > 0 && <Tag>{live.stats[live.stats.length - 1].customers} müşteri dün</Tag>}
              </div>
            </div>
            <NewsList g={g} limit={3} />
          </div>
          <div className="col" style={{ gap: 10 }}>
            <NextGoal g={g} />
            {g.shops.length > 1 && (
              <select value={live.id} onChange={(e) => setLiveId(e.target.value)}>
                {g.shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <Panel title="Durum">
              <div className="status">
                {status.map((t, i) => (
                  <p key={i}>{t}</p>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
      <div className="grid split" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
        <Panel title="Danışmanın önerileri">
          <div className="col">
            {tips.map((t, i) => (
              <div key={i} className={`tip-card ${t.tone}`}>
                <span>{t.text}</span>
                <Btn small onClick={() => (t.decision && advise(t.decision, t.shopId)) || (t.shopId ? openShop(t.shopId, t.shopTab, !!t.shopTab && t.shopTab !== 'ozet') : go(t.tab))}>
                  {t.btn}
                </Btn>
              </div>
            ))}
            {ups.length > 0 && (
              <div className="row" style={{ marginTop: 4 }}>
                {ups.slice(0, 3).map((u) => (
                  <Tag key={u.key} tone="info">
                    {u.name}: {u.inDays} gün sonra
                  </Tag>
                ))}
              </div>
            )}
          </div>
        </Panel>
      </div>
      {g.shops.length > 1 && (
      <Panel title="Dükkanların" className="flush">
        <table className="t stack">
          <thead>
            <tr>
              <th>Dükkan</th>
              <th className="r">Günlük müşteri</th>
              <th className="r">Geçen ay</th>
              <th>Müşteri memnuniyeti</th>
            </tr>
          </thead>
          <tbody>
            {g.shops.map((sh) => {
              const st = sh.stats.slice(-7);
              const c = st.length ? st.reduce((a, x) => a + x.customers, 0) / st.length : 0;
              return (
                <tr key={sh.id} className="click" onClick={() => openShop(sh.id, 'ozet')}>
                  <td>
                    <LineIcon id={sh.lineId} size={18} /> <b>{sh.name}</b>
                    <div className="small muted">
                      {getLine(sh.lineId).tiers[sh.tier].name} · {getNb(sh.nbId).name}
                    </div>
                  </td>
                  <td className="r">{Math.round(c)}</td>
                  <td className="r">
                    <Money v={sh.lastMonth.profit} />
                  </td>
                  <td style={{ minWidth: 90 }}>
                    <Bar value={sh.reputation} tone="auto" small />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
      )}
    </div>
  );
}
