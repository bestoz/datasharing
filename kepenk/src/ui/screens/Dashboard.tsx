import { useGame } from '../../store';
import { getLine } from '../../game/data/lines';
import { getNb } from '../../game/data/cities';
import { netWorth, overdraftLimit, totalDebt } from '../../game/engine/finance';
import { fmtDate, fmtTL } from '../../game/engine/util';
import { upcomingSpecials } from '../../game/engine/economy';
import { COMPLIANCE_MAP, complianceFor, isCompliant } from '../../game/engine/compliance';
import { Bar, BarChart, LineChart, Money, Panel, Stat, Tag } from '../components';
import { activeCategories } from '../../game/engine/demand';
import type { GameState } from '../../game/types';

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
    { label: '🏪 İlk dükkan', done: g.stats.shopsOpened > 0 },
    { label: '⬆️ Dükkanı büyüt', done: maxTier >= 1 },
    { label: '🏪🏪 İkinci şube', done: g.peakShops >= 2 },
    { label: '🏛️ Limited şirket', done: g.company.legalForm !== 'sahis' },
    { label: '®️ Marka', done: g.company.brand.registered },
    { label: '🔗 Zincir (3+ markalı)', done: branded >= 3 },
    { label: '🏭 Kendi ürünün', done: g.company.privateLabels.length > 0 },
    { label: '🏢 A.Ş.', done: g.company.legalForm === 'anonim' || g.company.legalForm === 'holding' },
    { label: '🤝 Franchise', done: g.company.franchises.length > 0 },
    { label: '🏦 Holding', done: g.company.legalForm === 'holding' },
    { label: '🌍 Yurt dışı', done: g.company.abroad.length > 0 },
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
          <span>{l.text}</span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const g = useGame((s) => s.game)!;
  const openShop = useGame((s) => s.openShop);
  const last = g.monthly[g.monthly.length - 1];
  const nw = netWorth(g);
  const staff = g.shops.reduce((a, s) => a + s.staff.length, 0);
  const avgRep = g.shops.length ? g.shops.reduce((a, s) => a + s.reputation, 0) / g.shops.length : 0;
  const hist = g.history.slice(-180);
  const alerts = alertsFor(g);
  const months = g.monthly.slice(-12);
  const ups = upcomingSpecials(g.day, 30);
  return (
    <div>
      <div className="page-h">
        <div>
          <h1>Genel Bakış</h1>
          <p>
            {g.owner.name} · {g.shops.length} dükkan · {staff} çalışan · Esnaflığın {Math.floor(g.day / 365)}. yılı
          </p>
        </div>
      </div>
      <div className="grid g5" style={{ marginBottom: 14 }}>
        <Stat label="Nakit" value={<Money v={g.cash} />} sub={`KMH limiti ${fmtTL(overdraftLimit(g))}`} tone={g.cash < 0 ? 'bad' : undefined} />
        <Stat label="Bu ay ciro" value={fmtTL(g.month.revenue)} sub={last ? `Geçen ay ${fmtTL(last.revenue)}` : 'İlk ay'} />
        <Stat label="Geçen ay net" value={last ? <Money v={last.profit} sign /> : '—'} tone={last ? (last.profit >= 0 ? 'good' : 'bad') : undefined} sub={last?.label} />
        <Stat label="Net değer" value={fmtTL(nw)} sub={`Borç ${fmtTL(totalDebt(g))}`} />
        <Stat label="Kredi notu" value={Math.round(g.company.creditScore)} sub={`Ort. itibar ${Math.round(avgRep)}`} tone={g.company.creditScore < 30 ? 'bad' : undefined} />
      </div>
      <Panel title="Kariyer yolu" className="mb">
        <CareerLadder g={g} />
      </Panel>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Panel title="Nakit (son 6 ay)">
          <LineChart data={hist.map((h) => h.cash)} labelOf={(i) => fmtDate(hist[i].day)} />
        </Panel>
        <Panel title="Aylık net kâr / zarar">
          <BarChart data={months.map((m) => m.profit)} labels={months.map((m) => m.label)} />
        </Panel>
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Panel title={`Uyarılar (${alerts.length})`}>
          {alerts.length === 0 && <div className="muted">Her şey yolunda görünüyor. 👌</div>}
          {alerts.slice(0, 10).map((a, i) => (
            <div key={i} className={`alert ${a.tone === 'bad' ? 'bad' : a.tone === 'info' ? 'info' : ''}`} style={{ cursor: a.shopId ? 'pointer' : 'default' }} onClick={() => a.shopId && openShop(a.shopId, a.tab)}>
              {a.text}
            </div>
          ))}
          {ups.length > 0 && (
            <div className="row" style={{ marginTop: 6 }}>
              {ups.slice(0, 4).map((u) => (
                <Tag key={u.key} tone="info">
                  {u.name}: {u.inDays} gün
                </Tag>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Dükkanlar" className="flush">
          <table className="t">
            <thead>
              <tr>
                <th>Dükkan</th>
                <th className="r">Müşteri/gün</th>
                <th className="r">Bu ay ciro</th>
                <th className="r">Geçen ay net</th>
                <th>İtibar</th>
              </tr>
            </thead>
            <tbody>
              {g.shops.map((sh) => {
                const st = sh.stats.slice(-7);
                const c = st.length ? st.reduce((a, x) => a + x.customers, 0) / st.length : 0;
                return (
                  <tr key={sh.id} className="click" onClick={() => openShop(sh.id, 'ozet')}>
                    <td>
                      {getLine(sh.lineId).icon} <b>{sh.name}</b>
                      <div className="small muted">
                        {getLine(sh.lineId).tiers[sh.tier].name} · {getNb(sh.nbId).name}
                      </div>
                    </td>
                    <td className="r">{Math.round(c)}</td>
                    <td className="r">{fmtTL(sh.month.revenue)}</td>
                    <td className="r">
                      <Money v={sh.lastMonth.profit} />
                    </td>
                    <td style={{ minWidth: 80 }}>
                      <Bar value={sh.reputation} tone="auto" small />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      </div>
      <Panel title="Haber akışı" className="flush" right={<span className="muted small">Son olaylar</span>}>
        <div style={{ padding: '0 12px' }}>
          <Feed g={g} />
        </div>
      </Panel>
    </div>
  );
}
