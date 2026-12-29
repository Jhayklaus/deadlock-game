import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { networkManager } from '../../lib/network';
import { useGameStore } from '../../lib/store';
import type { ConnectionState } from '../../lib/types';
import { Scene } from '../art';
import { Button } from '../ui/Button';

/** Long enough that a server which is awake never gets this far. */
const SLOW_MS = 3000;

/**
 * Between the door and the lobby, while there is no room yet.
 *
 * Usually gone in a blink. But the server sleeps when nobody is playing and
 * can take most of a minute to wake, and an empty lobby with no way out of it
 * is a poor thing to show the first person there.
 */
export default function OpeningDoor() {
  const { roomCode, joinWaiting, error } = useGameStore(s => ({ roomCode: s.roomCode, joinWaiting: s.joinWaiting, error: s.error }));
  const [connection, setConnection] = useState<ConnectionState>(() => networkManager.getConnectionState());
  const [slow, setSlow] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  useEffect(() => networkManager.onConnectionChange(setConnection), []);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, []);

  // Said here in full, so it need not also pop up in the corner.
  useEffect(() => {
    if (!error) return;
    setRefused(error);
    useGameStore.getState().setError(null);
  }, [error]);

  const joining = !!roomCode;
  const awake = connection === 'online';

  const back = () => {
    networkManager.cancelEntry();
    const store = useGameStore.getState();
    // An empty code is somebody about to type one.
    store.setPendingJoinCode(refused ? '' : joining ? roomCode : null);
    store.setUiScreen('pre_join');
  };

  const title = refused ? 'Nobody\u2019s home' : joining ? 'Knocking' : 'Opening up';
  const line = refused
    ? `Room ${roomCode} did not let you in. Check the code with your host, or ask them for a new link.`
    : connection === 'offline'
      ? 'You are offline. This carries on by itself once you are back.'
      : !slow
        ? 'One moment.'
        : !awake
          ? 'The server naps when nobody is playing. Waking it can take up to a minute, so stay right here.'
          : joining && joinWaiting
            ? 'Your host has not answered yet. Still knocking.'
            : 'Nearly there.';

  return (
    <div className="mx-auto w-full max-w-md text-center">
      <div className="relative mx-auto h-[230px] w-full overflow-hidden rounded-t-[32px]">
        <Scene id="door" eager className="absolute left-1/2 top-[-100px] w-[380px] max-w-none -translate-x-1/2" />
      </div>
      <div role="status" aria-live="polite" className="rounded-[32px] bg-elevated p-6 inset-tray sm:p-8">
        <h2 className="flex items-center justify-center gap-3 font-display text-display-sm text-ink poster">
          {title}
          {!refused && <Loader2 size={28} strokeWidth={3.5} className="shrink-0 animate-spin text-accent" aria-hidden="true" />}
        </h2>
        <p className="mt-3 min-h-[3.5rem] text-lg leading-snug text-ink-muted">{line}</p>
        <Button variant={refused ? 'accent' : 'secondary'} fullWidth onClick={back} className="mt-5">
          <ArrowLeft size={20} strokeWidth={3} /> {refused ? 'Try another code' : 'Go back'}
        </Button>
      </div>
    </div>
  );
}
