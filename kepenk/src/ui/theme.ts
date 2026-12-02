// Açık/koyu tema: varsayılan sistem ayarı (ya da görüntüleyicinin seçtiği tema); Ayarlar'dan değiştirilebilir
export type ThemePref = 'system' | 'dark' | 'light';
const KEY = 'kepenk-theme';

export function themePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : 'system';
  } catch {
    return 'system';
  }
}

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

export function resolvedTheme(): 'dark' | 'light' {
  const p = themePref();
  if (p !== 'system') return p;
  const viewer = document.documentElement.dataset.theme;
  if (viewer === 'light' || viewer === 'dark') return viewer;
  return media?.matches ? 'light' : 'dark';
}

export function applyTheme() {
  const t = resolvedTheme();
  document.documentElement.classList.toggle('theme-light', t === 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'light' ? '#eef0f5' : '#111419');
}

export function setThemePref(p: ThemePref) {
  try {
    if (p === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, p);
  } catch {
    /* depolama yok */
  }
  applyTheme();
}

/** Açılışta uygula, sistem ya da görüntüleyici teması değişince takip et */
export function initTheme() {
  applyTheme();
  media?.addEventListener?.('change', applyTheme);
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
