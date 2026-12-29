/**
 * Who you can be in Deadlock.
 *
 * One entry per role, read by everything that cares: the deal, the rules, the
 * buttons on screen, the role card, the settings, the guide and the bots. A new
 * role starts here, and then needs its ability writing in `StationHost`.
 *
 * Three sides. The crew win together, the impostors win together, and a neutral
 * wins alone, usually by getting everybody else to do something foolish.
 */
export type StationSide = 'crew' | 'impostor' | 'neutral';

export type StationRoleId =
  | 'station_crew'
  | 'station_engineer'
  | 'station_medic'
  | 'station_tracker'
  | 'station_sheriff'
  | 'station_jester'
  | 'station_scavenger'
  | 'station_impostor'
  | 'station_mimic'
  | 'station_cleaner';

/** How the host feels about a role: never, now and then, or every game. */
export type RoleChance = 'off' | 'maybe' | 'always';

export interface StationAbility {
  readonly id: 'scan' | 'override' | 'shield' | 'tag' | 'playdead' | 'eat' | 'disguise' | 'clean';
  /** On the button. */
  readonly label: string;
  /** What has to be in front of you, if anything. */
  readonly aim: 'nothing' | 'player' | 'body' | 'sabotage' | 'choice';
  /** Seconds between uses. */
  readonly cooldown: number;
  /** Seconds it goes on for. */
  readonly lasts?: number;
  /** How many times, and whether a new round gives them back. */
  readonly uses?: { readonly count: number; readonly per: 'round' | 'game' };
}

export interface StationRole {
  readonly id: StationRoleId;
  readonly name: string;
  readonly side: StationSide;
  /** A line for lists. */
  readonly brief: string;
  /** What the role card says to the person holding it. */
  readonly card: string;
  readonly ability: StationAbility | null;
  readonly canKill?: boolean;
  readonly canVent?: boolean;
  /** Private instructions for a bot in this seat. */
  readonly bot: string;
}

export const STATION_ROLES: Record<StationRoleId, StationRole> = {
  station_crew: {
    id: 'station_crew',
    name: 'Crew',
    side: 'crew',
    brief: 'Scans for movement nearby, through walls and vents.',
    card: 'Walk the station and finish your tasks. Report any body you find. Your motion scanner shows who is moving nearby, but not who they are.',
    ability: { id: 'scan', label: 'Scan', aim: 'nothing', cooldown: 40, lasts: 6 },
    bot: 'You are ordinary crew. Your scanner shows movement nearby but never who it is.',
  },
  station_engineer: {
    id: 'station_engineer',
    name: 'Engineer',
    side: 'crew',
    brief: 'Can use the vents for a few seconds at a time, and fix one sabotage from anywhere.',
    card: 'You are crew, and you know the ducts. You can hide in the vents for a few seconds at a time, and once a game you can fix a sabotage from wherever you are standing. If somebody sees you climb out, you will have some explaining to do.',
    ability: { id: 'override', label: 'Override', aim: 'sabotage', cooldown: 0, uses: { count: 1, per: 'game' } },
    canVent: true,
    bot: 'You are the Engineer, on the crew\'s side. You are allowed to use vents. If anyone accuses you of venting, say plainly that you are the Engineer.',
  },
  station_medic: {
    id: 'station_medic',
    name: 'Medic',
    side: 'crew',
    brief: 'Shields one person a round, and can tell how long ago a body died.',
    card: 'Get close to somebody and shield them. The next attack on them fails, and you are told it happened. You get one shield a round. When you report a body, you learn how long ago they died.',
    ability: { id: 'shield', label: 'Shield', aim: 'player', cooldown: 0, uses: { count: 1, per: 'round' } },
    bot: 'You are the Medic, on the crew\'s side. If your shield stopped an attack, the person you shielded is not an impostor, and whoever was near them might be.',
  },
  station_tracker: {
    id: 'station_tracker',
    name: 'Tracker',
    side: 'crew',
    brief: 'Tags somebody and sees where they go for the rest of the round.',
    card: 'Get close to somebody and tag them. An arrow follows them for the rest of the round, through walls and through the vents. If they die, the signal dies with them.',
    ability: { id: 'tag', label: 'Tag', aim: 'player', cooldown: 25 },
    bot: 'You are the Tracker, on the crew\'s side. You know where the person you tagged went. Use it to check their story.',
  },
  station_sheriff: {
    id: 'station_sheriff',
    name: 'Sheriff',
    side: 'crew',
    brief: 'Has one bullet a round. Shooting crew costs the Sheriff their own life.',
    card: 'You have a gun and one bullet a round. Shoot an impostor, or anyone else who is not crew, and they drop. Shoot one of your own and it is you who dies. Be sure.',
    ability: null,
    canKill: true,
    bot: 'You are the Sheriff, on the crew\'s side. If you shot somebody and lived, they were not crew.',
  },
  station_jester: {
    id: 'station_jester',
    name: 'Jester',
    side: 'neutral',
    brief: 'Wins alone by being voted out. Can lie down and play dead.',
    card: 'You win if they vote you out, and only then. So be strange. Follow people, get your story wrong, and lie down and play dead where somebody will find you. Just do not make it obvious that you want it.',
    ability: { id: 'playdead', label: 'Play dead', aim: 'nothing', cooldown: 0 },
    bot: 'You are the Jester. You win ONLY if the table votes you out. Act a little guilty: contradict yourself, be vague about where you were, defend nobody well. Never say you are the Jester and never ask to be voted for.',
  },
  station_scavenger: {
    id: 'station_scavenger',
    name: 'Scavenger',
    side: 'neutral',
    brief: 'Wins alone by eating bodies before anyone reports them.',
    card: 'You are hungry, and somebody keeps leaving food about. Red arrows lead you to every body. Eat enough of them before they are reported and you win on your own.',
    ability: { id: 'eat', label: 'Eat', aim: 'body', cooldown: 10 },
    bot: 'You are the Scavenger. You win alone by eating bodies, so you want rounds to be long and meetings to go nowhere. Never admit it.',
  },
  station_impostor: {
    id: 'station_impostor',
    name: 'Impostor',
    side: 'impostor',
    brief: 'Kills, crawls through vents and breaks the station.',
    card: 'Kill the crew without being seen. Crawl through the vents to get away, and break the station when you need a distraction. The tasks below are only a cover story.',
    ability: null,
    canKill: true,
    canVent: true,
    bot: 'You are an impostor.',
  },
  station_mimic: {
    id: 'station_mimic',
    name: 'Mimic',
    side: 'impostor',
    brief: 'An impostor who can look like anybody else for a while.',
    card: 'You are an impostor who can wear somebody else\'s face. Pick anyone on the station and you look like them, name and all, for fifteen seconds. Change where nobody is watching.',
    ability: { id: 'disguise', label: 'Disguise', aim: 'choice', cooldown: 25, lasts: 15 },
    canKill: true,
    canVent: true,
    bot: 'You are an impostor who can disguise yourself as somebody else. If people argue about who was where, blame the person whose face you wore.',
  },
  station_cleaner: {
    id: 'station_cleaner',
    name: 'Cleaner',
    side: 'impostor',
    brief: 'An impostor who can make a body disappear.',
    card: 'You are an impostor who tidies up. Stand by a body and clean it away, and there is nothing left to report. It takes as long to get ready for the next kill as if you had just done one.',
    ability: { id: 'clean', label: 'Clean', aim: 'body', cooldown: 20 },
    canKill: true,
    canVent: true,
    bot: 'You are an impostor who can make bodies disappear. If somebody is missing, act as surprised as everyone else.',
  },
};

export const SIDE_NAMES: Record<StationSide, string> = {
  crew: 'Crew', neutral: 'Neutral', impostor: 'Impostors',
};

/** Every role the host can turn off. The two plain ones are always there. */
export const OPTIONAL_ROLES: ReadonlyArray<StationRole> = Object.values(STATION_ROLES)
  .filter(r => r.id !== 'station_crew' && r.id !== 'station_impostor');

export function stationRole(id: string | null | undefined): StationRole {
  return STATION_ROLES[id as StationRoleId] ?? STATION_ROLES.station_crew;
}

export function sideOf(id: string | null | undefined): StationSide {
  return stationRole(id).side;
}

export type RoleChances = Partial<Record<StationRoleId, RoleChance>>;

export function chanceOf(chances: RoleChances | undefined, id: StationRoleId): RoleChance {
  return chances?.[id] ?? 'maybe';
}

/** Roles that could be at the table, for anyone who wants to know what to expect. */
export function rolesInPlay(chances: RoleChances | undefined): StationRole[] {
  return OPTIONAL_ROLES.filter(r => chanceOf(chances, r.id) !== 'off');
}

/** Bodies a Scavenger has to get through. */
export function appetiteFor(playerCount: number): number {
  return playerCount >= 9 ? 3 : 2;
}

const shuffle = <T,>(xs: ReadonlyArray<T>): T[] => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * Deals one role to everybody.
 *
 * "Always" roles go first and are only left out if there is no seat for them.
 * "Maybe" roles then fill what is left, up to a number that suits the table, and
 * not reliably: if everyone knew there was a Jester there would be no Jester.
 */
export function dealStationRoles(
  playerIds: ReadonlyArray<string>,
  impostorCount: number,
  chances?: RoleChances
): Record<string, StationRoleId> {
  const seats = shuffle(playerIds);
  const total = seats.length;
  const roles: Record<string, StationRoleId> = {};
  const wanted = (side: StationSide, chance: RoleChance) =>
    shuffle(OPTIONAL_ROLES.filter(r => r.side === side && chanceOf(chances, r.id) === chance).map(r => r.id));

  // Impostors. An ordinary one is as likely as any of the special ones.
  const impostors = wanted('impostor', 'always');
  impostors.push(...shuffle<StationRoleId>(['station_impostor', ...wanted('impostor', 'maybe')]));
  for (let i = 0; i < impostorCount; i++) roles[seats.pop()!] = impostors[i] ?? 'station_impostor';

  // Neutrals. In a very small game every seat matters, so only if asked for.
  const mostNeutrals = Math.min(total >= 10 ? 2 : 1, Math.max(0, seats.length - impostorCount - 2));
  const neutrals = wanted('neutral', 'always');
  if (total >= 6) {
    for (const id of wanted('neutral', 'maybe')) {
      if (neutrals.length < mostNeutrals && Math.random() < 0.65) neutrals.push(id);
    }
  }
  for (const id of neutrals.slice(0, mostNeutrals)) roles[seats.pop()!] = id;

  // Everyone else is crew, some of them with a trade.
  const specialists = wanted('crew', 'always');
  const mostSpecialists = Math.floor(seats.length * 0.6);
  for (const id of wanted('crew', 'maybe')) {
    if (specialists.length >= mostSpecialists) break;
    // A gun in a five-player game decides it on the first guess.
    if (id === 'station_sheriff' && total < 7) continue;
    if (Math.random() < 0.8) specialists.push(id);
  }
  for (const id of specialists) {
    if (seats.length === 0) break;
    roles[seats.pop()!] = id;
  }
  for (const id of seats) roles[id] = 'station_crew';
  return roles;
}
