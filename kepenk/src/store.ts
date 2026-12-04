import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { GameState, NewGameSetup } from './game/types';
import { newGame as createGame, SAVE_VERSION } from './game/engine/init';
import { checkScenario, getScenario, scenarioStartCash } from './game/engine/scenarios';
import { advanceDay } from './game/engine/tick';
import { resolveEvent, dismissEvent, triggerEvent } from './game/engine/events';
import { fmtDate, fmtTL, setCalendar } from './game/engine/util';
import { checkUnlocks, type Notice } from './game/engine/unlocks';
import { checkAchievements } from './game/engine/achievements';
import { heirGame, type HeirOpts, type Legacy } from './game/engine/legacy';

export type Screen = 'menu' | 'new' | 'game';
export type Tab = 'genel' | 'dukkanlar' | 'harita' | 'finans' | 'sirket' | 'piyasa' | 'ayarlar';

export interface ResultCard {
  id: number;
  icon: string;
  title: string;
  text: string;
  tone: 'good' | 'bad' | 'neutral';
  deltas: { label: string; text: string; good: boolean }[];
}

function snapshot(g: GameState, shopId?: string) {
  const sh = shopId ? g.shops.find((x) => x.id === shopId) : g.shops.find((x) => x.id === g.owner.shopId) ?? g.shops[0];
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  return {
    cash: g.cash,
    stress: g.owner.stress,
    credit: g.company.creditScore,
    rep: sh?.reputation ?? 0,
    aw: sh?.awareness ?? 0,
    morale: avg(sh?.staff.map((x) => x.morale) ?? []),
    staff: sh?.staff.length ?? 0,
    neigh: avg(sh?.neighbors.map((x) => x.relation) ?? []),
    supplier: sh ? g.suppliers[sh.supplierId]?.relation ?? 0 : 0,
    rating: sh?.rating ?? 0,
    shops: g.shops.length,
  };
}

function diffSnap(a: ReturnType<typeof snapshot>, b: ReturnType<typeof snapshot>) {
  const out: { label: string; text: string; good: boolean }[] = [];
  const num = (label: string, d: number, invert = false, min = 0.5) => {
    if (Math.abs(d) < min) return;
    out.push({ label, text: `${d > 0 ? '+' : '−'}${Math.round(Math.abs(d))}`, good: invert ? d < 0 : d > 0 });
  };
  const dc = b.cash - a.cash;
  if (Math.abs(dc) >= 1) out.push({ label: 'Kasa', text: `${dc > 0 ? '+' : '−'}${fmtTL(Math.abs(dc))}`, good: dc > 0 });
  num('İtibar', b.rep - a.rep);
  num('Bilinirlik', b.aw - a.aw);
  num('Stres', b.stress - a.stress, true);
  if (a.staff === b.staff) num('Çalışan morali', b.morale - a.morale);
  else out.push({ label: 'Çalışan', text: `${b.staff - a.staff > 0 ? '+' : '−'}${Math.abs(b.staff - a.staff)} kişi`, good: b.staff > a.staff });
  num('Komşuluk', b.neigh - a.neigh);
  num('Tedarikçi ilişkisi', b.supplier - a.supplier);
  num('Kredi notu', b.credit - a.credit);
  if (Math.abs(b.rating - a.rating) >= 0.05) out.push({ label: 'Puan', text: `${b.rating - a.rating > 0 ? '+' : '−'}${Math.abs(b.rating - a.rating).toFixed(1)}`, good: b.rating > a.rating });
  if (b.shops !== a.shops) out.push({ label: 'Dükkan', text: `${b.shops - a.shops > 0 ? '+' : '−'}${Math.abs(b.shops - a.shops)}`, good: b.shops > a.shops });
  return out;
}

export interface Toast {
  id: number;
  msg: string;
  ok: boolean;
}

interface Store {
  game: GameState | null;
  screen: Screen;
  tab: Tab;
  shopId: string | null;
  shopTab: string;
  speed: 0 | 1 | 2 | 3;
  toasts: Toast[];
  results: ResultCard[];
  freshNews: string | null;
  notice: Notice | null;
  noticeSpeed: 0 | 1 | 2 | 3;
  closeNotice: () => void;
  patronOpen: boolean;
  setPatron: (v: boolean) => void;
  dropResult: (id: number) => void;
  ask: { msg: string; onYes: () => void } | null;
  confirm: (msg: string, onYes: () => void) => void;
  closeAsk: () => void;
  startGame: (setup: NewGameSetup, scenarioId?: string) => void;
  startScenario: (id: string, ownerName: string, gender: 'kadin' | 'erkek') => void;
  /** oyun sonunda kepengi çocuğa devret: aynı aileyle yeni oyun */
  startHeir: (o: HeirOpts) => void;
  tick: () => void;
  act: (fn: (s: GameState) => { ok: boolean; msg: string } | void, silent?: boolean) => boolean;
  setSpeed: (v: 0 | 1 | 2 | 3) => void;
  go: (tab: Tab) => void;
  openShop: (id: string | null, tab?: string, focus?: boolean) => void;
  navFocus: number;
  setShopTab: (t: string) => void;
  setScreen: (s: Screen) => void;
  resolve: (uid: string, choice: number) => void;
  dismiss: (uid: string) => void;
  /** Danışmanın karar penceresini şimdi aç. Sorun çözülmüşse false döner. */
  advise: (defId: string, shopId?: string) => boolean;
  toast: (msg: string, ok?: boolean) => void;
  dropToast: (id: number) => void;
  save: (slot: string) => boolean;
  saveSilent: () => void;
  load: (slot: string) => boolean;
  loadState: (g: GameState) => void;
  quit: () => void;
}

const KEY = 'kepenk-save-';
let toastId = 1;

export function listSaves(): { slot: string; label: string; day: number; owner: string; company: string; savedAt: number }[] {
  const res: { slot: string; label: string; day: number; owner: string; company: string; savedAt: number }[] = [];
  try {
    for (const slot of ['auto', '1', '2', '3']) {
      const raw = localStorage.getItem(KEY + slot);
      if (!raw) continue;
      const meta = JSON.parse(raw).meta;
      res.push({ slot, ...meta });
    }
  } catch {
    /* depolama yok */
  }
  return res;
}

function writeSave(slot: string, g: GameState) {
  try {
    localStorage.setItem(KEY + slot, JSON.stringify({ meta: { label: fmtDate(g.day), day: g.day, owner: g.owner.name, company: g.company.name, savedAt: Date.now() }, game: g }));
    return true;
  } catch {
    return false;
  }
}

export function readSave(slot: string): GameState | null {
  try {
    const raw = localStorage.getItem(KEY + slot);
    if (!raw) return null;
    const g = JSON.parse(raw).game as GameState;
    return g.version === SAVE_VERSION ? g : g;
  } catch {
    return null;
  }
}

export function deleteSave(slot: string) {
  try {
    localStorage.removeItem(KEY + slot);
  } catch {
    /* yok */
  }
}

/** Bir işlemden sonra sayfa kendi kendine yukarı kaymasın (iPhone Safari kaydırma konumunu korumuyor) */
let lastIntendedScroll = 0;
/** Bilerek yapılan kaydırmalar (sekme değiştirme, Göster) korumayı devre dışı bırakır */
export const markIntendedScroll = () => (lastIntendedScroll = performance.now());

function keepScroll(run: () => void) {
  if (typeof document === 'undefined') return run();
  const el = document.querySelector('.content') as HTMLElement | null;
  const y = el?.scrollTop ?? 0;
  const wy = window.scrollY;
  const t0 = performance.now();
  const sig = () => {
    const st = useGame.getState();
    return `${st.tab}|${st.shopId}|${st.shopTab}`;
  };
  const s0 = sig();
  run();
  const fix = () => {
    if (lastIntendedScroll >= t0 || sig() !== s0) return;
    if (el && el.isConnected && Math.abs(el.scrollTop - y) > 80) el.scrollTop = y;
    if (Math.abs(window.scrollY - wy) > 80) window.scrollTo(0, wy);
  };
  requestAnimationFrame(() => {
    fix();
    requestAnimationFrame(fix);
  });
}

export const useGame = create<Store>()(
  immer((set, get) => ({
    game: null,
    screen: 'menu',
    tab: 'genel',
    shopId: null,
    shopTab: 'ozet',
    speed: 0,
    toasts: [],
    results: [],
    freshNews: null,
    notice: null,
    patronOpen: false,
    setPatron: (v) => set((st) => void (st.patronOpen = v)),
    noticeSpeed: 1,
    closeNotice: () =>
      set((st) => {
        const soft = st.notice?.soft;
        st.notice = null;
        if (!soft) st.speed = st.noticeSpeed || 1;
      }),
    dropResult: (id) => set((st) => void (st.results = st.results.filter((r) => r.id !== id))),
    ask: null,
    confirm: (msg, onYes) => set((st) => void (st.ask = { msg, onYes })),
    closeAsk: () => set((st) => void (st.ask = null)),
    startScenario: (id, ownerName, gender) => {
      const sc = getScenario(id);
      if (!sc) return;
      const surname = ownerName.trim().split(/\s+/).slice(-1)[0] || 'Esnaf';
      get().startGame({ ownerName, gender, backstoryId: sc.backstoryId, difficulty: sc.difficulty, startCash: scenarioStartCash(sc), startDebt: 0, cityId: sc.nbId.split('-')[0], nbId: sc.nbId, lineId: sc.lineId, shopName: sc.shopName, decorStyle: 'klasik', companyName: `${surname} Ticaret`, sign: 'boya' } as NewGameSetup, id);
    },
    startGame: (setup, scenarioId?: string) => {
      setCalendar(null);
      const g = createGame(setup);
      const sc = getScenario(scenarioId);
      if (sc) {
        sc.apply(g);
        g.flags.scenarioId = sc.id;
        g.flags.scenarioName = sc.name;
        g.flags.scenarioState = 'active';
      }
      set((st) => {
        st.game = g;
        st.screen = 'game';
        st.tab = 'genel';
        st.shopId = null;
        // karşılama: kısa bir pencere, kapatınca zaman akmaya başlar
        const sh = g.shops[0];
        st.notice = sc
          ? { title: sc.name, text: `${sc.desc} Hedefin: ${sc.goal} İlerlemeni ana sayfada göreceksin.`, cta: 'Başlayalım' }
          : {
          title: 'Kepenkler açıldı!',
          text: `${sh?.name ?? 'Dükkanın'} artık açık. Alttaki oynat düğmesiyle zaman akar, müşteriler gelir. Ara ara karşına kararlar çıkacak, sonuçlarını Son olaylar listesinde göreceksin. Dükkanın yeni bölümleri sen alıştıkça açılacak.`,
          cta: 'Başlayalım',
        };
        st.noticeSpeed = 1;
        st.speed = 0;
      });
      writeSave('auto', get().game!);
    },
    startHeir: (o) => {
      const prev = get().game;
      if (!prev) return;
      const g = heirGame(prev, o);
      const leg = g.flags.legacy as Legacy;
      const sh = g.shops[0];
      const pFirst = leg.parent.split(' ')[0];
      const rel = leg.parentGender === 'kadin' ? 'Annen' : 'Baban';
      set((st) => {
        st.game = g;
        st.screen = 'game';
        st.tab = 'genel';
        st.shopId = null;
        st.notice = {
          title: `${leg.gen}. kuşak: ${g.owner.name}`,
          text: `${rel} ${pFirst} ${leg.years} yıl sonra kepengi sana devretti. ${sh.name} itibarı ve müdavimleriyle senin${sh.staff.length ? `, ${sh.staff.length} kişilik ekip de yerinde` : ''}. Kasada ${fmtTL(g.cash)} var. Bütün bölümler baştan açık; aile adını nereye taşıyacağın sana kalmış.`,
          cta: 'Başlayalım',
        };
        st.noticeSpeed = 1;
        st.speed = 0;
      });
      writeSave('auto', get().game!);
    },
    tick: () => {
      let autosave = false;
      let badges: string[] = [];
      set((st) => {
        if (!st.game || st.game.ending) return;
        setCalendar(st.game);
        const dayBefore = st.game.day;
        advanceDay(st.game);
        if (st.game.day !== dayBefore && !st.game.ending) badges = checkAchievements(st.game).map((b) => b.name);
        // bir olay varken ya da yeni çözülmüşken bildirim gösterme: önce sonucu görsün
        const lastEv = Math.max((st.game.flags.lastEventDay as number) ?? -99, (st.game.flags.lastSideDay as number) ?? -99);
        const calm = !st.game.pendingEvents.some((e) => !e.soft) && st.game.day - lastEv >= 2;
        // yeni bölüm kartı oyunu durdurmaz; bir hafta okunmazsa kendiliğinden kalkar
        if (st.notice?.soft && st.game.day - (st.notice.day ?? st.game.day) >= 7) st.notice = null;
        if (st.game.day !== dayBefore && calm && !st.notice) {
          const sn = checkScenario(st.game);
          if (sn && !st.game.ending) {
            // senaryo sonucu: okurken oyun durur
            st.notice = { ...sn, cta: 'Tamam' };
            st.noticeSpeed = st.speed || 1;
            st.speed = 0;
          } else {
            const n = checkUnlocks(st.game);
            if (n && !st.game.ending) st.notice = { ...n, soft: true, day: st.game.day };
          }
        }
        if (st.game.day % 7 === 0) st.game.flags.autosave = true;
        if (st.game.flags.autosave) {
          st.game.flags.autosave = false;
          autosave = true;
        }
        if (st.game.ending) st.speed = 0;
      });
      if (autosave && get().game) writeSave('auto', get().game!);
      if (badges.length) get().toast(badges.length === 1 ? `Yeni rozet: ${badges[0]}` : `${badges.length} yeni rozet: ${badges.join(', ')}`);
    },
    act: (fn, silent) => {
      let res: { ok: boolean; msg: string } | void = undefined;
      keepScroll(() =>
        set((st) => {
          if (st.game) res = fn(st.game);
        }),
      );
      const r = res as { ok: boolean; msg: string } | undefined;
      if (r && !silent && r.msg) get().toast(r.msg, r.ok);
      return r ? r.ok : true;
    },
    setSpeed: (v) => set((st) => void (st.speed = v)),
    go: (tab) =>
      set((st) => {
        st.tab = tab;
        if (st.game && (tab === 'harita' || tab === 'sirket')) st.game.flags[`nav-${tab}`] = true;
        if (tab !== 'dukkanlar') st.shopId = null;
      }),
    navFocus: 0,
    openShop: (id, tab, focus) =>
      set((st) => {
        st.tab = 'dukkanlar';
        st.shopId = id;
        if (focus) st.navFocus += 1;
        if (tab) {
          st.shopTab = tab;
          if (st.game && tab !== 'ozet') st.game.flags[`tab-${tab}`] = true;
        }
      }),
    setShopTab: (t) => set((st) => void (st.shopTab = t)),
    setScreen: (s) => set((st) => void (st.screen = s)),
    resolve: (uid, choice) =>
      set((st) => {
        if (!st.game) return;
        const ev = st.game.pendingEvents.find((e) => e.uid === uid);
        if (!ev) return;
        const before = snapshot(st.game, ev.shopId);
        resolveEvent(st.game, uid, choice);
        const after = snapshot(st.game, ev.shopId);
        const done = st.game.pendingEvents.find((e) => e.uid === uid);
        if (done?.result && !st.game.ending) {
          // sonuç açılır kart yerine "Son olaylar" listesinin en üstüne düşer
          const id = `r${toastId++}`;
          const entry = { id, day: st.game.day, title: done.title, text: done.result, type: (done.resultTone === 'bad' ? 'bad' : done.resultTone === 'good' ? 'good' : 'info') as 'bad' | 'good' | 'info', shopId: done.shopId, deltas: diffSnap(before, after) };
          // motorun yazdığı satırı zenginleştir, aynı haberi iki kez yazma
          const ix = st.game.log.slice(0, 6).findIndex((l) => l.day === st.game!.day && l.text.endsWith(done.result!));
          if (ix >= 0) st.game.log[ix] = entry;
          else st.game.log.unshift(entry);
          if (st.game.log.length > 250) st.game.log.length = 250;
          st.freshNews = id;
          dismissEvent(st.game, uid);
        }
      }),
    advise: (defId, shopId) => {
      let ok = false;
      set((st) => {
        const g = st.game;
        if (!g || g.pendingEvents.some((e) => !e.soft)) return;
        const sh = shopId ? g.shops.find((x) => x.id === shopId) : undefined;
        ok = triggerEvent(g, defId, sh, {}, true, true);
      });
      return ok;
    },
    dismiss: (uid) =>
      set((st) => {
        if (st.game) dismissEvent(st.game, uid);
      }),
    toast: (msg, ok = true) => {
      const id = toastId++;
      set((st) => {
        st.toasts.push({ id, msg, ok });
        if (st.toasts.length > 4) st.toasts.shift();
      });
      setTimeout(() => get().dropToast(id), 3800);
    },
    dropToast: (id) => set((st) => void (st.toasts = st.toasts.filter((t) => t.id !== id))),
    saveSilent: () => {
      const g = get().game;
      if (g && !g.ending && get().screen === 'game') writeSave('auto', g);
    },
    save: (slot) => {
      const g = get().game;
      if (!g) return false;
      const ok = writeSave(slot, g);
      get().toast(ok ? `Kaydedildi (${slot === 'auto' ? 'otomatik' : 'Yuva ' + slot}).` : 'Kayıt başarısız: tarayıcı depolamasına erişilemiyor.', ok);
      return ok;
    },
    load: (slot) => {
      const g = readSave(slot);
      if (!g) {
        get().toast('Kayıt bulunamadı.', false);
        return false;
      }
      get().loadState(g);
      return true;
    },
    loadState: (g) =>
      set((st) => {
        setCalendar(g);
        st.game = g;
        st.screen = 'game';
        st.tab = 'genel';
        st.shopId = null;
        st.speed = 0;
      }),
    quit: () =>
      set((st) => {
        st.screen = 'menu';
        st.speed = 0;
      }),
  })),
);
