import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { GameState, NewGameSetup } from './game/types';
import { newGame as createGame, SAVE_VERSION } from './game/engine/init';
import { advanceDay } from './game/engine/tick';
import { resolveEvent, dismissEvent } from './game/engine/events';
import { fmtDate } from './game/engine/util';

export type Screen = 'menu' | 'new' | 'game';
export type Tab = 'genel' | 'dukkanlar' | 'harita' | 'finans' | 'sirket' | 'piyasa' | 'ayarlar';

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
  ask: { msg: string; onYes: () => void } | null;
  confirm: (msg: string, onYes: () => void) => void;
  closeAsk: () => void;
  startGame: (setup: NewGameSetup) => void;
  tick: () => void;
  act: (fn: (s: GameState) => { ok: boolean; msg: string } | void, silent?: boolean) => boolean;
  setSpeed: (v: 0 | 1 | 2 | 3) => void;
  go: (tab: Tab) => void;
  openShop: (id: string | null, tab?: string) => void;
  setShopTab: (t: string) => void;
  setScreen: (s: Screen) => void;
  resolve: (uid: string, choice: number) => void;
  dismiss: (uid: string) => void;
  toast: (msg: string, ok?: boolean) => void;
  dropToast: (id: number) => void;
  save: (slot: string) => boolean;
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

export const useGame = create<Store>()(
  immer((set, get) => ({
    game: null,
    screen: 'menu',
    tab: 'genel',
    shopId: null,
    shopTab: 'ozet',
    speed: 0,
    toasts: [],
    ask: null,
    confirm: (msg, onYes) => set((st) => void (st.ask = { msg, onYes })),
    closeAsk: () => set((st) => void (st.ask = null)),
    startGame: (setup) => {
      const g = createGame(setup);
      set((st) => {
        st.game = g;
        st.screen = 'game';
        st.tab = 'genel';
        st.shopId = null;
        st.speed = 1;
      });
      writeSave('auto', get().game!);
    },
    tick: () => {
      let autosave = false;
      set((st) => {
        if (!st.game || st.game.ending) return;
        advanceDay(st.game);
        if (st.game.flags.autosave) {
          st.game.flags.autosave = false;
          autosave = true;
        }
        if (st.game.ending) st.speed = 0;
      });
      if (autosave && get().game) writeSave('auto', get().game!);
    },
    act: (fn, silent) => {
      let res: { ok: boolean; msg: string } | void = undefined;
      set((st) => {
        if (st.game) res = fn(st.game);
      });
      const r = res as { ok: boolean; msg: string } | undefined;
      if (r && !silent && r.msg) get().toast(r.msg, r.ok);
      return r ? r.ok : true;
    },
    setSpeed: (v) => set((st) => void (st.speed = v)),
    go: (tab) =>
      set((st) => {
        st.tab = tab;
        if (tab !== 'dukkanlar') st.shopId = null;
      }),
    openShop: (id, tab) =>
      set((st) => {
        st.tab = 'dukkanlar';
        st.shopId = id;
        if (tab) st.shopTab = tab;
      }),
    setShopTab: (t) => set((st) => void (st.shopTab = t)),
    setScreen: (s) => set((st) => void (st.screen = s)),
    resolve: (uid, choice) =>
      set((st) => {
        if (st.game) resolveEvent(st.game, uid, choice);
      }),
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
