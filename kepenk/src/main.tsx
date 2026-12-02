import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';
import './ui/styles.css';
import './ui/theme-light.css';
import { initTheme } from './ui/theme';
initTheme();
import { useGame } from './store';

// geliştirme sırasında testler için
if (import.meta.env.DEV) (window as unknown as { __store: typeof useGame }).__store = useGame;

// Mobilde tablolar kart olarak dizilir: her hücreye başlığını etiket olarak ver
let queued = false;
function labelTables() {
  queued = false;
  for (const t of document.querySelectorAll<HTMLTableElement>('table.t.stack')) {
    const heads = Array.from(t.querySelectorAll('thead th')).map((th) => (th.textContent ?? '').replace(/\s*\?\s*$/, '').trim());
    for (const tr of Array.from(t.tBodies[0]?.rows ?? [])) {
      let i = 0;
      for (const td of Array.from(tr.cells)) {
        const l = heads[i] ?? '';
        if (td.dataset.l !== l) td.dataset.l = l;
        i += td.colSpan || 1;
      }
    }
  }
}
new MutationObserver(() => {
  if (!queued) {
    queued = true;
    requestAnimationFrame(labelTables);
  }
}).observe(document.body, { childList: true, subtree: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
