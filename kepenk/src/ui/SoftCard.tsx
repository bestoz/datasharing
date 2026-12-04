import { useState } from 'react';
import { useGame } from '../store';
import { SOFT_DAYS } from '../game/engine/events';
import { LineIcon } from './pixel/LineIcon';
import { cleanText, Icon, stripEmoji } from './icons';

/** Küçük an: oyunu durdurmadan köşede bekleyen kısa olay. Cevap vermezsen birkaç gün sonra kendiliğinden geçer. */
export function SoftCard() {
  const g = useGame((s) => s.game);
  const resolve = useGame((s) => s.resolve);
  const notice = useGame((s) => s.notice);
  const closeNotice = useGame((s) => s.closeNotice);
  const openShop = useGame((s) => s.openShop);
  const [open, setOpen] = useState(false);
  const soft = g?.pendingEvents.filter((e) => e.soft && !e.result) ?? [];
  const ev = soft[0];
  if (!g || g.ending) return null;
  if (!ev && notice?.soft) {
    // yeni bölüm açıldı: oyunu durdurmayan bilgi kartı
    return (
      <div className="softcard info" key={notice.title}>
        <div className="sc-h">
          <span className="sc-i">
            <Icon name="star" size={16} />
          </span>
          <b>{notice.title}</b>
        </div>
        <p className={`sc-t ${open ? 'open' : ''}`} onClick={() => setOpen(!open)}>
          {notice.text}
        </p>
        <div className="sc-row">
          <button className="sc-b" onClick={closeNotice}>
            Tamam
          </button>
          {notice.tab && notice.shopId && (
            <button
              className="sc-b go"
              onClick={() => {
                closeNotice();
                openShop(notice.shopId!, notice.tab, true);
              }}
            >
              Göster
            </button>
          )}
        </div>
        <div className="sc-bar" />
      </div>
    );
  }
  if (!ev) return null;
  const shop = ev.shopId ? g.shops.find((s) => s.id === ev.shopId) : undefined;
  const left = Math.max(0, (ev.expires ?? g.day) - g.day);
  return (
    <div className="softcard" key={ev.uid}>
      <div className="sc-h">
        <span className="sc-i">{shop ? <LineIcon id={shop.lineId} size={20} /> : <Icon name="news" size={16} />}</span>
        <b>{stripEmoji(ev.title)}</b>
        {soft.length > 1 && <span className="sc-n">+{soft.length - 1}</span>}
      </div>
      <p className={`sc-t ${open ? 'open' : ''}`} onClick={() => setOpen(!open)}>
        {cleanText(ev.text)}
      </p>
      <div className="sc-ch">
        {ev.choices.map((c, i) => (
          <button key={i} className={`sc-b ${c.tone ?? ''}`} disabled={c.disabled} title={c.hint} onClick={() => resolve(ev.uid, i)}>
            {stripEmoji(c.label)}
          </button>
        ))}
      </div>
      <div className="sc-bar" title="Cevap vermezsen kendiliğinden geçer">
        <div style={{ width: `${(left / SOFT_DAYS) * 100}%` }} />
      </div>
    </div>
  );
}
