import { useState, useSyncExternalStore } from 'react';
import { clsx } from 'clsx';
import {
  Hand, Megaphone, Crosshair, Radar, Map as MapIcon, MessageSquare, Lightbulb, DoorClosed,
  Radiation, ChevronDown, ChevronLeft, ChevronRight, Check, Fan, Siren, WifiOff,
} from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { stationWorld } from '../../../lib/station/world';
import { getConsole, getStationRoom } from '../../../data/stationMaps';
import SoundToggle from '../../SoundToggle';
import ConnectionBadge from '../../ConnectionBadge';
import ExitButton from '../../ExitButton';
import { HowToPlayButton } from '../../ModeGuide';
import { useNow } from './useNow';
import type { StationAction } from './useStationControls';

const PLATE = 'rounded-xl border border-edge/70 bg-elevated/85 shadow-lg backdrop-blur-sm';

/** Everything drawn over the station. The station itself is a canvas underneath. */
export default function Hud({ impostor, alive, touch, unread, onAction }: {
  impostor: boolean;
  alive: boolean;
  touch: boolean;
  unread: boolean;
  onAction: (action: StationAction) => void;
}) {
  const hud = useSyncExternalStore(stationWorld.subscribe, stationWorld.getHud);
  const { deadlock, myKilledBy } = useGameStore(state => ({ deadlock: state.deadlock, myKilledBy: state.myKilledBy }));
  const now = useNow(200);
  const secs = (at: number) => Math.max(0, Math.ceil((at - now) / 1000));

  const killIn = secs(deadlock.killReadyAt);
  const breakIn = secs(deadlock.sabotageReadyAt);
  const scanIn = secs(deadlock.scanReadyAt);
  const scanning = secs(deadlock.scanUntil);
  const { sabotage } = deadlock;

  const vent = hud.vented ? stationWorld.map.vents.find(v => v.id === hud.ventId) : null;
  const exits = (vent?.links ?? []).map(id => stationWorld.map.vents.find(v => v.id === id)!);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 [&_button]:pointer-events-auto">
      {/* Top left: how the station is doing, and what you have to do. */}
      <div className="absolute left-2 top-2 w-[min(15.5rem,52vw)] space-y-2 sm:left-4 sm:top-4">
        <div className={clsx(PLATE, 'px-3 py-2')}>
          <div className="mb-1 flex justify-between text-[11px] text-ink-muted">
            <span>Station repairs</span>
            <span className="font-mono tabular-nums text-ink">{deadlock.tasksCompleted}/{deadlock.tasksTotal}</span>
          </div>
          <div
            role="progressbar"
            aria-label="Station repairs"
            aria-valuemin={0}
            aria-valuemax={deadlock.tasksTotal}
            aria-valuenow={deadlock.tasksCompleted}
            className="h-2.5 overflow-hidden rounded-full border border-edge bg-base"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${deadlock.tasksTotal ? (deadlock.tasksCompleted / deadlock.tasksTotal) * 100 : 0}%` }}
            />
          </div>
        </div>
        <TaskList impostor={impostor} startOpen={!touch} />
      </div>

      {/* Top centre: where you are, and what is on fire. */}
      <div className="absolute inset-x-0 top-[7.5rem] flex flex-col items-center gap-2 px-2 sm:top-4">
        <p className={clsx(PLATE, 'hidden px-3 py-1.5 text-sm font-semibold text-ink sm:block')}>
          {hud.place ? hud.place.charAt(0).toUpperCase() + hud.place.slice(1) : 'Boarding…'}
        </p>
        {hud.adrift && (
          <div role="status" className="flex items-center gap-2.5 rounded-xl border border-sky-300/50 bg-sky-950/90 px-3.5 py-2 text-sm text-sky-100">
            <WifiOff size={16} className="shrink-0 animate-pulse" />
            Lost touch with the host. If they don't come back, someone else takes over.
          </div>
        )}
        {sabotage && (
          <div
            role="alert"
            className={clsx(
              'flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-semibold shadow-lg backdrop-blur-sm',
              sabotage.kind === 'reactor'
                ? 'animate-pulse border-red-400 bg-red-950/90 text-red-100'
                : 'border-amber-400/60 bg-amber-950/85 text-amber-100'
            )}
          >
            {sabotage.kind === 'lights' ? <Lightbulb size={17} /> : sabotage.kind === 'doors' ? <DoorClosed size={17} /> : <Radiation size={17} />}
            <span>
              {sabotage.kind === 'lights' ? 'Lights out. Reset the breakers in Engineering'
                : sabotage.kind === 'doors' ? `${getStationRoom(sabotage.roomId)?.name ?? 'A room'} is sealed`
                : 'Reactor meltdown. Get to the Reactor'}
            </span>
            <span className="font-mono text-[1rem] tabular-nums">{secs(sabotage.endsAt)}s</span>
          </div>
        )}
        {!alive && (
          <div className="flex items-center gap-2 rounded-xl border border-violet-400/40 bg-violet-950/80 px-3.5 py-2 text-center text-sm text-violet-100">
            <span>
              {myKilledBy ? <><strong>{myKilledBy}</strong> killed you. </> : 'You are dead. '}
              {impostor ? 'You can still sabotage.' : 'You can still finish your tasks.'}
            </span>
          </div>
        )}
        {scanning > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-teal-300/50 bg-teal-950/80 px-3.5 py-2 text-sm text-teal-100">
            <Radar size={16} className="animate-pulse" /> Tracking movement nearby
            <span className="font-mono tabular-nums">{scanning}s</span>
          </div>
        )}
      </div>

      {/* Top right: menu. */}
      <div className="absolute right-2 top-2 flex flex-col items-end gap-2 sm:right-4 sm:top-4">
        <div className={clsx(PLATE, 'flex items-center gap-1 p-1')}>
          <ConnectionBadge />
          <SoundToggle />
          <HowToPlayButton modeId="deadlock" autoOpenInLobby={false} />
          <ExitButton />
        </div>
        <button
          type="button"
          onClick={() => onAction('map')}
          className={clsx(PLATE, 'flex min-h-[44px] items-center gap-2 px-3.5 text-sm font-semibold text-ink transition-colors hover:border-accent/60')}
        >
          <MapIcon size={17} /> {impostor && touch ? 'Sabotage map' : 'Map'} {!touch && <Key>M</Key>}
        </button>
        {!alive && (
          <button
            type="button"
            onClick={() => onAction('chat')}
            className={clsx(PLATE, 'relative flex min-h-[44px] items-center gap-2 px-3.5 text-sm font-semibold text-ink transition-colors hover:border-violet-300/60')}
          >
            <MessageSquare size={17} /> Ghost chat {!touch && <Key>T</Key>}
            {unread && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-violet-400" aria-label="New messages" />}
          </button>
        )}
      </div>

      {/* Bottom left: who you are, and an impostor's tools for breaking things. */}
      <div className={clsx('absolute left-2 flex flex-col items-start gap-2 sm:left-4', touch ? 'bottom-36' : 'bottom-4')}>
        {impostor && !touch && (
          <div className={clsx(PLATE, 'p-2')}>
            <p className="mb-1.5 px-1 text-[11px] text-ink-muted">
              Sabotage{breakIn > 0 ? ` in ${breakIn}s` : sabotage ? ' (one at a time)' : ''}
            </p>
            <div className="flex gap-1.5">
              {([
                ['lights', Lightbulb, 'Lights', '1'],
                ['doors', DoorClosed, 'Seal room', '2'],
                ['reactor', Radiation, 'Reactor', '3'],
              ] as const).map(([kind, Icon, label, key]) => (
                <button
                  key={kind}
                  type="button"
                  disabled={breakIn > 0 || !!sabotage}
                  onClick={() => onAction(kind)}
                  className="flex h-14 w-[4.6rem] flex-col items-center justify-center gap-1 rounded-lg border border-danger/40 bg-danger/10 text-[11px]
                    font-semibold text-red-200 transition-colors hover:bg-danger/25 disabled:opacity-40"
                >
                  <span className="flex items-center gap-1.5"><Icon size={16} /> <Key>{key}</Key></span>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className={clsx(
          'rounded-lg border px-3 py-1.5 text-xs font-bold uppercase tracking-wider',
          impostor ? 'border-danger/50 bg-red-950/80 text-red-300' : 'border-accent/40 bg-elevated/85 text-accent-soft'
        )}>
          {alive ? (impostor ? 'Impostor' : 'Crew') : (impostor ? 'Dead impostor' : 'Ghost')}
        </p>
      </div>

      {/* Bottom centre: inside the vents. */}
      {vent && (
        <div className={clsx(PLATE, 'absolute left-1/2 -translate-x-1/2 border-danger/50 p-2.5 text-center', touch ? 'bottom-44' : 'bottom-6')}>
          <p className="mb-2 text-xs text-ink-muted">You are in the {getStationRoom(vent.roomId)?.name} vent. Crawl to:</p>
          <div className="flex justify-center gap-2">
            {exits.map((v, i) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onAction(i === 0 ? 'vent-prev' : 'vent-next')}
                className="flex min-h-[44px] items-center gap-1 rounded-lg border border-danger/50 bg-danger/15 px-3 text-sm font-semibold text-red-100 hover:bg-danger/30"
              >
                {i === 0 && <ChevronLeft size={16} />}
                {getStationRoom(v.roomId)?.name}
                {i > 0 && <ChevronRight size={16} />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom right: what your hands can do. */}
      <div className={clsx('absolute bottom-3 right-3 grid grid-cols-2 gap-2.5 sm:bottom-5 sm:right-5', touch && 'bottom-6')}>
        {impostor && alive && (
          <Action
            icon={<Fan size={24} />} label={hud.vented ? 'Climb out' : 'Vent'} hotkey="V" touch={touch} tone="danger"
            ready={!!hud.ventId} onClick={() => onAction('vent')}
          />
        )}
        {impostor && alive && (
          <Action
            icon={<Crosshair size={24} />} label="Kill" hotkey="Q" touch={touch} tone="danger"
            wait={killIn} ready={!!hud.killId && killIn === 0} onClick={() => onAction('kill')}
          />
        )}
        {!impostor && alive && <span />}
        {!impostor && alive && (
          <Action
            icon={<Radar size={24} />} label={scanning > 0 ? 'Scanning' : 'Scan'} hotkey="F" touch={touch}
            wait={scanning > 0 ? 0 : scanIn} ready={scanIn === 0} onClick={() => onAction('scan')}
          />
        )}
        {alive ? (
          <Action
            icon={<Megaphone size={24} />} label="Report" hotkey="R" touch={touch} tone="danger"
            ready={!!hud.reportId} onClick={() => onAction('report')}
          />
        ) : <span />}
        {(alive || !impostor) && (
          <Action
            icon={hud.use?.kind === 'button' ? <Siren size={24} /> : <Hand size={24} />}
            label={hud.use ? (hud.use.kind === 'repair' ? 'Repair' : hud.use.kind === 'fake' ? 'Pretend' : 'Use') : 'Use'}
            hotkey="E" touch={touch} ready={!!hud.use} onClick={() => onAction('use')}
          />
        )}
      </div>

      {/* What the Use button would do, said where you are looking. */}
      {hud.use && !hud.vented && (
        <p className={clsx(
          'absolute left-1/2 top-[58%] mt-6 -translate-x-1/2 whitespace-nowrap rounded-lg border bg-black/70 px-3 py-1.5 text-sm text-ink',
          hud.use.kind === 'repair' ? 'border-red-400/70' : 'border-accent/50'
        )}>
          {!touch && <Key>E</Key>} {hud.use.kind === 'fake' ? `Pretend to: ${hud.use.label.toLowerCase()}` : hud.use.label}
        </p>
      )}
    </div>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-[1.25rem] place-items-center rounded border border-white/30 bg-black/40 px-1 font-mono text-[11px] leading-none text-white/90">
      {children}
    </kbd>
  );
}

function Action({ icon, label, hotkey, ready, wait = 0, tone = 'accent', touch, onClick }: {
  icon: React.ReactNode;
  label: string;
  hotkey: string;
  ready: boolean;
  wait?: number;
  tone?: 'accent' | 'danger';
  touch: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={onClick}
      aria-label={wait > 0 ? `${label}, ready in ${wait} seconds` : label}
      className={clsx(
        'relative grid h-[4.75rem] w-[4.75rem] touch-manipulation select-none place-items-center content-center gap-1 rounded-2xl border-2 text-xs font-bold',
        'transition-[transform,background-color,opacity] duration-150 active:scale-95',
        ready
          ? tone === 'danger'
            ? 'border-red-300 bg-red-600 text-white shadow-[0_0_22px_rgba(239,68,68,0.45)]'
            : 'border-emerald-200 bg-emerald-600 text-white shadow-[0_0_22px_rgba(16,185,129,0.4)]'
          : 'border-edge bg-elevated/80 text-ink-muted opacity-70'
      )}
    >
      {wait > 0 ? <span className="font-mono text-2xl leading-6 tabular-nums">{wait}</span> : icon}
      {label}
      {!touch && <span className="absolute -left-1.5 -top-1.5"><Key>{hotkey}</Key></span>}
    </button>
  );
}

function TaskList({ impostor, startOpen }: { impostor: boolean; startOpen: boolean }) {
  const deadlock = useGameStore(state => state.deadlock);
  const [open, setOpen] = useState(startOpen);
  const left = deadlock.myTasks.length - deadlock.myTasksDone.length;
  if (deadlock.myTasks.length === 0) return null;
  return (
    <div className={PLATE}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex min-h-[40px] w-full items-center justify-between gap-2 px-3 text-left text-xs font-semibold text-ink"
      >
        {impostor ? 'Your cover story' : left === 0 ? 'All tasks done' : `Your tasks (${left} left)`}
        <ChevronDown size={15} className={clsx('text-ink-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ul className="space-y-1 px-3 pb-2.5">
          {deadlock.myTasks.map(id => {
            const c = getConsole(id);
            const done = deadlock.myTasksDone.includes(id);
            return (
              <li key={id} className={clsx('flex items-start gap-1.5 text-xs leading-snug', done ? 'text-success' : 'text-ink/90')}>
                <span className={clsx('mt-0.5 grid h-3 w-3 shrink-0 place-items-center rounded-sm border', done ? 'border-success' : 'border-yellow-400/70')}>
                  {done && <Check size={9} />}
                </span>
                <span>
                  <span className={done ? '' : 'text-yellow-300'}>{getStationRoom(c?.roomId)?.name}</span>: {c?.name}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
