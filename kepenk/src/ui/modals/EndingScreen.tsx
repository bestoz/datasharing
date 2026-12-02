import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../store';
import { fmtDate, fmtTL } from '../../game/engine/util';
import { buildWrapped, recordGame } from '../../game/engine/wrapped';
import { Btn, Modal, Stat, Tag } from '../components';
import WrappedView from './Wrapped';

export default function EndingScreen() {
  const g = useGame((s) => s.game)!;
  const setScreen = useGame((s) => s.setScreen);
  const quit = useGame((s) => s.quit);
  const act = useGame((s) => s.act);
  const e = g.ending!;
  const w = useMemo(() => buildWrapped(g), [g]);
  const [show, setShow] = useState(!g.flags.wrappedSeen);
  const [recs, setRecs] = useState<string[]>((g.flags.newRecords as string[] | undefined) ?? []);
  // oyunu bir kez deftere yaz
  useEffect(() => {
    if (g.flags.recorded) return;
    const r = recordGame(g, w);
    setRecs(r.newRecords);
    act((s) => {
      s.flags.recorded = true;
      s.flags.newRecords = r.newRecords;
    }, true);
  }, [g, w, act]);
  return (
    <>
      <Modal wide>
        <div className="ending">
          <h1>{e.title}</h1>
          <div className="sub">
            {e.subtitle} · {fmtDate(e.day)}
          </div>
          {recs.length > 0 && (
            <div className="ending-rec">
              {recs.map((r) => (
                <Tag key={r} tone="good">
                  Yeni rekor: {r}
                </Tag>
              ))}
            </div>
          )}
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
            <Btn kind="primary" onClick={() => setShow(true)}>
              Hikâyemi izle ve paylaş
            </Btn>
            <Btn onClick={() => setScreen('new')}>Yeni hikâye</Btn>
            <Btn onClick={() => quit()}>Ana menü</Btn>
          </div>
        </div>
      </Modal>
      {show && (
        <WrappedView
          w={w}
          g={g}
          onClose={() => {
            setShow(false);
            if (!g.flags.wrappedSeen) act((s) => void (s.flags.wrappedSeen = true), true);
          }}
        />
      )}
    </>
  );
}
