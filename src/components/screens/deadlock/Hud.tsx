import { useState, useSyncExternalStore } from 'react';
import { clsx } from 'clsx';
import {
  Cctv, Hand, Megaphone, Crosshair, Radar, Map as MapIcon, MessageSquare, Lightbulb, DoorClosed,
  Radiation, ChevronDown, ChevronLeft, ChevronRight, Fan, Siren, WifiOff, Wrench, ShieldPlus,
  LocateFixed, Bed, Drumstick, VenetianMask, Brush, Info,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { stationWorld } from '../../../lib/station/world';
import type { Hud as HudFacts } from '../../../lib/station/world';
import { getStationRoom, repairPlace, sayRoom } from '../../../data/stationMaps';
import type { StationAbility, StationRole } from '../../../data/stationRoles';
import type { DeadlockView } from '../../../lib/types';
import SoundToggle from '../../SoundToggle';
import ConnectionBadge from '../../ConnectionBadge';
import ExitButton from '../../ExitButton';
import { HowToPlayButton } from '../../ModeGuide';
import { Prop } from '../../art';
import { RoleChip } from '../../game/RoleCards';
import { Key } from '../../ui/Key';
import { TaskLines } from './Meeting';
import StationMic, { MicHeld, useNearbyVoice } from './StationMic';
import { useNow } from './useNow';
import type { StationAction } from './useStationControls';

const PLATE = 'rounded-2xl bg-surface solid-shadow-sm';
/** Something you need to know, right now. */
const PILL = 'flex items-center gap-2.5 rounded-2xl px-4 py-2.5 font-bold leading-snug text-print solid-shadow-sm';

const ABILITY_ICONS: Record<StationAbility['id'], LucideIcon> = {
  scan: Radar, override: Wrench, shield: ShieldPlus, tag: LocateFixed,
  playdead: Bed, eat: Drumstick, disguise: VenetianMask, clean: Brush,
};

/** How long something only you were told stays on screen. */
const NOTE_MS = 6500;

/** Everything drawn over the station. The station itself is a canvas underneath. */
export default function Hud({ role, alive, touch, unread, onAction }: {
  role: StationRole;
  alive: boolean;
  touch: boolean;
  unread: boolean;
  onAction: (action: StationAction) => void;
}) {
  const impostor = role.side === 'impostor';
  const hud = useSyncExternalStore(stationWorld.subscribe, stationWorld.getHud);
  const { deadlock, myKilledBy, players } = useGameStore(state => ({
    deadlock: state.deadlock, myKilledBy: state.myKilledBy, players: state.players,
  }));
  const now = useNow(200);
  const secs = (at: number) => Math.max(0, Math.ceil((at - now) / 1000));

  const killIn = secs(deadlock.killReadyAt);
  const breakIn = secs(deadlock.sabotageReadyAt);
  const running = secs(deadlock.abilityUntil);
  const scanning = role.ability?.id === 'scan' ? running : 0;
  const ventIn = secs(deadlock.ventReadyAt);
  const air = secs(deadlock.ventUntil);
  const nameOf = (id: string | null) => (id && players[id]?.name) || 'someone';
  const note = deadlock.note && now - deadlock.note.at < NOTE_MS ? deadlock.note.text : null;
  const { sabotage } = deadlock;

  useNearbyVoice(alive, hud);

  const vent = hud.vented ? stationWorld.map.vents.find(v => v.id === hud.ventId) : null;
  const exits = (vent?.links ?? []).map(id => stationWorld.map.vents.find(v => v.id === id)!);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 [&_button]:pointer-events-auto">
      {/* Top left: how the station is doing, and what you have to do. */}
      <div className="absolute left-2 top-2 w-[min(17rem,52vw)] space-y-2.5 sm:left-4 sm:top-4">
        <div className={clsx(PLATE, 'px-3.5 pb-3 pt-2')}>
          <div className="mb-1.5 flex items-baseline justify-between text-sm font-bold text-ink">
            <span>Station repairs</span>
            <span className="font-display text-xs">{deadlock.tasksCompleted}/{deadlock.tasksTotal}</span>
          </div>
          <div
            role="progressbar"
            aria-label="Station repairs"
            aria-valuemin={0}
            aria-valuemax={deadlock.tasksTotal}
            aria-valuenow={deadlock.tasksCompleted}
            className="h-3.5 overflow-hidden rounded-full bg-pit/80"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${deadlock.tasksTotal ? (deadlock.tasksCompleted / deadlock.tasksTotal) * 100 : 0}%` }}
            />
          </div>
        </div>
        <TaskList cover={role.side !== 'crew'} startOpen={!touch} />
      </div>

      {/* Top centre: where you are, and what is on fire. */}
      <div className="absolute inset-x-0 top-[7.5rem] flex flex-col items-center gap-2 px-2 sm:top-4">
        <p className={clsx(PLATE, 'hidden px-4 py-2 font-display text-sm text-ink sm:block')}>
          {hud.place ? hud.place.charAt(0).toUpperCase() + hud.place.slice(1) : 'Boarding…'}
        </p>
        {hud.adrift && (
          <div role="status" className={clsx(PILL, 'max-w-md bg-info')}>
            <WifiOff size={20} strokeWidth={2.5} className="shrink-0 animate-pulse" />
            Lost touch with the host. If they don't come back, someone else takes over.
          </div>
        )}
        {sabotage && (
          <div
            role="alert"
            className={clsx(PILL, sabotage.kind === 'reactor' ? 'animate-throb !bg-[#e5344a] !text-white' : 'bg-warning')}
          >
            {sabotage.kind === 'lights' ? <Lightbulb size={22} strokeWidth={2.5} /> : sabotage.kind === 'doors' ? <DoorClosed size={22} strokeWidth={2.5} /> : <Radiation size={22} strokeWidth={2.5} />}
            <span>
              {sabotage.kind === 'lights' ? `Lights out. Reset the breakers in ${repairPlace(stationWorld.map, 'lights')}`
                : sabotage.kind === 'doors' ? `The doors to ${sayRoom(getStationRoom(sabotage.roomId))} are shut`
                : `Reactor meltdown. Get to ${repairPlace(stationWorld.map, 'reactor')}`}
            </span>
            <span className="font-display text-lg leading-none">{secs(sabotage.endsAt)}s</span>
          </div>
        )}
        {!alive && (
          <div className={clsx(PILL, 'bg-paper text-center')}>
            <span>
              {myKilledBy ? <><strong>{myKilledBy}</strong> killed you. </> : 'You are dead. '}
              {impostor ? 'You can still sabotage.' : role.side === 'crew' ? 'You can still finish your tasks.' : 'You can watch how it ends.'}
            </span>
          </div>
        )}
        {scanning > 0 && (
          <div className={clsx(PILL, 'bg-info')}>
            <Radar size={20} strokeWidth={2.5} className="animate-pulse" /> Tracking movement nearby
            <span className="font-display">{scanning}s</span>
          </div>
        )}
        {alive && deadlock.disguise && (
          <div className={clsx(PILL, 'bg-danger')}>
            <VenetianMask size={20} strokeWidth={2.5} /> <span>You look like <strong>{nameOf(deadlock.disguise)}</strong></span>
            <span className="font-display">{running}s</span>
          </div>
        )}
        <MicHeld className={clsx(PILL, 'bg-warning')} />
        {note && (
          <div role="status" className={clsx(PILL, 'max-w-md animate-pop bg-info')}>
            <Info size={20} strokeWidth={2.5} className="shrink-0" /> {note}
          </div>
        )}
      </div>

      {/* Top right: menu. */}
      <div className="absolute right-2 top-2 flex flex-col items-end gap-2 sm:right-4 sm:top-4">
        <div className="flex items-center gap-2">
          <ConnectionBadge />
          <SoundToggle />
          <HowToPlayButton modeId="deadlock" autoOpenInLobby={false} />
          <ExitButton />
        </div>
        <div className="flex flex-col items-end gap-2 sideways:flex-row-reverse sideways:items-start">
          <button
            type="button"
            onClick={() => onAction('map')}
            className="flex min-h-[46px] items-center gap-2.5 rounded-2xl px-4 font-extrabold text-ink key key-surface"
          >
            <MapIcon size={20} strokeWidth={2.5} /> {impostor && touch ? 'Sabotage map' : 'Map'} {!touch && <Key>M</Key>}
          </button>
          <StationMic alive={alive} touch={touch} />
          {!alive && (
            <button
              type="button"
              onClick={() => onAction('chat')}
              className="relative flex min-h-[46px] items-center gap-2.5 rounded-2xl px-4 font-extrabold text-print key key-paper"
            >
              <MessageSquare size={20} strokeWidth={2.5} /> Ghost chat {!touch && <Key>T</Key>}
              {unread && <span className="absolute -right-1 -top-1 h-4 w-4 animate-pop rounded-full bg-danger" aria-label="New messages" />}
            </button>
          )}
        </div>
      </div>

      {/* Bottom left: who you are, and an impostor's tools for breaking things. */}
      <div className={clsx('absolute left-2 flex flex-col items-start gap-2 sm:left-4', touch ? 'bottom-36' : 'bottom-4')}>
        {impostor && !touch && (
          <div className={clsx(PLATE, 'p-3')}>
            <p className="mb-2 text-sm font-bold text-ink">
              Sabotage{breakIn > 0 ? ` in ${breakIn}s` : sabotage ? ' (one at a time)' : ''}
            </p>
            <div className="flex gap-2 pb-1">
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
                  className="flex h-16 w-20 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-extrabold text-white key key-danger disabled:opacity-40 disabled:saturate-50"
                >
                  <span className="flex items-center gap-1.5"><Icon size={19} strokeWidth={2.5} /> <Key>{key}</Key></span>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        {alive && deadlock.tagged && (
          <p className={clsx(PLATE, 'flex items-center gap-2 px-3.5 py-2 text-sm text-ink')}>
            <LocateFixed size={18} strokeWidth={2.5} className="text-accent" /> Following <strong>{nameOf(deadlock.tagged)}</strong>
          </p>
        )}
        {alive && role.ability?.id === 'eat' && (
          <p className={clsx(PLATE, 'flex items-center gap-2 px-3.5 py-2 text-sm text-ink')}>
            <Drumstick size={18} strokeWidth={2.5} className="text-info" /> Eaten {deadlock.eaten} of {deadlock.appetite}
          </p>
        )}
        <p className="flex items-center gap-2.5 rounded-2xl bg-paper p-1.5 pr-4 font-display text-sm text-print solid-shadow-sm">
          {alive ? <RoleChip role={role.id} className="h-10 w-10 rounded-xl" /> : <Prop id="ghost" className="h-10 w-10" />}
          {alive ? role.name : impostor ? 'Dead impostor' : 'Ghost'}
        </p>
      </div>

      {/* Bottom centre: inside the vents. */}
      {vent && (
        <div className={clsx(PLATE, 'absolute left-1/2 -translate-x-1/2 p-4 text-center', touch ? 'bottom-44' : 'bottom-6')}>
          <p className="mb-3 font-medium text-ink-muted">
            You are in the {getStationRoom(vent.roomId)?.name} vent.{air > 0 && <strong className="text-ink"> {air}s of air left.</strong>} Crawl to:
          </p>
          <div className="flex justify-center gap-3 pb-1">
            {exits.map((v, i) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onAction(i === 0 ? 'vent-prev' : 'vent-next')}
                className="flex min-h-[48px] items-center gap-1.5 rounded-2xl px-4 font-extrabold text-white key key-danger"
              >
                {i === 0 && <ChevronLeft size={20} strokeWidth={3} />}
                {getStationRoom(v.roomId)?.name}
                {i > 0 && <ChevronRight size={20} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom right: what your hands can do. Laid out from the corner, so the
          two everybody uses never move whatever else a role adds. */}
      <div className={clsx(
        'absolute bottom-3 right-3 flex w-[11rem] flex-row-reverse flex-wrap-reverse gap-3 sm:bottom-5 sm:right-5 sideways:w-[16.9rem]',
        touch && 'bottom-6'
      )}>
        {(alive || role.side === 'crew') && (
          <Action
            icon={hud.use?.kind === 'button' ? <Siren size={28} strokeWidth={2.5} /> : hud.use?.kind === 'cams' ? <Cctv size={28} strokeWidth={2.5} /> : <Hand size={28} strokeWidth={2.5} />}
            label={hud.use ? (hud.use.kind === 'repair' ? 'Repair' : hud.use.kind === 'fake' ? 'Pretend' : hud.use.kind === 'cams' ? 'Watch' : 'Use') : 'Use'}
            hotkey="E" touch={touch} ready={!!hud.use} onClick={() => onAction('use')}
          />
        )}
        {alive && (
          <Action
            icon={<Megaphone size={28} strokeWidth={2.5} />} label="Report" hotkey="R" touch={touch} tone="danger"
            ready={!!hud.reportId} onClick={() => onAction('report')}
          />
        )}
        {alive && role.canKill && (
          <Action
            icon={<Crosshair size={28} strokeWidth={2.5} />} hotkey="Q" touch={touch} tone="danger"
            label={impostor ? 'Kill' : deadlock.abilityLeft === 0 ? 'Empty' : 'Shoot'}
            wait={deadlock.abilityLeft === 0 ? 0 : killIn}
            ready={!!hud.killId && killIn === 0 && deadlock.abilityLeft !== 0} onClick={() => onAction('kill')}
          />
        )}
        {alive && role.canVent && (
          <Action
            icon={<Fan size={28} strokeWidth={2.5} />} label={hud.vented ? 'Climb out' : 'Vent'} hotkey="V" touch={touch} tone={impostor ? 'danger' : 'accent'}
            wait={hud.vented ? 0 : ventIn} ready={!!hud.ventId && (hud.vented || ventIn === 0)} onClick={() => onAction('vent')}
          />
        )}
        {alive && role.ability && (
          <AbilityButton role={role} ability={role.ability} deadlock={deadlock} hud={hud} touch={touch} secs={secs} onClick={() => onAction('ability')} />
        )}
      </div>

      {/* What the Use button would do, said where you are looking. */}
      {hud.use && !hud.vented && (
        <p className={clsx(
          'absolute left-1/2 top-[58%] mt-6 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-2xl px-4 py-2 font-extrabold text-print solid-shadow-sm',
          hud.use.kind === 'repair' ? 'bg-danger' : 'bg-accent'
        )}>
          {!touch && <Key>E</Key>} {hud.use.kind === 'fake' ? `Pretend to: ${hud.use.label.toLowerCase()}` : hud.use.label}
        </p>
      )}
    </div>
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
        'relative grid h-20 w-20 touch-manipulation select-none place-items-center content-center gap-1 rounded-3xl text-sm font-extrabold',
        ready
          ? tone === 'danger' ? 'key key-danger text-white' : 'key text-print'
          : 'bg-surface/90 text-ink-muted opacity-75 solid-shadow-sm'
      )}
    >
      {wait > 0 ? <span className="font-display text-2xl leading-7">{wait}</span> : icon}
      {label}
      {!touch && <span className="absolute -left-2 -top-2"><Key>{hotkey}</Key></span>}
    </button>
  );
}

/** The F key, whatever it does for you. */
function AbilityButton({ role, ability, deadlock, hud, touch, secs, onClick }: {
  role: StationRole;
  ability: StationAbility;
  deadlock: DeadlockView;
  hud: HudFacts;
  touch: boolean;
  secs: (at: number) => number;
  onClick: () => void;
}) {
  const Icon = ABILITY_ICONS[ability.id];
  const wait = secs(deadlock.abilityReadyAt);
  const running = secs(deadlock.abilityUntil) > 0;
  const spent = deadlock.abilityLeft === 0;
  const aimed = ability.aim === 'nothing' ? !hud.vented
    : ability.aim === 'choice' ? true
    : ability.aim === 'sabotage' ? !!deadlock.sabotage
    : !!hud.aimId;
  const label = spent ? 'Used'
    : ability.id === 'scan' && running ? 'Scanning'
    : ability.id === 'disguise' && running ? 'Disguised'
    : hud.lying ? 'Get up'
    : ability.label;
  return (
    <Action
      icon={<Icon size={28} strokeWidth={2.5} />} label={label} hotkey="F" touch={touch}
      tone={role.side === 'impostor' ? 'danger' : 'accent'}
      wait={running || spent ? 0 : wait} ready={aimed && wait === 0 && !spent} onClick={onClick}
    />
  );
}

function TaskList({ cover, startOpen }: { cover: boolean; startOpen: boolean }) {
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
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 text-left text-sm font-bold text-ink"
      >
        {cover ? 'Your cover story' : left === 0 ? 'All tasks done' : `Your tasks (${left} left)`}
        <ChevronDown size={18} strokeWidth={3} className={clsx('text-ink-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && <TaskLines className="px-3.5 pb-3.5 text-sm" />}
    </div>
  );
}
