import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { GameState, Player, PlayerId, GamePhase, Role, GameSettings, ChatMessage, GameModeId, ModeRoleId, UiScreen, ClassicWinner, Verdict, DeadlockView, Spectator } from './types';
import { DEFAULT_STATION_MAP } from '../data/stationMaps';

interface GameActions {
  setMyId: (id: PlayerId) => void;
  setHostId: (id: PlayerId) => void;
  setRoomCode: (code: string | null) => void;
  setPendingJoinCode: (code: string | null) => void;
  setJoinWaiting: (waiting: boolean) => void;
  addPlayer: (player: Player) => void;
  updatePlayer: (id: PlayerId, updates: Partial<Player>) => void;
  removePlayer: (id: PlayerId) => void;
  setPlayers: (players: Record<PlayerId, Player>) => void;
  setSpectator: (spectator: Spectator | null) => void;
  setPhase: (phase: GamePhase) => void;
  setError: (error: string | null) => void;
  setMyRole: (role: Role, mafiaPartners?: PlayerId[]) => void;
  setAllRoles: (roles: Record<PlayerId, Role>) => void;
  setLastNightResult: (result: string) => void;
  setEliminationResult: (result: GameState['eliminationResult']) => void;
  setVoteCounts: (counts: Record<PlayerId, number>) => void;
  setGameOver: (winner: ClassicWinner, allRoles: Record<PlayerId, Role>) => void;
  resetGame: () => void;
  resetSession: () => void;
  resetForNewRoom: () => void;
  resetToLobby: () => void;
  setSettings: (settings: GameSettings) => void;
  addMessage: (message: ChatMessage) => void;
  setTimerEnd: (timestamp: number | null) => void;
  setMyDeathReason: (reason: string | null, killedBy?: string | null) => void;
  setTypingPlayers: (typingPlayers: Record<PlayerId, boolean>) => void;
  // v2: mode actions
  setGameMode: (mode: GameModeId) => void;
  setModeAssign: (payload: {
    modeRoleId: ModeRoleId;
    assignedWord: string | null;
    assignedCategory: string | null;
    assignedNumber: number | null;
    commonWord: string | null;
  }) => void;
  setWordGuessResult: (result: { guess: string; correct: boolean } | null) => void;
  setImpostorGuessPlayerId: (id: PlayerId | null) => void;
  setModeGameOver: (winnerId: string, winnerLabel: string, description: string) => void;
  clearMessages: () => void;
  // v2 UI navigation
  setUiScreen: (screen: UiScreen) => void;
  setSelectedMode: (mode: GameModeId) => void;
  setAllModeRoles: (roles: Record<PlayerId, string>) => void;
  setRound: (round: number) => void;
  setAlsoWon: (ids: PlayerId[]) => void;
  setAccused: (id: PlayerId | null) => void;
  setVerdictCounts: (counts: { guilty: number; innocent: number; cast: number; total: number }) => void;
  setMyVerdict: (verdict: Verdict | null) => void;
  setTaskProgress: (progress: { completed: number; required: number }) => void;
  bumpMyTasksDone: () => void;
  resetTasks: () => void;
  setDeadlock: (patch: Partial<import('./types').DeadlockView>) => void;
  resetDeadlock: () => void;
}

const DEFAULT_SETTINGS: GameSettings = {
  voiceRoomUrl: null,
  nightTasksEnabled: true,
  revealRoleOnElimination: false,
  // Deadlock
  deadlockImpostors: 0,
  deadlockTasks: 5,
  deadlockKillCooldown: 25,
  deadlockSabotageCooldown: 35,
  deadlockMap: DEFAULT_STATION_MAP,
  deadlockVoice: true,
  trialEnabled: true,
  defenseDuration: 30,
  verdictDuration: 30,
  dayDuration: 180,
  discussionDuration: 60,
  votingDuration: 60,
  nightDuration: 30,
  roles: {
    mafia: { count: 1, chance: 100 },
    detective: { count: 1, chance: 100 },
    doctor: { count: 1, chance: 100 },
    vigilante: { count: 1, chance: 50 },
    mayor: { count: 1, chance: 50 },
    serial_killer: { count: 1, chance: 30 },
    jester: { count: 1, chance: 30 },
    bodyguard: { count: 1, chance: 50 },
    medium: { count: 1, chance: 50 },
    // New roles default to off so existing hosts keep the setup they know.
    escort: { count: 0, chance: 100 },
    veteran: { count: 0, chance: 100 },
    lookout: { count: 0, chance: 100 },
    spy: { count: 0, chance: 100 },
    framer: { count: 0, chance: 100 },
    survivor: { count: 0, chance: 100 },
    executioner: { count: 0, chance: 100 },
    witch: { count: 0, chance: 100 },
  }
};

const DEFAULT_DEADLOCK: DeadlockView = {
  mapId: DEFAULT_STATION_MAP,
  camsLive: false,
  colors: {},
  bodies: [],
  myTasks: [],
  myTasksDone: [],
  teammates: [],
  tasksCompleted: 0,
  tasksTotal: 0,
  killReadyAt: 0,
  sabotageReadyAt: 0,
  abilityReadyAt: 0,
  abilityUntil: 0,
  abilityLeft: null,
  ventReadyAt: 0,
  ventUntil: 0,
  disguise: null,
  tagged: null,
  eaten: 0,
  appetite: 0,
  note: null,
  buttonReadyAt: 0,
  emergencyUsed: false,
  lastMeeting: null,
  sabotage: null,
};

const initialState: GameState = {
  hostId: null,
  myId: '',
  roomCode: null,
  pendingJoinCode: null,
  joinWaiting: false,
  players: {},
  spectator: null,
  phase: 'lobby',
  error: null,
  myRole: null,
  mafiaPartners: [],
  lastNightResult: '',
  eliminationResult: null,
  voteCounts: {},
  winner: null,
  allRoles: null,
  settings: DEFAULT_SETTINGS,
  messages: [],
  timerEnd: null,
  myDeathReason: null,
  myKilledBy: null,
  typingPlayers: {},
  // v2
  gameMode: 'classic_mafia',
  myModeRoleId: null,
  myAssignedWord: null,
  myAssignedCategory: null,
  myAssignedNumber: null,
  myCommonWord: null,
  wordGuessResult: null,
  impostorGuessPlayerId: null,
  // v2 UI navigation
  uiScreen: 'mode_picker' as UiScreen,
  selectedMode: 'classic_mafia' as GameModeId,
  modeWinnerId: null,
  modeWinnerLabel: null,
  modeWinnerDescription: null,
  allModeRoles: {},
  round: 1,
  alsoWon: [],
  accusedId: null,
  verdictCounts: { guilty: 0, innocent: 0, cast: 0, total: 0 },
  myVerdict: null,
  taskProgress: { completed: 0, required: 0 },
  myTasksDone: 0,
  deadlock: DEFAULT_DEADLOCK,
};

export const useGameStore = create<GameState & GameActions>()(
  persist(
    (set) => ({
      ...initialState,

      setMyId: (id) => set({ myId: id }),
      setHostId: (id) => set({ hostId: id }),
      setRoomCode: (roomCode) => set({ roomCode }),
      setPendingJoinCode: (pendingJoinCode) => set({ pendingJoinCode }),
      setJoinWaiting: (joinWaiting) => set({ joinWaiting }),
      
      addPlayer: (player) => set((state) => ({
        players: { ...state.players, [player.id]: player }
      })),

      updatePlayer: (id, updates) => set((state) => {
        const player = state.players[id];
        if (!player) return state;
        return {
          players: {
            ...state.players,
            [id]: { ...player, ...updates }
          }
        };
      }),

      removePlayer: (id) => set((state) => {
        const newPlayers = { ...state.players };
        delete newPlayers[id];
        return { players: newPlayers };
      }),

      setPlayers: (players) => set({ players }),
      setSpectator: (spectator) => set({ spectator }),
      setPhase: (phase) => set({ phase }),
      setError: (error) => set({ error }),
      
      setMyRole: (role, mafiaPartners = []) => set({ myRole: role, mafiaPartners }),
      
      setAllRoles: (allRoles) => set({ allRoles }),

      setLastNightResult: (result) => set({ lastNightResult: result }),
      setEliminationResult: (result) => set({ eliminationResult: result }),
      setVoteCounts: (voteCounts) => set({ voteCounts }),
      setMyDeathReason: (reason, killedBy = null) => set({ myDeathReason: reason, myKilledBy: killedBy }),
      
      setGameOver: (winner, allRoles) => set({ winner, allRoles, phase: 'game_over' }),

      resetGame: () => set(initialState),

      resetSession: () => {
        localStorage.removeItem('tno-game-storage');
        set((state) => ({
        ...initialState,
        myId: state.myId,
        settings: state.settings,
        // An invite link resets the session before it hands over its code, so
        // the code has to survive the reset.
        pendingJoinCode: state.pendingJoinCode,
      }))
      },

      /**
       * Clears everything belonging to a *game*, keeping who you are and how
       * you like to play.
       *
       * Opening a new room used to leave the last game's state untouched:
       * `phase` was still 'game_over', the winner was still set, and the old
       * roster — bots included — was still in `players`, so the host was added
       * alongside them. The new room then rendered the previous game's result
       * under the new mode's styling, and the only way out was clearing
       * localStorage by hand.
       */
      resetForNewRoom: () => set((state) => ({
        ...initialState,
        // Identity and preferences are not part of the game.
        myId: state.myId,
        settings: state.settings,
        gameMode: state.gameMode,
        selectedMode: state.selectedMode,
        uiScreen: state.uiScreen,
        pendingJoinCode: state.pendingJoinCode,
      })),

      resetToLobby: () => set((state) => {
        const resetPlayers = Object.entries(state.players).reduce((acc, [id, player]) => ({
          ...acc,
          [id]: { ...player, isAlive: true }
        }), {} as Record<PlayerId, Player>);

        return {
          phase: 'lobby',
          players: resetPlayers,
          myRole: null,
          mafiaPartners: [],
          myDeathReason: null,
          myKilledBy: null,
          lastNightResult: '',
          eliminationResult: null,
          voteCounts: {},
          winner: null,
          allRoles: null,
          messages: [],
          timerEnd: null,
          typingPlayers: {},
          error: null,
          // v2
          myModeRoleId: null,
          myAssignedWord: null,
          myAssignedCategory: null,
          myAssignedNumber: null,
          myCommonWord: null,
          wordGuessResult: null,
          impostorGuessPlayerId: null,
          modeWinnerId: null,
          modeWinnerLabel: null,
          modeWinnerDescription: null,
          allModeRoles: {},
          round: 1,
          alsoWon: [],
          accusedId: null,
          verdictCounts: { guilty: 0, innocent: 0, cast: 0, total: 0 },
          myVerdict: null,
          taskProgress: { completed: 0, required: 0 },
          myTasksDone: 0,
          deadlock: DEFAULT_DEADLOCK,
          uiScreen: 'in_lobby' as UiScreen,
        };
      }),

      setSettings: (settings) => set({ settings }),
      addMessage: (message) => set((state) => {
        if (state.messages.some(m => m.id === message.id)) return state;
        return { messages: [...state.messages, message] };
      }),
      setTimerEnd: (timerEnd) => set({ timerEnd }),
      setTypingPlayers: (typingPlayers) => set({ typingPlayers }),

      // v2 actions
      setGameMode: (gameMode) => set({ gameMode }),

      setModeAssign: ({ modeRoleId, assignedWord, assignedCategory, assignedNumber, commonWord }) =>
        set({ myModeRoleId: modeRoleId, myAssignedWord: assignedWord, myAssignedCategory: assignedCategory, myAssignedNumber: assignedNumber, myCommonWord: commonWord }),

      setWordGuessResult: (wordGuessResult) => set({ wordGuessResult }),

      setImpostorGuessPlayerId: (impostorGuessPlayerId) => set({ impostorGuessPlayerId }),

      setModeGameOver: (modeWinnerId, modeWinnerLabel, modeWinnerDescription) =>
        set({ phase: 'game_over', modeWinnerId, modeWinnerLabel, modeWinnerDescription }),

      clearMessages: () => set({ messages: [] }),
      setUiScreen: (uiScreen) => set({ uiScreen }),
      setSelectedMode: (selectedMode) => set({ selectedMode }),
      setAllModeRoles: (allModeRoles) => set({ allModeRoles }),
      setRound: (round) => set({ round }),
      setAlsoWon: (alsoWon) => set({ alsoWon }),
      setAccused: (accusedId) => set({ accusedId }),
      setVerdictCounts: (verdictCounts) => set({ verdictCounts }),
      setMyVerdict: (myVerdict) => set({ myVerdict }),
      setTaskProgress: (taskProgress) => set({ taskProgress }),
      bumpMyTasksDone: () => set(state => ({ myTasksDone: state.myTasksDone + 1 })),
      resetTasks: () => set({ taskProgress: { completed: 0, required: 0 }, myTasksDone: 0 }),
      setDeadlock: (patch) => set(state => ({ deadlock: { ...state.deadlock, ...patch } })),
      resetDeadlock: () => set({ deadlock: DEFAULT_DEADLOCK }),
    }),
    {
      name: 'tno-game-storage',
      version: 1,
      /**
       * Deadlock stopped being a board and became a place. A saved game from
       * before has room names where the station now expects coordinates, so
       * that slice starts clean. Everything else carries over untouched.
       */
      migrate: (saved, version) => {
        const state = saved as Partial<GameState>;
        if (version < 1) {
          state.deadlock = DEFAULT_DEADLOCK;
          // Three tasks and one impostor were the old defaults: a two-minute
          // game at walking pace, and a lost cause for one impostor among twelve.
          if (state.settings) {
            const { deadlockTasks: tasks, deadlockImpostors: impostors } = state.settings;
            state.settings = {
              ...state.settings,
              deadlockTasks: tasks === 3 ? 5 : tasks,
              deadlockImpostors: impostors === 1 ? 0 : impostors,
            };
          }
        }
        return state as GameState & GameActions;
      },
      partialize: (state) => ({
        hostId: state.hostId,
        myId: state.myId,
        roomCode: state.roomCode,
        players: state.players,
        spectator: state.spectator,
        phase: state.phase,
        myRole: state.myRole,
        mafiaPartners: state.mafiaPartners,
        lastNightResult: state.lastNightResult,
        eliminationResult: state.eliminationResult,
        // Kept across a refresh: being told how (and by whom) you died is a
        // one-shot private message, so losing it on reload loses it for good.
        myDeathReason: state.myDeathReason,
        myKilledBy: state.myKilledBy,
        winner: state.winner,
        allRoles: state.allRoles,
        settings: state.settings,
        messages: state.messages,
        timerEnd: state.timerEnd,
        // v2
        gameMode: state.gameMode,
        myModeRoleId: state.myModeRoleId,
        myAssignedWord: state.myAssignedWord,
        myAssignedCategory: state.myAssignedCategory,
        myAssignedNumber: state.myAssignedNumber,
        myCommonWord: state.myCommonWord,
        impostorGuessPlayerId: state.impostorGuessPlayerId,
        // v2 UI navigation
        uiScreen: state.uiScreen,
        selectedMode: state.selectedMode,
        modeWinnerId: state.modeWinnerId,
        modeWinnerLabel: state.modeWinnerLabel,
        modeWinnerDescription: state.modeWinnerDescription,
        allModeRoles: state.allModeRoles,
        round: state.round,
        // Persisted so a refresh mid-game does not lose the player's own
        // task list, which is only ever sent to them once.
        deadlock: state.deadlock,
      }),
    }
  )
);

/**
 * Is this the host, sitting the game out?
 *
 * They are the one person allowed to see everything, because they hold it all
 * anyway and have nothing to do with it. Losing the room to another host ends
 * that, whatever seat they had.
 */
export const isWatching = (state: Pick<GameState, 'spectator' | 'myId' | 'hostId'>): boolean =>
  !!state.spectator && state.spectator.id === state.myId && state.myId === state.hostId;
