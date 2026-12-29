import { mapBounds } from '../../../data/stationMaps';
import type { StationMap } from '../../../data/stationMaps';

/** What part of the world a plan of a map shows. */
export function planBox(map: StationMap): string {
  const { x, y, w, h } = mapBounds(map);
  return `${x} ${y} ${w} ${h}`;
}

/** A map small enough to pick from: its shape and nothing else. */
export default function StationPlan({ map, className }: { map: StationMap; className?: string }) {
  return (
    <svg viewBox={planBox(map)} className={className} aria-hidden="true">
      {map.halls.map(h => <rect key={h.id} x={h.x} y={h.y} width={h.w} height={h.h} fill={`rgb(${map.look.hallLight} / 0.35)`} />)}
      {map.rooms.map(r => (
        <polygon
          key={r.id} points={r.poly.map(p => p.join(',')).join(' ')}
          fill={`rgb(${r.light} / 0.45)`} stroke={`rgb(${r.light})`} strokeWidth={24} strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
