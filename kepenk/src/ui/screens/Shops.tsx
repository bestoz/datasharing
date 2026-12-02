import { useState } from 'react';
import { useGame } from '../../store';
import { getLine } from '../../game/data/lines';
import { getCity, getNb } from '../../game/data/cities';
import { openNewShop } from '../../game/engine/actions';
import { openingCost } from '../../game/engine/init';
import { fmtTL } from '../../game/engine/util';
import { Btn, Modal, Money, Panel, Tag, Bar, Stars } from '../components';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { CityPicker, LinePicker, NbPicker, ShopSetup } from '../shared/Pickers';
import ShopDetail from '../shop/ShopDetail';
import { useMemo } from 'react';
import { createPreviewGame } from '../preview';

function PreviewScene(p: { lineId: string; nbId: string; name: string; decor: string; sign: string; signFont: string; signFg: string; signBg: string }) {
  const pv = useMemo(() => createPreviewGame(p), [p.lineId, p.nbId, p.name, p.decor, p.sign, p.signFont, p.signFg, p.signBg]);
  return (
    <div className="scene-wrap" style={{ position: 'sticky', top: 70 }}>
      <ShopCanvas g={pv.g} shop={pv.shop} />
    </div>
  );
}
import { cheapestOpening } from '../../game/engine/endings';
import { LineIcon } from '../pixel/LineIcon';

export function OpenShopModal({ onClose, initCity, initNb, initLine }: { onClose: () => void; initCity?: string; initNb?: string; initLine?: string }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const openShop = useGame((s) => s.openShop);
  const [step, setStep] = useState(initNb ? 2 : 0);
  const [cityId, setCity] = useState(initCity ?? g.homeCityId);
  const [lineId, setLine] = useState(initLine ?? g.shops[0]?.lineId ?? 'bakkal');
  const [nbId, setNb] = useState(initNb ?? '');
  const [name, setName] = useState(g.company.brand.registered ? `${g.company.brand.name}` : '');
  const [decor, setDecor] = useState(g.shops[0]?.decor.style ?? 'klasik');
  const [sign, setSign] = useState('boya');
  const [signFont, setSignFont] = useState('normal');
  const [signFg, setSignFg] = useState('');
  const [signBg, setSignBg] = useState('');
  const cost = nbId ? openingCost(g, lineId, nbId, decor, sign) : null;
  const steps = ['Şehir', 'İş kolu', 'Semt', 'Kurulum'];
  return (
    <Modal wide title="Yeni dükkan aç" onClose={onClose}>
      <div className="steps">
        {steps.map((s, i) => (
          <span key={s} className={`step ${i === step ? 'on' : i < step ? 'done' : ''}`} onClick={() => i < step && setStep(i)} style={{ cursor: i < step ? 'pointer' : 'default' }}>
            {i + 1}. {s}
          </span>
        ))}
      </div>
      {step === 0 && <CityPicker value={cityId} onChange={(c) => (setCity(c), setNb(''))} g={g} />}
      {step === 1 && <LinePicker value={lineId} onChange={(l) => (setLine(l), setNb(''))} cityId={cityId} />}
      {step === 2 && <NbPicker cityId={cityId} lineId={lineId} value={nbId} onChange={setNb} g={g} cash={g.cash} decor={decor} />}
      {step === 3 && (
        <div className="col">
          {g.company.brand.registered && <div className="alert info">Markan tescilli: Yeni dükkan otomatik olarak “{g.company.brand.name} {getNb(nbId).name}” adıyla açılır ve marka bilinirliğinden yararlanır.</div>}
          <div className="grid split" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>
            <ShopSetup lineId={lineId} name={name} setName={setName} decor={decor} setDecor={setDecor} sign={sign} setSign={setSign} style={{ font: signFont, setFont: setSignFont, fg: signFg, setFg: setSignFg, bg: signBg, setBg: setSignBg }} />
            <div>{nbId && <PreviewScene lineId={lineId} nbId={nbId} name={name || 'Dükkanım'} decor={decor} sign={sign} signFont={signFont} signFg={signFg} signBg={signBg} />}</div>
          </div>
          {cost && (
            <div className="summary-line total">
              <span>Toplam açılış maliyeti (aylık kira {fmtTL(cost.rent)})</span>
              <span className={g.cash < cost.total ? 'bad' : ''}>{fmtTL(cost.total)}</span>
            </div>
          )}
        </div>
      )}
      <div className="wiz-foot">
        <Btn disabled={step === 0} onClick={() => setStep(step - 1)}>
          ← Geri
        </Btn>
        {step < 3 ? (
          <Btn kind="primary" disabled={step === 2 && !nbId} onClick={() => setStep(step + 1)}>
            İleri →
          </Btn>
        ) : (
          <Btn
            kind="primary"
            disabled={!cost || g.cash < cost.total || !name.trim()}
            onClick={() => {
              const before = g.shops.length;
              const ok = act((s) => {
                const r = openNewShop(s, lineId, nbId, name.trim(), decor, sign);
                const sh = s.shops[s.shops.length - 1];
                if (r.ok && sh) {
                  sh.signFont = signFont;
                  sh.signFg = signFg;
                  sh.signBg = signBg;
                }
                return r;
              });
              if (ok) {
                const st = useGame.getState().game!;
                const sh = st.shops[st.shops.length - 1];
                onClose();
                if (st.shops.length > before) openShop(sh.id, 'ozet');
              }
            }}
          >
            🔑 Dükkanı aç
          </Btn>
        )}
      </div>
    </Modal>
  );
}

export default function Shops() {
  const g = useGame((s) => s.game)!;
  const shopId = useGame((s) => s.shopId);
  const openShop = useGame((s) => s.openShop);
  const [open, setOpen] = useState(false);
  const shop = g.shops.find((s) => s.id === shopId);
  if (shop) return <ShopDetail shop={shop} />;
  return (
    <div>
      <div className="page-h">
        <div>
          <h1>Dükkanlarım</h1>
          <p>Bir dükkana tıklayıp yönet. Yeni şube açarak büyü; aynı semtte aynı işten iki dükkan birbirinin müşterisini çalar.</p>
        </div>
        <Btn kind="primary" onClick={() => setOpen(true)}>
          ➕ Yeni dükkan aç
        </Btn>
      </div>
      {!g.shops.length && (
        <Panel>
          <div className="col" style={{ alignItems: 'center', padding: 20 }}>
            <h2>Hiç dükkanın kalmadı.</h2>
            <p className="muted">Elindeki nakitle ({fmtTL(g.cash)}) sıfırdan yeni bir dükkan açabilirsin. En ucuz açılışlar ~{fmtTL(cheapestOpening(g))}.</p>
            <Btn kind="primary" onClick={() => setOpen(true)}>
              🔑 Yeniden başla
            </Btn>
          </div>
        </Panel>
      )}
      <div className="shopcards">
        {g.shops.map((sh) => {
          const line = getLine(sh.lineId);
          const st = sh.stats.slice(-7);
          const c = st.length ? st.reduce((a, x) => a + x.customers, 0) / st.length : 0;
          return (
            <div key={sh.id} className="shopcard" onClick={() => openShop(sh.id, 'ozet')}>
              <ShopCanvas g={g} shop={sh} animate={false} />
              <div className="shopcard-b">
                <div className="shopcard-h">
                  <div>
                    <b>{sh.name}</b>
                    <div className="small muted">
                      <LineIcon id={sh.lineId} size={16} /> {line.tiers[sh.tier].name} · {getNb(sh.nbId).name}, {getCity(sh.cityId).name}
                    </div>
                  </div>
                  {g.owner.shopId === sh.id && <Tag tone="info">Buradasın</Tag>}
                </div>
                <div className="kv">
                  <span>Müşteri/gün</span>
                  <b>{Math.round(c)}</b>
                </div>
                <div className="kv">
                  <span>Geçen ay net</span>
                  <b>
                    <Money v={sh.lastMonth.profit} />
                  </b>
                </div>
                <div className="kv">
                  <span>Puan</span>
                  <b>
                    <Stars n={sh.rating} /> {sh.rating.toFixed(1)} ({sh.reviewCount})
                  </b>
                </div>
                <Bar value={sh.reputation} tone="auto" small label={<><span>İtibar</span><span>{Math.round(sh.reputation)}</span></>} />
                <Bar value={sh.awareness} small label={<><span>Bilinirlik</span><span>{Math.round(sh.awareness)}</span></>} />
                <div className="row">
                  {sh.closedUntil > g.day && <Tag tone="warn">{sh.closedReason}</Tag>}
                  {sh.equipment.broken && <Tag tone="bad">Arıza</Tag>}
                  {sh.relocateDeadline > 0 && <Tag tone="bad">Taşınmalı!</Tag>}
                  {sh.platforms.length > 0 && <Tag tone="info">🛵 Paket</Tag>}
                  {sh.b2b.contracts.length > 0 && <Tag tone="info">🚚 {sh.b2b.contracts.length} sözleşme</Tag>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {open && <OpenShopModal onClose={() => setOpen(false)} />}
    </div>
  );
}
