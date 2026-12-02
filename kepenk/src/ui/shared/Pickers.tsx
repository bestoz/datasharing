import { useState } from 'react';
import { CITIES, getCity } from '../../game/data/cities';
import { LINES, getLine } from '../../game/data/lines';
import { DECOR_STYLES, SIGNS } from '../../game/data/decor';
import { NAME_IDEAS } from '../../game/data/names';
import type { GameState } from '../../game/types';
import { openingCost, expectedCompetitors } from '../../game/engine/init';
import { segments, SEGMENT_ICONS, SEGMENT_NAMES, staticPotential, type Segment } from '../../game/engine/demand';
import { fmtTL } from '../../game/engine/util';
import { CityMap, TurkeyMap, type MapMode } from '../pixel/Maps';
import { Dots, Tag } from '../components';
import { lineColor } from '../pixel/shopScene';
import { SIGN_FONTS } from '../pixel/font';
import { LineIcon } from '../pixel/LineIcon';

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
            {SEGMENT_ICONS[k]} {SEGMENT_NAMES[k]} %{Math.round(seg[k] * 100)}
          </span>
        ))}
      </div>
    </div>
  );
}

function getNbCity(nbId: string) {
  return CITIES.find((c) => c.neighborhoods.some((n) => n.id === nbId))!.id;
}

export function CityPicker({ value, onChange, g }: { value: string; onChange: (id: string) => void; g?: GameState | null }) {
  const counts: Record<string, number> = {};
  if (g) for (const sh of g.shops) counts[sh.cityId] = (counts[sh.cityId] ?? 0) + 1;
  return (
    <div className="grid g2 split">
      <TurkeyMap selected={value} onSelect={onChange} counts={counts} />
      <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
        {CITIES.map((c) => (
          <button key={c.id} className={`card ${value === c.id ? 'on' : ''}`} onClick={() => onChange(c.id)}>
            <div className="card-h">
              <Tag>{c.plate}</Tag> {c.name}
            </div>
            <p>{c.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function LinePicker({ value, onChange, cityId }: { value: string; onChange: (id: string) => void; cityId?: string }) {
  return (
    <div className="cards">
      {LINES.map((l) => {
        const aff = cityId ? getCity(cityId).lineAffinity[l.id] ?? 1 : 1;
        return (
          <button key={l.id} className={`card ${value === l.id ? 'on' : ''}`} onClick={() => onChange(l.id)} style={{ borderTop: `3px solid ${lineColor(l.id)}` }}>
            <div className="card-h">
              <LineIcon id={l.id} size={30} /> {l.name}
            </div>
            <p>{l.desc}</p>
            <div className="ladder">
              {l.tiers.map((t, i) => (
                <span key={i} className="rung">
                  {t.icon} {t.name}
                </span>
              ))}
              <span className="rung">🔗 {l.chainName}</span>
            </div>
            <div className="row between small">
              <span>
                Zorluk <Dots n={l.difficulty} max={3} tone={l.difficulty === 3 ? 'bad' : ''} />
              </span>
              <span className="muted">Kurulum ~{fmtTL(l.tiers[0].cost)}</span>
            </div>
            {aff !== 1 && <Tag tone={aff > 1 ? 'good' : 'bad'}>{aff > 1 ? `Bu şehirde talep yüksek (+%${Math.round((aff - 1) * 100)})` : `Bu şehirde talep düşük (-%${Math.round((1 - aff) * 100)})`}</Tag>}
          </button>
        );
      })}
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
  const city = getCity(cityId);
  const rows = city.neighborhoods.map((n) => {
    const cost = openingCost(g ?? null, lineId, n.id, decor);
    const pot = staticPotential(lineId, n.id);
    const comps = g ? g.competitors.filter((c) => c.nbId === n.id && c.lineId === lineId).length || (g.flags[`comp-${n.id}-${lineId}`] ? 0 : expectedCompetitors(lineId, n.id)) : expectedCompetitors(lineId, n.id);
    const mine = g ? g.shops.filter((x) => x.nbId === n.id && x.lineId === lineId).length : 0;
    const perShop = pot / (comps + mine + 1.6);
    const balance = perShop / (n.rent / 1000);
    return { n, cost, pot, comps, mine, balance };
  });
  const maxBal = Math.max(...rows.map((r) => r.balance));
  const sel = rows.find((r) => r.n.id === value);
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
        {sel && (
          <div className="panel">
            <div className="panel-b col">
              <div className="row between">
                <b>
                  {sel.n.name} <span className="muted">· {sel.n.district}</span>
                </b>
                <span className="muted small">{sel.n.note}</span>
              </div>
              <SegmentBar nbId={sel.n.id} />
              <div className="small muted">
                Bu semtte aynı işi yapan {sel.comps} rakip{sel.mine ? ` ve ${sel.mine} kendi dükkanın` : ''} var. Günlük potansiyel ~{Math.round(sel.pot)} müşteri (rakiplerle paylaşılır).
                {sel.n.flood ? ' Su baskını riski var.' : ''}
                {sel.n.renewal >= 2 ? ' Kentsel dönüşüm riski yüksek.' : ''}
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="panel flush" style={{ maxHeight: 520, overflow: 'auto' }}>
        <table className="t">
          <thead>
            <tr>
              <th>Semt</th>
              <th className="r">Kira/ay</th>
              <th>Alım gücü</th>
              <th>Yoğunluk</th>
              <th>Hırsızlık</th>
              <th className="r">Rakip</th>
              <th>Kira dengesi</th>
              <th className="r">Açılış</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const can = cash >= r.cost.total;
              return (
                <tr key={r.n.id} className={`click ${value === r.n.id ? 'sel' : ''} ${can ? '' : 'disabled'}`} onClick={() => onChange(r.n.id)}>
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
                    <Dots n={Math.max(1, Math.round((r.balance / maxBal) * 5))} tone="good" />
                  </td>
                  <td className="r">{can ? fmtTL(r.cost.total) : <span className="bad">{fmtTL(r.cost.total)}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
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
              <p>{d.desc}</p>
              <div className="small muted">{fmtTL(d.cost)} · Varlıklı semtte {d.appeal[4] >= 1.1 ? 'sevilir' : d.appeal[4] < 0.9 ? 'sönük kalır' : 'idare eder'}</div>
            </button>
          ))}
        </div>
        <p className="help">Dekorun etkisi {line.decorImportance >= 1 ? 'bu iş kolunda çok büyük' : line.decorImportance >= 0.7 ? 'orta' : 'sınırlı'}.</p>
      </div>
      {style && (
        <div className="field">
          <label>Tabela yazısı ve renkleri</label>
          <SignStyle {...style} />
        </div>
      )}
      <div className="field">
        <label>Tabela</label>
        <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
          {SIGNS.map((sg) => (
            <button key={sg.id} className={`card ${sign === sg.id ? 'on' : ''}`} onClick={() => setSign(sg.id)}>
              <div className="card-h" style={{ fontSize: 14 }}>
                {sg.name}
              </div>
              <p>{sg.desc}</p>
              <div className="small muted">{fmtTL(sg.cost)}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
