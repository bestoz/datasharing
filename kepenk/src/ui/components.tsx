import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { fmtTL } from '../game/engine/util';
import { stripEmoji } from './icons';

/** Metin çocukların başındaki emojiyi temizle */
export function clean(children: ReactNode): ReactNode {
  if (typeof children === 'string') return stripEmoji(children);
  // "kalite {n}" gibi parçalı metinde ilk parçanın sonundaki boşluk korunmalı, yoksa "kalite46" olur
  if (Array.isArray(children) && typeof children[0] === 'string') return [stripEmoji(children[0]) + (children.length > 1 && /\s$/.test(children[0]) ? ' ' : ''), ...children.slice(1)];
  return children;
}

/** Oyuncunun açtığı katlı bölümler (oturum boyunca açık kalır) */
const openPanels = new Set<string>();

/** fold: ikincil bölüm, kapalı başlar; başlığa dokununca açılır. İçinde "Göster" ile işaretlenmiş satır varsa kendiliğinden açılır. */
export function Panel({ title, right, children, className = '', fold }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; fold?: boolean | string }) {
  const key = typeof fold === 'string' ? fold : typeof title === 'string' ? title : '';
  const [opened, setOpen] = useState(() => openPanels.has(key));
  const open = !fold || opened;
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open && body.current?.querySelector('[data-focus]')) setOpen(true);
  });
  const toggle = () => {
    const v = !opened;
    setOpen(v);
    if (v) openPanels.add(key);
    else openPanels.delete(key);
  };
  return (
    <section className={`panel ${className} ${fold ? 'foldable' : ''} ${fold && !open ? 'folded' : ''}`}>
      {(title || right) && (
        <header
          className="panel-h"
          onClick={fold ? toggle : undefined}
          role={fold ? 'button' : undefined}
          aria-expanded={fold ? open : undefined}
          tabIndex={fold ? 0 : undefined}
          onKeyDown={fold ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle()) : undefined}
        >
          <h3>
            {fold && <span className="fold-c" aria-hidden>{open ? '▾' : '▸'}</span>}
            {clean(title)}
          </h3>
          {right && (
            <div className="panel-r" onClick={fold ? (e) => e.stopPropagation() : undefined}>
              {right}
            </div>
          )}
        </header>
      )}
      <div className="panel-b" ref={body} style={open ? undefined : { display: 'none' }}>
        {children}
      </div>
    </section>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad' | 'warn' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="stat-l">{label}</div>
      <div className="stat-v">{value}</div>
      {sub && <div className="stat-s">{sub}</div>}
    </div>
  );
}

export function Bar({ value, max = 100, tone, label, small }: { value: number; max?: number; tone?: 'good' | 'bad' | 'warn' | 'auto'; label?: ReactNode; small?: boolean }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const t = tone === 'auto' ? (pct >= 60 ? 'good' : pct >= 35 ? 'warn' : 'bad') : tone;
  return (
    <div className={`bar ${small ? 'small' : ''}`}>
      {label && <div className="bar-l">{label}</div>}
      <div className="bar-t">
        <div className={`bar-f ${t ?? ''}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Money({ v, short = true, sign = false }: { v: number; short?: boolean; sign?: boolean }) {
  return <span className={`money ${v < 0 ? 'neg' : sign && v > 0 ? 'pos' : ''}`}>{sign && v > 0 ? '+' : ''}{fmtTL(v, short)}</span>;
}

export function Btn({ children, onClick, disabled, kind = 'normal', title, small }: { children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: 'normal' | 'primary' | 'danger' | 'ghost' | 'good'; title?: string; small?: boolean }) {
  return (
    <button className={`btn ${kind} ${small ? 'small' : ''}`} onClick={onClick} disabled={disabled} title={title}>
      {clean(children)}
    </button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t.id} className={`tab ${t.id === value ? 'on' : ''}`} onClick={() => onChange(t.id)}>
          {clean(t.label)}
        </button>
      ))}
    </div>
  );
}

export function Tag({ children, tone }: { children: ReactNode; tone?: 'good' | 'bad' | 'warn' | 'info' }) {
  return <span className={`tag ${tone ?? ''}`}>{clean(children)}</span>;
}

/** Açık pencere sayısı: pencere açıkken oyun zamanı akmaz */
let openModals = 0;
export const modalsOpen = () => openModals > 0;

export function Modal({ children, onClose, wide, title }: { children: ReactNode; onClose?: () => void; wide?: boolean; title?: ReactNode }) {
  useEffect(() => {
    openModals += 1;
    return () => {
      openModals -= 1;
    };
  }, []);
  // pencereler sayfanın en üst katmanında açılır (üst barın bulanık arka planı içine hapsolmasın)
  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''}`}>
        {(title || onClose) && (
          <div className="modal-h">
            <h2>{title}</h2>
            {onClose && (
              <button className="x" onClick={onClose} aria-label="Kapat">
                ✕
              </button>
            )}
          </div>
        )}
        <div className="modal-b">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Stars({ n, max = 5 }: { n: number; max?: number }) {
  return (
    <span className="stars" title={`${n}/${max}`}>
      {'★'.repeat(Math.round(n))}
      <span className="off">{'★'.repeat(Math.max(0, max - Math.round(n)))}</span>
    </span>
  );
}

export function Dots({ n, max = 5, tone }: { n: number; max?: number; tone?: string }) {
  return (
    <span className={`dots ${tone ?? ''}`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < n ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Tek seri çizgi grafik (hover ile değer) */
export function LineChart({ data, height = 120, format = (v: number) => fmtTL(v), labelOf, zero = true }: { data: number[]; height?: number; format?: (v: number) => string; labelOf?: (i: number) => string; zero?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  if (data.length < 2) return <div className="chart-empty">Veri birikiyor…</div>;
  const W = 600;
  const H = height;
  const pad = { l: 4, r: 4, t: 10, b: 6 };
  let min = Math.min(...data);
  let max = Math.max(...data);
  if (zero) min = Math.min(0, min);
  if (max === min) max = min + 1;
  const x = (i: number) => pad.l + (i / (data.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = `${d}L${x(data.length - 1)},${y(Math.max(min, 0))}L${x(0)},${y(Math.max(min, 0))}Z`;
  const last = data[data.length - 1];
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
      >
        {min < 0 && <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="zero" />}
        <path d={area} className={`area ${last < 0 ? 'neg' : ''}`} />
        <path d={d} className={`line ${last < 0 ? 'neg' : ''}`} vectorEffect="non-scaling-stroke" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} className="cross" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover !== null && (
        <div className="tip" style={{ left: `${(hover / (data.length - 1)) * 100}%` }}>
          {labelOf && <div className="tip-l">{labelOf(hover)}</div>}
          <b>{format(data[hover])}</b>
        </div>
      )}
    </div>
  );
}

/** Pozitif/negatif çubuk grafik (aylık kâr) */
export function BarChart({ data, labels, height = 130, format = (v: number) => fmtTL(v) }: { data: number[]; labels: string[]; height?: number; format?: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return <div className="chart-empty">İlk ay kapanınca burada görünecek.</div>;
  const max = Math.max(1, ...data.map(Math.abs));
  const hasNeg = data.some((v) => v < 0);
  const zeroY = hasNeg ? 50 : 100;
  return (
    <div className="barchart" style={{ height }} onMouseLeave={() => setHover(null)}>
      {hasNeg && <div className="bc-zero" style={{ top: `${zeroY}%` }} />}
      {data.map((v, i) => {
        const h = (Math.abs(v) / max) * (hasNeg ? 50 : 100);
        return (
          <div key={i} className="bc-col" onMouseEnter={() => setHover(i)}>
            <div className={`bc-bar ${v < 0 ? 'neg' : 'pos'} ${hover === i ? 'hov' : ''}`} style={v >= 0 ? { bottom: `${100 - zeroY}%`, height: `${h}%` } : { top: `${zeroY}%`, height: `${h}%` }} />
          </div>
        );
      })}
      {hover !== null && (
        <div className="tip" style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}>
          <div className="tip-l">{labels[hover]}</div>
          <b>{format(data[hover])}</b>
        </div>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Help({ children }: { children: ReactNode }) {
  return <p className="help">{children}</p>;
}

/** (?) açıklama baloncuğu: dokununca açılır */
export function Hint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="hint" onMouseLeave={() => setOpen(false)}>
      <button type="button" className="hint-b" onClick={(e) => (e.stopPropagation(), setOpen(!open))} aria-label="Açıklama">
        ?
      </button>
      {open && <span className="hint-p">{text}</span>}
    </span>
  );
}

export const GLOSSARY: Record<string, string> = {
  nakit: 'Kasandaki para. Kira, maaş ve mal alımları buradan ödenir.',
  kmh: 'Banka hesabının eksi limiti. Kasa sıfırın altına düşerse bu limitten faizle kullanırsın. Limiti de aşarsan icra gelir.',
  netdeger: 'Her şeyini satsan elinde kalacak tahmini para: nakit + dükkanların değeri − borçların.',
  kredinotu: '0-100 arası. Taksitleri zamanında ödersen artar. Yüksek not = daha çok ve daha ucuz kredi.',
  itibar: 'Müşterilerin senin hakkında ne düşündüğü. Kaliteli mal, makul fiyat, dolu raf ve güler yüz itibarı artırır.',
  bilinirlik: 'Mahallede seni kaç kişinin bildiği. Zamanla, tabela, komşuluk ve reklamla artar.',
  pazarpayi: 'Bu semtte bu işi yapan dükkanlara giden müşterilerin ne kadarı sana geliyor.',
  marj: 'Bir ürünü sattığında fiyatın yüzde kaçı cebinde kalıyor. %25 = 100 liralık satışta 25 lira kazanç.',
  kapasite: 'Bir günde kaç müşteriye yetişebileceğin. Çalışan sayısı ve dükkan büyüklüğüne bağlı.',
  stres: '80 üstünde verimin düşer, 90 üstünde kalp krizi riski var. Tatil, müdür ve Pazar tatili düşürür.',
  enflasyon: 'Fiyatların her ay ne kadar arttığı. Maliyetin artar, sen de zamanla fiyatlarını güncellersin.',
};

/** Dar ekran mı? (telefon/tablet) */
export function useIsMobile(max = 960) {
  const q = `(max-width: ${max}px)`;
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const h = () => setM(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [q]);
  return m;
}
