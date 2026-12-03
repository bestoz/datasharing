import { cleanText } from '../icons';
import { useState } from 'react';
import { useGame } from '../../store';
import { getLine } from '../../game/data/lines';
import { CITIES, getCity } from '../../game/data/cities';
import { CAMPAIGNS } from '../../game/data/decor';
import * as Co from '../../game/engine/company';
import { startCampaign, campaignCost } from '../../game/engine/actions';
import { EXEC_INFO } from '../../game/engine/staff';
import { ABROAD, abroadCostTL, abroadReq, closeAbroad, openAbroad } from '../../game/engine/abroad';
import { finaleOptions, finishGame } from '../../game/engine/endings';
import { fmtTL } from '../../game/engine/util';
import { Btn, Help, Panel, Stars, Tag, Bar } from '../components';
import { CareerLadder } from './Dashboard';

export default function Company() {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const ask = useGame((s) => s.confirm);
  const [brand, setBrand] = useState(g.company.name);
  const [color, setColor] = useState('#c0392b');
  const [plLine, setPlLine] = useState(g.shops[0]?.lineId ?? 'bakkal');
  const [plCat, setPlCat] = useState('');
  const [plName, setPlName] = useState('');
  const [plQ, setPlQ] = useState(3);
  const [frCity, setFrCity] = useState('ankara');
  const [frLine, setFrLine] = useState(g.shops[0]?.lineId ?? 'bakkal');
  const [abLine, setAbLine] = useState(g.shops[0]?.lineId ?? 'doner');
  const legal = Co.legalUpgradeInfo(g);
  const prod = Co.productionUpgradeInfo(g);
  const fr = Co.franchiseInfo(g);
  const ab = abroadReq(g);
  const myLines = [...new Set(g.shops.map((s) => s.lineId))];
  const plCats = getLine(plLine).categories.filter((c) => c.pl && !g.company.privateLabels.some((p) => p.lineId === plLine && p.categoryId === c.id));
  const finales = finaleOptions(g);
  // tek dükkanlı esnafa holding ekranı göstermeyelim: yalnız sıradaki adımlar, gerisi kısa bir listede
  const corp = g.company.legalForm !== 'sahis';
  const showExecs = g.company.execs.length > 0 || g.company.execCandidates.length > 0 || g.shops.length >= 3 || corp;
  const showPL = g.company.brand.registered || g.company.privateLabels.length > 0 || g.company.production > 0;
  const showImport = corp || g.company.importLicense;
  const showBrandAds = g.company.brand.registered;
  const showAbroad = ab.ok || g.company.abroad.length > 0 || g.company.legalForm === 'holding';
  const later = [
    !showExecs && { t: 'Genel merkez yöneticileri', r: '3 dükkan ya da şirket' },
    !showImport && { t: 'İthalat ve franchise', r: 'Limited şirket' },
    !showPL && { t: 'Kendi markalı ürünler', r: 'Marka tescili' },
    !showBrandAds && { t: 'Billboard ve TV reklamı', r: 'Marka tescili' },
    !showAbroad && { t: 'Yurt dışı şubeler', r: ab.req },
  ].filter((x): x is { t: string; r: string } => !!x);
  const finalePanel = (
    <Panel title="Büyük kararlar (oyun sonları)">
      <div className="grid g3">
        {finales.map((f) => (
          <div key={f.id} className={`card ${f.can ? '' : 'off'}`} style={{ cursor: 'default' }}>
            <b>{cleanText(f.label)}</b>
            <p>{f.req}</p>
            <Btn small kind={f.can ? 'primary' : 'normal'} disabled={!f.can} onClick={() => ask('Bu karar hikâyeni bitirir. Emin misin?', () => act((s) => finishGame(s, f.id)))}>
              Bu sonu seç
            </Btn>
          </div>
        ))}
      </div>
    </Panel>
  );
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="page-h">
        <div>
          <h1>{g.company.name}</h1>
          <p>Şirketleş, markalaş, kendi ürününü üret, franchise ver, dünyaya açıl.</p>
        </div>
      </div>
      <Panel title="Kariyer yolu">
        <CareerLadder g={g} />
      </Panel>
      <div className="grid g3">
        <Panel title="Şirket yapısı">
          <div className="col">
            <div>
              Şu an: <b>{{ sahis: 'Şahıs işletmesi', limited: 'Limited Şirket', anonim: 'Anonim Şirket', holding: 'Holding' }[g.company.legalForm]}</b>
            </div>
            {legal ? (
              <>
                <div className="small muted">
                  Sonraki: <b>{legal.name}</b> · Şart: {legal.req}
                </div>
                <Btn kind="primary" disabled={!legal.can || g.cash < legal.cost} onClick={() => act((s) => Co.upgradeLegal(s))}>
                  {legal.name} kur ({fmtTL(legal.cost)})
                </Btn>
              </>
            ) : (
              <Tag tone="good">En üst yapı</Tag>
            )}
            <Help>Şirketleşme: daha büyük krediler, ithalat, franchise, fabrika ve yatırımcı imkânı. Muhasebe giderleri de artar.</Help>
          </div>
        </Panel>
        <Panel title="Marka">
          {g.company.brand.registered ? (
            <div className="col">
              <div className="row">
                <span style={{ width: 18, height: 18, background: g.company.brand.color, borderRadius: 4 }} />
                <b style={{ fontSize: 18 }}>{g.company.brand.name}®</b>
              </div>
              <Bar value={g.company.brand.national} label={<><span>Ulusal bilinirlik</span><span>%{Math.round(g.company.brand.national)}</span></>} />
              {Object.entries(g.company.brand.awareness)
                .filter(([, v]) => v > 1)
                .map(([c, v]) => (
                  <Bar key={c} small value={v} label={<><span>{getCity(c).name}</span><span>%{Math.round(v)}</span></>} />
                ))}
              {g.shops.filter((s) => !s.usesBrand).map((s) => (
                <div key={s.id} className="kv">
                  <span>{s.name}</span>
                  <Btn small onClick={() => act((st) => Co.rebrandShop(st, s.id))}>
                    Markaya geçir
                  </Btn>
                </div>
              ))}
            </div>
          ) : (
            <div className="col">
              <input value={brand} maxLength={20} onChange={(e) => setBrand(e.target.value)} placeholder="Marka adı" />
              <div className="row">
                <span className="small muted">Kurumsal renk</span>
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ padding: 0, width: 40, height: 28 }} />
              </div>
              <Btn kind="primary" onClick={() => act((s) => Co.registerBrand(s, brand, color))}>
                ®️ Marka tescil et ({fmtTL(75000 * g.econ.priceIndex)})
              </Btn>
              <Help>Tescilli markayla tüm dükkanların aynı adı taşır ve bilinirlik şehir çapında birikir. “Zincir” olmak için 3+ markalı dükkan gerekir.</Help>
            </div>
          )}
        </Panel>
        {showExecs && (
        <Panel title="Genel merkez yöneticileri">
          <div className="col">
            {g.company.execs.map((e) => (
              <div key={e.id} className="kv">
                <span>
                  <b>{EXEC_INFO[e.role].name}</b> · {e.name} <Stars n={e.skill} />
                </span>
                <Btn small kind="danger" onClick={() => act((s) => Co.fireExec(s, e.id))}>
                  Çıkar
                </Btn>
              </div>
            ))}
            {g.company.execCandidates.map((e) => (
              <div key={e.id} className="setting">
                <div className="sl">
                  <span>
                    {EXEC_INFO[e.role].name}: {e.name} <Stars n={e.skill} />
                  </span>
                  <small>{EXEC_INFO[e.role].desc}</small>
                </div>
                <Btn small onClick={() => act((s) => Co.hireExec(s, e.id))}>
                  Al ({fmtTL(e.wage)}/ay)
                </Btn>
              </div>
            ))}
            {!g.company.execs.length && !g.company.execCandidates.length && <div className="muted small">Büyüdükçe (3+ dükkan, şirketleşme) yönetici adayları her ay başında gelir.</div>}
          </div>
        </Panel>
        )}
      </div>
      {(showPL || showImport || showBrandAds) && (
      <div className="grid g3">
        {showPL && (
        <Panel title="Kendi markalı ürünler">
          <div className="col">
            <div className="small muted">
              Üretim: <b>{['Yok', 'Fason üretim', 'Kendi atölyen', 'Fabrika'][g.company.production]}</b> · Maliyet avantajı %{Math.round((1 - [1, 0.84, 0.76, 0.68][g.company.production]) * 100)}
            </div>
            {g.company.privateLabels.map((p) => (
              <div key={p.id} className="kv">
                <span>
                  {p.name} <span className="muted small">({getLine(p.lineId).short})</span>
                </span>
                <Stars n={p.quality} />
              </div>
            ))}
            {g.company.brand.registered ? (
              <>
                <div className="row">
                  <select value={plLine} onChange={(e) => (setPlLine(e.target.value), setPlCat(''))}>
                    {myLines.map((l) => (
                      <option key={l} value={l}>
                        {getLine(l).short}
                      </option>
                    ))}
                  </select>
                  <select value={plCat} onChange={(e) => setPlCat(e.target.value)} style={{ flex: 1 }}>
                    <option value="">Ürün grubu…</option>
                    {plCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <input value={plName} onChange={(e) => setPlName(e.target.value)} placeholder={`ör. ${g.company.brand.name} ${getLine(plLine).plIdeas[0]}`} />
                <div className="pill-group">
                  {[2, 3, 4, 5].map((q) => (
                    <button key={q} className={plQ === q ? 'on' : ''} onClick={() => setPlQ(q)}>
                      {['', '', 'Ekonomik', 'Standart', 'Premium', 'Gurme'][q]}
                    </button>
                  ))}
                </div>
                <Btn kind="primary" disabled={!plCat} onClick={() => act((s) => Co.createPrivateLabel(s, plLine, plCat, plName || `${g.company.brand.name} ${getLine(plLine).categories.find((c) => c.id === plCat)?.name}`, plQ))}>
                  Ürünü geliştir ({fmtTL(Co.privateLabelCost(g) * (plQ >= 4 ? 1.6 : 1))})
                </Btn>
                {prod && (
                  <Btn disabled={!prod.can || g.cash < prod.cost} onClick={() => act((s) => Co.upgradeProduction(s))}>
                    {prod.name} kur ({fmtTL(prod.cost)}) {!prod.can && `· ${prod.req}`}
                  </Btn>
                )}
              </>
            ) : (
              <div className="muted small">Önce marka tescil et.</div>
            )}
            <Help>Kendi ürünün tüm dükkanlarında maliyeti düşürür. Atölye/fabrika ile başka marketlere de satarsın (aylık dış satış geliri).</Help>
          </div>
        </Panel>
        )}
        {showImport && (
        <Panel title="İthalat & franchise">
          <div className="col">
            {g.company.importLicense ? (
              <Tag tone="good">İthalat yetkin var — reyonlardan ithal ürün açabilirsin</Tag>
            ) : (
              <Btn onClick={() => act((s) => Co.buyImportLicense(s))} disabled={g.company.legalForm === 'sahis'}>
                İthalat yetki belgesi ({fmtTL(120000 * g.econ.priceIndex)}) {g.company.legalForm === 'sahis' ? '· Ltd. gerekli' : ''}
              </Btn>
            )}
            <b style={{ marginTop: 6 }}>Franchise ({g.company.franchises.length})</b>
            {g.company.franchises.map((f) => (
              <div key={f.id} className="kv">
                <span>
                  {getCity(f.cityId).name} · {f.nbName} ({getLine(f.lineId).short})
                </span>
                <span className="row" style={{ gap: 4 }}>
                  <Tag tone={f.quality < 35 ? 'bad' : 'good'}>kalite {Math.round(f.quality)}</Tag>
                  <Btn small kind="danger" onClick={() => act((s) => Co.revokeFranchise(s, f.id))}>
                    Fesih
                  </Btn>
                </span>
              </div>
            ))}
            {fr.can ? (
              <div className="row">
                <select value={frCity} onChange={(e) => setFrCity(e.target.value)}>
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select value={frLine} onChange={(e) => setFrLine(e.target.value)}>
                  {myLines.map((l) => (
                    <option key={l} value={l}>
                      {getLine(l).short}
                    </option>
                  ))}
                </select>
                <Btn small kind="primary" onClick={() => act((s) => Co.grantFranchise(s, frCity, frLine))}>
                  Franchise ver (+{fmtTL(fr.fee)})
                </Btn>
              </div>
            ) : (
              <div className="small muted">Şart: {fr.req}</div>
            )}
          </div>
        </Panel>
        )}
        {showBrandAds && (
        <Panel title="Marka reklamları">
          <div className="col">
            {CAMPAIGNS.filter((c) => c.scope === 'brand').map((c) => (
              <div key={c.id} className="setting">
                <div className="sl">
                  <span>
                    <b>{c.name}</b>
                  </span>
                  <small>{c.desc}</small>
                </div>
                <Btn small disabled={!g.company.brand.registered} onClick={() => act((s) => startCampaign(s, c.id, undefined, g.shops[0]?.cityId))}>
                  {fmtTL(campaignCost(g, c.id))}
                </Btn>
              </div>
            ))}
          </div>
        </Panel>
        )}
      </div>
      )}
      {showAbroad && (
      <Panel title="Dünyaya açıl" right={!ab.ok && <span className="small muted">Şart: {ab.req}</span>}>
        <div className="col">
          {g.company.abroad.length > 0 && (
            <div className="grid g3">
              {g.company.abroad.map((a) => {
                const c = ABROAD.find((x) => x.key === a.cityKey)!;
                return (
                  <div key={a.id} className="card" style={{ cursor: 'default' }}>
                    <b>
                      <span className="cc">{c.country.slice(0, 3).toLocaleUpperCase('tr-TR')}</span> {c.name} · {getLine(a.lineId).short}
                    </b>
                    <Bar small value={a.awareness} label={<><span>Bilinirlik</span><span>%{Math.round(a.awareness)}</span></>} />
                    <span className={a.lastProfitUsd >= 0 ? 'good' : 'bad'}>Geçen ay: ${a.lastProfitUsd.toLocaleString('tr-TR')} (≈{fmtTL(a.lastProfitUsd * g.econ.usd)})</span>
                    <Btn small kind="danger" onClick={() => act((s) => closeAbroad(s, a.id))}>
                      Devret
                    </Btn>
                  </div>
                );
              })}
            </div>
          )}
          <div className="row">
            <span className="small muted">İş kolu:</span>
            <select value={abLine} onChange={(e) => setAbLine(e.target.value)}>
              {myLines.map((l) => (
                <option key={l} value={l}>
                  {getLine(l).short}
                </option>
              ))}
            </select>
          </div>
          <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {ABROAD.map((c) => {
              const fit = c.fit[abLine] ?? 0.85;
              return (
                <div key={c.key} className={`card ${ab.ok ? '' : 'off'}`} style={{ cursor: 'default' }}>
                  <div className="card-h">
                    <span className="cc">{c.country.slice(0, 3).toLocaleUpperCase('tr-TR')}</span> {c.name}
                  </div>
                  <p>{c.note}</p>
                  <span className={`small ${fit > 1 ? 'good' : fit < 0.9 ? 'bad' : 'muted'}`}>Bu iş koluna uygunluk %{Math.round(fit * 100)} · Gurbetçi {Math.round(c.diaspora * 100)}%</span>
                  <Btn small kind="primary" disabled={!ab.ok || g.cash < abroadCostTL(g, c.key)} onClick={() => act((s) => openAbroad(s, c.key, abLine))}>
                    Şube aç ({fmtTL(abroadCostTL(g, c.key))})
                  </Btn>
                </div>
              );
            })}
          </div>
          <Help>Yurt dışı şubeler dolarla kazanır: TL değer kaybederken servetini korur. Bilinirlik zamanla oturur, ilk aylar zarar normaldir.</Help>
        </div>
      </Panel>
      )}
      {later.length > 0 && (
        <Panel title="İleride açılacaklar">
          <div className="col" style={{ gap: 6 }}>
            {later.map((x) => (
              <div key={x.t} className="kv">
                <span>{x.t}</span>
                <span className="small muted">{x.r}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}
      {/* hiçbir son açık değilken bir ekran dolusu kilitli kart göstermek yerine katla */}
      {finales.some((f) => f.can) ? (
        finalePanel
      ) : (
        <details className="more">
          <summary>Oyun sonları: hikâye nasıl biter?</summary>
          {finalePanel}
        </details>
      )}
    </div>
  );
}
