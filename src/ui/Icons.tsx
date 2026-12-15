// Icon pixel 12×12 vẽ tay cho HUD (đồng bộ phong cách pixel thay vì emoji).
import type { ReactElement } from 'react';
const PAL: Record<string, string> = {
  k: '#1e1430', p: '#fff7e6', s: '#9a8fb5', g: '#4fd8a8', y: '#ffcf4a', b: '#6aa8ff',
  d: '#2c2650', r: '#ff6b6b', w: '#f1ecff', c: '#c97b4a', o: '#e8a317',
};

const ICONS = {
  map: [
    '....kkkk....',
    '...krrrrk...',
    '..krrwwrrk..',
    '..krwwwwrk..',
    '..krrwwrrk..',
    '...krrrrk...',
    '....krrk....',
    '.kkkkkrkkkk.',
    'kgggbbkbbggk',
    'kggbbggbbbgk',
    'kbbgggbbgggk',
    'kkkkkkkkkkkk',
  ],
  tasks: [
    '...kkkkkk...',
    '.kkkyyyykkk.',
    '.kckkkkkkck.',
    '.kcppppppck.',
    '.kcpgpsspck.',
    '.kcppppppck.',
    '.kcpgpsspck.',
    '.kcppppppck.',
    '.kcprpsspck.',
    '.kcppppppck.',
    '.kcccccccck.',
    '.kkkkkkkkkk.',
  ],
  laptop: [
    '............',
    '.kkkkkkkkkk.',
    '.kbbbbbbbbk.',
    '.kbyyybbbbk.',
    '.kbbbggggbk.',
    '.kbrrbbbbbk.',
    '.kbbbbbbbbk.',
    '.kkkkkkkkkk.',
    'kwwwwwwwwwwk',
    'kwswswswswsk',
    'kkkkkkkkkkkk',
    '............',
  ],
  book: [
    '............',
    'kkkkk..kkkkk',
    'kpppkkkkpppk',
    'kpsspkkpsspk',
    'kppppkkppppk',
    'kpsspkkpsspk',
    'kppppkkppppk',
    'kpsspkkpsspk',
    'kppppkkppppk',
    'kbbbbkkbbbbk',
    'kkkkkkkkkkkk',
    '............',
  ],
  gear: [
    '....kkkk....',
    '.kk.kwwk.kk.',
    '.kwkkwwkkwk.',
    '..kwwwwwwk..',
    'kkkwwkkwwkkk',
    'kwwwk..kwwwk',
    'kwwwk..kwwwk',
    'kkkwwkkwwkkk',
    '..kwwwwwwk..',
    '.kwkkwwkkwk.',
    '.kk.kwwk.kk.',
    '....kkkk....',
  ],
} as const;

export type IconName = keyof typeof ICONS;

export function PixelIcon({ name, size = 22 }: { name: IconName; size?: number }) {
  const rects: ReactElement[] = [];
  ICONS[name].forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== '.') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={PAL[ch]} />);
    }),
  );
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} shapeRendering="crispEdges" aria-hidden className="px-icon">
      {rects}
    </svg>
  );
}
