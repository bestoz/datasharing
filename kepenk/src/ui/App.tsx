import { useEffect, useRef, useState } from 'react';
import { useGame, type Tab } from '../store';
import { dateOf } from '../game/engine/util';
import { TAB_UNLOCKS, navOpen, tabIsNew } from '../game/engine/unlocks';
import TopBar from './TopBar';
import { Icon, type IconName } from './icons';
import { Modal } from './components';
import MainMenu from './screens/MainMenu';
import NewGame from './screens/NewGame';
import Dashboard from './screens/Dashboard';
import Shops from './screens/Shops';
import MapScreen from './screens/MapScreen';
import Finance from './screens/Finance';
import Company from './screens/Company';
import Market from './screens/Market';
import Settings from './screens/Settings';
import EventModal from './modals/EventModal';
import EndingScreen from './modals/EndingScreen';

const NAV: { id: Tab; icon: IconName; label: string; short: string }[] = [
  { id: 'genel', icon: 'dashboard', label: 'Genel Bakış', short: 'Genel' },
  { id: 'dukkanlar', icon: 'store', label: 'Dükkanlar', short: 'Dükkan' },
  { id: 'harita', icon: 'map', label: 'Harita', short: 'Harita' },
  { id: 'finans', icon: 'wallet', label: 'Finans', short: 'Finans' },
  { id: 'sirket', icon: 'building', label: 'Şirket', short: 'Şirket' },
  { id: 'piyasa', icon: 'news', label: 'Piyasa & Haber', short: 'Piyasa' },
  { id: 'ayarlar', icon: 'sliders', label: 'Kayıt & Ayarlar', short: 'Kayıt' },
];

// Bir oyun gününün gerçek süresi (ms): normal, hızlı, çok hızlı
const INTERVAL = [0, 2400, 1100, 450];

function useTicker() {
  const speed = useGame((s) => s.speed);
  const blocked = useGame((s) => !s.game || !!s.game.ending || s.game.pendingEvents.length > 0 || s.screen !== 'game');
  const tick = useGame((s) => s.tick);
  useEffect(() => {
    if (!speed || blocked) return;
    const id = setInterval(tick, INTERVAL[speed]);
    return () => clearInterval(id);
  }, [speed, blocked, tick]);
}

function useKeys() {
  const setSpeed = useGame((s) => s.setSpeed);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const st = useGame.getState();
      if (st.screen !== 'game') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSpeed(st.speed ? 0 : 1);
      } else if (e.key === '1' || e.key === '2' || e.key === '3') setSpeed(Number(e.key) as 1 | 2 | 3);
      else if (e.key === '0') setSpeed(0);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [setSpeed]);
}

function MobileSpeed() {
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const day = useGame((s) => s.game?.day ?? 0);
  const d = dateOf(day);
  const ay = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'][d.getUTCMonth()];
  return (
    <div className="mspeed">
      <span className="mspeed-d">
        {d.getUTCDate()} {ay} {d.getUTCFullYear()}
      </span>
      {([0, 1, 2, 3] as const).map((v) => (
        <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)} aria-label={['Durdur', 'Oynat', 'Hızlı', 'Çok hızlı'][v]}>
          <Icon name={(['pause', 'play', 'ff', 'fff'] as const)[v]} size={18} />
        </button>
      ))}
    </div>
  );
}

function NoticeModal() {
  const n = useGame((s) => s.notice);
  const close = useGame((s) => s.closeNotice);
  const openShop = useGame((s) => s.openShop);
  if (!n) return null;
  return (
    <Modal title={n.title}>
      <div className="notice-b">
        <span className="notice-i">
          <Icon name="star" size={22} />
        </span>
        <p>{n.text}</p>
      </div>
      <div className="sheet-actions">
        {n.cta ? (
          <button className="btn primary" onClick={close}>
            {n.cta}
          </button>
        ) : (
          <button className="btn" onClick={close}>
            Sonra
          </button>
        )}
        {n.tab && n.shopId && (
          <button
            className="btn primary"
            onClick={() => {
              close();
              openShop(n.shopId!, n.tab, true);
            }}
          >
            Göster →
          </button>
        )}
      </div>
    </Modal>
  );
}

function AskModal() {
  const ask = useGame((s) => s.ask);
  const close = useGame((s) => s.closeAsk);
  if (!ask) return null;
  return (
    <div className="modal-bg" style={{ zIndex: 80 }} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal">
        <div className="modal-b">
          <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 0 }}>{ask.msg}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={close}>
              Vazgeç
            </button>
            <button
              className="btn primary"
              onClick={() => {
                const f = ask.onYes;
                close();
                f();
              }}
            >
              Evet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const drop = useGame((s) => s.dropToast);
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.ok ? 'ok' : 'err'}`} onClick={() => drop(t.id)}>
          {t.ok ? '✔' : '✖'} {t.msg}
        </div>
      ))}
    </div>
  );
}

function GameView() {
  const g = useGame((s) => s.game);
  const tab = useGame((s) => s.tab);
  const go = useGame((s) => s.go);
  const pending = useGame((s) => s.game?.pendingEvents.length ?? 0);
  const ending = useGame((s) => s.game?.ending);
  const shops = useGame((s) => s.game?.shops.length ?? 0);
  const shopIdNow = useGame((st) => st.shopId);
  const pageKey = `${tab}-${shopIdNow ?? ''}`;
  const mainRef = useRef<HTMLElement>(null);
  const navFocus = useGame((st) => st.navFocus);
  const lastFocus = useRef(navFocus);
  // sekme değişince sayfa en üstten açılsın. "Göster" ile gelindiyse dükkan bölümlerine kay
  useEffect(() => {
    if (navFocus !== lastFocus.current) {
      lastFocus.current = navFocus;
      requestAnimationFrame(() => document.querySelector('.shop-nav')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      return;
    }
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [pageKey, navFocus]);
  const hasNew = useGame((st) => !!st.game && TAB_UNLOCKS.some((u) => tabIsNew(st.game!, u.id)));
  return (
    <div className="game">
      <TopBar />
      <div className="main">
        <nav className="side">
          {NAV.filter((n) => !g || navOpen(g, n.id)).map((n) => (
            <button key={n.id} className={`nav ${tab === n.id ? 'on' : ''}`} onClick={() => go(n.id)}>
              <span className="ni">
                <Icon name={n.icon} size={19} />
              </span>
              <span className="nl">{n.label}</span>
              <span className="ns">{n.short}</span>
              {n.id === 'dukkanlar' && <span className="nb">{shops}</span>}
              {n.id === 'dukkanlar' && hasNew && tab !== 'dukkanlar' && <span className="ndot" aria-label="Yeni bölüm açıldı" />}
            </button>
          ))}
          <div className="side-foot">
            <div>
              <kbd>Boşluk</kbd> durdur/başlat
            </div>
            <div>
              <kbd>1</kbd>
              <kbd>2</kbd>
              <kbd>3</kbd> hız
            </div>
          </div>
        </nav>
        <main className="content" ref={mainRef}>
          <div className="page" key={pageKey}>
            {tab === 'genel' && <Dashboard />}
            {tab === 'dukkanlar' && <Shops />}
            {tab === 'harita' && <MapScreen />}
            {tab === 'finans' && <Finance />}
            {tab === 'sirket' && <Company />}
            {tab === 'piyasa' && <Market />}
            {tab === 'ayarlar' && <Settings />}
          </div>
        </main>
      </div>
      <MobileSpeed />
      {pending > 0 && !ending && <EventModal />}
      {pending === 0 && !ending && <NoticeModal />}
      {ending && <EndingScreen />}
    </div>
  );
}

export default function App() {
  const screen = useGame((s) => s.screen);
  useTicker();
  useKeys();
  return (
    <>
      {screen === 'menu' && <MainMenu />}
      {screen === 'new' && <NewGame />}
      {screen === 'game' && <GameView />}
      <AskModal />
      <Toasts />
    </>
  );
}
