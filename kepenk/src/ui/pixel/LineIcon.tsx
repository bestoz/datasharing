// İş kolları için 12x12 pixel art ikonlar
import type { ReactElement } from 'react';
const PAL: Record<string, string> = {
  k: '#2b2118', w: '#fbf7ef', r: '#e0483a', R: '#a8281e', o: '#f0a93b', y: '#f6d365', g: '#5cb85c', G: '#2f7d3a',
  b: '#b5793e', B: '#7a4a22', c: '#f1d9b0', d: '#9aa3ad', D: '#5f6873', u: '#4c9be8', U: '#2a6bb0', p: '#ec6fa6', m: '#c0392b', n: '#2c3e50', s: '#e8c39e',
};

const SPRITES: Record<string, string[]> = {
  bakkal: ['............', '.rwrwrwrwrw.', 'rwrwrwrwrwrw', 'kRRRRRRRRRRk', 'kcccccccccck', 'kcuuukcbbbck', 'kcuuukcbbbck', 'kcuuukcbybck', 'kcccckcbbbck', 'kkkkkkkkkkkk', '............', '............'],
  manav: ['............', '.....Gg.....', '....gGGg....', '...rrGGrr...', '..rrrrrrrr..', '.rrwrrrrrrr.', '.rwrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrRr.', '..rrrrrrRr..', '...RRRRRR...', '............'],
  cigkofte: ['............', '........gg..', '.......gmmg.', '......cmmmg.', '.....cmmmc..', '....cmmmc...', '...cmmmc....', '..ccmmc.....', '..cccc......', '..ccc.......', '............', '............'],
  kahve: ['............', '...kkkkkk...', '...kwoook...', '....kook....', '....kook....', '...kooook...', '...kooook...', '....kkkk....', '..kkkkkkkk..', '..kddddddk..', '...kkkkkk...', '............'],
  kuafor: ['..d......d..', '...d....d...', '....d..d....', '.....dd.....', '.....kk.....', '....k..k....', '...k....k...', '.kkk....kkk.', 'k..k....k..k', 'k..k....k..k', '.kk......kk.', '............'],
  firin: ['............', '............', '............', '...oooooo...', '..oyoyoyooo.', '.oyyoyyoyyo.', '.oooooooooo.', '.bbbbbbbbbb.', '..bbbbbbbb..', '............', '............', '............'],
  doner: ['.....kk.....', '....bBBb....', '....bBBb....', '...bbBBbb...', '...bBBBBb...', '...bbBBbb...', '..bBBBBBBb..', '..bbBBBBbb..', '..bBBBBBBb..', '.....dd.....', '....dddd....', '............'],
  kasap: ['............', '...mmmmm....', '..mmwmmmm...', '.mmmmmmmmm..', '.mmmwwmmmmm.', '.mmmmmmwmmm.', '..mmmmmmmmm.', '...mmmmmmm..', '....mmmmm...', '........ww..', '.........ww.', '............'],
  kuruyemis: ['............', '..bbb.......', '.bBBBb..bbb.', '.bBBBb.bBBBb', '..bbb..bBBBb', '.bBBBb..bbb.', '.bBBBb.bBBBb', '..bbb..bBBBb', '........bbb.', '.dddddddddd.', '..dddddddd..', '............'],
  telefon: ['...kkkkkk...', '...knnnnk...', '...kuuuuk...', '...kuUuuk...', '...kuuuuk...', '...kuuUuk...', '...kuuuuk...', '...kuuuuk...', '...knnnnk...', '...knwwnk...', '...kkkkkk...', '............'],
  cicekci: ['....pp......', '...pyyp.....', '....pp..pp..', '.....g.pyyp.', '.....g..pp..', '.....g..g...', '....gg.g....', '.....gg.....', '....dddd....', '....dddd....', '.....dd.....', '............'],
  lokanta: ['...w..w.....', '....w..w....', '...w..w.....', '............', '.kkkkkkkkkk.', 'dkddddddddkd', '.kddddddddk.', '.kdDDDDDDdk.', '.kddddddddk.', '..kkkkkkkk..', '............', '............'],
  waffle: ['............', '..yyyyyyyy..', '.yoyoyoyoyy.', '.yyBByyyyyy.', '.yoyBByoyoy.', '.yyyyBByyyy.', '.yoyoyBBoyy.', '.yyyyyyyyyy.', '..yyyyyyyy..', '............', '............', '............'],
  kirtasiye: ['..........kk', '.........kyk', '........kyyk', '.......kyyk.', '......kyyk..', '.....kyyk...', '....kyyk....', '...kyyk.....', '..kcck......', '.kcck.......', '.kkk........', 'k...........'],
  baklava: ['............', '....oo......', '...oyyo.....', '..oyGGyo....', '...oyyo..oo.', '....oo..oyyo', '.......oyGGy', '..oo....oyyo', '.oyyo....oo.', 'oyGGyo......', '.oyyo.......', '..oo........'],
  pide: ['............', '............', '............', 'oo........oo', '.oooooooooo.', '.omymmymmyo.', '.oomymmymoo.', '..oooooooo..', '...bbbbbb...', '............', '............', '............'],
  oto: ['..u.....u...', '.......u....', '...kkkkk....', '..kuuuuuk...', '.krrrrrrrk..', 'krrwrrrrwrk.', 'krrrrrrrrrk.', '.kk.....kk..', '.kk.....kk..', '............', '.dddddddddd.', '............'],
  butik: ['............', '...pp..pp...', '.pppp..pppp.', 'pppppppppppp', 'pp.pppppp.pp', '...pppppp...', '...ppwwpp...', '...pppppp...', '...pppppp...', '...pppppp...', '............', '............'],
  petshop: ['............', '..bb....bb..', '..bb....bb..', 'bb........bb', 'bb..bbbb..bb', '...bbbbbb...', '..bbbbbbbb..', '..bbbbbbbb..', '...bbbbbb...', '............', '............', '............'],
  nalbur: ['............', '.dddddd.....', '.dDDDDDdd...', '.dddddd.....', '...bb.......', '...bb.......', '...bb.......', '...bb.......', '...bb.......', '...BB.......', '............', '............'],
  ayakkabi: ['............', '............', '..bbb.......', '..bBBb......', '..bBBBb.....', '..bBBBBbb...', '..bBBBBBBbb.', '..bBBBBBBBBb', '..bbbbbbbbbb', '..kkkkkkkkkk', '............', '............'],
  emlak: ['.....RR.....', '....RrrR....', '...RrrrrR...', '..RrrrrrrR..', '.RrrrrrrrrR.', '..cccccccc..', '..cuuccbbc..', '..cuuccbbc..', '..ccccbbbc..', '..ccccbbbc..', '.dddddddddd.', '............'],
  kuru: ['.....kk.....', '......k.....', '.....k......', '....kdk.....', '...kd.dk....', '..kd...dk...', '.kd.....dk..', 'kddddddddk..', '.uuuuuuuu...', '.uuuwwuuu...', '.uuuuuuuu...', '.uuuuuuuu...'],
  balikci: ['............', '............', '.....uuu....', '...uuuuuu..u', '..uwkuuuuuuu', '..uuuuuUuu.u', '...uuuuuu..u', '.....uuu....', '............', '.dddddddddd.', '............', '............'],
};

export function LineIcon({ id, size = 24 }: { id: string; size?: number }) {
  const sp = SPRITES[id] ?? SPRITES.bakkal;
  const rects: ReactElement[] = [];
  sp.forEach((row, y) =>
    [...row.padEnd(12, '.').slice(0, 12)].forEach((ch, x) => {
      const col = PAL[ch];
      if (col) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={col} />);
    }),
  );
  return (
    <svg className="line-ico" width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      {rects}
    </svg>
  );
}
