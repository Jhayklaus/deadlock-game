import { useEffect } from 'react';
import { clsx } from 'clsx';
import { useGameStore } from '../lib/store';
import { voiceManager } from '../lib/voice';
import { useVoice } from '../hooks/useVoice';
import { Mic, MicOff, Volume2, MoonStar, Users, Skull } from 'lucide-react';

const CHANNEL_LABEL: Record<string, { label: string; icon: typeof Users; tone: string }> = {
  town: { label: 'Town', icon: Users, tone: '' },
  mafia: { label: 'Mafia', icon: MoonStar, tone: '' },
  dead: { label: 'Dead', icon: Skull, tone: '' },
};

/**
 * Keeps this player in the voice channel the game says they belong in, and
 * shows the button for it.
 *
 * Mounted once, in the frame round every screen, so that it carries on
 * underneath the ones that cover the frame up and bring a button of their own.
 */
export default function VoiceControl() {
  const { myId, room, phase, accusedId, dead, nearby } = useGameStore(state => ({
    myId: state.myId,
    // The room keeps the name it was given, whoever ends up hosting it.
    room: state.hostId && (state.roomCode ?? state.hostId),
    phase: state.phase,
    accusedId: state.accusedId,
    dead: state.players[state.myId]?.isAlive === false,
    nearby: state.settings.deadlockVoice !== false,
  }));
  // Re-ask for a grant whenever the phase changes — permissions are derived
  // from it, and tokens are deliberately short-lived. Asked again twice, since
  // the server goes by the host's word and may not have had it yet.
  const ghost = dead && phase !== 'lobby' && phase !== 'game_over';
  useEffect(() => {
    if (!room || !myId) return;
    const timers = [0, 1500, 5000].map(ms => setTimeout(() => voiceManager.sync(room, myId, ghost), ms));
    return () => timers.forEach(clearTimeout);
  }, [room, myId, phase, accusedId, ghost, nearby]);

  // Leave voice entirely when the player leaves the room.
  useEffect(() => {
    if (!room) voiceManager.leave();
  }, [room]);

  return room ? <VoiceButton /> : null;
}

/**
 * The microphone, for in-app voice.
 *
 * Renders nothing at all unless the server has LiveKit configured, so a
 * deployment without credentials simply never sees it.
 */
export function VoiceButton() {
  const myId = useGameStore(state => state.myId);
  const status = useVoice();
  if (!status.available) return null;

  // No channel means this player has no voice right now (asleep at night).
  if (!status.channel) {
    return (
      <div
        className="inline-flex h-11 items-center gap-2 rounded-2xl px-3.5 text-sm font-extrabold
          bg-elevated text-ink-muted"
        title={status.reason || 'No voice right now'}
      >
        <MicOff size={19} strokeWidth={2.5} />
        <span className="hidden sm:inline">Silent</span>
      </div>
    );
  }

  const meta = CHANNEL_LABEL[status.channel] ?? CHANNEL_LABEL.town;
  const Icon = meta.icon;
  const iAmSpeaking = status.speaking.includes(myId);
  const othersSpeaking = status.speaking.filter(id => id !== myId).length;

  // Listen-only, e.g. everyone but the accused during a defense.
  if (!status.canPublish) {
    return (
      <div
        className="inline-flex h-11 items-center gap-2 rounded-2xl px-3.5 text-sm font-extrabold
          bg-elevated text-ink"
        title={status.reason}
      >
        <Volume2 size={19} strokeWidth={2.5} className={othersSpeaking > 0 ? 'text-accent animate-pulse' : undefined} />
        <span className="hidden sm:inline">Listening</span>
      </div>
    );
  }

  return (
    <button
      onClick={() => voiceManager.toggleMute()}
      title={`${meta.label} voice — ${status.muted ? 'click to unmute' : 'click to mute'}`}
      className={clsx(
        'inline-flex h-11 items-center gap-2 rounded-2xl px-3.5 text-sm font-extrabold',
        'key',
        status.muted
          ? 'key-surface text-ink-muted'
          : '[--key:var(--success)] text-print',
        iAmSpeaking && !status.muted && 'animate-pulse-glow'
      )}
    >
      {status.muted ? <MicOff size={19} strokeWidth={2.5} /> : <Mic size={19} strokeWidth={2.5} />}
      <span className="hidden sm:inline">{meta.label}</span>
      <Icon size={16} strokeWidth={2.5} className={clsx('hidden md:inline', meta.tone)} />
      {othersSpeaking > 0 && (
        <span className="ml-0.5 w-1.5 h-1.5 rounded-full bg-print animate-pulse" />
      )}
    </button>
  );
}
