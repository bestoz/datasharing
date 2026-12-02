import { useGame } from '../../store';
import { fmtDate, fmtTL } from '../../game/engine/util';
import { Btn, Modal, Stat } from '../components';

export default function EndingScreen() {
  const g = useGame((s) => s.game)!;
  const setScreen = useGame((s) => s.setScreen);
  const quit = useGame((s) => s.quit);
  const e = g.ending!;
  return (
    <Modal wide>
      <div className="ending">
        <h1>{e.title}</h1>
        <div className="sub">
          {e.subtitle} · {fmtDate(e.day)}
        </div>
        <div className="story">
          {e.story.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="grid g4" style={{ margin: '16px 0' }}>
          <Stat label="Net servet" value={fmtTL(e.netWorth)} sub={`Bugünün parasıyla ${fmtTL(e.realNetWorth)}`} />
          <Stat label="Süre" value={`${Math.floor(e.day / 365)} yıl ${Math.floor((e.day % 365) / 30)} ay`} />
          <Stat label="En çok dükkan" value={g.peakShops} />
          <Stat label="Skor" value={e.score} tone={e.good ? 'good' : 'bad'} />
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Btn kind="primary" onClick={() => setScreen('new')}>
            🆕 Yeni hikâye
          </Btn>
          <Btn onClick={() => quit()}>Ana menü</Btn>
        </div>
      </div>
    </Modal>
  );
}
