import { useState } from 'react';
import { stripEmoji } from '../icons';
import { NewsList } from '../shared/News';
import { tabOpen } from '../../game/engine/unlocks';
import { useGame } from '../../store';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { getLine } from '../../game/data/lines';
import { getNb } from '../../game/data/cities';
import { netWorth, overdraftLimit, totalDebt } from '../../game/engine/finance';
import { fmtDate, fmtTL } from '../../game/engine/util';
import { upcomingSpecials } from '../../game/engine/economy';
import { COMPLIANCE_MAP, complianceFor, isCompliant } from '../../game/engine/compliance';
import { Bar, BarChart, Btn, GLOSSARY, Hint, LineChart, Money, Panel, Stat, Tag } from '../components';
import { adviceFor, statusSentences } from '../advisor';
import { activeCategories } from '../../game/engine/demand';
import type { GameState } from '../../game/types';
import { LineIcon } from '../pixel/LineIcon';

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
          <span>{stripEmoji(l.text)}</span>
        </div>
      ))}
    </div>
  );
}

function FirstSteps({ g }: { g: GameState }) {
  const steps = [
    { t: 'Zamanı başlat (oynat düğmesine bas)', done: g.day > 2 },
    { t: 'Dükkanına gir, ürün fiyatlarına bak', done: !!g.flags.seenProducts },
    { t: 'Personel sekmesinde adaylara göz at', done: !!g.flags.seenStaff || g.shops.some((s) => s.staff.length >= 2) },
    { t: 'İlk ayın kapanışını gör', done: g.monthly.length >= 1 },
    ...(tabOpen(g, 'tedarik') ? [{ t: 'Yeni açılan Tedarik bölümünde toptancına bak', done: !!g.flags['seenTab-tedarik'] }] : []),
    ...(tabOpen(g, 'mahalle') ? [{ t: 'Komşu esnafa bir çay ısmarla', done: g.shops.some((s) => s.neighbors.some((n) => n.lastAction >= 0)) }] : []),
    ...(tabOpen(g, 'pazarlama') ? [{ t: 'Bir kampanya başlat (el ilanı ucuzdur)', done: g.month.marketing > 0 || g.monthly.some((m) => m.marketing > 0) }] : []),
  ];
  if (steps.every((x) => x.done) || g.day > 150) return null;
  return (
    <Panel title="İlk adımlar">
      <div className="steps-list">
        {steps.map((x) => (
          <div key={x.t} className={`step-i ${x.done ? 'done' : ''}`}>
            <span className="chk">{x.done ? '✓' : ''}</span>
            {x.t}
          </div>
        ))}
      </div>
    </Panel>
  );
}

export default function Dashboard() {
  const g = useGame((s) => s.game)!;
  const openShop = useGame((s) => s.openShop);
  const go = useGame((s) => s.go);
  const last = g.monthly[g.monthly.length - 1];
  const nw = netWorth(g);
  const staff = g.shops.reduce((a, s) => a + s.staff.length, 0);
  const hist = g.history.slice(-180);
  const months = g.monthly.slice(-6);
  const ups = upcomingSpecials(g.day, 30);
  const [liveId, setLiveId] = useState<string | null>(null);
  const live = g.shops.find((s) => s.id === liveId) ?? g.shops.find((s) => s.id === g.owner.shopId) ?? g.shops[0];
  const tips = adviceFor(g).slice(0, 4);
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
          </p>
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
            <NewsList g={g} limit={4} />
          </div>
          <div className="col" style={{ gap: 10 }}>
            {g.shops.length > 1 && (
              <select value={live.id} onChange={(e) => setLiveId(e.target.value)}>
                {g.shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <div className="grid g2">
              <Stat label="Kasadaki para" value={<Money v={g.cash} />} tone={g.cash < 0 ? 'bad' : undefined} sub={<>Eksi limit {fmtTL(overdraftLimit(g))} <Hint text={GLOSSARY.kmh} /></>} />
              <Stat label="Geçen ay" value={last ? <Money v={last.profit} sign /> : '—'} tone={last ? (last.profit >= 0 ? 'good' : 'bad') : undefined} sub={last ? (last.profit >= 0 ? 'kâr' : 'zarar') : 'ilk ay sürüyor'} />
            </div>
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
                <Btn small onClick={() => (t.shopId ? openShop(t.shopId, t.shopTab) : go(t.tab))}>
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
        <div className="col" style={{ gap: 14 }}>
          <FirstSteps g={g} />
          <div className="grid g2">
            <Stat label="Net servet" value={fmtTL(nw)} sub={<>Borç {fmtTL(totalDebt(g))} <Hint text={GLOSSARY.netdeger} /></>} />
            <Stat label="Kredi notu" value={`${Math.round(g.company.creditScore)}/100`} sub={<>Bankanın sana güveni <Hint text={GLOSSARY.kredinotu} /></>} />
          </div>
        </div>
      </div>
      <div className="grid g2">
        <Panel title="Kasadaki para">
          <p className="caption">{hist.length > 5 ? (cashChange >= 0 ? `Son 6 ayda kasan ${fmtTL(cashChange)} büyüdü.` : `Son 6 ayda kasandan ${fmtTL(-cashChange)} eridi.`) : 'Birkaç gün sonra burada kasanın nasıl değiştiğini göreceksin.'} Çizgi yukarı gidiyorsa iyi.</p>
          <LineChart data={hist.map((h) => h.cash)} labelOf={(i) => fmtDate(hist[i].day)} />
        </Panel>
        <Panel title="Aylık kâr / zarar">
          <p className="caption">{months.length ? `Son ${months.length} ayın ${profitMonths} tanesinde kâr ettin. Yeşil = kâr, kırmızı = zarar.` : 'İlk ay kapanınca burada göreceksin. Yeşil kâr, kırmızı zarar demek.'}</p>
          <BarChart data={months.map((m) => m.profit)} labels={months.map((m) => m.label)} />
        </Panel>
      </div>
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
      <Panel title="Kariyer yolu">
        <CareerLadder g={g} />
      </Panel>
    </div>
  );
}
