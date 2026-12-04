// Oyun sonu özeti: hikâye gibi kart kart ilerler, sonunda paylaşılabilir görsel
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GameState } from '../../game/types';
import type { Wrapped } from '../../game/engine/wrapped';
import { fmtTL } from '../../game/engine/util';
import { drawStaticPreview, SH, SW } from '../pixel/shopScene';
import { sceneModel } from '../pixel/ShopCanvas';
import { createPreviewGame } from '../preview';

const n = (v: number) => Math.round(v).toLocaleString('tr-TR');
const yrs = (w: Wrapped) => (w.endYear > w.startYear ? `${w.startYear}–${w.endYear}` : `${w.startYear}`);

interface Slide {
  bg: string;
  kicker: string;
  big: string;
  sub?: string;
  lines?: string[];
}

function slides(w: Wrapped): Slide[] {
  const out: Slide[] = [];
  out.push({ bg: 'a', kicker: `Kepenk ${yrs(w)}`, big: `${w.owner.split(' ')[0]}, işte senin esnaflık hikâyen`, sub: `${w.firstShop} · ${w.place}` });
  out.push({ bg: 'b', kicker: 'Kepengi tam', big: `${n(w.days)} gün`, sub: 'açıp kapattın', lines: [`Kapından ${n(w.customers)} müşteri girdi.`, `Toplam ciron ${fmtTL(w.revenue)}.`] });
  if (w.bestMonth || w.hardest)
    out.push({
      bg: 'c',
      kicker: 'İyi günler, zor günler',
      big: w.bestMonth ? fmtTL(w.bestMonth.profit) : '—',
      sub: w.bestMonth ? `en iyi ayın: ${w.bestMonth.label}` : undefined,
      lines: [w.hardest ? (w.hardest.cash < 0 ? `En zor anın ${w.hardest.date}: kasa ${fmtTL(-w.hardest.cash)} eksiye düşmüştü.` : `En zor anın ${w.hardest.date}: kasada ${fmtTL(w.hardest.cash)} kalmıştı.`) : '', w.worstMonth ? `En kötü ayın ${w.worstMonth.label}, ${fmtTL(-w.worstMonth.profit)} zarar.` : ''].filter(Boolean),
    });
  out.push({
    bg: 'd',
    kicker: 'Ekibin',
    big: w.hires ? `${n(w.hires)} kişi` : 'Tek başına',
    sub: w.hires ? 'ile yol yürüdün' : 'her şeyi kendin yaptın',
    lines: [w.firstHire ? `İlk elemanın ${w.firstHire} oldu.` : '', w.peakShops > 1 ? `${w.peakShops} dükkana ulaştın${w.cities > 1 ? `, ${w.cities} şehirde` : ''}.` : ''].filter(Boolean),
  });
  out.push({
    bg: 'e',
    kicker: 'Mahallen',
    big: w.bestFriend ? w.bestFriend.name : `${n(w.events)} olay`,
    sub: w.bestFriend ? `${w.bestFriend.title.toLocaleLowerCase('tr-TR')}, en yakın dostun` : 'yaşadın, hepsine bir karar verdin',
    lines: [w.rivalsBeaten ? `${w.rivalsBeaten} rakip kepenk indirdi ya da sana devretti.` : '', w.thieves ? `${w.thieves} hırsız yakaladın.` : '', w.vacations ? `${w.vacations} kez tatile çıktın.` : 'Hiç tatile çıkmadın.'].filter(Boolean),
  });
  if (w.badges.length) out.push({ bg: 'f', kicker: 'Rozetlerin', big: `${w.badges.length} rozet`, lines: [...w.badges.slice(-4).map((b) => b.name), ...(w.badges.length > 4 ? [`ve ${w.badges.length - 4} rozet daha`] : [])] });
  out.push({ bg: 'g', kicker: 'Esnaf tipin', big: w.persona.title, sub: w.persona.text });
  out.push({ bg: 'h', kicker: w.endingGood ? 'Hikâyenin sonu' : 'Kepenk indi', big: w.endingTitle, sub: `Skor ${n(w.score)} · net servet ${fmtTL(w.realNetWorth)}` });
  return out;
}

/** 1080x1920 paylaşım görseli */
async function renderShare(w: Wrapped, g: GameState): Promise<Blob> {
  const cv = document.createElement('canvas');
  cv.width = 1080;
  cv.height = 1920;
  const c = cv.getContext('2d')!;
  const grad = c.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, '#2b1d0e');
  grad.addColorStop(0.55, '#1a1410');
  grad.addColorStop(1, '#0f1218');
  c.fillStyle = grad;
  c.fillRect(0, 0, 1080, 1920);
  // başlık
  c.fillStyle = '#f0a93b';
  c.font = '900 92px system-ui, -apple-system, Segoe UI, sans-serif';
  c.textAlign = 'center';
  c.fillText('KEPENK', 540, 170);
  c.fillStyle = '#c9b79a';
  c.font = '600 38px system-ui, -apple-system, sans-serif';
  c.fillText(`${yrs(w)} · esnaflık hikâyem`, 540, 230);
  // dükkan sahnesi
  const scene = document.createElement('canvas');
  scene.width = SW;
  scene.height = SH;
  const sc = scene.getContext('2d')!;
  const shop = [...g.shops].sort((a, b) => b.tier - a.tier)[0];
  if (shop) drawStaticPreview(sc, sceneModel(g, shop));
  else {
    const first = g.flags.first as { name: string; nbId?: string; line: string } | undefined;
    const p = createPreviewGame({ lineId: first?.line ?? 'bakkal', nbId: first?.nbId ?? 'istanbul-bagcilar', name: first?.name ?? 'Kepenk', decor: 'klasik', sign: 'boya' });
    if (p) drawStaticPreview(sc, { ...sceneModel(p.g, p.shop), closed: true, closedReason: 'KAPANDI' });
  }
  c.imageSmoothingEnabled = false;
  const sx = 90,
    sy = 275,
    sw = 900,
    sh = Math.round((900 * SH) / SW);
  c.fillStyle = '#000';
  c.fillRect(sx - 8, sy - 8, sw + 16, sh + 16);
  c.drawImage(scene, sx, sy, sw, sh);
  // isim
  let y = sy + sh + 95;
  c.fillStyle = '#ffffff';
  c.font = '800 64px system-ui, -apple-system, sans-serif';
  c.fillText(w.company, 540, y, 980);
  y += 55;
  c.fillStyle = '#9fb0c4';
  c.font = '500 36px system-ui, -apple-system, sans-serif';
  c.fillText(`${w.lineName} · ${w.place}`, 540, y, 980);
  // kutucuklar
  const boxes: [string, string][] = [
    [`${n(w.days)}`, 'gün esnaflık'],
    [`${n(w.customers)}`, 'müşteri'],
    [w.bestMonth ? fmtTL(w.bestMonth.profit) : '—', w.bestMonth ? `en iyi ay (${w.bestMonth.label})` : 'en iyi ay'],
    [`${w.peakShops}`, w.peakShops > 1 ? 'dükkan' : 'dükkan'],
    [`${w.badges.length}`, 'rozet'],
    [`${n(w.score)}`, 'skor'],
  ];
  y += 50;
  const bw = 470,
    bh = 150;
  boxes.forEach(([v, l], i) => {
    const x = i % 2 === 0 ? 60 : 550;
    const yy = y + Math.floor(i / 2) * (bh + 24);
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.beginPath();
    c.roundRect(x, yy, bw, bh, 26);
    c.fill();
    c.fillStyle = '#f0a93b';
    c.font = '800 58px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.fillText(v, x + bw / 2, yy + 72, bw - 30);
    c.fillStyle = '#c9d3de';
    c.font = '500 30px system-ui, -apple-system, sans-serif';
    c.fillText(l, x + bw / 2, yy + 118, bw - 30);
  });
  y += 3 * (bh + 24) + 14;
  // esnaf tipi
  c.fillStyle = 'rgba(240,169,59,0.14)';
  c.beginPath();
  c.roundRect(60, y, 960, 170, 30);
  c.fill();
  c.fillStyle = '#c9b79a';
  c.font = '600 32px system-ui, -apple-system, sans-serif';
  c.fillText('Esnaf tipim', 540, y + 56);
  c.fillStyle = '#ffffff';
  c.font = '800 60px system-ui, -apple-system, sans-serif';
  c.fillText(w.persona.title, 540, y + 128, 920);
  y += 235;
  c.fillStyle = w.endingGood ? '#8ccbef' : '#f2a877';
  c.font = '700 40px system-ui, -apple-system, sans-serif';
  c.fillText(w.endingTitle, 540, y, 980);
  c.fillStyle = '#6f7d8e';
  c.font = '500 30px system-ui, -apple-system, sans-serif';
  c.fillText('Kepenk: Siftahtan Zirveye · kepenk.life', 540, 1870);
  return new Promise((res) => cv.toBlob((b) => res(b!), 'image/png'));
}

export default function WrappedView({ w, g, onClose }: { w: Wrapped; g: GameState; onClose: () => void }) {
  const list = useMemo(() => slides(w), [w]);
  const [i, setI] = useState(0);
  const [img, setImg] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const timer = useRef<number>(0);
  const last = i === list.length - 1;
  useEffect(() => {
    if (last) return;
    timer.current = window.setTimeout(() => setI((x) => Math.min(list.length - 1, x + 1)), 5200);
    return () => clearTimeout(timer.current);
  }, [i, last, list.length]);
  const share = async () => {
    setMsg('Görsel hazırlanıyor…');
    const blob = await renderShare(w, g);
    const file = new File([blob], 'kepenk-hikayem.png', { type: 'image/png' });
    const text = `Kepenk'te ${n(w.days)} gün esnaflık yaptım: ${w.persona.title}. Skorum ${n(w.score)}.`;
    try {
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'Kepenk hikâyem', text });
        setMsg('');
        return;
      }
    } catch {
      /* paylaşım iptal edildi ya da izin yok */
    }
    setImg(URL.createObjectURL(blob));
    setMsg('');
  };
  const s = list[i];
  return createPortal(
    <div className={`wrap wrap-${s.bg}`}>
      <div className="wrap-bars">
        {list.map((_, k) => (
          <i key={k} className={k < i ? 'done' : k === i ? 'on' : ''}>
            {k === i && !last && <b key={i} />}
          </i>
        ))}
      </div>
      <button className="wrap-x" onClick={onClose} aria-label="Kapat">
        ✕
      </button>
      <div className="wrap-tap prev" onClick={() => setI((x) => Math.max(0, x - 1))} />
      <div className="wrap-tap next" onClick={() => setI((x) => Math.min(list.length - 1, x + 1))} />
      <div className="wrap-body" key={i}>
        <div className="wrap-kicker">{s.kicker}</div>
        <div className="wrap-big">{s.big}</div>
        {s.sub && <div className="wrap-sub">{s.sub}</div>}
        {s.lines && (
          <div className="wrap-lines">
            {s.lines.map((l) => (
              <div key={l}>{l}</div>
            ))}
          </div>
        )}
        {last && (
          <div className="wrap-actions">
            <button className="btn primary" onClick={share}>
              Hikâyemi paylaş
            </button>
            <button className="btn" onClick={() => setI(0)}>
              Baştan izle
            </button>
            {msg && <div className="small">{msg}</div>}
          </div>
        )}
      </div>
      {img && (
        <div className="wrap-img" onClick={() => setImg(null)}>
          <div className="wrap-img-h">Görsele basılı tutup kaydedebilir ya da paylaşabilirsin</div>
          <img src={img} alt="Kepenk hikâyem" onClick={(e) => e.stopPropagation()} />
          <a className="btn" href={img} download="kepenk-hikayem.png" onClick={(e) => e.stopPropagation()}>
            İndir
          </a>
        </div>
      )}
    </div>,
    document.body,
  );
}
