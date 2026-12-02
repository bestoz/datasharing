import { useEffect, useRef } from 'react';
import type { GameState, Shop } from '../../game/types';
import { drawScene, drawStaticPreview, newSceneState, SH, SW, visual, type SceneModel } from './shopScene';
import { capacity, ownerPresent } from '../../game/engine/demand';
import { shopHours } from '../../game/engine/hours';
import { ownerSpot } from '../../game/engine/ownerSpot';
import { useGame } from '../../store';
import { modalsOpen } from '../components';
import { ambienceDark, playCoin, playShutter } from '../sound';

// Sahnelerin ortak saati: oyun akarken döner, durunca durur
let clockHour = 7.6;
let clockStamp = 0;
const HOUR_MS = [0, 3200, 2000, 1200];
function advanceClock(now: number) {
  if (now <= clockStamp) return;
  const dt = clockStamp ? Math.min(200, now - clockStamp) : 0;
  clockStamp = now;
  const sp = useGame.getState().speed;
  if (sp > 0 && !modalsOpen() && !useGame.getState().game?.pendingEvents.length) clockHour = (clockHour + dt / HOUR_MS[sp]) % 24;
}

export function sceneModel(g: GameState, shop: Shop): SceneModel {
  const last = shop.stats[shop.stats.length - 1];
  const cap = Math.max(1, capacity(g, shop));
  const sunday = new Date(Date.UTC(2026, 0, 1) + g.day * 86400000).getUTCDay() === 0;
  const closed = shop.closedUntil > g.day || (sunday && !shop.sundayOpen);
  let hash = 0;
  for (const ch of shop.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    lineId: shop.lineId,
    tier: shop.tier,
    name: shop.name,
    style: shop.decor.style,
    sign: shop.sign,
    addons: shop.addons,
    depts: shop.depts,
    staff: shop.staff.filter((s) => s.sickUntil <= g.day && s.role !== 'guvenlik').length,
    ownerHere: ownerPresent(g, shop),
    ownerFemale: g.owner.gender === 'kadin',
    traffic: Math.min(1, (last?.customers ?? 0) / cap),
    weather: g.econ.weather[shop.cityId] ?? 'gunesli',
    closed,
    closedReason: closed ? (shop.closedUntil > g.day ? shop.closedReason || 'KAPALI' : 'PAZAR KAPALI') : '',
    windowsBroken: shop.windowsBroken,
    flooded: shop.flooded > 0,
    broken: shop.equipment.broken,
    decorCond: shop.decor.condition,
    cat: !!g.flags[`cat-${shop.id}`],
    leftTrade: shop.neighbors.find((n) => n.side === 'sol')?.trade ?? 'Emlakçı',
    rightTrade: shop.neighbors.find((n) => n.side === 'sag')?.trade ?? 'Berber',
    campaign: shop.campaigns.some((c) => c.discount > 0),
    online: shop.platforms.length > 0,
    signFont: shop.signFont,
    signFg: shop.signFg,
    signBg: shop.signBg,
    queue: last && last.customers > 0 ? Math.round(Math.min(6, (last.turned / Math.max(1, last.customers)) * 12 + (last.customers / cap > 0.9 ? 2 : 0))) : 0,
    vans: shop.b2b.vans,
    delivery: shop.orders.some((o) => o.arriveDay === g.day + 1),
    brandColor: shop.usesBrand && g.company.brand.registered ? g.company.brand.color : undefined,
    seed: hash,
    city: shop.cityId,
    ownerSpot: ownerSpot(g, shop),
    openH: shopHours(shop).open,
    closeH: shopHours(shop).close,
  };
}

/** Animasyonlu dükkan sahnesi */
export function ShopCanvas({ g, shop, animate = true }: { g: GameState; shop: Shop; animate?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const model = useRef<SceneModel>(sceneModel(g, shop));
  model.current = sceneModel(g, shop);
  // önizlemeler (yeni oyun, dükkan açma) hep gündüz: oyunun saatini sadece gerçek oyun kullanır
  const live = useRef(false);
  live.current = g === useGame.getState().game;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    if (!animate) {
      drawStaticPreview(ctx, model.current);
      return;
    }
    const st = newSceneState();
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let coins = 0;
    let shut = -1;
    const loop = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      acc += dt;
      advanceClock(now);
      if (acc >= 66) {
        const m = live.current ? { ...model.current, tod: clockHour } : model.current;
        drawScene(ctx, m, st, now, acc);
        acc = 0;
        if (live.current) sounds(m);
      }
      raf = requestAnimationFrame(loop);
    };
    // canlı sahnenin sesleri: kasaya para girince, kepenk inip kalkınca
    const sounds = (m: SceneModel) => {
      const running = useGame.getState().speed > 0 && !modalsOpen() && !document.hidden;
      if (running && st.coins.length > coins) playCoin();
      coins = st.coins.length;
      const V = visual(m);
      ambienceDark(V.dark);
      if (shut >= 0 && running && !m.closed) {
        if (shut === 0 && V.shut > 0) playShutter(false);
        else if (shut >= 1 && V.shut < 1) playShutter(true);
      }
      shut = V.shut;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animate, shop.id]);
  useEffect(() => {
    if (animate) return;
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawStaticPreview(ctx, model.current);
  });
  return <canvas ref={ref} width={SW} height={SH} className="pixel" />;
}
