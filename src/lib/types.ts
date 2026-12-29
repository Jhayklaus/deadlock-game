import type { RoleChances, StationRoleId } from '../data/stationRoles';

export type PlayerId = string;

export type Role =
  // Town
  | 'civilian'
  | 'detective'
  | 'doctor'
  | 'bodyguard'
  | 'vigilante'
  | 'mayor'
  | 'medium'
  | 'escort'       // blocks a target's night action
  | 'veteran'      // can go on alert and kill anyone who visits
  | 'lookout'      // sees who visited their target
  | 'spy'          // learns where the Mafia struck
  // Mafia
  | 'mafia'
  | 'framer'       // makes a target read as suspicious to the Detective
  // Neutral
  | 'serial_killer'
  | 'jester'
  | 'survivor'     // wins by being alive at the end; has limited vests
  | 'executioner'  // wins if their assigned target is voted out
  | 'witch';       // redirects another player's night action

/** Roles that win with the Town. */
export const TOWN_ROLES: ReadonlyArray<Role> = [
  'civilian', 'detective', 'doctor', 'bodyguard', 'vigilante',
  'mayor', 'medium', 'escort', 'veteran', 'lookout', 'spy',
];

/** Roles that win with the Mafia. */
export const MAFIA_ROLES: ReadonlyArray<Role> = ['mafia', 'framer'];

/** Roles that win on their own terms. */
export const NEUTRAL_ROLES: ReadonlyArray<Role> = [
  'serial_killer', 'jester', 'survivor', 'executioner', 'witch',
];

export function isTownRole(role: Role | undefined): boolean {
  return !!role && TOWN_ROLES.includes(role);
}

export function isMafiaRole(role: Role | undefined): boolean {
  return !!role && MAFIA_ROLES.includes(role);
}

// ─── v2: Game Mode System ─────────────────────────────────────────────────────

export type UiScreen = 'mode_picker' | 'pre_join' | 'in_lobby' | 'in_game';

export type GameModeId =
  | 'classic_mafia'
  | 'word_impostor'
  | 'undercover'
  | 'frequency_spy'
  | 'deadlock';

export type ModeRoleId =
  | Role
  | 'crewmate'           // word_impostor: knows the word
  | 'impostor'           // word_impostor: knows only the category
  | 'common'             // undercover: has the common word
  | 'undercover'         // undercover: has the undercover word
  | 'blank'              // undercover: has no word at all
  | 'frequency_civilian' // frequency_spy: has the target number
  | 'frequency_spy'      // frequency_spy: has a divergent number
  | StationRoleId;       // deadlock: see data/stationRoles.ts

/** Who took a classic-mafia game. */
export type ClassicWinner =
  | 'town'
  | 'mafia'
  | 'serial_killer'
  | 'jester'
  | 'survivor'
  | 'executioner'
  | 'witch';

export interface WinResult {
  readonly winnerId: string;
  readonly winnerLabel: string;
  readonly description: string;
}

// JSON-serialisable — never contains functions or class instances
export type PlayerPayload = Record<string, string | number | boolean | null | string[]>;
export type HostPrivateState = Record<string, string | number | boolean | null | string[] | Record<string, string | number>>;

export interface PhaseAction {
  readonly senderId: PlayerId;
  readonly type: string;
  readonly payload: Record<string, string | number | boolean | null>;
}

export interface GameModeDefinition {
  readonly id: GameModeId;
  readonly name: string;
  readonly description: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly phases: ReadonlyArray<GamePhase>;

  distributeRoles(
    playerIds: ReadonlyArray<PlayerId>,
    settings: GameSettings
  ): Record<PlayerId, ModeRoleId>;

  /**
   * SECRECY ENFORCEMENT POINT.
   * Returns per-player payloads (Host sends each only their own entry)
   * and hostPrivateState (never forwarded to any client).
   */
  buildGameStartData(
    playerIds: ReadonlyArray<PlayerId>,
    roles: Record<PlayerId, ModeRoleId>,
    settings: GameSettings
  ): {
    readonly perPlayerPayloads: Record<PlayerId, PlayerPayload>;
    readonly hostPrivateState: HostPrivateState;
  };

  getNextPhase(
    currentPhase: GamePhase,
    hostPrivateState: HostPrivateState,
    players: Record<PlayerId, Player>
  ): GamePhase;

  processAction(
    action: PhaseAction,
    currentPhase: GamePhase,
    players: Record<PlayerId, Player>,
    hostPrivateState: HostPrivateState
  ): HostPrivateState;

  resolvePhase(
    phase: GamePhase,
    players: Record<PlayerId, Player>,
    hostPrivateState: HostPrivateState
  ): {
    readonly publicPayload: Record<string, string | number | boolean | null>;
    readonly perPlayerPayloads?: Record<PlayerId, PlayerPayload>;
    readonly updatedPrivateState: HostPrivateState;
  };

  checkWinCondition(
    players: Record<PlayerId, Player>,
    hostPrivateState: HostPrivateState,
    lastAction?: PhaseAction
  ): WinResult | null;
}

// ─── End v2 additions ─────────────────────────────────────────────────────────

// Public player info (synced to everyone)
export interface Player {
  id: PlayerId;
  name: string;
  isHost: boolean;
  isOnline: boolean;
  isAlive: boolean;
  isBot?: boolean;
  /** Which of `FACES` they are wearing. */
  face?: number;
  // Role is NOT included here for security, or is strictly optional/local only
  role?: Role; 
  // Revealed upon death
  lastWill?: string;
}

/**
 * Someone in the room who is not in the game. Only the host can be: they run it
 * without being dealt in, and get to see all of it.
 */
export interface Spectator {
  id: PlayerId;
  name: string;
  /** Kept for them, in case they sit back down. */
  face?: number;
}

export type GamePhase =
  | 'lobby'
  | 'role_assignment'
  | 'night'
  | 'day_discussion'
  | 'voting'
  | 'trial_defense'    // the accused speaks before the verdict
  | 'trial_verdict'    // guilty / innocent / abstain
  | 'elimination_reveal'
  | 'impostor_guess'   // v2: word_impostor — voted-out impostor guesses the word
  | 'roaming'          // deadlock: free movement around the station
  | 'game_over';

export interface GameState {
  hostId: PlayerId | null;
  myId: PlayerId;
  /**
   * The code players type (or click) to join. It is the id of whoever opened
   * the room and keeps that value for the room's whole life, so after a host
   * migration it is no longer the same as `hostId`.
   */
  roomCode: string | null;
  /**
   * Room code lifted out of an invite link, waiting for the player to enter a
   * name. Not persisted — a stale one would hijack the next visit.
   */
  pendingJoinCode: string | null;
  /**
   * A join has been sent and the host has not answered yet.
   *
   * Usually instant. When the relay has gone to sleep — free hosting tiers
   * spin down after a quiet spell — the first player waits out a cold start
   * with nothing on screen to say so, which looks exactly like a broken game.
   */
  joinWaiting: boolean;
  players: Record<PlayerId, Player>;
  /** A host sitting this one out. Never also in `players`. */
  spectator: Spectator | null;
  phase: GamePhase;
  error: string | null;
  // Local player's role (private)
  myRole: Role | null;
  // For Mafia: list of other mafia IDs
  mafiaPartners: PlayerId[];
  // Result of the night phase
  lastNightResult: string;
  // Result of the elimination phase
  eliminationResult: {
    eliminatedId: PlayerId | null;
    resultText: string;
    /**
     * What the eliminated player turned out to be, already humanised
     * ("Impostor", "Undercover", "Crew"). Side modes have no classic Role, so
     * without this the reveal screen had nothing to show and fell through to
     * its "nobody was eliminated" card.
     */
    revealedRole?: string | null;
  } | null;
  // Current vote counts (for voting phase UI)
  voteCounts: Record<PlayerId, number>;
  winner: ClassicWinner | null;
  allRoles: Record<PlayerId, Role> | null;
  settings: GameSettings;
  messages: ChatMessage[];
  timerEnd: number | null;
  myDeathReason: string | null;
  /** Who killed me, for my eyes only. Null when nobody is to blame. */
  myKilledBy: string | null;
  typingPlayers: Record<PlayerId, boolean>;
  // v2: game mode fields
  gameMode: GameModeId;
  myModeRoleId: ModeRoleId | null;
  myAssignedWord: string | null;       // word_impostor / undercover: word for crewmates, null for impostors
  myAssignedCategory: string | null;  // word_impostor: category hint shown to everyone
  myAssignedNumber: number | null;     // frequency_spy: the player's secret number
  myCommonWord: string | null;         // undercover common word (for blank player context)
  wordGuessResult: { guess: string; correct: boolean } | null;
  impostorGuessPlayerId: PlayerId | null; // word_impostor: who is currently guessing
  // v2 UI navigation
  uiScreen: UiScreen;
  selectedMode: GameModeId; // mode chosen on ModePicker (host flow only)
  // v2 mode game-over fields (stored so GameOver screens can display them)
  modeWinnerId: string | null;
  modeWinnerLabel: string | null;
  modeWinnerDescription: string | null;
  // v2 mode roles revealed at game over (for all players)
  allModeRoles: Record<PlayerId, string>;
  // Current discussion round, 1-based (non-classic modes loop over rounds)
  round: number;
  // Neutral roles that met their own goal, revealed at game over
  alsoWon: PlayerId[];
  // Trial state (classic mafia)
  accusedId: PlayerId | null;
  verdictCounts: { guilty: number; innocent: number; cast: number; total: number };
  myVerdict: Verdict | null;
  // Night tasks
  taskProgress: { completed: number; required: number };
  myTasksDone: number;
  // Deadlock (map mode)
  deadlock: DeadlockView;
}

/**
 * The slow facts about a Deadlock round: what is broken, what is left to do.
 *
 * Where people are standing is deliberately not here. It changes many times a
 * second and lives in `lib/station/world.ts`.
 */
export interface DeadlockView {
  mapId: string;
  /** Somebody is at the cameras. */
  camsLive: boolean;
  /** Suit colour per player, as an index into the palette. */
  colors: Record<PlayerId, number>;
  /** Bodies not yet reported. */
  bodies: Array<{ playerId: PlayerId; x: number; y: number }>;
  /** Console ids this player has been given. An impostor's are only cover. */
  myTasks: string[];
  myTasksDone: string[];
  /** Fellow impostors, and whatever name one of them is going by. Empty for everyone else. */
  teammates: PlayerId[];
  /** Station-wide task progress. */
  tasksCompleted: number;
  tasksTotal: number;
  /** Times below are epoch ms on this computer's clock. */
  killReadyAt: number;
  sabotageReadyAt: number;
  /** This role's own ability: when it is ready, and how long it is still running. */
  abilityReadyAt: number;
  abilityUntil: number;
  /** Uses left, or null if there is no limit. */
  abilityLeft: number | null;
  /** An engineer's turn in the vents. */
  ventReadyAt: number;
  ventUntil: number;
  /** Whose face a Mimic is wearing. */
  disguise: PlayerId | null;
  /** Who a Tracker has tagged, by the name they were going by. */
  tagged: PlayerId | null;
  /** A Scavenger's progress. */
  eaten: number;
  appetite: number;
  /** Something only this player has been told. */
  note: { text: string; at: number } | null;
  buttonReadyAt: number;
  /** Whether this player has spent their emergency meeting. */
  emergencyUsed: boolean;
  /** Who called the meeting, and why. */
  lastMeeting: { callerId: PlayerId; bodyId: PlayerId | null; place: string; at: number } | null;
  /** The sabotage currently running, if any. */
  sabotage: ActiveSabotage | null;
}

/** The three things an impostor can break. */
export type SabotageKind = 'lights' | 'doors' | 'reactor';

export interface ActiveSabotage {
  readonly kind: SabotageKind;
  /** Doors only: the room that is sealed. */
  readonly roomId: string | null;
  readonly endsAt: number;
}

/** A juror's call during a trial. */
export type Verdict = 'guilty' | 'innocent' | 'abstain';

export interface GameSettings {
  // ── Deadlock ───────────────────────────────────────────────────────────────
  /** How many impostors are dealt; 0 decides by table size. Bounded by the player count at deal time. */
  deadlockImpostors?: number;
  /** Tasks dealt to each crewmate. */
  deadlockTasks?: number;
  /** Seconds an impostor waits between kills. */
  deadlockKillCooldown?: number;
  /** Seconds an impostor waits between sabotages. */
  deadlockSabotageCooldown?: number;
  /** Which special roles may be dealt. Anything missing is a "maybe". */
  deadlockRoles?: RoleChances;
  /** A map's id, or `surprise` for a different one each game. */
  deadlockMap?: string;
  /** Whether people can talk out on the station, to whoever is near enough. On unless turned off. */
  deadlockVoice?: boolean;

  /** Give players with no night action a small task to do. Classic Mafia only. */
  nightTasksEnabled?: boolean;
  /** Put the accused on trial before eliminating them. Classic Mafia only. */
  trialEnabled?: boolean;
  /**
   * Announce what the eliminated player was on the reveal card.
   *
   * Off by default: not revealing is the harder, more interesting variant —
   * the town has to argue about whether the lynch was right instead of being
   * told. The win announcement still ends the game, so nothing is lost when
   * the last impostor goes.
   */
  revealRoleOnElimination?: boolean;
  /** Seconds the accused gets to defend themselves. */
  defenseDuration?: number;
  /** Seconds the jury gets to return a verdict. */
  verdictDuration?: number;
  /**
   * External voice room (Meet / Zoom / Discord) the host pastes in the lobby.
   * Null when none is set. Muting is on the honour system here — the game
   * cannot control an external call.
   */
  voiceRoomUrl?: string | null;
  dayDuration: number; // seconds
  discussionDuration: number; // seconds
  votingDuration: number; // seconds
  nightDuration: number; // seconds
  roles: {
    mafia: { count: number; chance: number };
    detective: { count: number; chance: number };
    doctor: { count: number; chance: number };
    vigilante: { count: number; chance: number };
    mayor: { count: number; chance: number };
    serial_killer: { count: number; chance: number };
    jester: { count: number; chance: number };
    bodyguard: { count: number; chance: number };
    medium: { count: number; chance: number };
    escort: { count: number; chance: number };
    veteran: { count: number; chance: number };
    lookout: { count: number; chance: number };
    spy: { count: number; chance: number };
    framer: { count: number; chance: number };
    survivor: { count: number; chance: number };
    executioner: { count: number; chance: number };
    witch: { count: number; chance: number };
  };
}

export interface ChatMessage {
  id: string;
  senderId: PlayerId;
  senderName: string;
  content: string;
  timestamp: number;
  isSystem?: boolean;
  channel?: 'global' | 'mafia' | 'dead';
  recipientId?: PlayerId; // For whispers
}

// Network Message Types
export type MessageType =
  | 'JOIN'
  | 'PICK_FACE'
  | 'WELCOME'
  | 'PLAYER_UPDATE'
  | 'GAME_START'
  | 'ROLE_ASSIGN'
  | 'NIGHT_ACTION'
  | 'PHASE_CHANGE'
  | 'VOTE'
  | 'VOTE_UPDATE'
  | 'GAME_OVER'
  | 'CHAT_MESSAGE'
  | 'LOBBY_CLOSED'
  | 'UPDATE_LAST_WILL'
  | 'WHISPER'
  | 'DEATH_INFO'
  | 'KICK_PLAYER'
  | 'TYPING'
  | 'SETTINGS_UPDATE' // host → all: live lobby settings change
  | 'VERDICT'         // juror → host
  | 'VERDICT_UPDATE'  // host → all: running tally
  | 'DEADLOCK_STATE'  // host → all: bodies, sabotage, task progress
  | 'DL_YOU'          // host → one: their own cooldowns, tasks and position
  | 'DL_POS'          // player → host: where I am now
  | 'DL_TICK'         // host → all: where everybody visible is
  | 'DL_GHOSTS'       // host → the dead: where the other dead are
  | 'DL_SCAN'         // host → one: movement picked up by their scan
  | 'DL_TRACK'        // host → one: where the person they tagged is
  | 'DL_NOTE'         // host → one: something only they get to know
  | 'DL_FX'           // host → whoever can see it: something happened at a spot
  | 'DL_CALL'         // host → all: a meeting was called, and why
  | 'TASK_COMPLETE'   // player → host: finished a night task
  | 'TASK_PROGRESS'   // host → all: town-wide task progress
  | 'MODE_ASSIGN'   // v2: per-player mode payload (sent individually, never broadcast)
  | 'MODE_ACTION'   // v2: player → host generic action
  | 'MODE_RESULT';  // v2: host → all result broadcast

export interface BaseMessage {
  type: MessageType;
  senderId: PlayerId;
}

export interface ChatMessagePayload extends BaseMessage {
  type: 'CHAT_MESSAGE';
  payload: ChatMessage;
}

export interface JoinMessage extends BaseMessage {
  type: 'JOIN';
  payload: { name: string };
}

/** A guest asking the host for a face. The host says yes unless somebody has it. */
export interface PickFaceMessage extends BaseMessage {
  type: 'PICK_FACE';
  payload: { face: number };
}

/** How the client's socket is doing, surfaced in the header. */
export type ConnectionState = 'connecting' | 'online' | 'reconnecting' | 'offline';

export interface WelcomeMessage extends BaseMessage {
  type: 'WELCOME';
  payload: {
    hostId: PlayerId;
    players: Record<PlayerId, Player>;
    spectator: Spectator | null;
    phase: GamePhase;
    settings: GameSettings;
    gameMode: GameModeId;
  };
}

export interface PlayerUpdateMessage extends BaseMessage {
  type: 'PLAYER_UPDATE';
  payload: { players: Record<PlayerId, Player>; spectator: Spectator | null };
}

export interface GameStartMessage extends BaseMessage {
  type: 'GAME_START';
  payload: {
    settings: GameSettings;
    gameMode: GameModeId;
  };
}

export interface RoleAssignMessage extends BaseMessage {
  type: 'ROLE_ASSIGN';
  payload: {
    role: Role;
    mafiaPartners?: PlayerId[]; // Only sent to Mafia
  };
}

export type NightActionType =
  | 'KILL'        // mafia, vigilante, serial killer
  | 'SAVE'        // doctor
  | 'INVESTIGATE' // detective
  | 'PROTECT'     // bodyguard
  | 'ROLEBLOCK'   // escort
  | 'FRAME'       // framer
  | 'ALERT'       // veteran — targets themselves
  | 'WATCH'       // lookout
  | 'VEST'        // survivor — targets themselves
  | 'CONTROL';    // witch — needs secondTargetId

export interface NightActionMessage extends BaseMessage {
  type: 'NIGHT_ACTION';
  payload: {
    action: NightActionType;
    targetId: PlayerId;
    /** Witch only: where the controlled player's action is redirected. */
    secondTargetId?: PlayerId;
  };
}

export interface PhaseChangeMessage extends BaseMessage {
  type: 'PHASE_CHANGE';
  payload: {
    phase: GamePhase;
    payload?: any; // Optional payload for specific phases (e.g. night results)
    timerEnd?: number;
  };
}

export interface VoteMessage extends BaseMessage {
  type: 'VOTE';
  payload: {
    targetId: PlayerId | null; // null = skip vote
  };
}

export interface VoteUpdateMessage extends BaseMessage {
  type: 'VOTE_UPDATE';
  payload: {
    voteCounts: Record<PlayerId, number>;
  };
}

export interface GameOverMessage extends BaseMessage {
  type: 'GAME_OVER';
  payload: {
    winner: ClassicWinner;
    roles: Record<PlayerId, Role>;
    /** Neutral roles that also achieved their own goal this game. */
    alsoWon?: PlayerId[];
  };
}

export interface LobbyClosedMessage extends BaseMessage {
  type: 'LOBBY_CLOSED';
}

export interface UpdateLastWillMessage extends BaseMessage {
  type: 'UPDATE_LAST_WILL';
  payload: {
    content: string;
  };
}

export interface WhisperMessage extends BaseMessage {
  type: 'WHISPER';
  payload: ChatMessage;
}

export interface DeathInfoMessage extends BaseMessage {
  type: 'DEATH_INFO';
  payload: {
    reason: string;
    /**
     * Who did it, already resolved to names.
     *
     * Sent to the victim alone and shown only on their own screen — never
     * posted into dead chat, because a living Medium reads that channel and
     * would otherwise be handed the Mafia for free every single night.
     */
    killedBy?: string | null;
  };
}

export interface KickPlayerMessage extends BaseMessage {
  type: 'KICK_PLAYER';
  payload: {};
}

/**
 * Lobby settings changed on the host. Previously settings only reached players
 * on WELCOME and GAME_START, so anything the host changed after people joined
 * stayed invisible until the game began.
 */
export interface SettingsUpdateMessage extends BaseMessage {
  type: 'SETTINGS_UPDATE';
  payload: {
    settings: GameSettings;
  };
}

export interface VerdictMessage extends BaseMessage {
  type: 'VERDICT';
  payload: { verdict: Verdict };
}

export interface VerdictUpdateMessage extends BaseMessage {
  type: 'VERDICT_UPDATE';
  payload: {
    guilty: number;
    innocent: number;
    /** How many jurors have returned a verdict so far. */
    cast: number;
    total: number;
  };
}

export interface DeadlockStateMessage extends BaseMessage {
  type: 'DEADLOCK_STATE';
  payload: {
    mapId: string;
    colors: Record<PlayerId, number>;
    bodies: Array<{ playerId: PlayerId; x: number; y: number }>;
    tasksCompleted: number;
    tasksTotal: number;
    /** Somebody is watching the cameras. Not who. */
    camsLive: boolean;
    sabotage: { kind: SabotageKind; roomId: string | null; endsIn: number } | null;
  };
}

/** One player's own view. Every duration is milliseconds from now. */
export interface StationYouMessage extends BaseMessage {
  type: 'DL_YOU';
  payload: {
    seq: number;
    x: number;
    y: number;
    vent: string | null;
    tasks: string[];
    done: string[];
    teammates: PlayerId[];
    killIn: number;
    sabotageIn: number;
    abilityIn: number;
    abilityFor: number;
    abilityLeft: number | null;
    ventIn: number;
    ventFor: number;
    disguise: PlayerId | null;
    tagged: PlayerId | null;
    eaten: number;
    appetite: number;
    buttonIn: number;
    emergencyUsed: boolean;
  };
}

export interface StationPositionMessage extends BaseMessage {
  type: 'DL_POS';
  payload: { s: number; x: number; y: number; f: number; a: number };
}

/** id, x, y, facing in degrees, action. A tuple because it is sent constantly. */
export type StationRow = readonly [string, number, number, number, number];

export interface StationTickMessage extends BaseMessage {
  type: 'DL_TICK' | 'DL_GHOSTS';
  payload: { t: number; p: ReadonlyArray<StationRow> };
}

export interface StationScanMessage extends BaseMessage {
  type: 'DL_SCAN';
  /** Flat x,y pairs. No names, because the scanner has none. */
  payload: { blips: number[] };
}

export interface StationTrackMessage extends BaseMessage {
  type: 'DL_TRACK';
  payload: { x: number; y: number };
}

export interface StationNoteMessage extends BaseMessage {
  type: 'DL_NOTE';
  payload: { text: string };
}

export type StationEffect = 'vent' | 'kill' | 'shot' | 'shield' | 'morph' | 'gone';

export interface StationFxMessage extends BaseMessage {
  type: 'DL_FX';
  payload: { kind: StationEffect; x: number; y: number };
}

export interface StationCallMessage extends BaseMessage {
  type: 'DL_CALL';
  payload: { callerId: PlayerId; bodyId: PlayerId | null; place: string };
}

export interface TaskCompleteMessage extends BaseMessage {
  type: 'TASK_COMPLETE';
  payload: { taskId: string };
}

export interface TaskProgressMessage extends BaseMessage {
  type: 'TASK_PROGRESS';
  payload: {
    completed: number;
    /** Tasks needed for the town to earn its bonus tonight. */
    required: number;
  };
}

export interface TypingMessage extends BaseMessage {
  type: 'TYPING';
  payload: {
    isTyping: boolean;
  };
}

// v2 messages ─────────────────────────────────────────────────────────────────

export interface ModeAssignMessage extends BaseMessage {
  type: 'MODE_ASSIGN';
  payload: {
    modeId: GameModeId;
    modeRoleId: ModeRoleId;
    assignedWord: string | null;
    assignedCategory: string | null;
    assignedNumber: number | null;
    commonWord: string | null;
    /** Deadlock: the consoles this player has been given. Sent per player. */
    tasks?: string[];
  };
}

export interface ModeActionMessage extends BaseMessage {
  type: 'MODE_ACTION';
  payload: {
    actionType: string;
    actionPayload: Record<string, string | number | boolean | null>;
  };
}

export interface ModeResultMessage extends BaseMessage {
  type: 'MODE_RESULT';
  payload: {
    resultType: string;
    publicPayload: Record<string, string | number | boolean | null>;
  };
}

export type NetworkMessage =
  | JoinMessage
  | PickFaceMessage
  | WelcomeMessage
  | PlayerUpdateMessage
  | GameStartMessage
  | RoleAssignMessage
  | NightActionMessage
  | PhaseChangeMessage
  | VoteMessage
  | VoteUpdateMessage
  | GameOverMessage
  | ChatMessagePayload
  | LobbyClosedMessage
  | UpdateLastWillMessage
  | WhisperMessage
  | DeathInfoMessage
  | KickPlayerMessage
  | TypingMessage
  | SettingsUpdateMessage
  | VerdictMessage
  | VerdictUpdateMessage
  | TaskCompleteMessage
  | TaskProgressMessage
  | DeadlockStateMessage
  | StationYouMessage
  | StationPositionMessage
  | StationTickMessage
  | StationScanMessage
  | StationTrackMessage
  | StationNoteMessage
  | StationFxMessage
  | StationCallMessage
  | ModeAssignMessage
  | ModeActionMessage
  | ModeResultMessage;
