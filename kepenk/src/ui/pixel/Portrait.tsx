// Esnaf portreleri (16x16 pixel art)
import type { ReactElement } from 'react';

const SPRITES: Record<'kadin' | 'erkek', string[]> = {
  kadin: [
    '......hhhh......',
    '....hhhhhhhh....',
    '...hhhhhhhhhh...',
    '..hhhssssssshh..',
    '..hhsssssssshh..',
    '..hhsesssseshh..',
    '..hhsssssssshh..',
    '..hhsssmmssshh..',
    '..hh.ssssss.hh..',
    '..hh..ssss..hh..',
    '...wwwaaaawww...',
    '..wwwaaaaaawww..',
    '..wwaaaaaaaaww..',
    '..wwaaayyaaaww..',
    '..ssaaaaaaaass..',
    '....aaaaaaaa....',
  ],
  erkek: [
    '................',
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '...hhhhhhhhhh...',
    '...hssssssssh...',
    '...ssessssess...',
    '...ssssssssss...',
    '...sshhhhhhss...',
    '....ssmmmmss....',
    '.....ssssss.....',
    '...wwwaaaawww...',
    '..wwwaaaaaawww..',
    '..wwaaaaaaaaww..',
    '..wwaaayyaaaww..',
    '..ssaaaaaaaass..',
    '....aaaaaaaa....',
  ],
};

const PAL = (g: 'kadin' | 'erkek'): Record<string, string> => ({
  h: g === 'kadin' ? '#4a2a17' : '#2e1d12',
  s: '#f1c9a5',
  e: '#2b2118',
  m: g === 'kadin' ? '#c0392b' : '#9a5b3c',
  w: '#f5f0e6',
  a: g === 'kadin' ? '#c0392b' : '#2c6e8f',
  y: '#f6d365',
});

export function Portrait({ gender, size = 112 }: { gender: 'kadin' | 'erkek'; size?: number }) {
  const sp = SPRITES[gender];
  const pal = PAL(gender);
  const rects: ReactElement[] = [];
  sp.forEach((row, y) =>
    [...row.padEnd(16, '.').slice(0, 16)].forEach((ch, x) => {
      const c = pal[ch];
      if (c) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c} />);
    }),
  );
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className="portrait">
      {rects}
    </svg>
  );
}
