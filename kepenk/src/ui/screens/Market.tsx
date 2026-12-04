import { useGame } from '../../store';
import { CITIES } from '../../game/data/cities';
import { getLine } from '../../game/data/lines';
import { phaseName, upcomingSpecials, WEATHER_INFO } from '../../game/engine/economy';
import { fmtDate, fmtMonth, fmtPct, fmtTL } from '../../game/engine/util';
import { LineChart, Panel, Stat, Tag } from '../components';
import { Feed } from './Dashboard';
import { LineIcon } from '../pixel/LineIcon';
import { stripEmoji } from '../icons';
import { InvestPanel } from './Invest';

export default function Market() {
  const g = useGame((s) => s.game)!;
  const e = g.econ;
  const h = e.history;
  const hg = h.filter((x) => x.gold);
  const hb = h.filter((x) => x.bist);
  const ups = upcomingSpecials(g.day, 90);
  const myLines = [...new Set(g.shops.map((s) => s.lineId))];
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="page-h">
        <div>
          <h1>Piyasa & Haberler</h1>
          <p>Ekonomi, takvim, hava durumu ve gündem.</p>
        </div>
      </div>
      <div className="grid g5">
        <Stat label="Ekonomi" value={phaseName(e.phase)} tone={e.phase === 'kriz' ? 'bad' : e.phase === 'buyume' ? 'good' : e.phase === 'durgunluk' ? 'warn' : undefined} sub={`Talep x${e.demand.toFixed(2)}`} />
        <Stat label="Aylık enflasyon" value={fmtPct(e.inflation)} sub={`Yıllık ~${fmtPct(Math.pow(1 + e.inflation, 12) - 1, 0)}`} />
        <Stat label="Dolar/TL" value={e.usd.toFixed(2).replace('.', ',')} sub={`Başlangıç ${e.usdStart}`} />
        <Stat label="Politika faizi" value={fmtPct(e.rate, 0)} />
        <Stat label="Asgari ücret (işveren)" value={fmtTL(e.minWage)} sub={`Fiyat endeksi x${e.priceIndex.toFixed(2)}`} />
      </div>
      <Panel title="Ekonomi ne durumda?">
        <div className="status">
          <p>
            {e.phase === 'kriz'
              ? 'Ekonomi krizde. Müşteriler harcamayı kıstı, dolar ve maliyetler hızla artıyor. Nakdini koru, büyük yatırımları ertele.'
              : e.phase === 'durgunluk'
                ? 'Piyasa durgun. İnsanlar daha az harcıyor. Ucuz fiyat ve kampanyalar daha etkili.'
                : e.phase === 'buyume'
                  ? 'Ekonomi canlı. İnsanlar alışverişe hevesli, büyümek için iyi bir zaman.'
                  : 'Piyasa normal seyrediyor.'}
          </p>
          <p>Fiyatlar her ay ortalama {fmtPct(e.inflation)} artıyor. Yani bugün 100 liraya aldığın mal gelecek ay ~{Math.round(100 * (1 + e.inflation))} lira olacak. Satış fiyatların da onunla birlikte yükselir.</p>
          <p>Asgari ücret (işverene maliyeti) şu an {fmtTL(e.minWage)}. Ocak ve Temmuz’da zam gelir.</p>
        </div>
      </Panel>
      <InvestPanel />
      <details className="more">
        <summary>Piyasa grafikleri (enflasyon, dolar, faiz, altın, borsa)</summary>
      <div className="grid g3">
        <Panel title="Aylık enflasyon">
          <LineChart data={h.map((x) => x.inflation * 100)} format={(v) => `%${v.toFixed(1)}`} labelOf={(i) => fmtMonth(h[i].day)} zero={false} />
        </Panel>
        <Panel title="Dolar/TL">
          <LineChart data={h.map((x) => x.usd)} format={(v) => `${v.toFixed(2)}\u00a0₺`} labelOf={(i) => fmtMonth(h[i].day)} zero={false} />
        </Panel>
        <Panel title="Politika faizi">
          <LineChart data={h.map((x) => x.rate * 100)} format={(v) => `%${v.toFixed(0)}`} labelOf={(i) => fmtMonth(h[i].day)} zero={false} />
        </Panel>
        {hg.length > 1 && (
          <Panel title="Gram altın">
            <LineChart data={hg.map((x) => x.gold!)} format={(v) => fmtTL(v)} labelOf={(i) => fmtMonth(hg[i].day)} zero={false} />
          </Panel>
        )}
        {hb.length > 1 && (
          <Panel title="Borsa endeksi">
            <LineChart data={hb.map((x) => x.bist!)} format={(v) => Math.round(v).toLocaleString('tr-TR')} labelOf={(i) => fmtMonth(hb[i].day)} zero={false} />
          </Panel>
        )}
      </div>
      </details>
      <div className="grid g2">
        <Panel fold title="Takvim (önümüzdeki 90 gün)">
          {!ups.length && <div className="muted">Yakında özel gün yok.</div>}
          <div className="col">
            {ups.map((u) => {
              const eff = myLines.map((l) => ({ l, v: getLine(l).seasonal[u.key] })).filter((x) => x.v && Math.abs(x.v - 1) >= 0.05);
              return (
                <div key={u.key} className="setting">
                  <div className="sl">
                    <b>{stripEmoji(u.name)}</b>
                    <small>{fmtDate(g.day + u.inDays)} · {u.inDays} gün sonra</small>
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    {eff.length ? (
                      eff.map((x) => (
                        <Tag key={x.l} tone={x.v! > 1 ? 'good' : 'bad'}>
                          <LineIcon id={x.l} size={14} /> {x.v! > 1 ? '+' : ''}
                          {Math.round((x.v! - 1) * 100)}%
                        </Tag>
                      ))
                    ) : (
                      <span className="muted small">İşlerine etkisi az</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel fold title="Hava durumu" className="flush">
          <table className="t">
            <tbody>
              {CITIES.filter((c) => g.shops.some((s) => s.cityId === c.id) || c.id === g.homeCityId).map((c) => {
                const w = e.weather[c.id];
                return (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>
                      {WEATHER_INFO[w]?.name}
                    </td>
                    <td className="r">{e.temp[c.id]}°C</td>
                    <td className="small muted">{g.shops.filter((s) => s.cityId === c.id).length ? `${g.shops.filter((s) => s.cityId === c.id).length} dükkan` : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      </div>
      <Panel fold title="Gündem" className="flush">
        <div style={{ padding: '0 12px' }}>
          <Feed g={{ ...g, log: g.log.filter((l) => l.type === 'news' || l.type === 'money') }} limit={12} />
        </div>
      </Panel>
    </div>
  );
}
