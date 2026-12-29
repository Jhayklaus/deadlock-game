import { useEffect, useMemo, useRef } from 'react';
import { clsx } from 'clsx';
import { X, Lightbulb, Radiation, DoorClosed } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { networkManager } from '../../../lib/network';
import { stationWorld } from '../../../lib/station/world';
import type { StationMap, StationRoom } from '../../../data/stationMaps';
import { getConsole } from '../../../data/stationMaps';
import type { StationRole } from '../../../data/stationRoles';
import { SUITS } from './render/palette';
import { planBox } from './StationPlan';
import { useNow } from './useNow';

/** Lettering on a phone, where it is biggest: how wide a letter is, and how tall a line. */
const LETTER = 43;
const LINE = 84;

interface Label { lines: string[]; x: number; y: number }

/** Inside the room's walls, clear of anything marked there, and otherwise as near the middle as it gets. */
function placeLabel(room: StationRoom, map: StationMap): Label {
  const xs = room.poly.map(p => p[0]);
  const ys = room.poly.map(p => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const lines = room.name.length * LETTER > right - left - 30 ? room.name.split(' ') : [room.name];
  const halfW = (Math.max(...lines.map(l => l.length)) * LETTER) / 2;
  const halfH = (lines.length * LINE) / 2;

  const marks = [...map.consoles, ...Object.values(map.repairs), ...map.cameras];
  const over = (spots: ReadonlyArray<{ x: number; y: number }>, x: number, y: number) =>
    spots.filter(m => Math.abs(m.x - x) < halfW + 42 && Math.abs(m.y - y) < halfH + 34).length;

  const [cx, cy] = [(left + right) / 2, (top + bottom) / 2];
  const roomX = Math.max(0, (right - left) / 2 - halfW - 18);
  const roomY = Math.max(0, (bottom - top) / 2 - halfH - 18);
  let best = { x: cx, y: cy, cost: Infinity };
  for (let i = -5; i <= 5; i++) {
    for (let j = -5; j <= 5; j++) {
      const x = cx + (roomX * i) / 5;
      const y = cy + (roomY * j) / 5;
      const cost = over(marks, x, y) * 1000 + over(map.vents, x, y) * 400 + Math.hypot(x - cx, y - cy);
      if (cost < best.cost) best = { x, y, cost };
    }
  }
  return { lines, x: best.x, y: best.y - halfH + LINE * 0.77 };
}

/**
 * The map on the wall.
 *
 * It shows you and your own work, never anybody else: where people are is what
 * the game is about. A Tracker gets the one person they tagged. For an impostor
 * it doubles as the sabotage panel.
 */
export default function StationMapView({ role, onClose }: { role: StationRole; onClose: () => void }) {
  const impostor = role.side === 'impostor';
  const { deadlock, myId } = useGameStore(state => ({ deadlock: state.deadlock, myId: state.myId }));
  const now = useNow(250);
  const { map } = stationWorld;
  const me = useRef<SVGGElement>(null);
  const tag = useRef<SVGGElement>(null);
  const labels = useMemo(() => new Map(map.rooms.map(r => [r.id, placeLabel(r, map)])), [map]);

  // The dot moves with you, without re-rendering the whole map.
  useEffect(() => {
    let id = 0;
    const tick = () => {
      me.current?.setAttribute('transform', `translate(${stationWorld.me.x} ${stationWorld.me.y})`);
      const { track } = stationWorld;
      tag.current?.setAttribute('transform', `translate(${track?.x ?? -999} ${track?.y ?? -999})`);
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, []);

  const wait = Math.ceil((deadlock.sabotageReadyAt - now) / 1000);
  const canBreak = impostor && wait <= 0 && !deadlock.sabotage;
  const open = deadlock.myTasks.filter(t => !deadlock.myTasksDone.includes(t));
  const broken = deadlock.sabotage && deadlock.sabotage.kind !== 'doors' ? map.repairs[deadlock.sabotage.kind] : null;
  const sealed = deadlock.sabotage?.kind === 'doors' ? deadlock.sabotage.roomId : null;
  const suitOf = (id: string) => SUITS[(deadlock.colors[id] ?? 0) % SUITS.length];
  const suit = suitOf(myId);

  const smash = (kind: 'lights' | 'doors' | 'reactor', roomId?: string) => {
    if (!canBreak) return;
    networkManager.sendDeadlockSabotage(kind, roomId ?? null);
    onClose();
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-6 sideways:p-2">
      <div className="absolute inset-0 bg-pit/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Station map"
        className="relative flex max-h-full w-full max-w-5xl animate-pop flex-col rounded-[28px] bg-surface p-4 solid-shadow-lg sm:p-6
          sideways:h-full sideways:max-w-none sideways:justify-between sideways:p-3"
      >
        <div className="mb-2 flex items-center justify-between gap-3 sideways:mb-0 sideways:w-52 sideways:items-start">
          <div>
            <h2 className="font-display text-display-sm text-ink sideways:text-lg">{map.name}</h2>
            <p className="mt-0.5 leading-snug text-ink-muted sideways:text-sm">
              {impostor
                ? 'Pick a room to seal its doors, or break something else.'
                : role.side === 'neutral' ? 'Your cover jobs are marked in yellow. They do not count.'
                : `${open.length === 0 ? 'All your tasks are done.' : `${open.length} ${open.length === 1 ? 'task' : 'tasks'} left, marked in yellow.`}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl key key-paper text-print"
            aria-label="Close map"
          >
            <X size={20} strokeWidth={3} />
          </button>
        </div>

        <svg viewBox={planBox(map)} className="min-h-0 w-full flex-1 rounded-3xl bg-pit/60 sideways:absolute sideways:inset-y-2 sideways:right-3 sideways:h-[calc(100%-1rem)] sideways:w-[calc(100%-15.5rem)]" role="img" aria-label="Plan of the station">
          {map.halls.map(h => (
            <rect key={h.id} x={h.x} y={h.y} width={h.w} height={h.h} fill={`rgb(${map.look.hallLight} / 0.24)`} />
          ))}
          {map.rooms.map(r => (
            <g
              key={r.id}
              role={impostor ? 'button' : undefined}
              tabIndex={canBreak ? 0 : undefined}
              aria-label={impostor ? `Seal the doors to ${r.name}` : undefined}
              onClick={() => smash('doors', r.id)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') smash('doors', r.id); }}
              className={clsx('outline-none', canBreak && 'cursor-pointer [&:hover>polygon]:fill-[#a3142c] [&:focus-visible>polygon]:fill-[#a3142c]')}
            >
              <polygon
                points={r.poly.map(p => p.join(',')).join(' ')}
                fill={`rgb(${r.light} / 0.3)`}
                stroke={sealed === r.id ? '#f87171' : `rgb(${r.light} / 0.95)`}
                strokeWidth={sealed === r.id ? 20 : 13}
                strokeLinejoin="round"
              />
              <text
                y={labels.get(r.id)!.y} textAnchor="middle"
                fontWeight={800} fill="#fff3dc" fontFamily="Gabarito" className="pointer-events-none select-none [font-size:88px] sm:[font-size:66px]"
              >
                {labels.get(r.id)!.lines.map((line, i) => (
                  <tspan key={line} x={labels.get(r.id)!.x} dy={i * LINE}>{line}</tspan>
                ))}
              </text>
            </g>
          ))}

          {/* Where the cameras hang, and whether anybody is on the other end. */}
          {map.cameras.map(c => (
            <g key={c.id} transform={`translate(${c.x} ${c.y - 4})`} className="pointer-events-none">
              <circle r={27} fill={deadlock.camsLive ? '#ff4646' : '#1c1230'} stroke="#fff3dc" strokeWidth={7} className={clsx(deadlock.camsLive && 'animate-pulse')} />
              <circle r={9} fill="#fff3dc" />
            </g>
          ))}

          {role.canVent && map.vents.flatMap(v => v.links.filter(l => l > v.id).map(l => {
            const to = map.vents.find(o => o.id === l)!;
            return (
              <line key={`${v.id}${l}`} x1={v.x} y1={v.y} x2={to.x} y2={to.y}
                stroke="#f87171" strokeOpacity={0.4} strokeWidth={7} strokeDasharray="14 22" className="pointer-events-none" />
            );
          }))}
          {role.canVent && map.vents.map(v => (
            <rect key={v.id} x={v.x - 32} y={v.y - 22} width={64} height={44} rx={9} fill="#3b0d0d" stroke="#f87171" strokeWidth={7} className="pointer-events-none" />
          ))}

          {!broken && open.map(id => {
            const c = getConsole(id, map);
            if (!c) return null;
            return (
              <g key={id} className="pointer-events-none">
                <circle cx={c.x} cy={c.y} r={38} fill="#ffc52e" stroke="#241a2e" strokeWidth={9} />
                <text x={c.x} y={c.y + 21} textAnchor="middle" fontSize={62} fontWeight={800} fill="#241a2e">!</text>
              </g>
            );
          })}
          {broken && (
            <g className="pointer-events-none">
              <circle cx={broken.x} cy={broken.y} r={74} fill="none" stroke="#f87171" strokeWidth={12} className="animate-pulse" />
              <circle cx={broken.x} cy={broken.y} r={44} fill="#ef4444" stroke="#fff" strokeWidth={9} />
              <text x={broken.x} y={broken.y + 23} textAnchor="middle" fontSize={66} fontWeight={800} fill="#fff">!</text>
            </g>
          )}

          {role.ability?.id === 'eat' && deadlock.bodies.map(b => (
            <circle key={b.playerId} cx={b.x} cy={b.y} r={44} fill="#e879f9" stroke="#1c1917" strokeWidth={10} className="pointer-events-none" />
          ))}
          {deadlock.tagged && (
            <g ref={tag} className="pointer-events-none">
              <circle r={62} fill="none" stroke={suitOf(deadlock.tagged).light} strokeWidth={12} className="animate-pulse" />
              <circle r={34} fill={suitOf(deadlock.tagged).main} stroke="#fff" strokeWidth={8} />
            </g>
          )}

          <g ref={me} className="pointer-events-none">
            <circle r={60} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={8} className="animate-pulse" />
            <circle r={36} fill={suit.main} stroke="#fff" strokeWidth={10} />
          </g>
        </svg>

        {impostor && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 pb-1 sideways:mt-0 sideways:w-52 sideways:flex-col sideways:items-stretch">
            <SabotageButton icon={<Lightbulb size={20} strokeWidth={2.5} />} label="Cut the lights" disabled={!canBreak} onClick={() => smash('lights')} />
            <SabotageButton icon={<Radiation size={20} strokeWidth={2.5} />} label="Melt the reactor" disabled={!canBreak} onClick={() => smash('reactor')} />
            <span className="flex items-center gap-2 font-bold text-ink-muted sideways:text-sm">
              <DoorClosed size={20} strokeWidth={2.5} />
              {deadlock.sabotage ? 'Something is already broken' : wait > 0 ? `Ready in ${wait}s` : 'Pick a room to seal it'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function SabotageButton({ icon, label, disabled, onClick }: {
  icon: React.ReactNode; label: string; disabled: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[48px] items-center gap-2.5 rounded-2xl px-5 font-extrabold text-white key key-danger disabled:cursor-not-allowed disabled:opacity-40 disabled:saturate-50"
    >
      {icon} {label}
    </button>
  );
}
