import { useMemo, useState } from 'react';
import { useGame } from '../../store';
import { BACKSTORIES, DECOR_MAP, SIGN_MAP } from '../../game/data/decor';
import { getCity, getNb } from '../../game/data/cities';
import { getLine } from '../../game/data/lines';
import { rollStartCash, openingCost } from '../../game/engine/init';
import { fmtTL, randInt } from '../../game/engine/util';
import { Btn, Panel } from '../components';
import { CityPicker, LinePicker, NbPicker, ShopSetup } from '../shared/Pickers';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { createPreviewGame } from '../preview';

const STEPS = ['Hikâyen', 'Şehir', 'İş kolu', 'Semt', 'Dükkan'];

export default function NewGame() {
  const start = useGame((s) => s.startGame);
  const setScreen = useGame((s) => s.setScreen);
  const [step, setStep] = useState(0);
  const [owner, setOwner] = useState('');
  const [gender, setGender] = useState<'kadin' | 'erkek'>('kadin');
  const [difficulty, setDifficulty] = useState<'kolay' | 'normal' | 'zor'>('normal');
  const [company, setCompany] = useState('');
  const [back, setBack] = useState(BACKSTORIES[randInt(0, BACKSTORIES.length - 1)].id);
  const [cash, setCash] = useState(() => rollStartCash(back));
  const [rolls, setRolls] = useState(3);
  const [cityId, setCity] = useState('istanbul');
  const [lineId, setLine] = useState('bakkal');
  const [nbId, setNb] = useState('');
  const [name, setName] = useState('');
  const [decor, setDecor] = useState('klasik');
  const [sign, setSign] = useState('boya');
  const [signFont, setSignFont] = useState('normal');
  const [signFg, setSignFg] = useState('');
  const [signBg, setSignBg] = useState('');
  const backstory = BACKSTORIES.find((b) => b.id === back)!;
  const totalCash = cash + backstory.debt;
  const cost = nbId ? openingCost(null, lineId, nbId, decor, sign) : null;

  const preview = useMemo(() => (nbId ? createPreviewGame({ lineId, nbId, name: name || 'Dükkanım', decor, sign, signFont, signFg, signBg }) : null), [lineId, nbId, name, decor, sign, signFont, signFg, signBg]);

  const can = [owner.trim() && company.trim(), !!cityId, !!lineId, !!nbId && cost && totalCash >= cost.total, name.trim() && cost && totalCash >= cost.total][step];

  const go = () => {
    if (step < 4) {
      if (step === 1 || step === 2) setNb('');
      setStep(step + 1);
      return;
    }
    start({ ownerName: owner.trim(), gender, companyName: company.trim(), backstoryId: back, startCash: totalCash, startDebt: backstory.debt, cityId, nbId, lineId, shopName: name.trim(), decorStyle: decor, sign, signFont, signFg, signBg, difficulty });
  };

  return (
    <div className="wizard">
      <div className="row between">
        <h1>
          Kepenk <span className="muted" style={{ fontWeight: 400 }}>· Yeni Oyun</span>
        </h1>
        <Btn kind="ghost" onClick={() => setScreen('menu')}>
          ← Ana menü
        </Btn>
      </div>
      <div className="steps">
        {STEPS.map((s, i) => (
          <span key={s} className={`step ${i === step ? 'on' : i < step ? 'done' : ''}`}>
            {i + 1}. {s}
          </span>
        ))}
      </div>

      {step === 0 && (
        <div className="grid g2">
          <Panel title="Patron kim?">
            <div className="col">
              <div className="field">
                <label>Adın</label>
                <input value={owner} maxLength={24} onChange={(e) => setOwner(e.target.value)} placeholder="ör. Ayşe Yılmaz" />
              </div>
              <div className="field">
                <label>İşletmeci</label>
                <div className="pill-group">
                  <button className={gender === 'kadin' ? 'on' : ''} onClick={() => setGender('kadin')}>
                    👩 Kadın
                  </button>
                  <button className={gender === 'erkek' ? 'on' : ''} onClick={() => setGender('erkek')}>
                    👨 Erkek
                  </button>
                </div>
              </div>
              <div className="field">
                <label>İşletmenin / şirketinin adı</label>
                <input value={company} maxLength={30} onChange={(e) => setCompany(e.target.value)} placeholder="ör. Yılmaz Gıda, Bereket Ticaret…" />
              </div>
              <div className="field">
                <label>Zorluk</label>
                <div className="pill-group">
                  {(['kolay', 'normal', 'zor'] as const).map((d) => (
                    <button key={d} className={difficulty === d ? 'on' : ''} onClick={() => setDifficulty(d)}>
                      {{ kolay: 'Kolay', normal: 'Normal', zor: 'Zor' }[d]}
                    </button>
                  ))}
                </div>
                <p className="help">{{ kolay: 'Daha çok başlangıç parası, daha çok müşteri, daha az kötü sürpriz. İlk oyun için önerilir.', normal: 'Dengeli bir esnaf hayatı.', zor: 'Az müşteri, sık kriz, ağır cezalar. Ustalar için.' }[difficulty]}</p>
              </div>
              <p className="help">Dükkanının tabelasındaki adı 5. adımda ayrıca seçeceksin. Büyüyünce marka tescil edip bütün dükkanlarını o markaya geçirebilirsin.</p>
            </div>
          </Panel>
          <Panel
            title="Başlangıç hikâyen"
            right={
              <Btn
                small
                disabled={rolls <= 0}
                onClick={() => {
                  const b = BACKSTORIES[randInt(0, BACKSTORIES.length - 1)];
                  setBack(b.id);
                  setCash(rollStartCash(b.id));
                  setRolls(rolls - 1);
                }}
              >
                🎲 Zar at ({rolls})
              </Btn>
            }
          >
            <div className="col">
              <h3>{backstory.title}</h3>
              <p style={{ lineHeight: 1.55, margin: 0 }}>{backstory.text}</p>
              <div className="summary-line total">
                <span>Başlangıç sermayen</span>
                <span className="good">{fmtTL(totalCash, false)}</span>
              </div>
              {backstory.debt > 0 && <div className="alert">Bunun {fmtTL(backstory.debt)} kadarı kredi: 24 ay boyunca her ay taksit ödeyeceksin.</div>}
              <div className="small muted">Kredi notu: {backstory.credit}/100</div>
            </div>
          </Panel>
        </div>
      )}

      {step === 1 && <CityPicker value={cityId} onChange={setCity} />}
      {step === 2 && <LinePicker value={lineId} onChange={setLine} cityId={cityId} />}
      {step === 3 && (
        <>
          <p className="help">
            <b>{getCity(cityId).name}</b>'da bir <b>{getLine(lineId).tiers[0].name.toLowerCase()}</b> için semt seç. Kira yüksek semtlerde müşteri zengin ama rakip çok. Ucuz semtlerde pahalı ürün satmaz ve hırsızlık fazla. “Kira dengesi” rakip başına düşen müşterinin kiraya oranıdır.
          </p>
          <NbPicker cityId={cityId} lineId={lineId} value={nbId} onChange={setNb} cash={totalCash} decor={decor} />
        </>
      )}
      {step === 4 && nbId && (
        <div className="grid split" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>
          <ShopSetup lineId={lineId} name={name} setName={setName} decor={decor} setDecor={setDecor} sign={sign} setSign={setSign} style={{ font: signFont, setFont: setSignFont, fg: signFg, setFg: setSignFg, bg: signBg, setBg: setSignBg }} />
          <div className="col">
            {preview && (
              <div className="scene-wrap">
                <ShopCanvas g={preview.g} shop={preview.shop} />
              </div>
            )}
            {cost && (
              <Panel title="Açılış maliyeti">
                <div className="summary-line">
                  <span>Ekipman ({getLine(lineId).equipment})</span>
                  <span>{fmtTL(cost.equipment)}</span>
                </div>
                <div className="summary-line">
                  <span>Dekorasyon ({DECOR_MAP[decor].name})</span>
                  <span>{fmtTL(cost.decor)}</span>
                </div>
                <div className="summary-line">
                  <span>Depozito (2 kira)</span>
                  <span>{fmtTL(cost.deposit)}</span>
                </div>
                <div className="summary-line">
                  <span>Ruhsat, harç + tabela ({SIGN_MAP[sign].name})</span>
                  <span>{fmtTL(cost.permits)}</span>
                </div>
                <div className="summary-line total">
                  <span>Toplam</span>
                  <span>{fmtTL(cost.total)}</span>
                </div>
                <div className="summary-line">
                  <span>Kalan nakit (ilk stok ve maaşlar için)</span>
                  <span className={totalCash - cost.total < cost.rent * 2 ? 'warn' : 'good'}>{fmtTL(totalCash - cost.total)}</span>
                </div>
                <p className="help">
                  Aylık kira {fmtTL(cost.rent)}. {getNb(nbId).name} · {getCity(cityId).name}. İlk aylar zarar normaldir. Bilinirlik oturana kadar nakit tamponun olsun.
                </p>
              </Panel>
            )}
          </div>
        </div>
      )}

      <div className="wiz-foot">
        <Btn disabled={step === 0} onClick={() => setStep(step - 1)}>
          ← Geri
        </Btn>
        <Btn kind="primary" disabled={!can} onClick={go}>
          {step === 4 ? '🔑 Kepenkleri aç!' : 'İleri →'}
        </Btn>
      </div>
    </div>
  );
}
