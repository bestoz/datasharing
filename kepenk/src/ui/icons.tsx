// Çizgi ikon seti (24x24, stroke tabanlı)
const P: Record<string, string> = {
  dashboard: 'M4 13h6V4H4zM14 20h6v-9h-6zM14 4h6v4h-6zM4 20h6v-4H4z',
  store: 'M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  wallet: 'M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 14h2',
  building: 'M4 21V8l8-5 8 5v13M2 21h20M9 21v-5h6v5M8 11h2M14 11h2',
  news: 'M4 5h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zM17 9h3v10a2 2 0 0 1-2 2M8 9h5M8 13h5M8 17h3',
  sliders: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  pause: 'M9 5v14M15 5v14',
  play: 'M8 5l11 7-11 7z',
  ff: 'M4 6l7 6-7 6zM12 6l7 6-7 6z',
  fff: 'M2 6l6 6-6 6zM9 6l6 6-6 6zM16 6l6 6-6 6z',
  step: 'M6 6l8 6-8 6zM18 6v12',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5',
  basket: 'M3 9h18l-2 11H5zM8 9l4-6 4 6M9 13v4M15 13v4',
  truck: 'M2 6h12v10H2zM14 9h4l3 3v4h-7M6 19a2 2 0 1 0 0-.01zM17 19a2 2 0 1 0 0-.01z',
  users: 'M16 20v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM21 20v-1a3 3 0 0 0-3-3M3 20v-1a3 3 0 0 1 3-3',
  roller: 'M4 4h13v5H4zM17 6h3v6h-8v3M11 15h2v6h-2z',
  street: 'M3 21V10l5-4 5 4v11M13 21V6l4-3 4 3v15M2 21h20M6 14h4M16 9h2M16 13h2',
  megaphone: 'M3 10v4h4l9 5V5L7 10zM19 9v6M7 14l1 6h3l-1-5',
  van: 'M2 7h13v9H2zM15 10h3l4 3v3h-7M6 19a2 2 0 1 0 0-.01zM18 19a2 2 0 1 0 0-.01z',
  file: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 6l-6 6 6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  alert: 'M12 3l10 18H2zM12 10v5M12 18v.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  save: 'M5 3h11l4 4v14H5zM8 3v5h7M8 21v-7h8v7',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17v.01',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 18, className = '' }: { name: IconName; size?: number; className?: string }) {
  const filled = name === 'play' || name === 'ff' || name === 'fff' || name === 'step';
  return (
    <svg className={`ico ${className}`} width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={filled ? 0 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
      {name === 'step' && <rect x="16" y="6" width="2.4" height="12" />}
    </svg>
  );
}

/** Metnin başındaki emojiyi at (butonlarda sade görünüm) */
/** Metnin içindeki bütün emojileri sil (yıldızlar kalır) */
export function cleanText(s: string) {
  return s
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]+\s?/gu, (m) => (/[★☆]/.test(m) ? m : ''))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Ekranda emoji görünmesin: baştaki ve içteki emojiler silinir */
export function stripEmoji(s: string) {
  return cleanText(s.replace(/^[\u{1F1E6}-\u{1F1FF}\s]+/u, ''));
}
