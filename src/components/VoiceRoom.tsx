import { useEffect, useState } from 'react';
import { useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import { clsx } from 'clsx';
import { Mic, ExternalLink, Check, X } from 'lucide-react';
import { Button } from './ui/Button';
import { normaliseVoiceUrl, providerOf } from '../lib/voiceRoom';

/**
 * Banner shown to everyone once the host has set a voice room.
 * Compact variant is for in-game screens, where space is tight.
 */
export function VoiceRoomBar({ compact = false }: { compact?: boolean }) {
  const voiceRoomUrl = useGameStore(state => state.settings.voiceRoomUrl);
  if (!voiceRoomUrl) return null;

  const provider = providerOf(voiceRoomUrl);

  if (compact) {
    return (
      <a
        href={voiceRoomUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 items-center gap-2 rounded-2xl bg-success px-3.5 text-sm font-extrabold text-print hover:brightness-110"
        title={`Join voice on ${provider}`}
      >
        <Mic size={19} strokeWidth={2.5} />
        <span className="hidden sm:inline">Voice</span>
      </a>
    );
  }

  return (
    <div className="flex items-center gap-4 rounded-3xl bg-surface p-4 solid-shadow-sm">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-success text-print"><Mic size={24} strokeWidth={2.5} /></span>
      <p className="min-w-0 flex-1 leading-snug text-ink-muted">
        <span className="block font-bold text-ink">The voice room is open</span>
        Everyone is talking on {provider}.
      </p>
      <a
        href={voiceRoomUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl px-5 font-extrabold text-print key"
      >
        Join <ExternalLink size={18} strokeWidth={2.5} />
      </a>
    </div>
  );
}

/**
 * Host control for setting the voice room link. Edits are local until saved,
 * so a half-typed URL is never broadcast to the lobby.
 */
export function VoiceRoomSetting() {
  const { settings, isHost } = useGameStore(state => ({
    settings: state.settings,
    isHost: state.myId === state.hostId,
  }));

  const [draft, setDraft] = useState(settings.voiceRoomUrl ?? '');
  const [saved, setSaved] = useState(false);

  // Follow external changes (e.g. a host reconnecting into a running lobby).
  useEffect(() => {
    setDraft(settings.voiceRoomUrl ?? '');
  }, [settings.voiceRoomUrl]);

  if (!isHost) return null;

  const normalised = normaliseVoiceUrl(draft);
  const isInvalid = draft.trim().length > 0 && normalised === null;
  const isDirty = (normalised ?? '') !== (settings.voiceRoomUrl ?? '');

  const save = () => {
    if (isInvalid) return;
    networkManager.updateSettings({ ...settings, voiceRoomUrl: normalised });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const clear = () => {
    setDraft('');
    networkManager.updateSettings({ ...settings, voiceRoomUrl: null });
  };

  return (
    <section className="rounded-3xl bg-elevated p-5 inset-tray">
      <h3 className="text-xl font-extrabold text-ink">Voice room</h3>
      <p className="mt-1 leading-snug text-ink-muted">
        Paste a call link and everyone gets a Join button. The game cannot mute a call, so agree to go quiet when you should be asleep.
      </p>
      <div className="mt-4 flex gap-2.5">
        <input
          type="url"
          inputMode="url"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') save(); }}
          placeholder="Meet, Zoom or Discord link"
          aria-invalid={isInvalid || undefined}
          aria-label="Voice room link"
          className={clsx('h-12 min-w-0 flex-1 rounded-2xl bg-paper px-4 font-medium text-print placeholder:text-print/45', isInvalid && 'ring-4 ring-danger')}
        />
        <Button onClick={save} disabled={isInvalid || !isDirty}>{saved ? <Check size={20} strokeWidth={3} /> : 'Set'}</Button>
        {settings.voiceRoomUrl && (
          <Button onClick={clear} variant="secondary" size="icon" title="Remove voice room" aria-label="Remove voice room"><X size={20} strokeWidth={3} /></Button>
        )}
      </div>
      {isInvalid && <p className="mt-2 font-bold text-danger">That does not look like a link. It should start with https://</p>}
    </section>
  );
}
