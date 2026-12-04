import { useEffect, useRef } from 'react';
import type { GameState, Shop } from '../../game/types';
import { drawScene, drawStaticPreview, newSceneState, SH, SW, type Fest, type SceneModel } from './shopScene';
import { dayCtx } from '../../game/engine/economy';
import { dateOf } from '../../game/engine/util';
import { capacity, ownerPresent } from '../../game/engine/demand';
import { shopHours } from '../../game/engine/hours';
import { ownerSpot } from '../../game/engine/ownerSpot';
import { useGame } from '../../store';
import { modalsOpen } from '../components';

// Sahnelerin ortak saati: oyun akarken döner, durunca durur
let clockHour = 7.6;
let clockStamp = 0;
const HOUR_MS = [0, 3200, 2000, 1400];
function advanceClock(now: number) {
  if (now <= clockStamp) return;
  const dt = clockStamp ? Math.min(200, now - clockStamp) : 0;
  clockStamp = now;
  const sp = useGame.getState().speed;
  if (sp > 0 && !modalsOpen() && !useGame.getState().game?.pendingEvents.some((e) => !e.soft)) clockHour = (clockHour + dt / HOUR_MS[sp]) % 24;
}

/** Takvime göre vitrin süsü: Ramazan ışıkları, bayram flamaları, yılbaşı ampulleri, millî bayramlarda Türk bayrağı */
export function festOf(day: number): Fest | undefined {
  const sp = dayCtx(day).special;
  const next = dayCtx(day + 1).special;
  // arife günü de süslenir
  if (sp.includes('bayram') || sp.includes('kurban') || next.includes('kurban')) return 'bayram';
  if (sp.includes('ramazan')) return 'ramazan';
  const d = dateOf(day);
  const mo = d.getUTCMonth();
  const dd = d.getUTCDate();
  if ((mo === 11 && dd >= 20) || (mo === 0 && dd === 1)) return 'yilbasi';
  if ((mo === 3 && dd >= 22 && dd <= 23) || (mo === 4 && dd >= 18 && dd <= 19) || (mo === 7 && dd >= 29 && dd <= 30) || (mo === 9 && dd >= 28 && dd <= 29)) return 'milli';
  return undefined;
}

export function sceneModel(g: GameState, shop: Shop): SceneModel {
  const last = shop.stats[shop.stats.length - 1];
  const cap = Math.max(1, capacity(g, shop));
  const sunday = dateOf(g.day).getUTCDay() === 0;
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
    graffiti: shop.graffiti,
    city: shop.cityId,
    ownerSpot: ownerSpot(g, shop),
    openH: shopHours(shop).open,
    closeH: shopHours(shop).close,
    // önizleme oyunlarında (yeni oyun sihirbazı) süs yok
    fest: g === useGame.getState().game ? festOf(g.day) : undefined,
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
    const loop = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      acc += dt;
      advanceClock(now);
      if (acc >= 66) {
        const m = live.current ? { ...model.current, tod: clockHour } : model.current;
        drawScene(ctx, m, st, now, acc);
        acc = 0;
      }
      raf = requestAnimationFrame(loop);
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
