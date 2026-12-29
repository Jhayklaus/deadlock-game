import { isWatching, useGameStore } from './lib/store';
import { lazy, useEffect, Suspense } from 'react';
import { useSoundtrack } from './hooks/useSoundtrack';
import { networkManager } from './lib/network';
import Layout from './components/Layout';
import NightPhase from './components/NightPhase';
import EliminationReveal from './components/EliminationReveal';
import TrialPhase from './components/TrialPhase';
import ModePicker from './components/screens/ModePicker';
import PreJoinCard from './components/screens/PreJoinCard';
import { getScreens } from './components/screens/screenRegistry';
import type { GamePhase } from './lib/types';

const WatchTable = lazy(() => import('./components/watching/WatchTable'));

/** Phases a watching host sees in full, on one screen, whatever the mode. */
const TABLE_PHASES: ReadonlyArray<GamePhase> = [
  'role_assignment', 'night', 'day_discussion', 'voting', 'trial_defense', 'trial_verdict', 'impostor_guess',
];

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center min-h-[300px]">
      <img src="/art/badge.webp" alt="Loading" className="h-20 w-20 animate-bob rounded-3xl" />
    </div>
  );
}

function App() {
  const { phase, myId, hostId, roomCode, players, uiScreen, gameMode, watching } = useGameStore(state => ({
    phase: state.phase,
    myId: state.myId,
    hostId: state.hostId,
    roomCode: state.roomCode,
    players: state.players,
    uiScreen: state.uiScreen,
    gameMode: state.gameMode,
    watching: isWatching(state),
  }));

  useSoundtrack();

  useEffect(() => {
    // Refreshed while still knocking: we were never let in, so there is nothing
    // to go back to but the door, with the code already in hand.
    if (uiScreen === 'in_lobby' && !hostId) {
      const store = useGameStore.getState();
      store.resetForNewRoom();
      store.setPendingJoinCode(roomCode);
      store.setUiScreen('pre_join');
    }

    const savedId = myId || undefined;
    networkManager.initialize(savedId, (id) => {
      console.log('Network initialized with ID:', id);

      // Rejoin by ROOM CODE, not by host id. They are the same until the host
      // changes, and different afterwards: the room keeps the code it was
      // opened with, while `hostId` follows whoever is running it. Passing the
      // host id meant that after a migration a refresh asked the server for a
      // room named after the new host — which does not exist — and overwrote
      // the stored code with it on the way, so the next refresh ejected the
      // player from the room for real.
      const room = roomCode ?? hostId;
      if (room && hostId && hostId !== id) {
        const myName = players[id]?.name || 'Player';
        networkManager.joinGame(room, myName);
      }
    });
  }, []);

  // Screens that are shown before entering a room
  if (uiScreen === 'mode_picker') {
    return (
      <Layout>
        <ModePicker />
      </Layout>
    );
  }

  if (uiScreen === 'pre_join') {
    return (
      <Layout>
        <PreJoinCard />
      </Layout>
    );
  }

  // In-room routing: use screen registry for mode-specific screens
  const screens = getScreens(gameMode);
  const Lobby = screens.lobby;
  const RoleReveal = screens.roleReveal;
  const DayPhase = screens.dayPhase;
  const GameOver = screens.gameOver;
  const ImpostorGuess = screens.impostorGuess;
  const Station = watching ? screens.watchStation : screens.station;
  const atTable = watching && TABLE_PHASES.includes(phase);
  const Elimination = screens.elimination ?? EliminationReveal;

  return (
    <Layout>
      <Suspense fallback={<LoadingFallback />}>
        {phase === 'lobby' && <Lobby />}
        {atTable && <WatchTable />}
        {!atTable && phase === 'role_assignment' && <RoleReveal />}
        {!atTable && phase === 'night' && <NightPhase />}
        {!atTable && (phase === 'day_discussion' || phase === 'voting') && <DayPhase />}
        {!atTable && (phase === 'trial_defense' || phase === 'trial_verdict') && <TrialPhase />}
        {phase === 'elimination_reveal' && <Elimination />}
        {phase === 'roaming' && Station && <Station />}
        {!atTable && phase === 'impostor_guess' && ImpostorGuess && <ImpostorGuess />}
        {phase === 'game_over' && <GameOver />}
      </Suspense>
    </Layout>
  );
}

export default App;
