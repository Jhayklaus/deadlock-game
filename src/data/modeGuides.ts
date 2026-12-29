/**
 * Per-mode walkthroughs for players meeting a game for the first time.
 *
 * Each guide is a short sequence of steps covering the goal, what you are
 * given, how a round runs, and how the game is actually won. Rules here must
 * track the mode definitions in src/modes/ — in particular that side modes
 * run over MULTIPLE rounds and do not end on the first elimination.
 */
import type { GameModeId } from '../lib/types';

/** Icon keys, resolved to Lucide components in ModeGuide.tsx. */
export type GuideIcon =
  | 'users'
  | 'moon'
  | 'sun'
  | 'vote'
  | 'trophy'
  | 'lightbulb'
  | 'eye'
  | 'message'
  | 'key'
  | 'radio'
  | 'skull'
  | 'repeat';

export interface GuideExample {
  readonly label: string;
  readonly lines: ReadonlyArray<string>;
}

export interface GuideStep {
  readonly icon: GuideIcon;
  readonly title: string;
  readonly body: string;
  readonly example?: GuideExample;
  /** `win` highlights victory conditions, `warn` highlights common mistakes. */
  readonly tone?: 'default' | 'win' | 'warn';
}

export interface ModeGuide {
  readonly modeId: GameModeId;
  readonly name: string;
  readonly tagline: string;
  readonly length: string;
  readonly steps: ReadonlyArray<GuideStep>;
}

const classicMafia: ModeGuide = {
  modeId: 'classic_mafia',
  name: 'Classic Mafia',
  tagline: 'Trust no one',
  length: '15–30 min',
  steps: [
    {
      icon: 'users',
      title: 'Two sides, secret roles',
      body:
        'Everyone is secretly dealt a role. Most of you are Town — ordinary people who do not know who anyone else is. A small group is Mafia, and they know each other. The Town has numbers; the Mafia has information. Some games also include neutral roles who play only for themselves.',
    },
    {
      icon: 'moon',
      title: 'Night: the Mafia move',
      body:
        'The town sleeps and the special roles act. The Mafia agree on someone to kill in their private chat. The Doctor picks someone to protect. The Detective investigates one player and learns whether they are Mafia. Everyone else simply waits for morning.',
      example: {
        label: 'During the night',
        lines: [
          'Mafia choose a target together',
          'Doctor shields one player',
          'Detective checks one player',
        ],
      },
    },
    {
      icon: 'sun',
      title: 'Day: work out who did it',
      body:
        'Morning reveals who died, if anyone — the Doctor may have saved them. Now everyone talks. Share what you know, claim a role if it helps, and watch who contradicts themselves. The Mafia are in this conversation too, sounding just as helpful as everyone else.',
    },
    {
      icon: 'vote',
      title: 'Vote someone out',
      body:
        'When discussion ends, everyone votes. Whoever takes the most votes is put on trial. You can also skip — a tie or a skip majority means nobody goes to trial at all, and night falls.',
    },
    {
      icon: 'skull',
      title: 'The trial',
      body:
        'The accused gets the floor to defend themselves — claim a role, name a suspect, say anything that helps. Then everyone else votes guilty, innocent or abstain. Only a guilty majority eliminates them, and a tie acquits, so the town has to be sure. The Mayor\u2019s vote counts double here too. Hosts can switch trials off for a faster game.',
      example: {
        label: 'A verdict',
        lines: [
          'Guilty 4  \u2013  Innocent 3   \u2192  eliminated',
          'Guilty 3  \u2013  Innocent 3   \u2192  walks free',
        ],
      },
    },
    {
      icon: 'trophy',
      title: 'How it ends',
      tone: 'win',
      body:
        'The Town wins by eliminating every Mafia member and killer. The Mafia win once they equal the number of remaining townspeople, because from there they cannot be outvoted. Neutral roles like the Jester have their own private goal and can win on their own terms.',
    },
    {
      icon: 'eye',
      title: 'Beyond the basics',
      body:
        'Hosts can switch on extra roles, and they change how the night works. An Escort blocks someone\u2019s action outright. A Framer makes an innocent read as Mafia to the Detective. A Lookout sees everyone who visits a player — the hardest evidence in the game. A Veteran can go on alert and kill anyone who comes to their door, which includes the Doctor coming to help. And some players answer to nobody: a Survivor just needs to be alive at the end, while an Executioner only wants one specific person lynched.',
      example: {
        label: 'Why night order matters',
        lines: [
          'The Escort blocks the Doctor → the Mafia kill gets through',
          'The Framer marks you  → the Detective reads you as Mafia',
          'You visit an alert Veteran → you die, however innocent you are',
        ],
      },
    },
    {
      icon: 'lightbulb',
      title: 'Tips for your first game',
      body:
        'Say something early — silence reads as hiding. Pay attention to who pushes a vote hardest, and who quietly agrees with everything. If you have a power role, think carefully about when to reveal it: claiming Detective makes you useful to the Town and a target for the Mafia on the very same night.',
    },
  ],
};

const wordImpostor: ModeGuide = {
  modeId: 'word_impostor',
  name: 'Word Impostor',
  tagline: 'Find the fake',
  length: '10–20 min',
  steps: [
    {
      icon: 'key',
      title: 'Almost everyone gets the word',
      body:
        'A secret word is drawn and shown to every Crewmate. One player — two in larger games — is the Impostor, and they see only the category. They know the subject of the conversation, but not the thing itself.',
      example: {
        label: 'What each side sees',
        lines: [
          'Crewmates:  "Guitar"  (category: Instruments)',
          'Impostor:   category: Instruments',
        ],
      },
    },
    {
      icon: 'message',
      title: 'Give a clue in turn',
      body:
        'Each player says one short clue about the word. The trick is aiming between two failures: too vague and the Crewmates suspect you, too precise and you have just handed the word to the Impostor. The Impostor has to invent a clue that sounds like it came from someone who knows.',
      example: {
        label: 'Clues for "Guitar"',
        lines: [
          'Good:     "Strings"     — proves you know, gives little away',
          'Too much: "Six strings" — the Impostor can work it out',
          'Too thin: "Loud"        — could be anything, looks evasive',
        ],
      },
    },
    {
      icon: 'vote',
      title: 'Vote out your suspect',
      body:
        'After the clues, everyone votes for whoever felt off. The player with the most votes is eliminated and the game tells you whether you were right.',
    },
    {
      icon: 'repeat',
      title: 'Getting it wrong is not the end',
      tone: 'warn',
      body:
        'Vote out a Crewmate and play simply continues into another round with one fewer player. You lose information and ground, but not the game. Keep going until you catch the Impostor — or until there are too few of you left to outvote them.',
    },
    {
      icon: 'eye',
      title: 'The Impostor gets one last shot',
      body:
        'An Impostor who is voted out is not finished. They get 45 seconds to name the secret word. Guess it and they steal the win outright, however well the Crewmates played. If two Impostors are in the game and the first guesses wrong, the second is still out there and the game carries on.',
    },
    {
      icon: 'trophy',
      title: 'How it ends',
      tone: 'win',
      body:
        'Crewmates win by voting out every Impostor without any of them guessing the word. Impostors win by guessing it, or by surviving until they match the number of Crewmates left.',
    },
  ],
};

const undercover: ModeGuide = {
  modeId: 'undercover',
  name: 'Undercover',
  tagline: 'Blend in',
  length: '10–20 min',
  steps: [
    {
      icon: 'users',
      title: 'Three kinds of player',
      body:
        'Most of you are Civilians sharing one common word. One or two Undercover agents get a different word — related, but not the same. In larger games one player is Blank: they get no word at all and have to work out what everyone is talking about while pretending they already know.',
      example: {
        label: 'A typical deal',
        lines: [
          'Civilians:  "Coffee"',
          'Undercover: "Tea"',
          'Blank:      nothing at all',
        ],
      },
    },
    {
      icon: 'message',
      title: 'Describe your word',
      body:
        'Each player gives one clue describing their own word. Because the two words are so close, the Undercover can often blend in for a round or two without realising they are the odd one out — and neither can anyone else.',
      example: {
        label: 'Clues for "Coffee" vs "Tea"',
        lines: [
          '"Morning"  — true of both, totally safe',
          '"Beans"    — Civilian-only, and a gift to the Undercover',
          '"Hot"      — safe but weak, two of these and you look suspect',
        ],
      },
    },
    {
      icon: 'vote',
      title: 'Vote out the odd one',
      body:
        'After everyone has spoken, vote for whoever seemed least sure of the word. The eliminated player is revealed.',
    },
    {
      icon: 'repeat',
      title: 'Rounds keep going',
      tone: 'warn',
      body:
        'Voting out a Civilian does not end the game. Everyone describes their word again, with one voice fewer and better information than before. Clues naturally get bolder each round as the safe ones get used up.',
    },
    {
      icon: 'trophy',
      title: 'How it ends',
      tone: 'win',
      body:
        'Civilians win by voting out every Undercover agent. The Undercover win by surviving until they equal the number of Civilians left. The Blank player wins alongside the Civilians — if they can stay in long enough to work out the word.',
    },
    {
      icon: 'lightbulb',
      title: 'Tips for your first game',
      body:
        'As a Civilian, do not lead with your most specific clue — you will hand the Undercover everything they need. As the Undercover, listen hard to the first round and steer toward whatever both words share. As the Blank, speak late and stay general until the picture comes together.',
    },
  ],
};

const frequencySpy: ModeGuide = {
  modeId: 'frequency_spy',
  name: 'Frequency Spy',
  tagline: 'Find the outlier',
  length: '10–20 min',
  steps: [
    {
      icon: 'radio',
      title: 'A spectrum and a number',
      body:
        'Everyone sees the same spectrum — something like Temperature, running from Freezing to Scorching. Everyone also gets the same secret number from 1 to 100, placing them somewhere along it. Everyone except the Spy, who gets a number far away from the rest of you.',
      example: {
        label: 'Spectrum: Freezing → Scorching',
        lines: [
          'Everyone:  72   (fairly hot)',
          'The Spy:   18   (quite cold)',
        ],
      },
    },
    {
      icon: 'message',
      title: 'Give a clue at your number',
      body:
        'Each player names something that sits at their number on the spectrum. Everyone but the Spy is aiming at the same point, so the clues should cluster — and the Spy, aiming at a different one, has to guess where everybody else is standing.',
      example: {
        label: 'Clues at 72 on Freezing → Scorching',
        lines: [
          '"Beach day"     — lands around 70, fits',
          '"Sauna"         — more like 95, too far up',
          '"Light jacket"  — around 40, you are the Spy',
        ],
      },
    },
    {
      icon: 'vote',
      title: 'Vote out the off-frequency player',
      body:
        'After the clues, vote for whoever sat furthest from the group. Someone slightly off may simply have read the spectrum differently — the Spy is usually the one who is off in a consistent direction.',
    },
    {
      icon: 'repeat',
      title: 'One wrong vote is survivable',
      tone: 'warn',
      body:
        'Voting out a Civilian costs you a voice but not the game. A new spectrum round begins and the remaining players clue again. The Spy has to stay plausible every single round; you only have to catch them once.',
    },
    {
      icon: 'trophy',
      title: 'How it ends',
      tone: 'win',
      body:
        'Civilians win by voting out the Spy. The Spy wins by surviving until they equal the number of Civilians left.',
    },
    {
      icon: 'lightbulb',
      title: 'Tips for your first game',
      body:
        'Clue in the same units everyone else is using — if the group is naming places and you name a feeling, you look off even when your number is right. As the Spy, go second or third if you can: one clue from the group tells you roughly where to aim.',
    },
  ],
};


const deadlock: ModeGuide = {
  modeId: 'deadlock',
  name: 'Deadlock',
  tagline: 'Nobody is coming',
  length: '10\u201320 min',
  steps: [
    {
      icon: 'users',
      title: 'A station and a problem',
      body:
        'Everyone is stuck on the same station, and it is falling apart. It might be Meridian, up in orbit, or Harmattan, out in a dust storm: the host picks. Most of you are Crew, with repairs to finish. One or more of you are Impostors, who are here to kill the rest. There may also be a loner with plans of their own. Nobody else knows who is who.',
    },
    {
      icon: 'repeat',
      title: 'Walking around',
      body:
        'You walk your own character, live, and so does everyone else. You can only see as far as your line of sight: not through walls, not round corners. On a phone, drag your thumb anywhere on the left half of the screen to walk, and use the buttons on the right.',
      example: {
        label: 'Keys',
        lines: [
          'WASD or arrows \u2014  walk',
          'E or Space     \u2014  use what is in front of you',
          'F              \u2014  your role\u2019s own ability',
          'R              \u2014  report a body',
          'M or Tab       \u2014  map',
          'Esc            \u2014  close whatever is open',
        ],
      },
    },
    {
      icon: 'key',
      title: 'Run your tasks',
      body:
        'Your tasks are listed on the left, and yellow arrows point the way. Walk to the console, press E and solve the puzzle. You cannot see who is walking up behind you while you do. Every finished task fills the bar the whole crew shares.',
    },
    {
      icon: 'eye',
      title: 'Crew, and crew with a trade',
      body:
        'Ordinary Crew press F to scan: six seconds of blips for everyone moving nearby, through walls and vents, never saying who. Some of the Crew have a trade instead.',
      example: {
        label: 'Who else might be on the crew',
        lines: [
          'Engineer  \u2014  hides in vents, and fixes one sabotage from anywhere',
          'Medic     \u2014  shields one person a round, and dates a body',
          'Tracker   \u2014  tags somebody and follows them all round',
          'Sheriff   \u2014  one bullet a round. Shoot crew and you die instead',
        ],
      },
    },
    {
      icon: 'users',
      title: 'The loners',
      body:
        'A neutral is on nobody\u2019s side and wins alone. If one of them wins, everyone else loses, so before you throw somebody out, ask whether they wanted you to.',
      example: {
        label: 'Nobody\u2019s friends',
        lines: [
          'Jester     \u2014  wins by being voted out. F to lie down and play dead',
          'Scavenger  \u2014  wins by eating two or three bodies before they are found',
        ],
      },
    },
    {
      icon: 'skull',
      title: 'Impostor abilities',
      body:
        'Impostors see further than the crew, and can kill anyone they get close to. The body stays where it falls until somebody finds it. Vents are the quick way out: climb in, crawl to a room it connects to, climb out. The only innocent person who can do that is an Engineer.',
      example: {
        label: 'Keys',
        lines: [
          'Q      \u2014  kill',
          'V      \u2014  climb into a vent, or out of it',
          'A / D  \u2014  crawl to the next vent',
          'E      \u2014  pretend to do a task',
        ],
      },
    },
    {
      icon: 'moon',
      title: 'Two worse kinds of Impostor',
      body:
        'A Mimic presses F to look like anyone else for fifteen seconds, name and all, so the person you saw may not be the person you saw. A Cleaner presses F by a body and it is gone, so somebody can be missing with nothing to report.',
    },
    {
      icon: 'eye',
      title: 'Sabotage',
      body:
        'Impostors can also break the station with 1, 2 and 3, or from the map, where they can seal any room. Only one thing can be broken at a time.',
      example: {
        label: 'What each one does',
        lines: [
          'Lights   \u2014  the crew can barely see. Fix it at the breakers',
          'Doors    \u2014  a room is sealed for 12 seconds',
          'Reactor  \u2014  the crew lose in 45 seconds. Fix it in the Reactor',
        ],
      },
    },
    {
      icon: 'eye',
      title: 'Security cameras',
      body:
        'Sit down at the screens in Security and you can see four other places at once. Two catches: every camera shows a red light while somebody is watching, and you cannot see who is walking up behind you. No light means nobody is looking. Cut the lights and the screens go dead too.',
    },
    {
      icon: 'users',
      title: 'Talking on the way round',
      body:
        'If your host has voice switched on, press N to turn your microphone on. Only people close to you can hear it, and walls muffle it, so be careful what you say outside a door. In a meeting everybody hears everybody.',
    },
    {
      icon: 'vote',
      title: 'Meetings',
      body:
        'Find a body and press R to report it. You can also press the red button on the table where everyone starts, once each per game. Everyone stops, talks it over and votes on who to throw out of the airlock. Nothing is written down for you: what you saw out there is the evidence.',
    },
    {
      icon: 'users',
      title: 'If you die',
      body:
        'You become a ghost, and you are told who killed you. Ghosts walk through walls, see everything, and can talk to each other but not to the living. Crew should finish their tasks, because they still count. A dead Impostor can still sabotage.',
    },
    {
      icon: 'trophy',
      title: 'How it ends',
      tone: 'win',
      body:
        'The Crew win by getting rid of every Impostor, or by finishing every task on the station. The Impostors win once there are as many of them as there are of everyone else, or if the reactor melts down. A Jester or Scavenger ends the game the moment they get what they want.',
    },
    {
      icon: 'lightbulb',
      title: 'Tips for your first game',
      body:
        'As Crew, do not be the last person alone with anybody, and remember who you passed and where. As an Impostor, stand at consoles so you look busy, kill where nobody is heading, and leave before the body is found. The hardest question in any meeting is \u201cwhere were you?\u201d.',
    },
  ],
};

const GUIDES: Record<GameModeId, ModeGuide> = {
  classic_mafia: classicMafia,
  word_impostor: wordImpostor,
  undercover: undercover,
  frequency_spy: frequencySpy,
  deadlock: deadlock,
};

export function getModeGuide(modeId: GameModeId): ModeGuide {
  return GUIDES[modeId] ?? classicMafia;
}

export function getAllModeGuides(): ReadonlyArray<ModeGuide> {
  return Object.values(GUIDES);
}
