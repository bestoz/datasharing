// 3x5 pixel font (Türkçe karakter destekli)
const RAW: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '&': ['.#.', '#.#', '.#.', '#.#', '.##'],
  '.': ['...', '...', '...', '...', '.#.'],
  ',': ['...', '...', '...', '.#.', '#..'],
  '-': ['...', '...', '###', '...', '...'],
  "'": ['.#.', '.#.', '...', '...', '...'],
  '’': ['.#.', '.#.', '...', '...', '...'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
  ':': ['...', '.#.', '...', '.#.', '...'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  ' ': ['...', '...', '...', '...', '...'],
};
const G: Record<string, string> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, v.join('')]));

const ACCENT: Record<string, { base: string; marks: [number, number][] }> = {
  Ç: { base: 'C', marks: [[1, 5]] },
  Ş: { base: 'S', marks: [[1, 5]] },
  Ğ: { base: 'G', marks: [[0, -1], [2, -1]] },
  Ö: { base: 'O', marks: [[0, -1], [2, -1]] },
  Ü: { base: 'U', marks: [[0, -1], [2, -1]] },
  İ: { base: 'I', marks: [[1, -1]] },
  Â: { base: 'A', marks: [[1, -1]] },
  Î: { base: 'I', marks: [[1, -1]] },
  Û: { base: 'U', marks: [[1, -1]] },
};

export function textWidth(text: string, scale = 1) {
  return Math.max(0, [...text].length * 4 * scale - scale);
}

export function drawText(ctx: CanvasRenderingContext2D, raw: string, x: number, y: number, color: string, scale = 1) {
  const text = raw.toLocaleUpperCase('tr-TR');
  ctx.fillStyle = color;
  let cx = Math.round(x);
  const yy = Math.round(y);
  for (const ch of text) {
    const acc = ACCENT[ch];
    const g = G[acc ? acc.base : ch] ?? G['?'];
    for (let i = 0; i < 15; i++) if (g[i] === '#') ctx.fillRect(cx + (i % 3) * scale, yy + Math.floor(i / 3) * scale, scale, scale);
    if (acc) for (const [mx, my] of acc.marks) ctx.fillRect(cx + mx * scale, yy + my * scale, scale, scale);
    cx += 4 * scale;
  }
}

/** Metni verilen genişliğe sığdır */
export function fitText(text: string, maxW: number) {
  let t = text.toLocaleUpperCase('tr-TR');
  while (textWidth(t) > maxW && t.length > 1) t = t.slice(0, -1);
  return t;
}

export const SIGN_FONTS: { id: string; name: string }[] = [
  { id: 'normal', name: 'Klasik' },
  { id: 'kalin', name: 'Kalın' },
  { id: 'genis', name: 'Geniş' },
  { id: 'egik', name: 'Eğik' },
  { id: 'golge', name: 'Gölgeli' },
];

/** Stilli yazı: kalın, geniş, eğik, gölgeli */
export function styledWidth(text: string, font: string) {
  const n = [...text].length;
  if (font === 'genis') return Math.max(0, n * 7 - 1);
  if (font === 'kalin' || font === 'golge') return Math.max(0, n * 4);
  return textWidth(text) + (font === 'egik' ? 1 : 0);
}

export function drawStyled(ctx: CanvasRenderingContext2D, raw: string, x: number, y: number, color: string, font: string, shadow = 'rgba(0,0,0,0.55)') {
  const text = raw.toLocaleUpperCase('tr-TR');
  const sx = font === 'genis' ? 2 : 1;
  const adv = font === 'genis' ? 7 : 4;
  const pass = (ox: number, oy: number, col: string) => {
    ctx.fillStyle = col;
    let cx = Math.round(x) + ox;
    const yy = Math.round(y) + oy;
    for (const ch of text) {
      const acc = ACCENT[ch];
      const g = G[acc ? acc.base : ch] ?? G['?'];
      for (let i = 0; i < 15; i++) {
        if (g[i] !== '#') continue;
        const row = Math.floor(i / 3);
        const shear = font === 'egik' && row <= 1 ? 1 : 0;
        ctx.fillRect(cx + (i % 3) * sx + shear, yy + row, sx, 1);
        if (font === 'kalin') ctx.fillRect(cx + (i % 3) * sx + 1, yy + row, 1, 1);
      }
      if (acc) for (const [mx, my] of acc.marks) ctx.fillRect(cx + mx * sx, yy + my, sx, 1);
      cx += adv;
    }
  };
  if (font === 'golge') pass(1, 1, shadow);
  pass(0, 0, color);
}

export function fitStyled(text: string, maxW: number, font: string) {
  let f = font;
  let t = text.toLocaleUpperCase('tr-TR');
  if (f === 'genis' && styledWidth(t, f) > maxW) f = 'kalin';
  while (styledWidth(t, f) > maxW && t.length > 1) t = t.slice(0, -1);
  return { t, f };
}
