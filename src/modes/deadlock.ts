/**
 * Deadlock — the station mode.
 *
 * Players walk around one continuous station, work at consoles, and try not to
 * be alone with the wrong person. Impostors kill quietly and leave bodies
 * behind; anyone who finds one can call everybody together.
 *
 * Meetings reuse the existing discussion and voting phases, so the whole
 * social-deduction engine is shared with the other modes. Everything that
 * happens between meetings lives in `lib/station/`, and what each role is lives
 * in `data/stationRoles.ts`; this file deals them out and decides who has won.
 *
 * Phase flow:
 *   role_assignment → roaming → (meeting: day_discussion → voting →
 *   elimination_reveal) → roaming → … → game_over
 */
import type {
  GameModeDefinition,
  GameModeId,
  GamePhase,
  ModeRoleId,
  PlayerPayload,
  HostPrivateState,
  PlayerId,
  WinResult,
} from '../lib/types';
import { assignTasks, chooseMap } from '../data/stationMaps';
import type { StationRoleId } from '../data/stationRoles';
import { dealStationRoles, sideOf } from '../data/stationRoles';
import { createStationState } from '../lib/station/state';

const PHASES: ReadonlyArray<GamePhase> = [
  'lobby',
  'role_assignment',
  'roaming',
  'day_discussion',
  'voting',
  'elimination_reveal',
  'game_over',
];

/** Fallbacks, used when the host has not set these. */
export const TASKS_PER_CREW = 5;
export const KILL_COOLDOWN_SECONDS = 25;
export const SABOTAGE_COOLDOWN_SECONDS = 35;

/** How long each sabotage runs before it resolves on its own. */
export const SABOTAGE_DURATIONS: Record<'lights' | 'doors' | 'reactor', number> = {
  lights: 45,
  doors: 12,
  // The reactor is the only one that can lose the crew the game, so it gets
  // enough time for someone to realistically cross the station.
  reactor: 45,
};

/**
 * How many impostors to deal.
 *
 * The host's choice wins, clamped so a game is always playable: at least one
 * impostor, and never so many that they start at parity and win instantly.
 */
export function resolveImpostorCount(playerCount: number, requested?: number): number {
  const maxSafe = Math.max(1, Math.floor((playerCount - 1) / 2));
  const fallback = playerCount >= 9 ? 2 : 1;
  const wanted = requested && requested > 0 ? requested : fallback;
  return Math.min(Math.max(1, wanted), maxSafe);
}

export const deadlockMode: GameModeDefinition = {
  id: 'deadlock' as GameModeId,
  name: 'Deadlock',
  description:
    'Walk a dead station, work the consoles, and watch who is behind you. Impostors kill quietly and slip through the vents. Find a body and call everyone together.',
  minPlayers: 5,
  maxPlayers: 12,
  phases: PHASES,

  distributeRoles(playerIds, settings): Record<PlayerId, ModeRoleId> {
    const impostorCount = resolveImpostorCount(playerIds.length, settings?.deadlockImpostors);
    return dealStationRoles(playerIds, impostorCount, settings?.deadlockRoles);
  },

  buildGameStartData(playerIds, roles, settings) {
    const stationRoles = roles as Record<PlayerId, StationRoleId>;
    const impostorIds = playerIds.filter(id => sideOf(roles[id]) === 'impostor');
    const crewIds = playerIds.filter(id => sideOf(roles[id]) === 'crew');

    const tasksPerCrew = Math.max(1, settings?.deadlockTasks ?? TASKS_PER_CREW);
    const map = chooseMap(settings?.deadlockMap);

    const perPlayerPayloads: Record<PlayerId, PlayerPayload> = {};
    const taskAssignments: Record<PlayerId, string[]> = {};

    for (const id of playerIds) {
      // Only the crew work. Everyone else still sees a list, because "what are
      // your tasks?" is the first question asked in any meeting and someone
      // with no answer is caught for free — but it is labelled as cover and the
      // host will not accept any of it.
      const tasks = assignTasks(tasksPerCrew, map);
      taskAssignments[id] = tasks;

      perPlayerPayloads[id] = {
        modeRoleId: roles[id],
        assignedWord: null,
        assignedCategory: null,
        assignedNumber: null,
        commonWord: null,
        // Sent per player, so nobody learns anyone else's route.
        tasks: tasks,
        mapId: map.id,
      };
    }

    const hostPrivateState: HostPrivateState = {
      impostorIds,
      // The live station, as one string: HostPrivateState holds no nested data.
      stationJson: JSON.stringify(createStationState(playerIds, stationRoles, taskAssignments, map.id)),
      tasksTotal: crewIds.length * tasksPerCrew,
      tasksCompleted: 0,
      round: 1,
    };

    return { perPlayerPayloads, hostPrivateState };
  },

  getNextPhase(currentPhase): GamePhase {
    switch (currentPhase) {
      case 'role_assignment':
        return 'roaming';
      // A meeting runs the shared discussion/vote machinery, then everyone
      // goes back to the station.
      case 'roaming':
        return 'day_discussion';
      case 'day_discussion':
        return 'voting';
      case 'voting':
        return 'elimination_reveal';
      case 'elimination_reveal':
        return 'roaming';
      default:
        return 'game_over';
    }
  },

  processAction(_action, _currentPhase, _players, hostPrivateState): HostPrivateState {
    // Movement, kills and tasks are applied by the host as they arrive, since
    // they are continuous rather than phase-resolved.
    return hostPrivateState;
  },

  resolvePhase(_phase, _players, hostPrivateState) {
    return {
      publicPayload: {} as Record<string, string | number | boolean | null>,
      updatedPrivateState: hostPrivateState,
    };
  },

  checkWinCondition(players, hostPrivateState): WinResult | null {
    const impostorIds = (hostPrivateState.impostorIds as string[]) ?? [];
    if (impostorIds.length === 0) return null;

    const alive = Object.values(players).filter(p => p.isAlive);
    const aliveImpostors = alive.filter(p => impostorIds.includes(p.id)).length;
    const aliveOthers = alive.length - aliveImpostors;
    const name = (id: unknown) => players[String(id)]?.name ?? 'Somebody';

    // The loners come first: they only ever win at the moment it happens.
    if (hostPrivateState.jesterOut) {
      return {
        winnerId: 'station_jester',
        winnerLabel: 'The Jester',
        description: `${name(hostPrivateState.jesterOut)} wanted to be thrown out, and you did it for them.`,
      };
    }
    if (hostPrivateState.scavengerFed) {
      return {
        winnerId: 'station_scavenger',
        winnerLabel: 'The Scavenger',
        description: `${name(hostPrivateState.scavengerFed)} has been eating the evidence. All of it.`,
      };
    }

    // The crew can win without ever catching anyone, just by finishing the job.
    const tasksTotal = Number(hostPrivateState.tasksTotal ?? 0);
    const tasksCompleted = Number(hostPrivateState.tasksCompleted ?? 0);
    if (tasksTotal > 0 && tasksCompleted >= tasksTotal) {
      return {
        winnerId: 'crew',
        winnerLabel: 'The Crew',
        description: 'Every task was completed. The station is back online.',
      };
    }

    if (aliveImpostors === 0) {
      return {
        winnerId: 'crew',
        winnerLabel: 'The Crew',
        description: 'There are no impostors left alive.',
      };
    }

    if (aliveImpostors >= aliveOthers) {
      return {
        winnerId: 'impostor',
        winnerLabel: 'The Impostors',
        description: 'There are too few left to stop them. The station is lost.',
      };
    }

    // A reactor meltdown nobody stabilised in time ends it outright.
    if (hostPrivateState.reactorBlown === true) {
      return {
        winnerId: 'impostor',
        winnerLabel: 'The Impostors',
        description: 'Nobody reached the reactor in time. The station is gone.',
      };
    }

    return null;
  },
};
