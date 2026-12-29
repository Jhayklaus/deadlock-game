import { Player, Role, PlayerId, NightActionType } from './types';
import { generateAIResponse } from './ai';
import { ROLE_DEFINITIONS } from './roleData';
import { briefingBlock, secretBrief, rolePlayBlock } from './botContext';
import type { GameModeId } from './types';
import { sideOf, stationRole } from '../data/stationRoles';

const ROLE_GUIDE = ROLE_DEFINITIONS.map(r => 
  `- ${r.name}: ${r.description} (${r.details.join(' ')})`
).join('\n');

const BOT_NAMES = [
  'Bot_Alice', 'Bot_Bob', 'Bot_Charlie', 'Bot_Dave', 'Bot_Eve', 
  'Bot_Frank', 'Bot_Grace', 'Bot_Heidi', 'Bot_Ivan', 'Bot_Judy',
  'Bot_Kevin', 'Bot_Leo', 'Bot_Mike', 'Bot_Nina', 'Bot_Oscar'
];

const PERSONALITIES = [
  "aggressive and accusatory",
  "analytical and calm",
  "confused but trying to help",
  "quiet and observant",
  "chaotic and unpredictable",
  "helpful and protective",
  "suspicious of everyone",
  "friendly but gullible"
];

// Map to store assigned personalities
const botPersonalities = new Map<string, string>();

export function generateBotName(existingNames: string[]): string {
  const available = BOT_NAMES.filter(n => !existingNames.includes(n));
  let name = '';
  if (available.length === 0) {
    name = `Bot_${Math.floor(Math.random() * 1000)}`;
  } else {
    name = available[Math.floor(Math.random() * available.length)];
  }
  
  // Assign personality if not already assigned
  if (!botPersonalities.has(name)) {
    const persona = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)];
    botPersonalities.set(name, persona);
  }
  
  return name;
}

export async function getBotNightAction(
  botId: PlayerId, 
  role: Role, 
  players: Record<PlayerId, Player>, 
  allRoles: Record<PlayerId, Role>,
  gameHistory: string = "",
  /** What this bot has privately been told so far. */
  notes: ReadonlyArray<string> = []
): Promise<{ action: NightActionType; targetId: PlayerId; secondTargetId?: PlayerId } | null> {
  
  const alivePlayers = Object.values(players).filter(p => p.isAlive && p.id !== botId);
  const deadPlayers = Object.values(players).filter(p => !p.isAlive).map(p => p.name).join(', ');

  if (alivePlayers.length === 0) return null;

  const botName = players[botId]?.name || 'Bot';
  const personality = botPersonalities.get(botName) || 'neutral';
  
  // Prepare prompt based on role
  let goal = "";
  let actionType: NightActionType | null = null;

  switch (role) {
    case 'mafia':
      const partners = Object.entries(allRoles)
        .filter(([id, r]) => r === 'mafia' && id !== botId)
        .map(([id]) => players[id]?.name)
        .filter(Boolean)
        .join(', ');
        
      goal = `You are MAFIA. Eliminate a non-Mafia player. ${partners ? `Your partners are: ${partners}.` : ''} Do NOT target them.`;
      actionType = 'KILL';
      break;
    case 'doctor':
      goal = "You are the DOCTOR. Save a player who might be targeted by Mafia (can be yourself). Do not try to save dead players.";
      actionType = 'SAVE';
      break;
    case 'detective':
      goal = "You are the DETECTIVE. Investigate a player to find the Mafia.";
      actionType = 'INVESTIGATE';
      break;
    case 'vigilante':
      goal = "You are the VIGILANTE. You can kill a suspect, but be careful not to kill a Town member. If you kill a Town member, you will die of guilt.";
      actionType = 'KILL';
      break;
    case 'serial_killer':
      goal = "You are the SERIAL KILLER. Kill anyone.";
      actionType = 'KILL';
      break;
    case 'bodyguard':
      goal = "You are the BODYGUARD. Protect a valuable town member. Do not try to protect dead players.";
      actionType = 'PROTECT';
      break;
    case 'escort':
      goal = "You are the ESCORT. Block one player's night action. Target whoever you most suspect of being evil.";
      actionType = 'ROLEBLOCK';
      break;
    case 'lookout':
      goal = "You are the LOOKOUT. Watch one player to see who visits them tonight. Watch someone likely to be targeted.";
      actionType = 'WATCH';
      break;
    case 'framer':
      goal = "You are the FRAMER, working with the Mafia. Frame an innocent Town player so the Detective reads them as suspicious.";
      actionType = 'FRAME';
      break;
    case 'witch':
      goal = "You are the WITCH. Control one player and redirect their night action at someone else.";
      actionType = 'CONTROL';
      break;

    // Self-targeting abilities. These are charge-limited, so a bot that spends
    // them every night would burn out immediately — hold them back most nights.
    case 'veteran':
      if (Math.random() > 0.3) return null;
      return { action: 'ALERT', targetId: botId };
    case 'survivor':
      if (Math.random() > 0.35) return null;
      return { action: 'VEST', targetId: botId };

    // Spy listens passively, Executioner works in daylight, and the rest sleep.
    default:
      return null;
  }

  // If actionType is null (e.g. Townie/Medium), they don't act at night
  if (!actionType) return null;

  const targetsList = alivePlayers.map(p => p.name).join(', ');
  
  const memory = notes.length ? notes.map(n => `- ${n}`).join('\n    ') : '';

  const prompt = `
    ${rolePlayBlock(role) || `Role: ${role}\n    Goal: ${goal}`}

    You are ${botName}. Personality: ${personality}.
    Alive players (valid targets): ${targetsList}
    Dead players (never target these): ${deadPlayers || "None"}

    ${memory ? `WHAT YOU ALREADY KNOW (from your own previous nights):\n    ${memory}` : ''}

    Recent game history:
    ${gameHistory || "No history yet."}

    Role guide:
    ${ROLE_GUIDE}

    Choose one player from the alive list to target tonight.
    - Use what you already know. There is no value in checking the same person
      twice, or in protecting someone you have already cleared when a likelier
      target exists.
    - If you are the Vigilante, only shoot when you have a real reason; a wrong
      shot kills you too.
    Output JUST the name, with no explanation.
  `;

  const responseName = await generateAIResponse(prompt);

  const target = responseName
    ? alivePlayers.find(p => responseName.toLowerCase().includes(p.name.toLowerCase()))
    : undefined;

  if (target) {
    if (actionType === 'CONTROL') {
      const others = alivePlayers.filter(p => p.id !== target.id);
      if (others.length === 0) return null;
      const redirect = others[Math.floor(Math.random() * others.length)];
      return { action: actionType, targetId: target.id, secondTargetId: redirect.id };
    }
    return { action: actionType, targetId: target.id };
  }

  // Fallback to random if AI fails
  console.log(`[Bot ${botName}] AI failed/skipped, using random fallback.`);
  const randomTarget = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
  return { action: actionType as any, targetId: randomTarget.id };
}

export async function getBotDayVote(
  botId: PlayerId,
  players: Record<PlayerId, Player>,
  chatHistory: string = "",
  modeRole: string = "",
  allRoles?: Record<PlayerId, Role>,
  gameMode: string = 'classic_mafia',
  myPayload?: Record<string, unknown>,
  /** What this bot has privately been told so far. */
  notes: ReadonlyArray<string> = [],
  /** Decides from evidence when there is no AI, for modes that keep some. */
  decideLocally?: () => PlayerId | null
): Promise<PlayerId | null> {
  const alivePlayers = Object.values(players).filter(p => p.isAlive && p.id !== botId);
  if (alivePlayers.length === 0) return null;

  const botName = players[botId]?.name || 'Bot';
  const personality = botPersonalities.get(botName) || 'neutral';
  const targetsList = alivePlayers.map(p => p.name).join(', ');

  // Mode-specific voting context
  let roleContext = '';
  if (modeRole === 'impostor') {
    roleContext = 'You are the IMPOSTOR. You only know the category, not the secret word. Vote for someone who seems to know too much or might expose you. Avoid suspicion.';
  } else if (modeRole === 'crewmate') {
    roleContext = 'You are a CREWMATE. You know the secret word. Vote for the player who seems vague, uses wrong clues, or avoids giving a clear answer — they might be the impostor.';
  } else if (modeRole === 'undercover') {
    roleContext = 'You are UNDERCOVER. Your word is similar but different. Vote strategically to blend in. Avoid players who seem too similar to you.';
  } else if (modeRole === 'blank') {
    roleContext = 'You have NO WORD. You are guessing from context. Vote for whoever seems most confident — they likely know a word you don\'t.';
  } else if (modeRole === 'common') {
    roleContext = 'You are a COMMON player. You know the common word. Vote for anyone who gives clues that don\'t match the word.';
  } else if (modeRole === 'frequency_spy') {
    roleContext = 'You are the FREQUENCY SPY. Your number differs from the group. Vote to deflect suspicion — pick someone whose clues seem slightly off.';
  } else if (gameMode === 'deadlock' && sideOf(modeRole) === 'impostor') {
    roleContext = 'You are an IMPOSTOR on the station. Vote for a crew member the table already suspects. Never vote for a fellow impostor. If nobody is under suspicion, SKIP rather than draw attention.';
  } else if (modeRole === 'station_jester') {
    roleContext = 'You are the JESTER. You want the votes on YOU, so vote for somebody nobody else suspects, or SKIP. Never help the table agree on anyone else.';
  } else if (gameMode === 'deadlock') {
    roleContext = `${sideOf(modeRole) === 'crew' ? 'You are on the CREW\'s side.' : 'You are playing for yourself, and must pass for crew.'} Vote on what you SAW: anyone you watched kill, change shape or vent, then whoever was last with the victim or near the body, then whoever\'s story does not match your notes. If you have none of that, SKIP. Voting out crew helps the impostors. Someone who seems to WANT the votes may be a Jester, who wins if voted out.`;
  } else if (modeRole === 'frequency_civilian') {
    roleContext = 'You are a FREQUENCY CIVILIAN. Your number is close to the group. Vote for the player whose clues seem most off-frequency.';
  }

  const secrets = secretBrief(gameMode as GameModeId, modeRole, myPayload);
  const memory = notes.length ? notes.map(n => `- ${n}`).join('\n    ') : '';

  const prompt = `
    ${briefingBlock(gameMode as GameModeId)}

    YOU: ${botName}, playing as ${modeRole || 'unknown'}. Personality: ${personality}.
    ${secrets ? `WHAT ONLY YOU KNOW: ${secrets}` : ''}
    ${roleContext ? `YOUR SITUATION: ${roleContext}` : `ROLES IN THIS GAME:\n${ROLE_GUIDE}`}

    ${memory ? `WHAT YOU HAVE LEARNED (private):\n    ${memory}` : ''}

    Candidates: ${targetsList}

    CHAT SO FAR:
    ${chatHistory || '(nobody has said anything)'}

    Decide. Weigh what people actually said, how they voted, and anything you
    were told privately — not a hunch. Commit to a name unless the table has
    genuinely given you nothing to go on; a vote that is merely uncertain is
    still better than no vote, because a tie protects whoever is hiding.
    Reply with one exact name from the candidate list, or SKIP. Nothing else.
  `;

  const response = await generateAIResponse(prompt);

  const parsed = parseVoteResponse(response, alivePlayers);
  if (parsed !== undefined) return parsed;

  // No AI, or it produced nothing usable. Decide locally — a bot that always
  // abstains makes the whole game a chain of skipped votes.
  if (decideLocally) return decideLocally();
  return fallbackDayVote(botId, alivePlayers, allRoles);
}

/**
 * Reads a vote out of whatever the model replied with.
 *
 * Returns the player id, `null` for a deliberate skip, or `undefined` when the
 * reply made no sense and the caller should decide locally.
 *
 * The old version did `response.includes('SKIP')` against the whole string, so
 * any sentence containing the word — "not going to skip this one", or a player
 * called Skipper — silently threw the vote away. It also matched names by
 * substring in roster order, so a reply naming two people voted for whichever
 * happened to be earlier in the list rather than the one actually chosen.
 */
export function parseVoteResponse(
  response: string | null,
  alivePlayers: Player[]
): PlayerId | null | undefined {
  if (!response) return undefined;

  // Models like to wrap the answer in quotes, backticks or a trailing stop.
  const clean = response.trim().replace(/^["'`*\s]+|["'`*.\s]+$/g, '');
  if (!clean) return undefined;

  if (/^skip$/i.test(clean)) return null;

  // An exact name is the expected shape, so try that before anything fuzzy.
  const exact = alivePlayers.find(p => p.name.toLowerCase() === clean.toLowerCase());
  if (exact) return exact.id;

  // Otherwise take the FIRST name that appears in the text, by position —
  // which is the one the sentence is about — rather than the first in roster
  // order. A leading @ is fine; that is how we ask them to tag people.
  let best: { id: PlayerId; at: number } | null = null;
  for (const p of alivePlayers) {
    const at = clean.toLowerCase().indexOf(p.name.toLowerCase());
    if (at === -1) continue;
    if (!best || at < best.at) best = { id: p.id, at };
  }
  if (best) return best.id;

  // A bare "skip" somewhere in a longer sentence, with no name anywhere, is a
  // skip after all.
  if (/\bskip\b/i.test(clean)) return null;

  return undefined;
}

/**
 * Built-in voting behaviour, used whenever the AI is unavailable.
 *
 * Evil bots avoid their own side; everyone else picks someone at random.
 *
 * There is deliberately no random abstention. Every silent bot is a free vote
 * for whoever is hiding — enough of them and no majority ever forms, so the
 * table skips round after round. A bot either names someone or skips on
 * purpose, and the reasons to skip are decided above, not by a dice roll.
 */
export function fallbackDayVote(
  botId: PlayerId,
  alivePlayers: Player[],
  allRoles?: Record<PlayerId, Role>
): PlayerId | null {
  if (alivePlayers.length === 0) return null;

  const myRole = allRoles?.[botId];
  const isEvil = myRole === 'mafia' || myRole === 'framer' || myRole === 'serial_killer';

  let pool = alivePlayers;
  if (isEvil && allRoles) {
    const sameSide = (r: Role | undefined) =>
      myRole === 'serial_killer'
        ? r === 'serial_killer'
        : r === 'mafia' || r === 'framer';
    const outsiders = alivePlayers.filter(p => !sameSide(allRoles[p.id]));
    if (outsiders.length > 0) pool = outsiders;
  }

  return pool[Math.floor(Math.random() * pool.length)].id;
}

export async function getBotChat(
  botId: PlayerId,
  players: Record<PlayerId, Player>,
  chatHistory: string,
  phase: string,
  allRoles: Record<PlayerId, Role> = {},
  channel: 'global' | 'mafia' | 'dead' = 'global',
  gameMode: string = 'classic_mafia',
  modeRoles: Record<PlayerId, string> = {},
  /** The bot's own private payload — the same one a human in its seat holds. */
  myPayload?: Record<string, unknown>,
  /** Round number, so bots can refer to what happened earlier. */
  round = 1,
  /** What this bot has privately been told so far. */
  notes: ReadonlyArray<string> = [],
  /** Something true to say when there is no AI to phrase it. */
  sayLocally?: () => string | null
): Promise<string | null> {
  const botName = players[botId]?.name || 'Bot';
  const personality = botPersonalities.get(botName) || 'neutral';
  // Use mode role for non-classic modes, classic role otherwise
  const modeRole = modeRoles[botId] || '';
  const classicRole = allRoles[botId] || 'unknown';
  const effectiveRole = gameMode !== 'classic_mafia' ? modeRole : classicRole;

  const deadPlayers = Object.values(players).filter(p => !p.isAlive).map(p => p.name).join(', ');
  const alivePlayers = Object.values(players).filter(p => p.isAlive).map(p => p.name).join(', ');

  // 30% chance to speak if not prompted (to avoid spam). On the station the
  // meeting is the only time anyone can talk, so bots are quicker to.
  if (Math.random() > (gameMode === 'deadlock' ? 0.7 : 0.3)) return null;

  // Role Honesty Logic
  let roleInstruction = "Don't reveal your exact role unless necessary.";
  let terminologyNote = '';

  if (channel === 'dead') {
    roleInstruction = "You are DEAD. Comment on the game from the afterlife. You can mock the living or root for your team.";
  } else if (channel === 'mafia') {
    roleInstruction = "You are in the SECRET MAFIA CHAT. Discuss with your fellow Mafia members. Decide who to kill or how to deceive the Town.";
  } else {
    if (phase === 'game_over') {
      if (gameMode === 'classic_mafia') {
        roleInstruction = "The game is over. If you were Mafia, reveal it and brag or complain. If you were Town, react to the outcome.";
      } else if (gameMode === 'word_impostor') {
        roleInstruction = `The game is over. ${effectiveRole === 'impostor' ? "You were the IMPOSTOR — you didn't know the secret word." : "You were a CREWMATE — you knew the secret word."} React accordingly.`;
      } else if (gameMode === 'undercover') {
        roleInstruction = `The game is over. ${effectiveRole === 'undercover' ? "You were UNDERCOVER — your word was different." : effectiveRole === 'blank' ? "You had NO WORD and were winging it." : "You had the COMMON word."} React accordingly.`;
      } else if (gameMode === 'frequency_spy') {
        roleInstruction = `The game is over. ${effectiveRole === 'frequency_spy' ? "You were the FREQUENCY SPY — your number was off from the group." : "You were a FREQUENCY CIVILIAN — you had the group's number."} React accordingly.`;
      } else if (gameMode === 'deadlock') {
        roleInstruction = `The game is over. You were the ${stationRole(effectiveRole).name}. It is no longer a secret, so say so. React accordingly.`;
      }
    } else if (gameMode === 'word_impostor') {
      if (effectiveRole === 'impostor') {
        roleInstruction = "You are the IMPOSTOR. You only know the category, not the secret word. Sound like you know the word. Give vague but plausible clues. Do NOT admit you don't know.";
        terminologyNote = "Use terms like 'crewmate', 'impostor', 'category', 'word clue'.";
      } else {
        roleInstruction = "You are a CREWMATE. You know the secret word. Give subtle clues. Try to identify anyone whose clues seem off or too generic.";
        terminologyNote = "Use terms like 'crewmate', 'impostor', 'category', 'word clue'.";
      }
    } else if (gameMode === 'undercover') {
      if (effectiveRole === 'undercover') {
        roleInstruction = "You are UNDERCOVER. Your word is similar but different to the common word. Sound like you fit in, but your clues must match YOUR word. Don't expose yourself.";
        terminologyNote = "Use terms like 'undercover', 'common word', 'word', 'clue'.";
      } else if (effectiveRole === 'blank') {
        roleInstruction = "You have NO WORD. You must improvise entirely based on what others say. Listen carefully and mirror clues. Don't expose that you have nothing.";
        terminologyNote = "Use terms like 'undercover', 'common word', 'blank'.";
      } else {
        roleInstruction = "You have the COMMON word. Give clues that describe it. Watch for anyone whose clues seem slightly off — they might be undercover or blank.";
        terminologyNote = "Use terms like 'undercover', 'common word', 'clue'.";
      }
    } else if (gameMode === 'frequency_spy') {
      if (effectiveRole === 'frequency_spy') {
        roleInstruction = "You are the FREQUENCY SPY. Your secret number is different from everyone else's. Give a clue that sounds consistent with the group but actually describes your number. Don't get caught.";
        terminologyNote = "Use terms like 'frequency', 'spectrum', 'signal', 'number clue'.";
      } else {
        roleInstruction = "You are a FREQUENCY CIVILIAN. Your number is close to the group average. Give clues that hint at your number on the spectrum. Watch for anyone whose clue seems wildly off.";
        terminologyNote = "Use terms like 'frequency', 'spectrum', 'signal', 'number clue'.";
      }
    } else if (gameMode === 'deadlock') {
      terminologyNote = "room and hall names, consoles, sabotage, body, meeting, vent, scan, and the role names";
      if (effectiveRole === 'station_jester') {
        roleInstruction = "You are the JESTER on the station. You win only if this meeting votes you out. Be a " +
          "little suspicious: vague about where you were, slow to answer, defensive for no reason. " +
          "Never ask for votes and never mention the word Jester about yourself.";
      } else if (sideOf(effectiveRole) === 'impostor') {
        roleInstruction = "You are an IMPOSTOR on the station. You kill quietly, use the vents and " +
          "sabotage. In this meeting, stick to the story in your notes, and push suspicion onto " +
          "someone who cannot prove where they were. Never admit to being where you killed.";
      } else {
        roleInstruction = (sideOf(effectiveRole) === 'crew' ? "You are on the CREW's side. " : "Pass for ordinary crew. ") +
          "Your notes are what you personally saw this " +
          "round. If you saw a kill or someone use a vent, say it first and name them. Otherwise say " +
          "where you were, who you passed and who was last with the victim, and point out any claim " +
          "that does not match your notes. Never invent a sighting.";
      }
    } else {
      // Classic mafia. Every role gets its own guidance — telling a Detective
      // to "be honest about being a Civilian" threw away the only thing it knew,
      // and nine of the eighteen roles had no guidance at all.
      roleInstruction = rolePlayBlock(classicRole) || roleInstruction;
    }
  }

  const secrets = secretBrief(gameMode as GameModeId, effectiveRole || classicRole, myPayload);
  const memory = notes.length
    ? notes.map(n => `- ${n}`).join('\n    ')
    : '';
  const roster = Object.values(players).filter(p => p.isAlive).map(p => `@${p.name}`).join(', ');

  const prompt = `
    ${briefingBlock(gameMode as GameModeId)}

    YOU: ${botName}, playing as ${effectiveRole || classicRole}. Personality: ${personality}.
    ${secrets ? `WHAT ONLY YOU KNOW: ${secrets}` : ''}

    STATE: round ${round}, phase "${phase}", you are writing in the ${channel} channel.
    Alive: ${alivePlayers}
    Dead: ${deadPlayers || 'nobody yet'}

    ${memory ? `WHAT YOU HAVE LEARNED (private, nobody else knows this):\n    ${memory}` : ''}

    RECENT CHAT:
    ${chatHistory || '(nothing said yet — you are opening the discussion)'}

    ${gameMode === 'classic_mafia' ? `ROLES IN THIS GAME:\n${ROLE_GUIDE}` : terminologyNote ? `WORDS TO USE: ${terminologyNote}` : ''}

    YOUR SITUATION: ${roleInstruction}

    Write one short chat message, 20 words or fewer.
    - Tag anyone you are talking about or to with @Name, exactly as spelled:
      ${roster}.
    - Say WHY. Point at a clue, a vote, a contradiction, or something you were
      told privately. "I think @X is suspicious" with no reason is worthless.
    - Do not accuse anyone in round 1 unless you have an actual reason. Early on,
      ask a question or share your own read instead of picking a target.
    - If you have private information, decide whether this is the moment to use
      it. You do not have to say everything you know.
    - Never describe anything the game does not have. Re-read WHAT THIS GAME IS NOT.
    - Never mention being an AI, a bot, a model, or a prompt.
    - Do not repeat a line already in the chat log, or restate what someone just said.
    - Do not address dead players as if they were alive, unless you are dead too.
    Output the message text only, with no quotes and no name prefix.
  `;

  const response = await generateAIResponse(prompt);
  if (response) return response.replace(/"/g, '').trim();

  // Without AI, say something plausible rather than nothing — a lobby of
  // silent bots reads as broken.
  const known = sayLocally?.();
  if (known) return known;
  return fallbackChatLine(phase);
}

/** Canned filler used when no AI is configured. */
function fallbackChatLine(phase: string): string {
  const lines: Record<string, string[]> = {
    day: [
      'Anyone got anything solid?',
      'That was quiet. Too quiet.',
      'I am not sure about that last vote.',
      'Who are we looking at today?',
      'I would rather skip than guess wrong.',
      'Something about this does not add up.',
      'Talk to me, people.',
    ],
    night: [
      'Keeping my head down.',
      'Long night.',
      'Watch yourselves out there.',
    ],
    game_over: [
      'Well played, everyone.',
      'I did not see that coming.',
      'Good game.',
      'Knew it.',
    ],
  };
  const pool = lines[phase] ?? lines.day;
  return pool[Math.floor(Math.random() * pool.length)];
}
