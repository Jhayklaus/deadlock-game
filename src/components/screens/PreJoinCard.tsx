import { useState } from 'react';
import { clsx } from 'clsx';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import { networkManager } from '../../lib/network';
import { syncAddressBar } from '../../lib/deepLink';
import { FACES, saveFace, savedFace } from '../../lib/faces';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { segItem, segTray } from '../ui/segments';
import { FaceArt, Scene } from '../art';
import FacePicker from '../game/FacePicker';

/** Somebody is behind the door, and wants to know who is asking. */
export default function PreJoinCard() {
  const { selectedMode, setUiScreen, pendingJoinCode } = useGameStore(state => ({
    selectedMode: state.selectedMode,
    setUiScreen: state.setUiScreen,
    pendingJoinCode: state.pendingJoinCode,
  }));

  const [playerName, setPlayerName] = useState('');
  const [face, setFace] = useState(() => savedFace() ?? Math.floor(Math.random() * FACES.length));
  const [picking, setPicking] = useState(false);
  // An invite link arrives with the code already filled in, so the only thing
  // left to ask for is a name. An empty code means they are about to type one.
  const [joinCode, setJoinCode] = useState(pendingJoinCode ?? '');
  const [tab, setTab] = useState<'host' | 'join'>(pendingJoinCode !== null ? 'join' : 'host');

  const invited = !!pendingJoinCode;
  const justCode = pendingJoinCode === '';
  const name = playerName.trim();
  const ready = !!name && (tab === 'host' || !!joinCode.trim());

  const enter = () => {
    if (!ready) return;
    saveFace(face);
    if (tab === 'host') {
      // Set gameMode in store first (startGame() reads store.gameMode to set activeModeId)
      useGameStore.getState().setGameMode(selectedMode);
      networkManager.hostGame(name);
      // hostGame assigns the code asynchronously; the lobby syncs the URL once
      // it has one.
    } else {
      const code = joinCode.trim().toUpperCase();
      networkManager.joinGame(code, name);
      // The mode shown here is only the link's label. The host's first broadcast
      // is authoritative and will correct it if the link was mislabelled.
      syncAddressBar(selectedMode, code);
    }
    useGameStore.getState().setPendingJoinCode(null);
    setUiScreen('in_lobby');
  };

  const leave = () => {
    // Leaving on purpose gives up the invite, so a later visit to the
    // picker is not silently steered by a stale code.
    useGameStore.getState().setPendingJoinCode(null);
    syncAddressBar(null);
    setUiScreen('mode_picker');
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <button onClick={leave} className="-ml-2 mb-3 flex min-h-[44px] items-center gap-2 px-2 font-bold text-ink hover:text-accent">
        <ArrowLeft size={20} strokeWidth={3} />
        {invited ? 'Browse other games' : justCode ? 'Back to the games' : 'Change game'}
      </button>

      <div className="grid items-end gap-x-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* On a phone, only the part of the door with eyes in it. */}
        <div className="relative mx-auto h-[190px] w-full max-w-[460px] overflow-hidden rounded-t-[32px] sm:h-[230px] lg:h-auto lg:overflow-visible lg:rounded-none">
          <Scene id="door" eager className="absolute left-[42%] top-[-92px] w-[330px] max-w-none -translate-x-1/2 sm:top-[-100px] sm:w-[380px] lg:static lg:w-full lg:translate-x-0" />
          <p className="absolute right-0 top-0 rounded-3xl rounded-bl-md bg-paper px-5 py-3 font-display text-lg text-print solid-shadow-sm animate-pop sm:right-3 lg:-right-[14%] lg:top-[5%] lg:text-2xl">
            {invited ? 'You\u2019re expected.' : 'Who\u2019s asking?'}
          </p>
        </div>

        <form
          onSubmit={e => { e.preventDefault(); enter(); }}
          className="relative z-10 rounded-[32px] bg-elevated p-5 inset-tray sm:p-8"
        >
          <h2 className="mb-5 font-display text-display-sm text-ink poster sm:text-display">
            {invited ? <>Room {pendingJoinCode}</> : justCode ? 'Join a room' : tab === 'host' ? 'Open a room' : 'Join a room'}
          </h2>

          {/* Hosting or joining. Pointless when a link already decided which room:
              offering to host to an invited player is how you end up
              with two half-full rooms. */}
          {!invited && !justCode && (
            <div role="group" aria-label="Host or join" className={clsx(segTray, 'mb-6')}>
              {([['host', 'Host a game'], ['join', 'Join a game']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={tab === value}
                  onClick={() => setTab(value)}
                  className={segItem(tab === value, 'flex-1')}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-end gap-4">
            <button
              type="button"
              onClick={() => setPicking(p => !p)}
              aria-expanded={picking}
              aria-label={`Your face: ${FACES[face].label}. Change it`}
              className="group relative shrink-0"
            >
              <FaceArt face={face} className="h-[92px] w-[92px] rounded-3xl ring-4 ring-paper transition-transform group-hover:-rotate-3 sm:h-[104px] sm:w-[104px]" />
              <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-accent px-3 py-0.5 text-sm font-extrabold text-print">
                {picking ? 'Done' : 'Change'}
              </span>
            </button>
            <label className="block min-w-0 flex-1">
              <span className="mb-2 block font-bold text-ink">Your name</span>
              <Input
                value={playerName}
                onChange={e => setPlayerName(e.target.value)}
                placeholder="e.g. John Doe"
                maxLength={20}
                autoComplete="nickname"
                autoFocus
              />
            </label>
          </div>

          {picking && <FacePicker value={face} onPick={setFace} className="mt-7 animate-in fade-in duration-200" />}

          {tab === 'join' && !invited && (
            <label className="mt-7 block">
              <span className="mb-2 block font-bold text-ink">Room code</span>
              <Input
                value={joinCode}
                onChange={e => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ROOM CODE"
                autoComplete="off"
                autoCapitalize="characters"
                className="text-center font-display uppercase placeholder:font-display"
              />
            </label>
          )}

          <Button type="submit" size="lg" fullWidth disabled={!ready} className="mt-8">
            {tab === 'host' ? 'Create room' : invited ? 'Enter room' : 'Join room'}
            <ArrowRight size={24} strokeWidth={3} />
          </Button>
          <p className="mt-4 text-center text-sm text-ink-muted">
            {tab === 'host'
              ? 'You get a link to send your friends.'
              : invited ? 'Pick a name and you\u2019re in.' : 'Ask the host for the code. It is on their screen.'}
          </p>
        </form>
      </div>
    </div>
  );
}
