import { useEffect } from 'react';
import { clsx } from 'clsx';
import { Mic, MicOff, Skull, Volume2 } from 'lucide-react';
import { useVoice } from '../../../hooks/useVoice';
import { voiceManager } from '../../../lib/voice';
import { useGameStore } from '../../../lib/store';
import { stationWorld } from '../../../lib/station/world';
import type { Hud } from '../../../lib/station/world';
import { hear, SILENCE } from '../../../lib/station/hearing';
import { Key } from '../../ui/Key';

/**
 * Hears the station from where you are standing.
 *
 * Whoever is in a vent, or wearing somebody else's face, is nowhere to be
 * found on this client, so there is nowhere for their voice to come from. That
 * is the wrong way to find out, so their own microphone is held off as well
 * and they are told why.
 */
export function useNearbyVoice(alive: boolean, hud: Hud) {
  const disguised = useGameStore(state => !!state.deadlock.disguise);

  useEffect(() => {
    // The dead have a channel of their own, and distance means nothing to them.
    if (!alive) return;
    voiceManager.setEars(id => {
      const them = stationWorld.actors.get(id);
      return them && stationWorld.seq >= 0 ? hear(stationWorld.geo, stationWorld.me, them, stationWorld.shutNow()) : SILENCE;
    });
    return () => voiceManager.setEars(null);
  }, [alive]);

  const why = !alive ? null
    : hud.vented ? 'Nobody can hear you in a vent'
    : disguised ? 'Your voice would give you away'
    : null;
  useEffect(() => {
    voiceManager.hold(why);
    return () => voiceManager.hold(null);
  }, [why]);
}

/** The microphone, and what it is good for right now. Nothing at all where there is no voice. */
export default function StationMic({ alive, touch }: { alive: boolean; touch: boolean }) {
  const { available, connected, channel, canPublish, muted, held, speaking, error } = useVoice();
  const myId = useGameStore(state => state.myId);
  if (!available || !connected || !channel) return null;

  if (!canPublish) {
    return (
      <span className="flex min-h-[46px] items-center gap-2.5 rounded-2xl bg-surface px-4 font-extrabold text-ink-muted solid-shadow-sm" title="Voices are off until a meeting">
        <Volume2 size={20} strokeWidth={2.5} /> <span className="sideways:sr-only">Quiet out here</span>
      </span>
    );
  }

  const live = !muted && !held;
  return (
    <button
      type="button"
      onClick={() => voiceManager.toggleMute()}
      aria-pressed={live}
      title={error ?? held ?? (alive ? 'Only people near you can hear you' : 'Only the dead can hear you')}
      className={clsx(
        'flex min-h-[46px] items-center gap-2.5 rounded-2xl px-4 font-extrabold key',
        live ? '[--key:var(--success)] text-print' : 'key-surface text-ink',
        live && speaking.includes(myId) && 'animate-pulse-glow'
      )}
    >
      {live ? <Mic size={20} strokeWidth={2.5} /> : <MicOff size={20} strokeWidth={2.5} />}
      <span className="sideways:sr-only">{error ? 'No microphone' : live ? 'Mic on' : 'Mic off'}</span>
      {!alive && <Skull size={17} strokeWidth={2.5} aria-label="to the dead" />}
      {!touch && <Key>N</Key>}
    </button>
  );
}

/** Said out loud when somebody is talking to nobody. */
export function MicHeld({ className }: { className: string }) {
  const { connected, muted, held } = useVoice();
  if (!connected || muted || !held) return null;
  return <div role="status" className={className}><MicOff size={20} strokeWidth={2.5} className="shrink-0" /> {held}</div>;
}
