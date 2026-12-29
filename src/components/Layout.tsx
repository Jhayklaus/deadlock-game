import { ReactNode, useEffect } from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, X } from 'lucide-react';
import { useGameStore } from '../lib/store';
import { Timer } from './Timer';
import CheatSheet from './CheatSheet';
import { HowToPlayButton } from './ModeGuide';
import { VoiceRoomBar } from './VoiceRoom';
import VoiceControl from './VoiceControl';
import SoundToggle from './SoundToggle';
import ConnectionBadge from './ConnectionBadge';
import ExitButton from './ExitButton';
import { GAME_NAMES } from '../data/games';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { error, hostId, gameMode, selectedMode, phase, round, uiScreen, pendingJoinCode } = useGameStore(state => ({
    error: state.error,
    hostId: state.hostId,
    gameMode: state.gameMode,
    selectedMode: state.selectedMode,
    phase: state.phase,
    round: state.round,
    uiScreen: state.uiScreen,
    pendingJoinCode: state.pendingJoinCode,
  }));

  const home = uiScreen === 'mode_picker';
  // Somebody typing in a code has not been told which game it is for.
  const unknown = uiScreen === 'pre_join' && pendingJoinCode === '';
  const game = uiScreen === 'pre_join' ? selectedMode : gameMode;
  // The town is a different place after dark.
  const night = !home && uiScreen !== 'pre_join' && game === 'classic_mafia' && phase === 'night';
  const theme = home || unknown ? 'home' : night ? 'classic_night' : game;

  // On the document rather than a wrapper, so dialogs and the chat drawer, which
  // are attached to the page itself, are painted in the same room.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Every screen starts at its top. The browser would otherwise keep whatever
  // place the last one was scrolled to, and deal your card half out of sight.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [uiScreen, phase]);

  // Side modes loop over numbered rounds; classic tracks day/night instead.
  const showRound =
    !home &&
    gameMode !== 'classic_mafia' &&
    phase !== 'lobby' &&
    phase !== 'game_over' &&
    phase !== 'role_assignment';

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-base font-sans transition-colors duration-700 text-ink selection:bg-accent selection:text-print">
      <div className="wallpaper pointer-events-none fixed inset-0 z-0" />

      <header className={clsx(
        'relative z-20 flex w-full items-center gap-3 px-4 py-3 md:px-8 md:py-4',
        home ? 'justify-end' : 'justify-between'
      )}>
        {!home && (
          <div className="flex min-w-0 items-center gap-3">
            <img src="/art/badge.webp" alt="" width={256} height={256} className="h-12 w-12 shrink-0 rounded-2xl solid-shadow-sm md:h-14 md:w-14" />
            <h1 className="font-display text-sm leading-tight text-ink poster sm:text-xl md:text-2xl">
              {unknown ? 'Mafieux' : GAME_NAMES[game]}
            </h1>
          </div>
        )}

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          {/* Only visible when the connection is not healthy. */}
          <ConnectionBadge />

          {showRound && (
            <p className="hidden items-baseline gap-1.5 rounded-2xl bg-elevated px-4 py-2.5 text-sm font-bold inset-tray sm:flex">
              Round <span className="font-display text-accent">{round}</span>
            </p>
          )}

          <SoundToggle />

          {/* In-app voice, when the server has it configured. Renders
              nothing otherwise. */}
          <VoiceControl />

          {/* Quick re-join for an external voice room, if the host set one. */}
          <VoiceRoomBar compact />

          {/* Walkthrough for the active mode — also shows itself the first
              time a player reaches a lobby for a mode they have not seen.
              Hidden where no game has been chosen yet. */}
          {!home && !unknown && (
            <HowToPlayButton
              modeId={game}
              autoOpenInLobby={uiScreen === 'in_lobby' && phase === 'lobby'}
            />
          )}

          {/* The role cheat sheet lists Mafia roles, so it only belongs in
              classic. It was previously shown in every mode. */}
          {!home && !unknown && game === 'classic_mafia' && <CheatSheet />}

          {!!hostId && <ExitButton />}
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="fixed right-4 top-20 z-50 flex max-w-sm items-center gap-3 rounded-2xl bg-paper p-4 text-print solid-shadow animate-in fade-in slide-in-from-right-4 duration-300 md:right-8"
        >
          <AlertTriangle className="shrink-0 text-[#d3243c]" size={24} strokeWidth={2.5} />
          <p className="font-bold leading-snug">{error}</p>
          <button
            onClick={() => useGameStore.getState().setError(null)}
            className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-print/10"
            aria-label="Dismiss error"
          >
            <X size={18} strokeWidth={3} />
          </button>
        </div>
      )}

      {/* Nothing here may scroll by itself, or the clock and the chat stop sticking. */}
      <main className="relative z-10 flex w-full flex-1 flex-col">
        <div className={clsx('flex w-full flex-1 flex-col items-center', home ? 'px-0' : 'px-4 pb-6 pt-1 md:px-8')}>
          <div className="sticky top-2 z-30">
            <Timer className="mb-5" />
          </div>
          <div className="flex w-full flex-1 flex-col items-center justify-center">
            {children}
          </div>
        </div>
      </main>

      <footer className="relative z-20 px-4 pb-24 pt-6 text-center text-sm text-ink-muted lg:pb-6">
        Mafieux 0.4, made by{' '}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="http://github.com/jhayklaus"
          className="inline-block min-h-[32px] py-1 font-bold underline underline-offset-4 hover:text-accent"
        >
          Jhayklaus
        </a>
      </footer>
    </div>
  );
}
