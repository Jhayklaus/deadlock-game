import { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { useGameStore } from '../lib/store';
import { voiceManager, type VoiceStatus } from '../lib/voice';
import { Mic, MicOff, Volume2, MoonStar, Users, Skull } from 'lucide-react';

const CHANNEL_LABEL: Record<string, { label: string; icon: typeof Users; tone: string }> = {
  town: { label: 'Town', icon: Users, tone: '' },
  mafia: { label: 'Mafia', icon: MoonStar, tone: '' },
  dead: { label: 'Dead', icon: Skull, tone: '' },
};

/**
 * Microphone control for in-app voice.
 *
 * Renders nothing at all unless the server has LiveKit configured, so a
 * deployment without credentials simply never sees it.
 */
export default function VoiceControl() {
  const { myId, hostId, phase, accusedId } = useGameStore(state => ({
    myId: state.myId,
    hostId: state.hostId,
    phase: state.phase,
    accusedId: state.accusedId,
  }));

  const [status, setStatus] = useState<VoiceStatus>(voiceManager.getStatus());

  useEffect(() => voiceManager.subscribe(setStatus), []);

  // Re-ask for a grant whenever the phase changes — permissions are derived
  // from it, and tokens are deliberately short-lived.
  useEffect(() => {
    if (!hostId || !myId) return;
    voiceManager.sync(hostId, myId);
  }, [hostId, myId, phase, accusedId]);

  // Leave voice entirely when the player leaves the room.
  useEffect(() => {
    if (!hostId) voiceManager.disconnect();
  }, [hostId]);

  if (!status.available || !hostId) return null;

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
