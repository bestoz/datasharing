import { useState } from 'react';
import { useGame } from '../../store';
import { getCity, getNb } from '../../game/data/cities';
import { getLine } from '../../game/data/lines';
import { fmtTL } from '../../game/engine/util';
import { CityMap, TurkeyMap, type MapMode } from '../pixel/Maps';
import { Btn, Dots, Panel, Tag } from '../components';
import { SegmentBar } from '../shared/Pickers';
import { OpenShopModal } from './Shops';
import { WEATHER_INFO } from '../../game/engine/economy';
import { lineColor } from '../pixel/shopScene';
import { LineIcon } from '../pixel/LineIcon';

const MODES: { id: MapMode; label: string }[] = [
  { id: 'pp', label: 'Alım gücü' },
  { id: 'rent', label: 'Kira' },
  { id: 'traffic', label: 'Yoğunluk' },
  { id: 'crime', label: 'Hırsızlık' },
  { id: 'competition', label: 'Rekabet' },
];

export default function MapScreen() {
  const g = useGame((s) => s.game)!;
  const openShop = useGame((s) => s.openShop);
  const [cityId, setCity] = useState(g.shops[0]?.cityId ?? g.homeCityId);
  const [nbId, setNb] = useState<string | null>(null);
  const [mode, setMode] = useState<MapMode>('pp');
  const [open, setOpen] = useState(false);
  const counts: Record<string, number> = {};
  for (const sh of g.shops) counts[sh.cityId] = (counts[sh.cityId] ?? 0) + 1;
  const city = getCity(cityId);
  const nb = nbId ? getNb(nbId) : null;
  const myShops = nb ? g.shops.filter((s) => s.nbId === nb.id) : [];
  const comps = nb ? g.competitors.filter((c) => c.nbId === nb.id) : [];
  return (
    <div>
      <div className="page-h">
        <div>
          <h1>Harita</h1>
          <p>Dükkanlarını, rakiplerini ve semtleri haritada gör. Bir semte tıkla.</p>
        </div>
      </div>
      <div className="grid split" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)' }}>
        <div className="col" style={{ gap: 14 }}>
          <Panel title="Türkiye">
            <TurkeyMap selected={cityId} onSelect={(c) => (setCity(c), setNb(null))} counts={counts} />
            <div className="small muted" style={{ marginTop: 6 }}>
              {city.name}: {WEATHER_INFO[g.econ.weather[cityId]]?.name}, {g.econ.temp[cityId]}°C
            </div>
          </Panel>
          {nb ? (
            <Panel title={`${nb.name} · ${nb.district}`} right={<Btn small kind="primary" onClick={() => setOpen(true)}>➕ Burada dükkan aç</Btn>}>
              <div className="col">
                <p className="muted" style={{ margin: 0 }}>
                  {nb.note}
                </p>
                <div className="kv">
                  <span>Kira (küçük dükkan)</span>
                  <b>{fmtTL(nb.rent * g.econ.priceIndex)}</b>
                </div>
                <div className="kv">
                  <span>Alım gücü</span>
                  <Dots n={nb.pp} />
                </div>
                <div className="kv">
                  <span>Yoğunluk</span>
                  <Dots n={nb.traffic} />
                </div>
                <div className="kv">
                  <span>Hırsızlık</span>
                  <Dots n={nb.crime} tone="bad" />
                </div>
                <SegmentBar nbId={nb.id} />
                <b>Dükkanların</b>
                {myShops.length ? (
                  myShops.map((s) => (
                    <div key={s.id} className="kv" style={{ cursor: 'pointer' }} onClick={() => openShop(s.id, 'ozet')}>
                      <span>
                        <LineIcon id={s.lineId} size={16} /> {s.name}
                      </span>
                      <b>Aç →</b>
                    </div>
                  ))
                ) : (
                  <span className="muted small">Burada dükkanın yok.</span>
                )}
                <b>Bilinen rakipler</b>
                {comps.length ? (
                  comps.map((c) => (
                    <div key={c.id} className="kv">
                      <span>
                        <span style={{ color: lineColor(c.lineId) }}>■</span> {c.name}
                      </span>
                      {c.isChain ? <Tag tone="bad">zincir</Tag> : <span className="muted small">{getLine(c.lineId).short}</span>}
                    </div>
                  ))
                ) : (
                  <span className="muted small">Bu semtte henüz rakip bilgisi yok (dükkan açınca keşfedilir).</span>
                )}
              </div>
            </Panel>
          ) : (
            <Panel title="Lejant">
              <div className="col small">
                <span className="lg-i">
                  <i className="lg-sw mine" />
                  <span>Beyaz çerçeveli simge: senin dükkanın (rengi iş kolunu gösterir)</span>
                </span>
                <span className="lg-row">
                  <span className="lg-i">
                    <i className="lg-sw rival" />
                    <span>Gri nokta: rakip esnaf</span>
                  </span>
                  <span className="lg-i">
                    <i className="lg-sw chain" />
                    <span>Kırmızı nokta: zincir şube</span>
                  </span>
                </span>
                <span>Semt renkleri seçili ölçüte göre koyulaşır.</span>
              </div>
            </Panel>
          )}
        </div>
        <Panel
          title={`${city.name} haritası`}
          right={
            <div className="pill-group">
              {MODES.map((m) => (
                <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
          }
        >
          <CityMap cityId={cityId} g={g} selected={nbId} onSelect={setNb} mode={mode} />
        </Panel>
      </div>
      {open && nb && <OpenShopModal onClose={() => setOpen(false)} initCity={cityId} initNb={nb.id} initLine={g.shops[0]?.lineId} />}
    </div>
  );
}
