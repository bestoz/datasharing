import { Fragment, useMemo, useState } from 'react';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { createPreviewGame } from '../preview';
import { SPECIAL_NAMES } from '../../game/engine/economy';
import { stripEmoji } from '../icons';
import { CITIES, getCity } from '../../game/data/cities';
import { LINES, getLine } from '../../game/data/lines';
import { DECOR_STYLES, SIGNS } from '../../game/data/decor';
import { NAME_IDEAS } from '../../game/data/names';
import type { GameState } from '../../game/types';
import { openingCost, expectedCompetitors } from '../../game/engine/init';
import { estimateShop, ISSUE_TEXT } from '../../game/engine/estimate';
import { segments, SEGMENT_ICONS, SEGMENT_NAMES, staticPotential, type Segment } from '../../game/engine/demand';
import { fmtTL } from '../../game/engine/util';
import { CityMap, TurkeyMap, type MapMode } from '../pixel/Maps';
import { Btn, Dots, Modal, Tag, useIsMobile } from '../components';
import { lineColor } from '../pixel/shopScene';
import { SIGN_FONTS } from '../pixel/font';
import { LineIcon } from '../pixel/LineIcon';

/** Bu bütçeyle kaç semtte açılabilir? (şehir verilmezse bütün şehirler) */
export function affordableNbs(lineId: string, cash: number, cityId?: string, decor = 'klasik') {
  return (cityId ? [getCity(cityId)] : CITIES).reduce((a, c) => a + c.neighborhoods.filter((n) => openingCost(null, lineId, n.id, decor).total <= cash).length, 0);
}

const SEG_COLORS: Record<Segment, string> = { ogrenci: '#4c9be8', isci: '#b8863b', beyazyaka: '#8e7cc3', emekli: '#8d9aab', aile: '#3fb37f', turist: '#e07b9a' };

export function SegmentBar({ nbId }: { nbId: string }) {
  const seg = segments(getCity(getNbCity(nbId)).neighborhoods.find((n) => n.id === nbId)!);
  const keys = (Object.keys(seg) as Segment[]).filter((k) => seg[k] > 0.01).sort((a, b) => seg[b] - seg[a]);
  return (
    <div className="col" style={{ gap: 4 }}>
      <div className="seg">
        {keys.map((k) => (
          <div key={k} style={{ width: `${seg[k] * 100}%`, background: SEG_COLORS[k] }} title={`${SEGMENT_NAMES[k]} %${Math.round(seg[k] * 100)}`} />
        ))}
      </div>
      <div className="row small muted" style={{ gap: 8 }}>
        {keys.slice(0, 4).map((k) => (
          <span key={k}>
            <i className="seg-dot" style={{ background: SEG_COLORS[k] }} /> {SEGMENT_NAMES[k]} %{Math.round(seg[k] * 100)}
          </span>
        ))}
      </div>
    </div>
  );
}

function getNbCity(nbId: string) {
  return CITIES.find((c) => c.neighborhoods.some((n) => n.id === nbId))!.id;
}

export function CityPicker({ value, onChange, g, lineId, cash }: { value: string; onChange: (id: string) => void; g?: GameState | null; lineId?: string; cash?: number }) {
  const counts: Record<string, number> = {};
  if (g) for (const sh of g.shops) counts[sh.cityId] = (counts[sh.cityId] ?? 0) + 1;
  return (
    <div className="grid g2 split">
      <TurkeyMap selected={value} onSelect={onChange} counts={counts} />
      <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
        {CITIES.map((c) => {
          const none = cash !== undefined && lineId && affordableNbs(lineId, cash, c.id) === 0;
          return (
          <button key={c.id} className={`card ${value === c.id ? 'on' : ''} ${none ? 'off' : ''}`} onClick={() => !none && onChange(c.id)} aria-disabled={!!none}>
            <div className="card-h">
              <Tag>{c.plate}</Tag> {c.name}
            </div>
            <p>{c.desc}</p>
            {none && <Tag tone="bad">Bütçene uygun semt yok</Tag>}
            {lineId && (c.lineAffinity[lineId] ?? 1) !== 1 && (
              <Tag tone={(c.lineAffinity[lineId] ?? 1) > 1 ? 'good' : 'bad'}>
                {getLine(lineId).short}: {(c.lineAffinity[lineId] ?? 1) > 1 ? 'talep yüksek' : 'talep düşük'}
              </Tag>
            )}
          </button>
          );
        })}
      </div>
    </div>
  );
}

const LINE_GROUPS: { id: string; name: string; lines: string[] }[] = [
  { id: 'hepsi', name: 'Tümü', lines: [] },
  { id: 'gida', name: 'Market & Gıda', lines: ['bakkal', 'manav', 'kasap', 'kuruyemis', 'balikci'] },
  { id: 'yeme', name: 'Yeme-İçme', lines: ['cigkofte', 'kahve', 'firin', 'doner', 'lokanta', 'waffle', 'baklava', 'pide'] },
  { id: 'hizmet', name: 'Hizmet', lines: ['kuafor', 'oto', 'kuru', 'ayakkabi', 'emlak'] },
  { id: 'perakende', name: 'Perakende', lines: ['telefon', 'cicekci', 'kirtasiye', 'butik', 'petshop', 'nalbur'] },
];
const LEVEL = ['', 'Kolay', 'Orta', 'Zor'];
const kTL = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')}\u00a0Mn\u00a0₺` : `${Math.round(v / 1000)}\u00a0bin\u00a0₺`);

function LineDetail({ lineId }: { lineId: string }) {
  const l = getLine(lineId);
  const pv = useMemo(() => createPreviewGame({ lineId, nbId: 'istanbul-uskudar', name: l.tiers[0].name, decor: 'klasik', sign: 'kutu' }), [lineId]);
  const good = Object.entries(l.seasonal).filter(([k, v]) => (v ?? 1) >= 1.15 && SPECIAL_NAMES[k]).map(([k]) => stripEmoji(SPECIAL_NAMES[k]));
  const bad = Object.entries(l.seasonal).filter(([k, v]) => (v ?? 1) <= 0.88 && SPECIAL_NAMES[k]).map(([k]) => stripEmoji(SPECIAL_NAMES[k]));
  if (l.seasonal.yaz && l.seasonal.yaz >= 1.1) good.push('Yaz');
  if (l.seasonal.yaz && l.seasonal.yaz <= 0.9) bad.push('Yaz');
  if (l.seasonal.hamsi) good.push('Hamsi sezonu');
  if (l.seasonal.avyasagi) bad.push('Av yasağı');
  if (l.rainEffect <= 0.5) bad.push('Yağmurlu günler');
  return (
    <aside className="lp-detail" style={{ ['--lc' as string]: lineColor(lineId) }}>
      <div className="lp-scene">
        <ShopCanvas g={pv.g} shop={pv.shop} />
      </div>
      <div className="lp-d-h">
        <LineIcon id={lineId} size={34} />
        <div>
          <h3>{l.name}</h3>
          <span className={`lvl l${l.difficulty}`}>{LEVEL[l.difficulty]}</span> <span className="muted small">Kurulum yaklaşık {kTL(l.tiers[0].cost)}</span>
        </div>
      </div>
      <p className="lp-desc">{l.desc}</p>
      <div className="lp-path">
        {l.tiers.map((t, i) => (
          <span key={i} className="lp-step">
            <i>{i + 1}</i>
            {t.name}
          </span>
        ))}
        <span className="lp-step chain">
          <i>★</i>
          {l.chainName}
        </span>
      </div>
      {(good.length > 0 || bad.length > 0) && (
        <div className="lp-facts">
          {good.length > 0 && (
            <div>
              <b className="good">Patladığı zamanlar</b>
              <span>{[...new Set(good)].join(', ')}</span>
            </div>
          )}
          {bad.length > 0 && (
            <div>
              <b className="bad">Durgun zamanlar</b>
              <span>{[...new Set(bad)].join(', ')}</span>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

export function LinePicker({ value, onChange, cityId, cash }: { value: string; onChange: (id: string) => void; cityId?: string; cash?: number }) {
  const [group, setGroup] = useState('hepsi');
  const mobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const g = LINE_GROUPS.find((x) => x.id === group)!;
  const list = LINES.filter((l) => group === 'hepsi' || g.lines.includes(l.id));
  // bütçenin hiçbir semtte yetmediği iş kolları baştan işaretlenir: oyuncu sonra takılıp kalmasın
  const tooPricey = useMemo(() => (cash === undefined ? new Set<string>() : new Set(LINES.filter((l) => affordableNbs(l.id, cash) === 0).map((l) => l.id))), [cash]);
  return (
    <div className="lp">
      <div className="lp-filters">
        {LINE_GROUPS.map((x) => (
          <button key={x.id} className={`lp-chip ${group === x.id ? 'on' : ''}`} onClick={() => setGroup(x.id)}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="lp-body">
        <div className="lp-grid">
          {list.map((l) => {
            const aff = cityId ? getCity(cityId).lineAffinity[l.id] ?? 1 : 1;
            return (
              <button key={l.id} className={`lp-tile ${value === l.id ? 'on' : ''} ${tooPricey.has(l.id) ? 'off' : ''}`} style={{ ['--lc' as string]: lineColor(l.id) }} onClick={() => {
                  if (tooPricey.has(l.id)) return;
                  onChange(l.id);
                  if (mobile) setSheet(true);
                }} aria-pressed={value === l.id}>
                <div className="lp-art">
                  <LineIcon id={l.id} size={46} />
                </div>
                <div className="lp-name">{l.name}</div>
                <div className="lp-meta">
                  <span>{kTL(l.tiers[0].cost)}</span>
                  <span className={`lvl l${l.difficulty}`}>{LEVEL[l.difficulty]}</span>
                </div>
                {tooPricey.has(l.id) ? <span className="lp-aff down">Bütçen yetmiyor</span> : aff !== 1 && <span className={`lp-aff ${aff > 1 ? 'up' : 'down'}`}>{aff > 1 ? 'Bu şehirde talep yüksek' : 'Bu şehirde talep düşük'}</span>}
              </button>
            );
          })}
        </div>
        {!mobile && <LineDetail lineId={value} />}
      </div>
      {mobile && sheet && (
        <Modal title={getLine(value).name} onClose={() => setSheet(false)}>
          <LineDetail lineId={value} />
          <div className="sheet-actions">
            <Btn kind="primary" onClick={() => setSheet(false)}>
              Bunu seç
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

const MODES: { id: MapMode; label: string }[] = [
  { id: 'pp', label: 'Alım gücü' },
  { id: 'rent', label: 'Kira' },
  { id: 'traffic', label: 'Yoğunluk' },
  { id: 'crime', label: 'Hırsızlık' },
  { id: 'competition', label: 'Rekabet' },
];

export function NbPicker({ cityId, lineId, value, onChange, g, cash, decor = 'klasik' }: { cityId: string; lineId: string; value: string; onChange: (id: string) => void; g?: GameState | null; cash: number; decor?: string }) {
  const [mode, setMode] = useState<MapMode>('pp');
  const mobile = useIsMobile(900);
  const [sheet, setSheet] = useState(false);
  const city = getCity(cityId);
  const rows = city.neighborhoods.map((n) => {
    const cost = openingCost(g ?? null, lineId, n.id, decor);
    const pot = staticPotential(lineId, n.id);
    const comps = g ? g.competitors.filter((c) => c.nbId === n.id && c.lineId === lineId).length || (g.flags[`comp-${n.id}-${lineId}`] ? 0 : expectedCompetitors(lineId, n.id)) : expectedCompetitors(lineId, n.id);
    const mine = g ? g.shops.filter((x) => x.nbId === n.id && x.lineId === lineId).length : 0;
    // kâr beklentisi: oyunun formüllerinden, makul bir oyuncu için ölçeklenmiş tahmin
    const est = estimateShop(lineId, n.id, decor, 'boya', { comps: comps + mine });
    return { n, cost, pot, comps, mine, est };
  });
  // önce bütçenin yettiği semtler, ucuzdan pahalıya
  rows.sort((a, b) => Number(cash < a.cost.total) - Number(cash < b.cost.total) || a.cost.total - b.cost.total);
  const firstOver = rows.findIndex((r) => cash < r.cost.total);
  const sel = rows.find((r) => r.n.id === value);
  const selDetail = sel ? (
          <div className="panel">
            <div className="panel-b col">
              <div className="row between">
                <b>
                  {sel.n.name} {sel.n.district !== sel.n.name && <span className="muted">· {sel.n.district}</span>}
                </b>
                <span className="muted small">{sel.n.note}</span>
              </div>
              <SegmentBar nbId={sel.n.id} />
              <div className="small muted">
                Kâr beklentisi <Dots n={sel.est.stars} tone="good" />{sel.est.issue ? ` · ${ISSUE_TEXT[sel.est.issue]}.` : '.'} Bu semtte aynı işi yapan {sel.comps} rakip{sel.mine ? ` ve ${sel.mine} kendi dükkanın` : ''} var. Günde ~{Math.round(sel.est.customers)} müşteri bekleyebilirsin.
                {sel.n.flood ? ' Su baskını riski var.' : ''}
                {sel.n.renewal >= 2 ? ' Kentsel dönüşüm riski yüksek.' : ''}
              </div>
            </div>
          </div>
  ) : null;
  return (
    <div className="grid split" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.15fr)' }}>
      <div className="col">
        <div className="pill-group">
          {MODES.map((m) => (
            <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <CityMap cityId={cityId} g={g} selected={value} onSelect={onChange} mode={mode} lineId={lineId} />
        {sel && !mobile && selDetail}
      </div>
      {mobile ? (
        <div className="nb-list">
          {rows.map((r, i) => {
            const can = cash >= r.cost.total;
            return (
              <Fragment key={r.n.id}>
                {i === firstOver && <div className="nb-sep">Bütçeni aşan semtler · büyüdükçe buralarda da açabilirsin</div>}
                <button
                  className={`nb-c ${value === r.n.id ? 'on' : ''} ${can ? '' : 'off'}`}
                  onClick={() => {
                    onChange(r.n.id);
                    setSheet(true);
                  }}
                >
                  <div className="nb-c-h">
                    <span>
                      <b>{r.n.name}</b> <small>{r.n.district !== r.n.name ? r.n.district : ''}</small>
                    </span>
                    <span className={`nb-c-p ${can ? '' : 'bad'}`}>{fmtTL(r.cost.total)}</span>
                  </div>
                  <div className="nb-c-m">
                    <span>
                      Alım gücü <Dots n={r.n.pp} />
                    </span>
                    <span>
                      Kalabalık <Dots n={r.n.traffic} />
                    </span>
                    <span>
                      Hırsızlık <Dots n={r.n.crime} tone="bad" />
                    </span>
                  </div>
                  <div className="nb-c-f">
                    Kira {fmtTL(r.cost.rent)}/ay · {r.comps + r.mine} rakip · Kâr beklentisi <Dots n={r.est.stars} tone="good" />
                  </div>
                  {r.est.issue && <div className="nb-issue">{ISSUE_TEXT[r.est.issue]}</div>}
                  {can && cash - r.cost.total < r.cost.rent * 3 && <div className="nb-tight">Açılıştan sonra elinde çok az para kalır</div>}
                </button>
              </Fragment>
            );
          })}
        </div>
      ) : (
      <div className="panel flush" style={{ maxHeight: 520, overflow: 'auto' }}>
        <table className="t stack">
          <thead>
            <tr>
              <th>Semt</th>
              <th className="r">Kira/ay</th>
              <th>Alım gücü</th>
              <th>Yoğunluk</th>
              <th>Hırsızlık</th>
              <th className="r">Rakip</th>
              <th>Kâr beklentisi</th>
              <th className="r">Açılış</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const can = cash >= r.cost.total;
              return (
                <Fragment key={r.n.id}>
                {i === firstOver && (
                  <tr className="t-sep">
                    <td colSpan={8}>
                      Bütçeni aşan semtler <span>· büyüdükçe buralarda da dükkan açabilirsin</span>
                    </td>
                  </tr>
                )}
                <tr className={`click ${value === r.n.id ? 'sel' : ''} ${can ? '' : 'disabled'}`} onClick={() => {
                    onChange(r.n.id);
                    if (mobile) setSheet(true);
                  }}>
                  <td>
                    <b>{r.n.name}</b>
                    <div className="small muted">{r.n.district}</div>
                  </td>
                  <td className="r">{fmtTL(r.cost.rent)}</td>
                  <td>
                    <Dots n={r.n.pp} />
                  </td>
                  <td>
                    <Dots n={r.n.traffic} />
                  </td>
                  <td>
                    <Dots n={r.n.crime} tone="bad" />
                  </td>
                  <td className="r">{r.comps + r.mine}</td>
                  <td>
                    <Dots n={r.est.stars} tone="good" />
                    {r.est.issue && <div className="small bad">{ISSUE_TEXT[r.est.issue]}</div>}
                  </td>
                  <td className="r">{can ? fmtTL(r.cost.total) : <span className="bad">{fmtTL(r.cost.total)}</span>}</td>
                </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      {mobile && sheet && sel && (
        <Modal title={sel.n.name} onClose={() => setSheet(false)}>
          {selDetail}
          <div className="summary-line total">
            <span>Açılış maliyeti</span>
            <span className={cash < sel.cost.total ? 'bad' : ''}>{fmtTL(sel.cost.total)}</span>
          </div>
          {cash < sel.cost.total && <div className="alert bad">Bu semt için paran yetmiyor. Daha uygun bir semt seç.</div>}
          <div className="sheet-actions">
            <Btn kind="primary" onClick={() => setSheet(false)}>
              {cash < sel.cost.total ? 'Kapat' : 'Bu semti seç'}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

export const SIGN_FG = ['', '#ffffff', '#f6d365', '#2c3e50', '#e0483a', '#4cc38a', '#ff5ec4', '#5ad1ff', '#f5e6c8'];
export const SIGN_BG = ['', '#2c3e50', '#c0392b', '#16a085', '#1b1b1b', '#ffffff', '#7a4f2a', '#6c3483', '#e49a2c'];

export function SignStyle({ font, setFont, fg, setFg, bg, setBg }: { font: string; setFont: (v: string) => void; fg: string; setFg: (v: string) => void; bg: string; setBg: (v: string) => void }) {
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="pill-group">
        {SIGN_FONTS.map((f) => (
          <button key={f.id} className={font === f.id ? 'on' : ''} onClick={() => setFont(f.id)}>
            {f.name}
          </button>
        ))}
      </div>
      <div className="row small muted" style={{ gap: 6 }}>
        Yazı:
        {SIGN_FG.map((c) => (
          <button key={c || 'auto'} className={`swatch ${fg === c ? 'on' : ''}`} style={{ background: c || 'linear-gradient(135deg,#888 50%,#444 50%)' }} title={c ? c : 'Dekora uygun'} onClick={() => setFg(c)} />
        ))}
      </div>
      <div className="row small muted" style={{ gap: 6 }}>
        Zemin:
        {SIGN_BG.map((c) => (
          <button key={c || 'auto'} className={`swatch ${bg === c ? 'on' : ''}`} style={{ background: c || 'linear-gradient(135deg,#888 50%,#444 50%)' }} title={c ? c : 'Dekora uygun'} onClick={() => setBg(c)} />
        ))}
      </div>
    </div>
  );
}

export function ShopSetup({ lineId, name, setName, decor, setDecor, sign, setSign, style }: { lineId: string; name: string; setName: (v: string) => void; decor: string; setDecor: (v: string) => void; sign: string; setSign: (v: string) => void; style?: { font: string; setFont: (v: string) => void; fg: string; setFg: (v: string) => void; bg: string; setBg: (v: string) => void } }) {
  const line = getLine(lineId);
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="field">
        <label>Dükkanının adı (tabelada yazacak)</label>
        <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder={`ör. ${NAME_IDEAS[lineId]?.[0] ?? 'Bereket'}`} />
        <div className="ideas">
          {(NAME_IDEAS[lineId] ?? []).map((n) => (
            <button key={n} className="idea" onClick={() => setName(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>İç dekorasyon tarzı</label>
        <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
          {DECOR_STYLES.map((d) => (
            <button key={d.id} className={`card ${decor === d.id ? 'on' : ''}`} onClick={() => setDecor(d.id)}>
              <div className="row" style={{ gap: 4 }}>
                {[d.palette.wall, d.palette.awning, d.palette.awning2, d.palette.sign, d.palette.floor].map((c, i) => (
                  <span key={i} style={{ width: 16, height: 16, borderRadius: 3, background: c, border: '1px solid #0005' }} />
                ))}
              </div>
              <div className="card-h" style={{ fontSize: 14 }}>
                {d.name}
              </div>
              {decor === d.id && <p>{d.desc}</p>}
              <div className="small muted">{fmtTL(d.cost)}</div>
            </button>
          ))}
        </div>
        <p className="help">Dekorun müşteriye etkisi {line.decorImportance >= 1 ? 'bu iş kolunda çok büyük' : line.decorImportance >= 0.7 ? 'orta' : 'sınırlı'}. Zengin semtlerde şık dekor daha çok sevilir.</p>
      </div>
      <div className="field">
        <label>Tabela</label>
        <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
          {SIGNS.map((sg) => (
            <button key={sg.id} className={`card ${sign === sg.id ? 'on' : ''}`} onClick={() => setSign(sg.id)}>
              <div className="card-h" style={{ fontSize: 14 }}>
                {sg.name}
              </div>
              {sign === sg.id && <p>{sg.desc}</p>}
              <div className="small muted">{fmtTL(sg.cost)}</div>
            </button>
          ))}
        </div>
      </div>
      {style && (
        <details className="more">
          <summary>Tabela yazısını ve renklerini süsle (isteğe bağlı)</summary>
          <div style={{ marginTop: 10 }}>
            <SignStyle {...style} />
          </div>
        </details>
      )}
    </div>
  );
}
