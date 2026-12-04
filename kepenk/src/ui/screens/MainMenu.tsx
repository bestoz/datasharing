import { useMemo, useRef, useState } from 'react';
import { useGame, listSaves } from '../../store';
import { Btn, Modal } from '../components';
import { ShopCanvas } from '../pixel/ShopCanvas';
import { createPreviewGame } from '../preview';
import type { GameState } from '../../game/types';
import { loadHistory, records } from '../../game/engine/wrapped';
import { SCENARIOS } from '../../game/engine/scenarios';
import { getLine } from '../../game/data/lines';
import { getNb, getCity } from '../../game/data/cities';
import { fmtSpan, fmtTL } from '../../game/engine/util';

export function HowTo() {
  return (
    <div className="col" style={{ lineHeight: 1.55 }}>
      <p>
        <b>Kepenk</b> bir esnaflık ve işletmecilik simülasyonu. Türkiye’de bir şehir ve semt seçip küçük bir dükkanla başlıyorsun. Hedefin hayatta kalmak, büyümek ve kendi hikâyeni yazmak.
      </p>
      <ul>
        <li>
          <b>Zaman:</b> Oynat ve hız düğmeleriyle zamanı yönet (klavye: Boşluk, 1, 2, 3). Önemli kararlarda oyun durur ve seni bekler. Küçük şeyler köşede bir kart olarak çıkar, oyun akmaya devam eder; cevap vermezsen birkaç gün sonra kendiliğinden geçer. Belli aylarda gelen <b>yol ayrımı</b> kararları dükkanının oyun boyunca nasıl işleyeceğini belirler.
        </li>
        <li>
          <b>Dükkan:</b> Fiyatları, tedarikçiyi, personeli, reyonları, dekoru ve tabelayı yönet. Stok bitmesin, ürün bozulmasın, müşteri kuyrukta beklemesin.
        </li>
        <li>
          <b>Semt:</b> Alım gücü, yaya yoğunluğu, hırsızlık, rakip sayısı ve müşteri profili satışlarını belirler. Pahalı ürün yoksul semtte satmaz.
        </li>
        <li>
          <b>Para:</b> Kira, maaş ve faturalar ay başında ödenir. Kasa eksiye düşerse banka limiti (KMH) devreye girer. Limit de aşılırsa icra ve iflas kapıda. Boştaki parayı Piyasa ekranında mevduat, dolar, altın ya da borsada değerlendirebilirsin.
        </li>
        <li>
          <b>Stres:</b> Üstteki stres göstergesi 80’i geçerse verimin ve çalışanların morali düşer. 90’ı geçerse kalp krizi riski var. Tatil yap, müdür al, Pazar günü kapat.
        </li>
        <li>
          <b>Büyüme:</b> Dükkanı büyüt (Bakkal → Mini Market → Süpermarket), yeni şubeler aç, marka tescil et, şirketleş, kendi ürününü üret, franchise ver, yurt dışına açıl.
        </li>
        <li>
          <b>Sonlar:</b> İflas, tefeci, hapis, sağlık, mahallenin efsanesi, büyük satış, halka arz, dünya markası… Birçok son var.
        </li>
      </ul>
      <p className="muted small">Oyun her ay otomatik kaydedilir. Ayarlar ekranından 3 ayrı yuvaya kaydedebilir, dosyaya aktarabilirsin.</p>
    </div>
  );
}

export default function MainMenu() {
  const setScreen = useGame((s) => s.setScreen);
  const load = useGame((s) => s.load);
  const loadState = useGame((s) => s.loadState);
  const toast = useGame((s) => s.toast);
  const [how, setHow] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const [past, setPast] = useState(false);
  const [scen, setScen] = useState(false);
  const history = useMemo(() => loadHistory(), []);
  const saves = listSaves();
  const auto = saves.find((s) => s.slot === 'auto');
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => createPreviewGame({ lineId: 'bakkal', nbId: 'istanbul-uskudar', name: 'Kepenk Market', decor: 'retro', sign: 'kutu', addons: ['tekel', 'klima', 'kamera'] }), []);
  return (
    <div className="menu">
      <div className="menu-box">
        <div>
          <div className="menu-title">
            KEP<span>ENK</span>
          </div>
          <div className="menu-sub">
            Bir Türkiye esnaf hikâyesi. Küçük bir dükkanla başla, zincir ol, kepengini açık tut.
          </div>
          <div className="menu-actions">
            {auto && (
              <Btn kind="primary" onClick={() => load('auto')}>
                ▶ Devam et — {auto.company} ({auto.label})
              </Btn>
            )}
            <Btn kind={auto ? 'normal' : 'primary'} onClick={() => setScreen('new')}>
              🆕 Yeni oyun
            </Btn>
            <Btn onClick={() => setShowLoad(true)}>Kayıt yükle</Btn>
            <Btn onClick={() => setScen(true)}>Senaryolar</Btn>
            {history.length > 0 && <Btn onClick={() => setPast(true)}>Geçmiş oyunlar ({history.length})</Btn>}
            <Btn onClick={() => setHow(true)}>Nasıl oynanır?</Btn>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const g = JSON.parse(await f.text()) as GameState;
                if (!g.shops || !g.econ) throw new Error('bad');
                loadState(g);
              } catch {
                toast('Bu dosya bir Kepenk kaydı değil.', false);
              }
            }}
          />
        </div>
        <div>
          <ShopCanvas g={preview.g} shop={preview.shop} />
        </div>
      </div>
      {scen && (
        <Modal title="Senaryolar" onClose={() => setScen(false)}>
          <Scenarios />
        </Modal>
      )}
      {past && (
        <Modal title="Geçmiş oyunlar" onClose={() => setPast(false)}>
          <PastGames />
        </Modal>
      )}
      {how && (
        <Modal title="Nasıl oynanır?" onClose={() => setHow(false)}>
          <HowTo />
        </Modal>
      )}
      {showLoad && (
        <Modal title="Kayıt yükle" onClose={() => setShowLoad(false)}>
          <div className="col">
            {!saves.length && <div className="muted small">Bu cihazda kayıtlı oyun yok. Başka bir cihazdan aktardığın kayıt dosyasını yükleyebilirsin.</div>}
            {saves.map((s) => (
              <button key={s.slot} className="choice" onClick={() => load(s.slot)}>
                <b>
                  {s.slot === 'auto' ? 'Otomatik kayıt' : `Yuva ${s.slot}`} — {s.company}
                </b>
                <small>
                  {s.owner} · Oyun tarihi {s.label} · {new Date(s.savedAt).toLocaleString('tr-TR')}
                </small>
              </button>
            ))}
            <Btn onClick={() => fileRef.current?.click()}>Dosyadan yükle</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PastGames() {
  const list = loadHistory();
  const r = records(list);
  const years = (d: number) => fmtSpan(d);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="past-recs">
        {r.bestScore && (
          <div className="past-rec">
            <small>En yüksek skor</small>
            <b>{r.bestScore.score.toLocaleString('tr-TR')}</b>
            <span>{r.bestScore.company}</span>
          </div>
        )}
        {r.longest && (
          <div className="past-rec">
            <small>En uzun esnaflık</small>
            <b>{years(r.longest.days)}</b>
            <span>{r.longest.company}</span>
          </div>
        )}
        {r.richest && (
          <div className="past-rec">
            <small>En büyük servet</small>
            <b>{r.richest.realNetWorth > 0 ? fmtTL(r.richest.realNetWorth) : '—'}</b>
            <span>{r.richest.company}</span>
          </div>
        )}
      </div>
      <div className="past-list">
        {list.map((g) => (
          <div key={g.id} className="past-i">
            <div className="l">
              <b>{g.company}</b>
              <small>
                {g.line} · {g.place} · {years(g.days)}
              </small>
              <small className={g.good ? 'good' : 'bad'}>
                {g.ending} · {g.persona}
                {g.scenario ? ` · ${g.scenario}` : ''}
                {g.gen ? ` · ${g.gen}. kuşak` : ''}
              </small>
            </div>
            <div className="r">
              <b>{g.score.toLocaleString('tr-TR')}</b>
              <div className="small muted">{new Date(g.date).toLocaleDateString('tr-TR')}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const DIFF_NAME = { kolay: 'Kolay', normal: 'Normal', zor: 'Zor' } as const;

function Scenarios() {
  const startScenario = useGame((s) => s.startScenario);
  const [pick, setPick] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'kadin' | 'erkek'>('kadin');
  const sc = SCENARIOS.find((x) => x.id === pick);
  if (sc) {
    const nb = getNb(sc.nbId);
    return (
      <div className="col" style={{ gap: 12 }}>
        <div className="scen-card on">
          <div className="scen-h">
            <b>{sc.name}</b>
            <span className={`diff-tag ${sc.difficulty}`}>{DIFF_NAME[sc.difficulty]}</span>
          </div>
          <p>{sc.desc}</p>
          <div className="scen-goal">Hedef: {sc.goal}</div>
          <small className="muted">
            {getLine(sc.lineId).name} · {nb.name}, {getCity(nb.cityId).name}
          </small>
        </div>
        <div className="field">
          <label>Adın soyadın</label>
          <input value={name} maxLength={28} placeholder="ör. Ayşe Yılmaz" onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="pill-group">
          <button className={gender === 'kadin' ? 'on' : ''} onClick={() => setGender('kadin')}>
            Kadın
          </button>
          <button className={gender === 'erkek' ? 'on' : ''} onClick={() => setGender('erkek')}>
            Erkek
          </button>
        </div>
        <div className="row between">
          <Btn onClick={() => setPick(null)}>← Senaryolar</Btn>
          <Btn kind="primary" disabled={!name.trim()} onClick={() => startScenario(sc.id, name.trim(), gender)}>
            Başla
          </Btn>
        </div>
      </div>
    );
  }
  return (
    <div className="col" style={{ gap: 10 }}>
      <p className="small muted">Hazır bir durumla başla, belli bir sürede hedefe ulaşmaya çalış. Hedefe ulaşsan da ulaşamasan da oyuna serbestçe devam edebilirsin.</p>
      {SCENARIOS.map((x) => (
        <button key={x.id} className="scen-card" onClick={() => setPick(x.id)}>
          <div className="scen-h">
            <b>{x.name}</b>
            <span className={`diff-tag ${x.difficulty}`}>{DIFF_NAME[x.difficulty]}</span>
          </div>
          <small className="scen-tag">{x.tagline}</small>
          <div className="scen-goal">{x.goal}</div>
        </button>
      ))}
    </div>
  );
}
