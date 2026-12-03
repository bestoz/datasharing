import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../store';
import { fmtDate, fmtSpan, fmtTL } from '../../game/engine/util';
import { canHandOver, defaultHeirShop, heirPreview, surnameOf } from '../../game/engine/legacy';
import { getLine } from '../../game/data/lines';
import { getNb } from '../../game/data/cities';
import { FEMALE_NAMES, MALE_NAMES } from '../../game/data/names';
import type { GameState } from '../../game/types';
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
  const [heir, setHeir] = useState(false);
  const heirOk = canHandOver(g);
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
            <Stat label="Süre" value={fmtSpan(e.day)} />
            <Stat label="En çok dükkan" value={g.peakShops} />
            <Stat label="Skor" value={e.score} tone={e.good ? 'good' : 'bad'} />
          </div>
          {heirOk && (
            <div className="heir-cta">
              <div>
                <b>Hikâye burada bitmek zorunda değil.</b>
                <span>Kepengi çocuğuna devret: bir dükkan itibarı, müdavimleri ve ekibiyle ona geçer.</span>
              </div>
              <Btn kind="good" onClick={() => setHeir(true)}>
                Çocuğuna devret
              </Btn>
            </div>
          )}
          <div className="row" style={{ justifyContent: 'center' }}>
            <Btn kind="primary" onClick={() => setShow(true)}>
              Hikâyemi izle ve paylaş
            </Btn>
            <Btn onClick={() => setScreen('new')}>Yeni hikâye</Btn>
            <Btn onClick={() => quit()}>Ana menü</Btn>
          </div>
        </div>
      </Modal>
      {heir && <HeirModal g={g} onClose={() => setHeir(false)} />}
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

/** Nesil devri: çocuğun adı, devredilecek dükkan ve neyin geçtiği */
function HeirModal({ g, onClose }: { g: GameState; onClose: () => void }) {
  const startHeir = useGame((s) => s.startHeir);
  const [gender, setGender] = useState<'kadin' | 'erkek'>(() => (Math.random() < 0.5 ? 'kadin' : 'erkek'));
  const [names] = useState(() => {
    // çocuğa annesinin/babasının (ya da dedesinin) adı önerilmesin
    const taken = new Set([g.owner.name, (g.flags.legacy as { parent?: string } | undefined)?.parent ?? ''].map((n) => n.trim().split(/\s+/)[0]));
    const one = (list: readonly string[]) => {
      const ok = list.filter((n) => !taken.has(n));
      const pool = ok.length ? ok : list;
      return pool[Math.floor(Math.random() * pool.length)];
    };
    return { kadin: one(FEMALE_NAMES), erkek: one(MALE_NAMES) };
  });
  const [name, setName] = useState('');
  const [shopId, setShopId] = useState(() => defaultHeirShop(g)?.id ?? g.shops[0].id);
  const pv = heirPreview(g, shopId);
  const sur = surnameOf(g);
  const shops = [...g.shops].sort((a, b) => b.reputation - a.reputation).slice(0, 8);
  const child = name.trim().split(/\s+/)[0] || names[gender];
  if (!pv) return null;
  return (
    <Modal title="Kepengi çocuğuna devret" onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>
        Yeni oyun aynı aile ve şirket adıyla başlar. Seçtiğin dükkan itibarının ve müdavimlerinin çoğunu, en kıdemli çalışanlarını korur. Servetinin {fmtTL(pv.cash)} kadarı miras olarak kasaya girer; gerisi senin emekliliğin.
      </p>
      <div className="field">
        <label>Çocuğun</label>
        <div className="seg2">
          {(['kadin', 'erkek'] as const).map((gd) => (
            <button key={gd} className={gender === gd ? 'on' : ''} aria-pressed={gender === gd} onClick={() => setGender(gd)}>
              {gd === 'kadin' ? 'Kızın' : 'Oğlun'}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Adı</label>
        <div className="heir-name">
          <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder={`ör. ${names[gender]}`} />
          {sur && <span className="muted">{sur}</span>}
        </div>
      </div>
      {shops.length > 1 && (
        <div className="field">
          <label>Hangi dükkan devredilsin?</label>
          <div className="heir-shops">
            {shops.map((sh) => (
              <button key={sh.id} className={sh.id === shopId ? 'on' : ''} aria-pressed={sh.id === shopId} onClick={() => setShopId(sh.id)}>
                <b>{sh.name}</b>
                <small>
                  {getLine(sh.lineId).tiers[sh.tier].name} · {getNb(sh.nbId).name} · itibar {Math.round(sh.reputation)}
                </small>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid g4" style={{ margin: '12px 0' }}>
        <Stat label="İtibar" value={pv.rep} sub={`şimdi ${Math.round(pv.shop.reputation)}`} />
        <Stat label="Müdavim" value={`%${pv.reg}`} />
        <Stat label="Ekip" value={pv.crew.length ? `${pv.crew.length} kişi` : 'yok'} sub={pv.crew.length ? pv.crew.map((x) => x.name.split(' ')[0]).join(', ') : 'tek başına'} />
        <Stat label="Miras" value={fmtTL(pv.cash)} />
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Btn onClick={onClose}>Vazgeç</Btn>
        <Btn kind="primary" onClick={() => startHeir({ childName: child, gender, shopId })}>
          {child} ile devam et
        </Btn>
      </div>
    </Modal>
  );
}
