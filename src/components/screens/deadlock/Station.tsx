import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Siren } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { networkManager } from '../../../lib/network';
import { soundManager } from '../../../lib/sound';
import { score } from '../../../lib/score';
import { voiceManager } from '../../../lib/voice';
import { stationWorld } from '../../../lib/station/world';
import type { Hud as HudFacts } from '../../../lib/station/world';
import { getConsole, meetingPlace } from '../../../data/stationMaps';
import { stationRole } from '../../../data/stationRoles';
import type { SabotageKind } from '../../../lib/types';
import DeadChat from '../../DeadChat';
import { StationScene } from './render/scene';
import Hud from './Hud';
import Cameras from './Cameras';
import { Key } from '../../ui/Key';
import Panel from './Panel';
import StationMapView from './StationMapView';
import StationTask from './StationTask';
import TouchStick from './TouchStick';
import DeathCard from './DeathCard';
import FacePicker from './FacePicker';
import { useNow } from './useNow';
import { useStationControls } from './useStationControls';
import type { StationAction } from './useStationControls';

type Panel =
  | { kind: 'console'; use: 'task' | 'fake' | 'repair'; id: string }
  | { kind: 'button' }
  | { kind: 'cams' }
  | { kind: 'map' }
  | { kind: 'faces' }
  | { kind: 'chat' }
  | null;

/**
 * The station, live.
 *
 * Covers the whole window, header and all. The picture is a canvas repainted
 * every frame from `stationWorld`; React only draws the buttons on top, and
 * only re-renders when one of them would change.
 */
export default function Station() {
  const { alive, roleId, sabotageKind } = useGameStore(state => ({
    alive: !!state.players[state.myId]?.isAlive,
    roleId: state.myModeRoleId,
    sabotageKind: state.deadlock.sabotage?.kind ?? null,
  }));
  const role = stationRole(roleId);
  const [panel, setPanel] = useState<Panel>(null);
  const [touch] = useState(() => window.matchMedia?.('(pointer: coarse)').matches ?? false);
  const [died, setDied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useStationView(canvasRef);
  useStationSounds(sabotageKind);

  // ── Panels ────────────────────────────────────────────────────────────────

  const close = useCallback(() => setPanel(null), []);

  // Everyone can see that you are busy, and you cannot walk away mid-puzzle.
  const working = panel?.kind === 'console' || panel?.kind === 'cams';
  useEffect(() => {
    stationWorld.busy = working;
    return () => { stationWorld.busy = false; };
  }, [working]);

  // Dying drops whatever you were doing.
  const wasAlive = useRef(alive);
  useEffect(() => {
    if (wasAlive.current && !alive) {
      setPanel(null);
      setDied(true);
      soundManager.playKillSound();
      score.sting('death');
    }
    wasAlive.current = alive;
  }, [alive]);

  // Someone else may fix it while you are still at the breakers.
  useEffect(() => {
    if (sabotageKind) return;
    setPanel(p => (p?.kind === 'console' && p.use === 'repair' ? null : p));
  }, [sabotageKind]);

  // ── What the keys and buttons do ──────────────────────────────────────────

  const act = useCallback((action: StationAction) => {
    const hud: HudFacts = stationWorld.hud;
    const { deadlock, players, myId, myModeRoleId } = useGameStore.getState();
    const living = !!players[myId]?.isAlive;
    const mine = stationRole(myModeRoleId);
    const now = Date.now();

    switch (action) {
      case 'use':
        if (!hud.use) return;
        if (hud.use.kind === 'button' || hud.use.kind === 'cams') setPanel({ kind: hud.use.kind });
        else setPanel({ kind: 'console', use: hud.use.kind, id: hud.use.id });
        return;
      case 'report':
        if (hud.reportId) networkManager.sendDeadlockMeeting(hud.reportId);
        return;
      case 'kill':
        if (hud.killId && deadlock.killReadyAt <= now && deadlock.abilityLeft !== 0) networkManager.sendDeadlockKill(hud.killId);
        return;
      case 'vent':
        if (stationWorld.vent) networkManager.sendDeadlockVent(null);
        else if (hud.ventId) networkManager.sendDeadlockVent(hud.ventId);
        return;
      case 'vent-prev':
      case 'vent-next': {
        const here = stationWorld.map.vents.find(v => v.id === stationWorld.vent);
        const to = action === 'vent-prev' ? here?.links[0] : here?.links[1] ?? here?.links[0];
        if (to) networkManager.sendDeadlockVent(to);
        return;
      }
      case 'ability':
        if (!living || !mine.ability || deadlock.abilityReadyAt > now || deadlock.abilityLeft === 0) return;
        switch (mine.ability.id) {
          case 'scan':
            soundManager.playScan();
            networkManager.sendDeadlockAbility();
            return;
          case 'playdead':
            stationWorld.lying = !stationWorld.lying && !stationWorld.busy;
            return;
          case 'disguise':
            setPanel(p => (p?.kind === 'faces' ? null : p?.kind === 'console' ? p : { kind: 'faces' }));
            return;
          case 'override':
            if (deadlock.sabotage) networkManager.sendDeadlockAbility();
            return;
          default:
            if (hud.aimId) networkManager.sendDeadlockAbility(hud.aimId);
        }
        return;
      case 'lights':
      case 'doors':
      case 'reactor':
        if (mine.side === 'impostor' && !deadlock.sabotage && deadlock.sabotageReadyAt <= now) {
          networkManager.sendDeadlockSabotage(action as SabotageKind);
        }
        return;
      case 'map':
        setPanel(p => (p?.kind === 'map' ? null : p?.kind === 'console' ? p : { kind: 'map' }));
        return;
      case 'chat':
        if (!living) setPanel(p => (p?.kind === 'chat' ? null : { kind: 'chat' }));
        return;
      case 'mic':
        void voiceManager.toggleMute();
        return;
      case 'close':
        setPanel(null);
        setDied(false);
    }
  }, []);

  // The map and the ghosts' chat can stay open while you walk.
  useStationControls(act, working || panel?.kind === 'button' || panel?.kind === 'faces');

  const unread = useUnreadGhostChat(panel?.kind === 'chat');
  const console_ = panel?.kind === 'console' ? getConsole(panel.id, stationWorld.map) : null;

  return createPortal(
    <div data-theme="deadlock" className="fixed inset-0 z-40 select-none overflow-hidden bg-[#04070c] font-sans text-ink">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" role="img" aria-label="The station, seen from above and behind your character" />
      {touch && <TouchStick />}
      <Hud role={role} alive={alive} touch={touch} unread={unread} onAction={act} />
      {!touch && <WalkingHint />}

      {panel?.kind === 'map' && <StationMapView role={role} onClose={close} />}
      {panel?.kind === 'button' && <EmergencyPanel onClose={close} />}
      {panel?.kind === 'cams' && <Cameras onClose={close} />}
      {panel?.kind === 'faces' && <FacePicker onClose={close} />}
      {panel?.kind === 'console' && console_ && (
        <StationTask
          key={panel.id}
          console={console_}
          kind={panel.use}
          onClose={close}
          onComplete={() => {
            if (panel.use === 'task') networkManager.sendDeadlockTask(panel.id);
            else if (panel.use === 'repair') networkManager.sendDeadlockFix();
          }}
        />
      )}
      {panel?.kind === 'chat' && !alive && (
        <div className="absolute bottom-3 right-3 top-32 z-20 flex w-[min(24rem,calc(100vw-1.5rem))] select-text flex-col">
          <DeadChat className="h-full max-w-none" />
        </div>
      )}
      {died && <DeathCard onClose={() => setDied(false)} />}
    </div>,
    document.body
  );
}

/** Runs the world and paints it, once per frame. */
function useStationView(canvasRef: React.RefObject<HTMLCanvasElement>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;

    networkManager.requestStation();
    // If that was lost, or the host was not ready for it, ask again.
    const retry = setInterval(() => {
      if (stationWorld.seq < 0) networkManager.requestStation();
    }, 1500);

    const scene = new StationScene(stationWorld);
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = performance.now();
    let stepped = 0;
    let heard = Date.now();

    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      const pose = stationWorld.step(dt);
      if (pose) networkManager.sendStationPosition(pose);

      const state = useGameStore.getState();
      const alive = !!state.players[state.myId]?.isAlive;
      if (alive && stationWorld.me.moving && stationWorld.me.gait - stepped > 62) {
        stepped = stationWorld.me.gait;
        soundManager.playStep();
      }
      for (const e of stationWorld.effects) {
        if (e.at <= heard || !(stationWorld.inSight(e.x, e.y) || !alive)) continue;
        if (e.kind === 'kill') { if (alive) soundManager.playKillSound(); }
        else soundManager.playStationEffect(e.kind);
      }
      heard = Math.max(heard, ...stationWorld.effects.map(e => e.at));

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      if (w === 0 || h === 0) return;
      scene.draw(ctx, w, h, dpr, dt, now / 1000, {
        myId: state.myId,
        alive,
        role: stationRole(state.myModeRoleId),
        players: state.players,
        deadlock: state.deadlock,
        calm: !!calm?.matches,
        speaking: voiceManager.getStatus().speaking,
      });
    };
    frame = requestAnimationFrame(paint);

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(retry);
      stationWorld.reset();
    };
  }, [canvasRef]);
}

function useStationSounds(sabotage: SabotageKind | null) {
  const before = useRef(sabotage);
  useEffect(() => {
    const was = before.current;
    before.current = sabotage;
    if (sabotage === 'lights') soundManager.playPowerDown();
    if (sabotage === 'doors') soundManager.playDoor();
    if (!sabotage && was) (was === 'doors' ? soundManager.playDoor() : soundManager.playRestored());
  }, [sabotage]);
}

/** Whether the dead have said anything since you last looked. */
function useUnreadGhostChat(open: boolean): boolean {
  const { count, myId } = useGameStore(state => ({
    count: state.messages.filter(m => m.channel === 'dead' && m.senderId !== state.myId).length,
    myId: state.myId,
  }));
  const [seen, setSeen] = useState(count);
  useEffect(() => { if (open) setSeen(count); }, [open, count, myId]);
  return !open && count > seen;
}

/** Says how to walk, until you do. */
function WalkingHint() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    if (!show) return;
    const t = setInterval(() => { if (stationWorld.me.gait > 220) setShow(false); }, 400);
    return () => clearInterval(t);
  }, [show]);
  if (!show) return null;
  return (
    <p className="pointer-events-none absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 animate-pop items-center gap-2 rounded-2xl bg-surface px-5 py-3 font-bold text-ink solid-shadow-sm">
      Walk with <Key>W</Key><Key>A</Key><Key>S</Key><Key>D</Key> or the arrow keys
    </p>
  );
}

function EmergencyPanel({ onClose }: { onClose: () => void }) {
  const deadlock = useGameStore(state => state.deadlock);
  const now = useNow(250);
  const wait = Math.max(0, Math.ceil((deadlock.buttonReadyAt - now) / 1000));
  const melting = deadlock.sabotage?.kind === 'reactor';
  const reason = deadlock.emergencyUsed ? 'You have already called your one meeting this game.'
    : melting ? 'The button is dead until the reactor is stable.'
    : wait > 0 ? `The button is recharging. ${wait}s left.`
    : `Everyone will be pulled back to ${meetingPlace(stationWorld.map)} to talk and vote. You can only do this once a game.`;
  const ready = !deadlock.emergencyUsed && !melting && wait === 0;

  return (
    <Panel label="Emergency button" title="Emergency meeting" onClose={onClose} closeLabel="Not now" className="max-w-sm">
      <div className="pb-2 text-center">
        <button
          type="button"
          autoFocus
          disabled={!ready}
          onClick={() => { networkManager.sendDeadlockMeeting(null); onClose(); }}
          aria-label="Call an emergency meeting"
          className="mx-auto grid h-40 w-40 place-items-center rounded-full bg-[#e5344a] text-white shadow-[inset_0_8px_0_#ff8f8f,0_14px_0_#6d0b1d,0_14px_0_10px_#ffc52e]
            transition-transform duration-100 active:translate-y-2.5 active:shadow-[inset_0_4px_0_#ff8f8f,0_4px_0_#6d0b1d,0_4px_0_10px_#ffc52e]
            disabled:bg-elevated disabled:text-ink-muted disabled:shadow-[0_6px_0_rgb(var(--pit))]"
        >
          <Siren size={64} strokeWidth={2.5} />
        </button>
        <p className="mt-10 leading-snug text-ink-muted">{reason}</p>
      </div>
    </Panel>
  );
}
