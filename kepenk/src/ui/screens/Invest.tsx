import { useState } from 'react';
import { useGame } from '../../store';
import { ASSETS, assetPrice, buyAsset, depositMonthly, holdingValue, MIN_TRADE, portfolioCost, portfolioValue, sellAsset } from '../../game/engine/invest';
import { fmtPct, fmtTL } from '../../game/engine/util';
import type { AssetId, GameState } from '../../game/types';
import { Btn, Hint, Panel, Tag } from '../components';

const num = (v: number, d = 2) => v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });

/** son ayın ve son 12 ayın değişimi (ay başı kayıtlarından) */
function change(g: GameState, id: AssetId) {
  const pick = (x: GameState['econ']['history'][number]) => (id === 'dolar' ? x.usd : id === 'altin' ? x.gold : id === 'borsa' ? x.bist : undefined);
  const h = g.econ.history.map(pick).filter((v): v is number => typeof v === 'number' && v > 0);
  const now = h[h.length - 1];
  const m1 = h.length >= 2 ? now / h[h.length - 2] - 1 : undefined;
  const m12 = h.length >= 13 ? now / h[h.length - 13] - 1 : undefined;
  return { m1, m12 };
}

const pctTag = (v: number | undefined, label: string) =>
  v === undefined ? null : (
    <span className={v >= 0 ? 'good' : 'bad'}>
      {label} {v >= 0 ? '+' : '−'}
      {fmtPct(Math.abs(v), 1)}
    </span>
  );

export function InvestPanel() {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const [amt, setAmt] = useState(50000);
  const cash = Math.max(0, Math.floor(g.cash));
  const total = portfolioValue(g);
  const gain = total - portfolioCost(g);
  const presets: [string, number][] = [
    ['10 bin', 10000],
    ['50 bin', 50000],
    ['250 bin', 250000],
    ['Kasanın ¼', Math.floor(cash / 4 / 1000) * 1000],
    ['Kasanın ½', Math.floor(cash / 2 / 1000) * 1000],
  ];
  return (
    <Panel
      title="Birikim ve yatırım"
      right={
        total > 0 ? (
          <span className="small">
            <b className="mono">{fmtTL(total)}</b>{' '}
            <span className={gain >= 0 ? 'good' : 'bad'}>
              ({gain >= 0 ? '+' : '−'}
              {fmtTL(Math.abs(gain))})
            </span>
          </span>
        ) : undefined
      }
    >
      <p className="help">
        Kasada boş duran para her ay {fmtPct(g.econ.inflation)} eriyor. Dükkana lazım olmayan parayı burada değerlendirebilirsin. Fiyatlar ay başında değişir ve alış-satış arasında makas var, yani bugün alıp yarın satmak kazandırmaz. Kasa icra sınırını aşarsa yatırımların kendiliğinden bozdurulur.
      </p>
      <div className="inv-amt">
        <label className="small muted">Tutar</label>
        <input
          inputMode="numeric"
          value={amt ? amt.toLocaleString('tr-TR') : ''}
          placeholder="ör. 50.000"
          onChange={(e) => setAmt(Math.min(1e11, Number(e.target.value.replace(/\D/g, '')) || 0))}
        />
        <div className="inv-pre">
          {presets.map(([l, v]) => (
            <button key={l} className={`chip ${amt === v && v > 0 ? 'go' : ''}`} disabled={v < MIN_TRADE} onClick={() => setAmt(v)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="col" style={{ gap: 0 }}>
        {ASSETS.map((a) => {
          const h = g.invest?.[a.id];
          const val = holdingValue(g, a.id);
          const hg = val - (h?.cost ?? 0);
          const ch = change(g, a.id);
          const price =
            a.id === 'mevduat'
              ? `Aylık net ${fmtPct(depositMonthly(g), 1)} faiz (yıllık ~${fmtPct(Math.pow(1 + depositMonthly(g), 12) - 1, 0)})`
              : a.id === 'dolar'
                ? `1 $ = ${num(assetPrice(g, a.id))} ₺`
                : a.id === 'altin'
                  ? `1 gr = ${num(assetPrice(g, a.id), 0)} ₺`
                  : `1 pay = ${num(assetPrice(g, a.id))} ₺`;
          const canBuy = amt >= MIN_TRADE && amt <= g.cash;
          return (
            <div key={a.id} className="inv-row">
              <div className="inv-l">
                <div className="row" style={{ gap: 6 }}>
                  <b>{a.name}</b>
                  <Tag tone={a.risk === 'Düşük' ? 'good' : a.risk === 'Orta' ? 'warn' : 'bad'}>{a.risk} risk</Tag>
                  <Hint text={`${a.desc}${a.spread ? ` Alış-satış makası %${num(a.spread * 100, 1)}.` : ''}`} />
                </div>
                <small>
                  {price}
                  {ch.m1 !== undefined && <> · {pctTag(ch.m1, 'son ay')}</>}
                  {ch.m12 !== undefined && <> · {pctTag(ch.m12, '12 ay')}</>}
                </small>
                {val > 0 && (
                  <small>
                    Elinde <b className="mono">{fmtTL(val)}</b>{' '}
                    {Math.abs(hg) >= 1 && (
                      <span className={hg >= 0 ? 'good' : 'bad'}>
                        ({hg >= 0 ? 'kâr +' : 'zarar −'}
                        {fmtTL(Math.abs(hg))})
                      </span>
                    )}
                  </small>
                )}
              </div>
              <div className="inv-b">
                <Btn small kind="good" disabled={!canBuy} title={amt > g.cash ? 'Kasada bu kadar nakit yok' : undefined} onClick={() => act((s) => buyAsset(s, a.id, amt))}>
                  Al
                </Btn>
                <Btn small disabled={val < 1 || (amt < MIN_TRADE && val > amt)} onClick={() => act((s) => sellAsset(s, a.id, amt >= val - 1 ? undefined : amt))}>
                  Sat
                </Btn>
                {val > 0 && (
                  <Btn small kind="ghost" onClick={() => act((s) => sellAsset(s, a.id))}>
                    Tümü
                  </Btn>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="small muted" style={{ margin: '8px 0 0' }}>
        Yatırım, iyi işleyen bir dükkan kadar kazandırmaz. Boştaki paranın yeridir; stok, maaş ve kira parasını buraya bağlama.
      </p>
    </Panel>
  );
}
