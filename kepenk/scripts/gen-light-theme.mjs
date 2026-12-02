// Koyu temadan açık (pastel) temayı üretir: src/ui/styles.css -> src/ui/theme-light.css
// Renkli her kuralı html.theme-light altında, renkleri açık temaya çevrilmiş olarak yazar.
// styles.css değişince çalıştır: node scripts/gen-light-theme.mjs
import fs from 'node:fs';
import postcss from 'postcss';

const SRC = new URL('../src/ui/styles.css', import.meta.url);
const OUT = new URL('../src/ui/theme-light.css', import.meta.url);
const SKIP_SEL = /\.wrap|\.logo|\.who-awning|\.lg-sw|canvas|\.pixel|\.diff-tag/;
const COLOR_RE = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/g;

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) return [l, l, l].map((v) => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
}
/** Açıklığı ters çevir: koyu zemin -> pastel açık, açık metin -> koyu metin */
function flip(r, g, b) {
  const [h, s, l] = rgbToHsl(r, g, b);
  let nl, ns = s;
  if (l < 0.3) {
    nl = Math.min(0.985, 0.93 + (l - 0.08) * 0.9);
    ns = Math.min(s, 0.5);
  } else if (l < 0.5) nl = 0.86 - (l - 0.3) * 0.9;
  else if (l < 0.78) nl = 1.05 - l;
  else nl = Math.max(0.1, 1.06 - l);
  return hslToRgb(h, ns, Math.max(0, Math.min(1, nl)));
}
const hex = (n) => n.toString(16).padStart(2, '0');
function conv(c) {
  let r, g, b, a = null;
  if (c[0] === '#') {
    let x = c.slice(1);
    if (x.length === 3) x = [...x].map((ch) => ch + ch).join('');
    [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
  } else {
    const m = c.match(/[\d.]+/g).map(Number);
    [r, g, b] = m;
    if (m.length > 3) a = m[3];
  }
  // siyah gölgeler açık temada yumuşak lacivert gölge olur
  if (r < 25 && g < 25 && b < 25 && a !== null) return `rgba(40, 52, 75, ${+(a * 0.35).toFixed(3)})`;
  const [nr, ng, nb] = flip(r, g, b);
  return a !== null ? `rgba(${nr}, ${ng}, ${nb}, ${a})` : `#${hex(nr)}${hex(ng)}${hex(nb)}`;
}

const root = postcss.parse(fs.readFileSync(SRC, 'utf8'));
const out = postcss.root();
let rules = 0;
root.walkRules((rule) => {
  const p = rule.parent;
  if (p && p.type === 'atrule' && /keyframes/.test(p.name)) return;
  if (SKIP_SEL.test(rule.selector)) return;
  const decls = [];
  rule.each((d) => {
    if (d.type !== 'decl' || d.prop === '--awning') return;
    // renk içeren her bildirim, ayrıca sonradan gelen düz/var() geçersiz kılmalar da kopyalanır (sıra korunsun)
    const colorProp = /^(background|background-color|background-image|color|border|border-color|border-top|border-bottom|border-left|border-right|box-shadow|text-shadow|outline|fill|stroke)$/.test(d.prop);
    const hasColor = COLOR_RE.test(d.value);
    COLOR_RE.lastIndex = 0;
    if (!hasColor && !colorProp) return;
    decls.push(postcss.decl({ prop: d.prop, value: d.value.replace(COLOR_RE, conv), important: d.important }));
  });
  if (!decls.length) return;
  const sel = rule.selectors
    .map((x) => (x.trim().startsWith(':root') ? x.trim().replace(':root', 'html.theme-light') : x.trim() === 'body' || x.trim() === 'html' ? `html.theme-light ${x.trim() === 'html' ? '' : 'body'}`.trim() : `html.theme-light ${x.trim()}`))
    .join(', ');
  const nr = postcss.rule({ selector: sel });
  decls.forEach((d) => nr.append(d));
  if (p && p.type === 'atrule' && p.name === 'media') {
    let at = out.nodes.find((n) => n.type === 'atrule' && n.params === p.params && n === out.last);
    if (!at) {
      at = postcss.atRule({ name: 'media', params: p.params });
      out.append(at);
    }
    at.append(nr);
  } else out.append(nr);
  rules++;
});
const header = `/* Otomatik üretildi: node scripts/gen-light-theme.mjs. Elle düzenleme, styles.css'i değiştir. */\nhtml { color-scheme: dark; }\nhtml.theme-light { color-scheme: light; }\n`;
fs.writeFileSync(OUT, header + out.toString() + '\n');
console.log('açık tema kuralları:', rules);
