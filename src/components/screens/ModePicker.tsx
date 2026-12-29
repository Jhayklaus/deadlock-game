import { useState } from 'react';
import { clsx } from 'clsx';
import { HelpCircle, KeyRound, Play, Users } from 'lucide-react';
import { syncAddressBar } from '../../lib/deepLink';
import { useGameStore } from '../../lib/store';
import type { GameModeId } from '../../lib/types';
import { GAME_NAMES, GAME_ORDER, GAME_PITCH } from '../../data/games';
import ModeGuide from '../ModeGuide';
import { getMode } from '../../modes/registry';
// Side-effect import: ensures the registry is populated before we read it.
import '../../modes/index';
import { Logo, Scene } from '../art';
import { Button } from '../ui/Button';

const HEIGHTS = ["6'6\"", "6'0\"", "5'6\"", "5'0\"", "4'6\""];

export default function ModePicker() {
  const { setSelectedMode, setUiScreen, setPendingJoinCode } = useGameStore(state => ({
    setSelectedMode: state.setSelectedMode,
    setUiScreen: state.setUiScreen,
    setPendingJoinCode: state.setPendingJoinCode,
  }));
  const [guideFor, setGuideFor] = useState<GameModeId | null>(null);

  const play = (id: GameModeId) => {
    setSelectedMode(id);
    // Put the choice in the URL, so the page can be refreshed or shared.
    syncAddressBar(id);
    setUiScreen('pre_join');
  };

  const joinWithCode = () => {
    setSelectedMode('classic_mafia');
    // Not null: there is a code, they just have not typed it yet.
    setPendingJoinCode('');
    syncAddressBar(null);
    setUiScreen('pre_join');
  };

  return (
    <div className="w-full">
      {/* The line-up */}
      <section className="relative -mt-16 overflow-hidden pt-5 md:-mt-20 md:pt-6">
        <ol aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 top-6 hidden flex-col justify-between px-5 pb-24 font-display text-sm text-ink/25 md:flex">
          {HEIGHTS.map((h, i) => (
            <li key={h} className="flex justify-between border-b-2 border-ink/10 pb-1"><span>{h}</span>{/* the sound button hangs here */ i > 0 && <span>{h}</span>}</li>
          ))}
        </ol>

        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-4 text-center">
          <h1 className="w-full max-w-[78%] md:max-w-[640px]"><Logo className="h-auto w-full" /></h1>
          <p className="mt-1 max-w-xl text-lg font-bold leading-snug text-ink md:mt-2 md:text-2xl">
            Party games for people who can keep a straight face.
          </p>
        </div>

        <Scene id="lineup" eager className="relative mx-auto -mb-[3%] mt-1 h-auto w-[150%] max-w-none -translate-x-[16.6%] [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)] sm:w-full sm:max-w-[1240px] sm:translate-x-0 md:-mt-6" />
      </section>

      {/* The table */}
      <section className="relative bg-elevated px-4 pb-10 pt-8 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-display-sm text-ink poster md:text-display">Choose your game</h2>
            <Button variant="paper" onClick={joinWithCode}>
              <KeyRound size={20} strokeWidth={2.5} /> Got a code? Join a room
            </Button>
          </div>

          <div className="grid gap-x-6 gap-y-8 md:grid-cols-6">
            {GAME_ORDER.map((id, i) => {
              const { minPlayers, maxPlayers } = getMode(id);
              return (
                <article
                  key={id}
                  data-theme={id}
                  className={clsx(
                    'group relative isolate flex flex-col overflow-hidden rounded-[32px] bg-base solid-shadow-lg',
                    'animate-pop transition-transform duration-200 focus-within:-translate-y-1 hover:-translate-y-1',
                    i < 2 ? 'md:col-span-3' : 'md:col-span-2'
                  )}
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <div className="wallpaper absolute inset-0 -z-10" />
                  <button
                    onClick={() => play(id)}
                    aria-label={`Play ${GAME_NAMES[id]}`}
                    className="flex flex-1 flex-col text-left focus-visible:outline-none"
                  >
                    <Scene
                      id={id}
                      eager={i < 2}
                      className={clsx(
                        'mx-auto h-auto transition-transform duration-500 ease-out-expo group-hover:scale-[1.05]',
                        i < 2 ? 'mt-3 w-[86%] md:w-[80%]' : 'mt-4 w-[88%] md:w-[96%]'
                      )}
                    />
                    <span className="flex flex-1 flex-col px-6 pb-2 pt-1">
                      <span className={clsx('font-display text-ink poster', i < 2 ? 'text-display-sm md:text-display' : 'text-display-sm')}>
                        {GAME_NAMES[id]}
                      </span>
                      <span className="mt-2.5 leading-snug text-ink-muted">{GAME_PITCH[id]}</span>
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 pb-7 pt-3">
                    <Button tabIndex={-1} onClick={() => play(id)}>
                      <Play size={18} className="fill-current" /> Play
                    </Button>
                    <button
                      onClick={() => setGuideFor(id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-ink underline-offset-4 hover:underline"
                    >
                      <HelpCircle size={17} strokeWidth={2.5} /> How it works
                    </button>
                    <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-bold text-ink-muted">
                      <Users size={17} strokeWidth={2.5} /> {minPlayers} to {maxPlayers}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="mt-10 text-center text-ink-muted">No app, no sign-up. Send the link and give yourself a name.</p>
        </div>
      </section>

      {guideFor && <ModeGuide modeId={guideFor} isOpen onClose={() => setGuideFor(null)} />}
    </div>
  );
}
