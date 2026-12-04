import { useMemo, useState } from 'react';
import { useGame } from '../../store';
import { BACKSTORIES, DECOR_MAP, SIGN_MAP } from '../../game/data/decor';
import { getCity, getNb } from '../../game/data/cities';
import { getLine } from '../../game/data/lines';
import { rollStartCash, openingCost, titleCase, startLoanInstallment } from '../../game/engine/init';
import { fmtTL, randInt } from '../../game/engine/util';
import { Btn, Panel } from '../components';
import { CITIES } from '../../game/data/cities';
import { affordableNbs, CityPicker, LinePicker, NbPicker, ShopSetup } from '../shared/Pickers';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { Portrait } from '../pixel/Portrait';
import { createPreviewGame } from '../preview';

const STEPS = ['Kendini tanıt', 'İş kolu', 'Şehir', 'Semt', 'Dükkan'];

type Diff = 'kolay' | 'normal' | 'zor';
const DIFF_BY_BACK: Record<string, Diff[]> = {
  piyango: ['kolay', 'kolay', 'normal'],
  gurbet: ['kolay', 'normal', 'normal'],
  miras: ['kolay', 'normal', 'normal'],
  emekli: ['normal', 'normal', 'kolay'],
  kidem: ['normal', 'normal', 'zor'],
  ortak: ['normal', 'zor', 'normal'],
  altin: ['zor', 'normal', 'zor'],
  kredi: ['zor', 'zor', 'normal'],
};
const DIFF_INFO: Record<Diff, { name: string; text: string }> = {
  kolay: { name: 'Kolay', text: 'Şansın yaver gidiyor: müşteri biraz daha bol, kötü sürprizler daha seyrek.' },
  normal: { name: 'Normal', text: 'Sıradan bir esnaf hayatı: iyi günler de var, zor günler de.' },
  zor: { name: 'Zor', text: 'Rüzgar karşıdan esiyor: müşteri az, krizler sık, cezalar ağır.' },
};
const rollDiff = (back: string): Diff => {
  const arr = DIFF_BY_BACK[back] ?? ['normal'];
  return arr[randInt(0, arr.length - 1)];
};
const COMPANY_WORD: Record<string, string> = {
  bakkal: 'Gıda', manav: 'Manavcılık', cigkofte: 'Çiğ Köfte', kahve: 'Kafe', kuafor: 'Kuaför', firin: 'Unlu Mamuller', doner: 'Döner', kasap: 'Et Ürünleri', kuruyemis: 'Kuruyemiş', telefon: 'İletişim', cicekci: 'Çiçekçilik', lokanta: 'Yemek', waffle: 'Tatlı', balikci: 'Su Ürünleri', kirtasiye: 'Kırtasiye', baklava: 'Baklava', pide: 'Pide', oto: 'Oto Bakım', butik: 'Tekstil', petshop: 'Pet', nalbur: 'Yapı Malzemeleri', kuru: 'Tekstil Bakım', ayakkabi: 'Kundura', emlak: 'Gayrimenkul',
};

export default function NewGame() {
  const start = useGame((s) => s.startGame);
  const setScreen = useGame((s) => s.setScreen);
  const [step, setStep] = useState(0);
  const [owner, setOwner] = useState('');
  const [gender, setGender] = useState<'kadin' | 'erkek'>('kadin');
  const [companyTouched, setCompanyTouched] = useState(false);
  const [company, setCompany] = useState('');
  // başlangıç hikâyesi, sermaye ve zorluk her yeni oyunda rastgele gelir, değiştirilemez
  const [back] = useState(() => BACKSTORIES[randInt(0, BACKSTORIES.length - 1)].id);
  const [cash] = useState(() => rollStartCash(back));
  const [difficulty] = useState<Diff>(() => rollDiff(back));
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
  const [loan, setLoan] = useState(0);
  const totalCash = cash + backstory.debt + loan;
  const cost = nbId ? openingCost(null, lineId, nbId, decor, sign) : null;

  const preview = useMemo(() => (nbId ? createPreviewGame({ lineId, nbId, name: name || 'Dükkanım', decor, sign, signFont, signFg, signBg }) : null), [lineId, nbId, name, decor, sign, signFont, signFg, signBg]);

  const surname = titleCase(owner).split(' ').slice(-1)[0] || 'Esnaf';
  const autoCompany = `${surname} ${COMPANY_WORD[lineId] ?? 'Ticaret'}`;
  const companyName = companyTouched ? company : autoCompany;
  const can = [owner.trim(), !!lineId && affordableNbs(lineId, totalCash) > 0, !!cityId && affordableNbs(lineId, totalCash, cityId) > 0, !!nbId && cost && totalCash >= cost.total, name.trim() && companyName.trim() && cost && totalCash >= cost.total][step];

  // ileri düğmesi kapalıyken nedenini söyle: yeni oyuncu neyi eksik bıraktığını aramasın
  const why = can
    ? ''
    : [
        'Devam etmek için adını yaz.',
        lineId ? 'Bu iş kolunu açmaya sermaye yetmiyor. Başka bir iş kolu seç.' : 'Bir iş kolu seç.',
        cityId ? 'Bu şehirde bütçene uyan semt yok. Başka bir şehir seç.' : 'Bir şehir seç.',
        nbId ? 'Bu semte sermaye yetmiyor. Daha uygun bir semt seç.' : 'Haritadan ya da listeden bir semt seç.',
        !name.trim() ? 'Dükkanına bir ad ver: yaz ya da önerilerden birine dokun.' : !companyName.trim() ? 'Resmi işletme adını yaz.' : 'Açılış maliyetine sermaye yetmiyor. Daha ucuz bir dekor seç.',
      ][step];

  const go = () => {
    if (step < 4) {
      if (step === 1 || step === 2) setNb('');
      if (step === 1) setName('');
      // seçili şehirde bütçeye uyan semt yoksa uyan ilk şehri seç
      if (step === 1 && affordableNbs(lineId, totalCash, cityId) === 0) {
        const ok = CITIES.find((c) => affordableNbs(lineId, totalCash, c.id) > 0);
        if (ok) setCity(ok.id);
      }
      setStep(step + 1);
      return;
    }
    start({ ownerName: owner.trim(), gender, difficulty, companyName: companyName.trim(), backstoryId: back, startCash: totalCash, startDebt: backstory.debt, startLoan: loan, cityId, nbId, lineId, shopName: name.trim(), decorStyle: decor, sign, signFont, signFg, signBg });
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
      <div className="steps-m">
        <span>
          Adım {step + 1}/{STEPS.length} · <b>{STEPS[step]}</b>
        </span>
        <div className="steps-m-bar">
          <div style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>
      <div className="steps">
        {STEPS.map((s, i) => (
          <span key={s} className={`step ${i === step ? 'on' : i < step ? 'done' : ''}`}>
            {i + 1}. {s}
          </span>
        ))}
      </div>

      {step === 0 && (
        <div className="who">
          <h2 className="who-title">Kendini tanıt</h2>
          <p className="who-sub">Bu hikâyenin patronu sensin. Hangi işi yapacağını bir sonraki adımda seçeceksin.</p>
          <div className="who-cards">
            {(['kadin', 'erkek'] as const).map((gd) => (
              <button key={gd} className={`who-card ${gender === gd ? 'on' : ''}`} onClick={() => setGender(gd)} aria-pressed={gender === gd}>
                <div className="who-art">
                  <div className="who-awning" />
                  <Portrait gender={gd} />
                </div>
                <div className="who-label">{gd === 'kadin' ? 'Kadın esnaf' : 'Erkek esnaf'}</div>
                <div className="who-check">{gender === gd ? '✓ Seçildi' : 'Seç'}</div>
              </button>
            ))}
          </div>
          <div className="who-form one">
            <div className="field">
              <label>Adın soyadın</label>
              <input value={owner} maxLength={24} onChange={(e) => setOwner(e.target.value)} placeholder={gender === 'kadin' ? 'ör. Ayşe Yılmaz' : 'ör. Mehmet Yılmaz'} />
            </div>
          </div>
          <div className="story-card">
            <div className="story-top">
              <span className="story-kicker">Başlangıç hikâyen</span>
              <span className="story-note">Her oyunda rastgele belirlenir</span>
            </div>
            <h3>
              {backstory.title} <span className={`diff-tag ${difficulty}`}>{DIFF_INFO[difficulty].name}</span>
            </h3>
            <p>{backstory.text}</p>
            <p className="diff-note">{DIFF_INFO[difficulty].text}</p>
            <div className="story-money">
              <span>Cebindeki sermaye</span>
              <b>{fmtTL(totalCash, false)}</b>
            </div>
            {backstory.debt > 0 && <div className="alert">Bunun {fmtTL(backstory.debt)} kadarı kredi. 24 ay boyunca her ay taksit ödeyeceksin.</div>}
            <div className="loan-pick">
              <div className="loan-h">
                <b>Esnaf kredisi</b> <span className="muted small">isteğe bağlı</span>
              </div>
              <div className="pill-group">
                {[0, 250000, 500000].map((v) => (
                  <button key={v} className={loan === v ? 'on' : ''} onClick={() => setLoan(v)}>
                    {v ? `${v / 1000}\u00a0bin\u00a0₺` : 'Kredi yok'}
                  </button>
                ))}
              </div>
              <div className="small muted">
                {loan
                  ? `36 ay boyunca her ay ${fmtTL(startLoanInstallment(loan))} taksit. Daha büyük ya da daha iyi bir yerde başlarsın ama işler kötü giderse borç da büyür.`
                  : 'Kredi çekersen daha pahalı işlere ve semtlere gücün yeter, ama her ay taksit ödersin.'}
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 1 && <LinePicker value={lineId} onChange={setLine} cash={totalCash} />}
      {step === 2 && <CityPicker value={cityId} onChange={setCity} lineId={lineId} cash={totalCash} />}
      {step === 3 && (
        <>
          <p className="help">
            Dükkanını açacağın semti seç. Zengin semtte müşteri çok harcar ama kira ve rakip fazladır. Ucuz semtte kira düşüktür ama pahalı ürün satmaz. <b>Kâr beklentisi</b> noktaları çoksa bu iş o semtte iyi kazandırır. Az noktalı semtler risklidir.
          </p>
          <NbPicker cityId={cityId} lineId={lineId} value={nbId} onChange={setNb} cash={totalCash} decor={decor} />
        </>
      )}
      {step === 4 && nbId && (
        <div className="wiz-shop">
          <div className="col ws-form" style={{ gap: 14 }}>
            <ShopSetup lineId={lineId} name={name} setName={setName} decor={decor} setDecor={setDecor} sign={sign} setSign={setSign} style={{ font: signFont, setFont: setSignFont, fg: signFg, setFg: setSignFg, bg: signBg, setBg: setSignBg }} />
            <details className="more">
              <summary>Resmi işletme adı: {companyName || autoCompany} (isteğe bağlı)</summary>
              <div className="field" style={{ marginTop: 8 }}>
                <input
                  value={companyName}
                  maxLength={30}
                  onChange={(e) => {
                    setCompanyTouched(true);
                    setCompany(e.target.value);
                  }}
                />
                <p className="help">Vergi levhasında yazacak ad. Tabelada dükkan adın görünür.</p>
              </div>
            </details>
          </div>
          {preview && (
            <div className="scene-wrap ws-prev">
              <ShopCanvas g={preview.g} shop={preview.shop} />
            </div>
          )}
          <div className="col ws-cost">
            {cost && totalCash - cost.total < cost.rent * 3 && (
              <div className="alert warn">
                Açılıştan sonra elinde {fmtTL(totalCash - cost.total)} kalıyor. İlk ayların kirası, malı ve faturaları için bu az. Daha ucuz bir semt ya da sade bir dekor seçersen ilk aylar rahat geçer.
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
                {cost.keyMoney > 0 && (
                  <div className="summary-line">
                    <span>Hava parası (gözde semtte devir bedeli)</span>
                    <span>{fmtTL(cost.keyMoney)}</span>
                  </div>
                )}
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
        {why && <div className="wiz-why">{why}</div>}
        <Btn disabled={step === 0} onClick={() => setStep(step - 1)}>
          ← Geri
        </Btn>
        <Btn kind="primary" disabled={!can} onClick={go}>
          {step === 4 ? 'Kepenkleri aç!' : 'İleri →'}
        </Btn>
      </div>
    </div>
  );
}
