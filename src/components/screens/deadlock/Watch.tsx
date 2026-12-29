import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import {
  ChevronLeft, ChevronRight, DoorClosed, Eye, Lightbulb, Minus, Plus, Radiation, Scan,
} from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { networkManager } from '../../../lib/network';
import type { Observation } from '../../../lib/network';
import { soundManager } from '../../../lib/sound';
import { stationWorld } from '../../../lib/station/world';
import { getStationRoom } from '../../../data/stationMaps';
import { stationRole } from '../../../data/stationRoles';
import type { Player } from '../../../lib/types';
import { doingNow, TONE_TEXT, toneOf } from '../../../lib/watching';
import ConnectionBadge from '../../ConnectionBadge';
import ExitButton from '../../ExitButton';
import SoundToggle from '../../SoundToggle';
import { useObservation } from '../../watching/useObservation';
import WatchingChat from '../../watching/WatchingChat';
import CrewPortrait from './CrewPortrait';
import EventLog from './EventLog';
import { StationScene } from './render/scene';
import type { Shot } from './render/camera';
import { WatchCamera } from './render/camera';
import { useSuits } from './useSuits';
import { useNow } from './useNow';

/**
 * The station, for a host who is not on it.
 *
 * Nothing is dark and nobody is in disguise. The picture is the same canvas the
 * players get, with a camera of its own; beside it is everyone aboard and what
 * they are up to, bots' intentions included, and a log of what really happened.
 */
export default function Watch() {
  const seen = useObservation();
  const players = useGameStore(state => state.players);
  const [shot, setShot] = useState<Shot>({ kind: 'whole' });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const camera = useRef<WatchCamera>();
  camera.current ??= new WatchCamera(stationWorld.map);

  const aim = useCallback((next: Shot) => {
    camera.current!.aim(next);
    setShot(next);
  }, []);
  const zoom = (by: number) => setShot(camera.current!.zoom(by, { x: 0, y: 0 }));

  useWatchView(canvasRef, camera.current, shot);
  useCameraHands(canvasRef, camera.current, setShot, aim);

  const followed = shot.kind === 'follow' ? shot.id : null;
  const living = Object.values(players).filter(p => p.isAlive).map(p => p.id);
  const step = useCallback((by: number) => {
    const ids = Object.values(useGameStore.getState().players).filter(p => p.isAlive).map(p => p.id);
    if (ids.length === 0) return;
    const at = followed ? ids.indexOf(followed) : by > 0 ? -1 : 0;
    aim({ kind: 'follow', id: ids[(at + by + ids.length) % ids.length] });
  }, [followed, aim]);

  // Somebody who dies takes nobody with them: the camera steps back.
  const gone = !!followed && !living.includes(followed);
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => aim({ kind: 'whole' }), 2600);
    return () => clearTimeout(t);
  }, [gone, aim]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Escape') aim({ kind: 'whole' });
      else if (e.key === '+' || e.key === '=') zoom(1.3);
      else if (e.key === '-') zoom(1 / 1.3);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, aim]);

  return createPortal(
    <div data-theme="deadlock" className="fixed inset-0 z-40 flex select-none flex-col overflow-hidden bg-[#04070c] font-sans text-ink">
      <TopBar rounds={seen?.station.state?.rounds ?? 1} />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row sideways:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1">
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
            role="img"
            aria-label="The whole station and everyone on it"
          />
          <SabotageAlert />
          <div className="absolute inset-x-0 bottom-2.5 flex justify-center px-2 sm:bottom-4">
            <div className="flex items-center gap-1 rounded-xl border border-edge/70 bg-elevated/90 p-1 shadow-lg backdrop-blur-sm">
              <CameraButton label="Whole station" on={shot.kind === 'whole'} onClick={() => aim({ kind: 'whole' })}><Scan size={17} /></CameraButton>
              <CameraButton label="Zoom out" onClick={() => zoom(1 / 1.35)}><Minus size={17} /></CameraButton>
              <CameraButton label="Zoom in" onClick={() => zoom(1.35)}><Plus size={17} /></CameraButton>
              <span className="mx-1 h-6 w-px bg-edge" />
              <CameraButton label="Previous player" onClick={() => step(-1)}><ChevronLeft size={18} /></CameraButton>
              <span className="w-[6.5rem] truncate px-1 text-center text-xs font-semibold text-ink sm:w-32">
                {followed ? players[followed]?.name ?? 'Someone' : shot.kind === 'whole' ? 'Everyone' : 'Free camera'}
              </span>
              <CameraButton label="Next player" onClick={() => step(1)}><ChevronRight size={18} /></CameraButton>
            </div>
          </div>
        </div>
        {seen && (
          <SidePanel
            seen={seen}
            followed={followed}
            onFollow={id => aim(id === followed ? { kind: 'whole' } : { kind: 'follow', id })}
          />
        )}
      </div>
    </div>,
    document.body
  );
}

function CameraButton({ label, on, onClick, children }: {
  label: string; on?: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={on}
      className={clsx(
        'grid h-10 w-10 place-items-center rounded-lg transition-colors',
        on ? 'bg-accent/20 text-accent' : 'text-ink-muted hover:bg-surface hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}

function TopBar({ rounds }: { rounds: number }) {
  const { done, total } = useGameStore(state => ({
    done: state.deadlock.tasksCompleted, total: state.deadlock.tasksTotal,
  }));
  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-edge/60 bg-elevated/80 px-3 py-1.5 sm:gap-5 sm:px-4 sideways:py-0.5">
      <p className="flex items-center gap-2 text-sm font-semibold text-accent">
        <Eye size={17} /> <span className="hidden sm:inline">Watching</span>
      </p>
      <p className="whitespace-nowrap text-sm text-ink-muted">Round <span className="font-mono text-ink">{rounds}</span></p>
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <div
          role="progressbar"
          aria-label="Station repairs"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="h-2.5 w-full max-w-60 overflow-hidden rounded-full border border-edge bg-base"
        >
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
        <span className="whitespace-nowrap text-xs text-ink-muted">
          <span className="font-mono tabular-nums text-ink">{done}/{total}</span> <span className="hidden sm:inline">repairs</span>
        </span>
      </div>
      <ConnectionBadge />
      <SoundToggle />
      <ExitButton />
    </header>
  );
}

function SabotageAlert() {
  const sabotage = useGameStore(state => state.deadlock.sabotage);
  const now = useNow(250);
  if (!sabotage) return null;
  const { kind } = sabotage;
  const Icon = kind === 'lights' ? Lightbulb : kind === 'doors' ? DoorClosed : Radiation;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-2.5 flex justify-center px-2 sm:top-4">
      <p
        role="alert"
        className={clsx(
          'flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-semibold shadow-lg',
          kind === 'reactor' ? 'border-red-400 bg-red-950/90 text-red-100' : 'border-amber-400/60 bg-amber-950/90 text-amber-100'
        )}
      >
        <Icon size={17} />
        {kind === 'lights' ? 'Lights out for the crew'
          : kind === 'doors' ? `${getStationRoom(sabotage.roomId)?.name ?? 'A room'} is sealed`
          : 'Reactor meltdown'}
        <span className="font-mono tabular-nums">{Math.max(0, Math.ceil((sabotage.endsAt - now) / 1000))}s</span>
      </p>
    </div>
  );
}

// ── The people ──────────────────────────────────────────────────────────────

type Tab = 'crew' | 'log' | 'chat';

/**
 * Everyone aboard, and what happened.
 *
 * On a big screen the crew is always there and the lower half switches. Where
 * there is less room, one of the three shows at a time.
 */
function SidePanel({ seen, followed, onFollow }: {
  seen: Observation; followed: string | null; onFollow: (id: string) => void;
}) {
  const players = useGameStore(state => state.players);
  const [tab, setTab] = useState<Tab>('crew');
  const crew = Object.values(players).sort((a, b) => Number(b.isAlive) - Number(a.isAlive));
  const tabs: Array<[Tab, string]> = [['crew', 'Crew'], ['log', 'What happened'], ['chat', 'Chat']];
  const log = seen.station.state?.log ?? [];

  return (
    <aside
      aria-label="Everyone aboard"
      className="flex h-[46%] shrink-0 flex-col border-t border-edge/60 bg-elevated/60 lg:h-auto lg:w-[23rem] lg:border-l lg:border-t-0 sideways:h-auto sideways:w-64 sideways:border-l sideways:border-t-0"
    >
      <div className={clsx('min-h-0 overflow-y-auto lg:block lg:max-h-[62%] lg:shrink-0 lg:border-b lg:border-edge/60', tab === 'crew' ? 'order-2 flex-1 lg:order-none lg:flex-none' : 'hidden')}>
        <ul className="space-y-1 p-2">
          {crew.map(p => (
            <CrewRow key={p.id} player={p} seen={seen} followed={p.id === followed} onFollow={() => onFollow(p.id)} />
          ))}
        </ul>
      </div>

      <div role="tablist" aria-label="Details" className="flex shrink-0 gap-1 border-b border-edge/60 p-1.5">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={clsx(
              'min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors',
              id === 'crew' && 'lg:hidden',
              // With the crew always up, its tab stands for the log.
              tab === id || (tab === 'crew' && id === 'log') ? 'text-ink' : 'text-ink-muted hover:text-ink',
              tab === id ? 'bg-surface' : tab === 'crew' && id === 'log' && 'lg:bg-surface max-lg:text-ink-muted'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'chat'
        ? <WatchingChat className="order-3 min-h-0 flex-1 p-2" />
        : <EventLog log={log} className={clsx('order-3 min-h-0 flex-1 overflow-y-auto py-1.5', tab === 'crew' && 'hidden lg:block')} />}
    </aside>
  );
}

function CrewRow({ player, seen, followed, onFollow }: {
  player: Player; seen: Observation; followed: boolean; onFollow: () => void;
}) {
  const { players, phase } = useGameStore(state => ({ players: state.players, phase: state.phase }));
  const suits = useSuits();
  const { station } = seen;
  const s = station.state;
  const { id } = player;
  const role = stationRole(seen.roles[id]);
  const nameOf = (who: string) => players[who]?.name ?? 'someone';
  const now = Date.now();
  const mask = s?.disguises[id];

  const tasks = s?.tasks[id] ?? [];
  const wait = Math.ceil(((s?.killReadyAt[id] ?? 0) - now) / 1000);
  const armed = role.canKill && station.usesLeft(id) !== 0;
  const doubt = station.bots.suspect(id);
  const medic = s && Object.keys(s.shields).find(m => s.shields[m] === id);
  const tracker = s && Object.keys(s.tags).find(t => s.tags[t].id === id);

  const doing = player.isAlive
    ? `${station.doing(id)}${s?.pose[id] ? `, in ${station.placeOf(id)}` : ''}`
    : `${doingNow(player, seen, { phase, mode: 'deadlock', accusedId: null, guesserId: null, typing: false }, nameOf)}${station.doing(id) === 'Dead, still working' ? '. Its ghost is still working' : ''}`;

  return (
    <li>
      <button
        type="button"
        onClick={onFollow}
        disabled={!player.isAlive}
        aria-pressed={followed}
        title={followed ? 'Back to the whole station' : `Follow ${player.name}`}
        className={clsx(
          'flex w-full items-center gap-2.5 rounded-xl border px-2 py-1.5 text-left transition-colors',
          followed ? 'border-accent/70 bg-accent/10' : 'border-transparent',
          player.isAlive ? !followed && 'hover:border-edge hover:bg-surface/50' : 'cursor-default opacity-60'
        )}
      >
        <span className="grid w-8 shrink-0 place-items-center">
          {player.isAlive
            ? <CrewPortrait suit={suits[id] ?? 0} size={42} />
            : <CrewPortrait suit={suits[id] ?? 0} size={18} pose="body" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={clsx('truncate text-sm font-semibold text-ink', !player.isAlive && 'line-through')}>{player.name}</span>
            <span className={clsx('shrink-0 text-xs font-semibold', TONE_TEXT[toneOf('deadlock', role.id)])}>{role.name}</span>
            <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
              {role.side === 'crew' && tasks.length > 0 && `${s?.done[id]?.length ?? 0}/${tasks.length}`}
              {role.id === 'station_scavenger' && `${s?.eaten[id] ?? 0}/${s?.appetite ?? 0} eaten`}
              {player.isAlive && armed && role.side !== 'crew' && (wait > 0 ? <><span className="sideways:hidden">kill in </span>{wait}s</> : <span className="text-danger">can kill</span>)}
            </span>
          </span>
          <span className="block text-xs leading-snug text-ink-muted">{doing}</span>
          {player.isAlive && (mask || doubt || medic || tracker) && (
            <span className="mt-0.5 flex flex-wrap gap-x-2.5 text-[11px] leading-snug">
              {mask && <span className="text-warning">Looks like {nameOf(mask)}</span>}
              {doubt && (
                <span className={doubt.doubt >= 60 ? 'text-warning' : 'text-ink-muted'}>
                  {doubt.doubt >= 100 ? 'Certain about' : 'Suspects'} {nameOf(doubt.id)}{doubt.doubt < 100 && ` (${doubt.doubt}%)`}
                </span>
              )}
              {medic && <span className="text-cyan-300">Shielded by {nameOf(medic)}</span>}
              {tracker && <span className="text-cyan-300">Tagged by {nameOf(tracker)}</span>}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

// ── The picture ─────────────────────────────────────────────────────────────

/** Runs the world and paints it, once per frame, from wherever the camera is. */
function useWatchView(canvasRef: React.RefObject<HTMLCanvasElement>, camera: WatchCamera, shot: Shot) {
  const followed = useRef<string | null>(null);
  followed.current = shot.kind === 'follow' ? shot.id : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;
    stationWorld.watching = true;
    const scene = new StationScene(stationWorld);
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = performance.now();
    let heard = Date.now();

    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      stationWorld.step(dt);

      for (const e of stationWorld.effects) {
        if (e.at <= heard) continue;
        if (e.kind === 'kill') soundManager.playKillSound();
        else soundManager.playStationEffect(e.kind);
      }
      heard = Math.max(heard, ...stationWorld.effects.map(e => e.at));

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const station = networkManager.observe()?.station;
      if (!station?.state) return;
      const id = followed.current;
      const actor = id ? stationWorld.actors.get(id) ?? null : null;
      camera.step(dt, w, h, actor, !!calm?.matches);

      const state = useGameStore.getState();
      scene.draw(ctx, w, h, dpr, dt, now / 1000, {
        myId: state.myId,
        alive: false,
        role: stationRole(null),
        players: state.players,
        deadlock: state.deadlock,
        calm: !!calm?.matches,
        watch: {
          camera,
          station: station.state,
          focus: id && actor ? { id, sight: station.sightOf(id), route: station.bots.route(id) } : null,
        },
      });
    };
    frame = requestAnimationFrame(paint);

    return () => {
      cancelAnimationFrame(frame);
      stationWorld.watching = false;
      stationWorld.reset();
    };
  }, [canvasRef, camera]);
}

/** Drag to look round, wheel or pinch to zoom, tap somebody to follow them. */
function useCameraHands(
  canvasRef: React.RefObject<HTMLCanvasElement>, camera: WatchCamera,
  onShot: (shot: Shot) => void, aim: (shot: Shot) => void,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fingers = new Map<number, { x: number; y: number }>();
    let travelled = 0;

    /** From the middle of the canvas, which is where the camera counts from. */
    const spot = (e: { clientX: number; clientY: number }) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 };
    };
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return { gap: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    };

    const down = (e: PointerEvent) => {
      if (fingers.size === 0) travelled = 0;
      fingers.set(e.pointerId, spot(e));
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const at = spot(e);
      if (fingers.size === 2) {
        const before = spread();
        fingers.set(e.pointerId, at);
        const after = spread();
        travelled = Infinity;
        if (before.gap > 0) onShot(camera.zoom(after.gap / before.gap, after.mid));
        return;
      }
      fingers.set(e.pointerId, at);
      travelled += Math.hypot(at.x - was.x, at.y - was.y);
      // A shaky click is still a click.
      if (travelled > 6) onShot(camera.drag(at.x - was.x, at.y - was.y));
    };
    const up = (e: PointerEvent) => {
      const at = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      if (!at || e.type === 'pointercancel' || fingers.size > 0 || travelled > 6) return;
      const p = camera.toWorld(at.x, at.y);
      let best = 46 / camera.scale;
      let id: string | null = null;
      const { players } = useGameStore.getState();
      for (const a of stationWorld.actors.values()) {
        // People are taller than they are wide, and stand on their coordinates.
        const d = Math.hypot(a.x - p.x, a.y - 30 - p.y);
        if (!a.ghost && players[a.id]?.isAlive && d < best) { best = d; id = a.id; }
      }
      if (id) aim({ kind: 'follow', id });
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      onShot(camera.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), spot(e)));
    };

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
    };
  }, [canvasRef, camera, onShot, aim]);
}
