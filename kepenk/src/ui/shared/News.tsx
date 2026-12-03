// "Son olaylar" listesi: seçimlerin sonuçları ve yeni bölüm haberleri burada görünür
import { useState } from 'react';
import { useGame } from '../../store';
import type { GameState } from '../../game/types';
import { fmtDate } from '../../game/engine/util';
import { stripEmoji } from '../icons';

export function NewsList({ g, shopId, limit = 3, title = 'Son olaylar' }: { g: GameState; shopId?: string; limit?: number; title?: string }) {
  const [more, setMore] = useState(false);
  const fresh = useGame((s) => s.freshNews);
  const openShop = useGame((s) => s.openShop);
  // eski kayıtlarda kalan rozet satırları da görünmesin
  const all = (shopId ? g.log.filter((l) => l.shopId === shopId) : g.log).filter((l) => !l.title?.startsWith('Yeni rozet'));
  const items = all.slice(0, more ? 15 : limit);
  return (
    <div className="shop-news">
      <div className="shop-news-h">
        <b>{title}</b>
        {all.length > limit && (
          <button className="link" onClick={() => setMore(!more)}>
            {more ? 'Daha az' : 'Daha fazla'}
          </button>
        )}
      </div>
      {!items.length && <div className="muted small">Henüz bir şey olmadı. Zamanı başlat, dükkan hareketlensin.</div>}
      {items.map((l, i) => (
        <div key={l.id ?? `${l.day}-${i}`} className={`sn-i ${l.type} ${l.id && l.id === fresh && i === 0 ? 'fresh' : ''}`}>
          <span className="sn-d">{fmtDate(l.day)}</span>
          <div className="sn-c">
            <span>
              {l.title && <b className="sn-t">{stripEmoji(l.title)}{/[.!?…:]$/.test(l.title.trim()) ? ' ' : '. '}</b>}
              {stripEmoji(l.text)}
            </span>
            {((l.deltas && l.deltas.length > 0) || (l.tab && l.shopId)) && (
              <div className="sn-x">
                {l.deltas?.map((d) => (
                  <span key={d.label} className={`chip ${d.good ? 'up' : 'down'}`}>
                    {d.label} <b>{d.text}</b>
                  </span>
                ))}
                {l.tab && l.shopId && (
                  <button className="chip go" onClick={() => openShop(l.shopId!, l.tab, true)}>
                    Göster →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
