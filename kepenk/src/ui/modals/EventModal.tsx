import { useEffect } from 'react';
import { useGame } from '../../store';
import { fmtDate } from '../../game/engine/util';
import { Btn, Modal } from '../components';
import { getLine } from '../../game/data/lines';
import { LineIcon } from '../pixel/LineIcon';
import { cleanText, Icon, stripEmoji } from '../icons';

export default function EventModal() {
  const g = useGame((s) => s.game)!;
  const resolve = useGame((s) => s.resolve);
  const dismiss = useGame((s) => s.dismiss);
  const hard = g.pendingEvents.filter((e) => !e.soft);
  const ev = hard[0];
  const readMs = ev?.result ? Math.min(10000, Math.max(4000, 2200 + ev.result.length * 45)) : 0;
  useEffect(() => {
    if (!ev?.result) return;
    const id = setTimeout(() => dismiss(ev.uid), readMs);
    return () => clearTimeout(id);
  }, [ev?.uid, ev?.result, readMs, dismiss]);
  if (!ev) return null;
  const shop = ev.shopId ? g.shops.find((s) => s.id === ev.shopId) : undefined;
  const left = hard.length - 1;
  return (
    <Modal title={ev.title}>
      <div className="event-art">
        <div className="event-icon">{shop ? <LineIcon id={shop.lineId} size={40} /> : <Icon name="news" size={30} />}</div>
        <div style={{ flex: 1 }}>
          <div className="event-meta">
            {ev.defId.startsWith('dn_') && <span className="ev-tag">Danışman</span>}
            {ev.defId.startsWith('yol_') && <span className="ev-tag chain">Kalıcı karar</span>}
            {typeof ev.ctx?.from === 'string' && <span className="ev-tag chain">Devamı: {ev.ctx.from}</span>}
            {fmtDate(ev.day, true)}
            {shop && <> · <LineIcon id={shop.lineId} size={16} /> {shop.name}</>}
            {left > 0 && ` · ${left} olay daha bekliyor`}
          </div>
          <div className="event-text" style={{ whiteSpace: 'pre-line' }}>
            {cleanText(ev.text)}
          </div>
        </div>
      </div>
      {!ev.result ? (
        <div className="choices">
          {ev.choices.map((c, i) => (
            <button key={i} className={`choice ${c.tone ?? ''}`} disabled={c.disabled} onClick={() => resolve(ev.uid, i)}>
              {stripEmoji(c.label)}
              {c.hint && <small>{c.hint}</small>}
            </button>
          ))}
          {ev.choices.every((c) => c.disabled) && (
            <button className="choice" onClick={() => dismiss(ev.uid)}>
              Kasada yeterli para yok, şimdilik geç
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={`result ${ev.resultTone ?? ''}`}>{cleanText(ev.result)}</div>
          <div className="read-bar">
            <div key={ev.uid} style={{ animationDuration: `${readMs}ms` }} />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
            <Btn kind="primary" onClick={() => dismiss(ev.uid)}>
              {left > 0 ? 'Sonraki →' : 'Devam'}
            </Btn>
          </div>
        </>
      )}
    </Modal>
  );
}
