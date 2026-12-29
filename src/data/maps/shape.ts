import type { Point } from '../stationMaps';

/** A rectangle with its corners cut: top-left, top-right, bottom-right, bottom-left. */
export function cut(
  x: number, y: number, w: number, h: number,
  [tl, tr, br, bl]: readonly [number, number, number, number]
): Point[] {
  return [
    [x + tl, y], [x + w - tr, y],
    [x + w, y + tr], [x + w, y + h - br],
    [x + w - br, y + h], [x + bl, y + h],
    [x, y + h - bl], [x, y + tl],
  ];
}
