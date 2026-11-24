import type { CSSProperties, ReactNode } from 'react';

export type Palette = Record<string, string>;
export type PixelArt = string[];

/**
 * Renders a character-grid sprite as crisp SVG rects.
 * '.' = transparent; any other char looks up `palette`.
 * Horizontal runs of the same color are merged into single rects.
 */
export const PixelSprite = ({
  art,
  palette,
  className,
  style,
}: {
  art: PixelArt;
  palette: Palette;
  className?: string;
  style?: CSSProperties;
}) => {
  const h = art.length;
  const w = art[0]?.length ?? 0;
  const rects: ReactNode[] = [];
  for (let y = 0; y < h; y++) {
    const row = art[y] ?? '';
    let x = 0;
    while (x < w) {
      const c = row[x];
      if (!c || c === '.') {
        x++;
        continue;
      }
      let x2 = x + 1;
      while (x2 < w && row[x2] === c) x2++;
      const fill = palette[c];
      if (fill) {
        rects.push(
          <rect key={`${x}-${y}`} x={x} y={y} width={x2 - x} height={1} fill={fill} />
        );
      }
      x = x2;
    }
  }
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {rects}
    </svg>
  );
};
