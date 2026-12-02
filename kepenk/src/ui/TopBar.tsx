import { useGame } from '../store';
import PatronSheet from './modals/PatronSheet';
import { stripEmoji } from './icons';
import { fmtDate, fmtPct, fmtTL } from '../game/engine/util';
import { netWorth } from '../game/engine/finance';
import { phaseName, WEATHER_INFO, dayCtx, SPECIAL_NAMES } from '../game/engine/economy';
import { getCity } from '../game/data/cities';
import { Money } from './components';
import { Icon, type IconName } from './icons';

const SPEEDS: { v: 0 | 1 | 2 | 3; icon: IconName; title: string }[] = [
  { v: 0, icon: 'pause', title: 'Durdur (Boşluk)' },
  { v: 1, icon: 'play', title: 'Normal hız (1)' },
  { v: 2, icon: 'ff', title: 'Hızlı (2)' },
  { v: 3, icon: 'fff', title: 'Çok hızlı (3)' },
];

export default function TopBar() {
  const g = useGame((s) => s.game)!;
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const tick = useGame((s) => s.tick);
  const go = useGame((s) => s.go);
  const nw = netWorth(g);
  const e = g.econ;
  const city = getCity(g.homeCityId);
  const w = e.weather[g.homeCityId];
  const special = dayCtx(g.day).special.filter((x) => SPECIAL_NAMES[x]);
  const stressTone = g.owner.stress > 80 ? 'bad' : g.owner.stress > 55 ? 'warn' : 'good';
  const patron = useGame((s) => s.patronOpen);
  const setPatron = useGame((s) => s.setPatron);
  return (
    <header className="topbar">
      {patron && <PatronSheet onClose={() => setPatron(false)} />}
      <div className="brand" onClick={() => go('genel')}>
        <div className="logo">
          <span>K</span>
        </div>
        <div>
          <div className="brand-n">{g.company.name}</div>
          <div className="brand-s">
            {g.owner.name} · {g.company.legalForm === 'sahis' ? 'Şahıs işletmesi' : g.company.legalForm === 'limited' ? 'Ltd. Şti.' : g.company.legalForm === 'anonim' ? 'A.Ş.' : 'Holding'}
          </div>
        </div>
      </div>
      <div className="date">
        <div className="date-d">{fmtDate(g.day, true)}</div>
        <div className="date-s">
          {city.name} {e.temp[g.homeCityId]}°C {special.map((x) => stripEmoji(SPECIAL_NAMES[x])).join(' ')}
        </div>
      </div>
      <div className="speed">
        {SPEEDS.map((s) => (
          <button key={s.v} className={speed === s.v ? 'on' : ''} title={s.title} onClick={() => setSpeed(s.v)}>
            <Icon name={s.icon} size={16} />
          </button>
        ))}
        <button title="Bir gün ilerle" onClick={() => speed === 0 && tick()} disabled={speed !== 0}>
          <Icon name="step" size={16} />
        </button>
      </div>
      <div className="kpis">
        <div className="kpi">
          <span>Nakit</span>
          <b>
            <Money v={g.cash} />
          </b>
        </div>
        <div className="kpi">
          <span>Net değer</span>
          <b>{fmtTL(nw)}</b>
        </div>
        <button className={`kpi kpi-tap ${g.owner.stress >= 70 ? 'hot' : ''}`} onClick={() => setPatron(true)} title="Stresin. Dokun: mola ve tatil seçenekleri">
          <span>Stres</span>
          <b className={stressTone}>{Math.round(g.owner.stress)}</b>
        </button>
      </div>
      <div className="econ" onClick={() => go('piyasa')} title="Piyasa ekranı">
        <span className={`phase ${e.phase}`}>{phaseName(e.phase)}</span>
        <span>Enf. {fmtPct(e.inflation)}/ay</span>
        <span>$ {e.usd.toFixed(2).replace('.', ',')}</span>
        <span>Faiz {fmtPct(e.rate, 0)}</span>
        {e.pandemicStage > 0 && <span className="phase kriz">Salgın</span>}
      </div>
    </header>
  );
}
