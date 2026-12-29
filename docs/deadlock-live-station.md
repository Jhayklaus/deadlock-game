# Deadlock: the live station

How Deadlock went from a click-a-room board to a game you walk around in, and
where everything lives.

## What changes for players

| Before | Now |
| --- | --- |
| Nine boxes on a diagram; click one to be there | One continuous station you walk through, camera following you |
| Everyone's room is always visible | You see what is in your line of sight. Walls, doors and crates block it |
| Report a body from anywhere in the room | Find the body, get close to it, report it |
| Emergency meeting from anywhere | Walk to the button on the Atrium table |
| Three puzzles picked at random | Nineteen consoles across nine rooms, seventeen kinds of puzzle |
| Dead players look at a card | Dead players become ghosts: drift through walls, watch, finish tasks |

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | `W A S D` or arrows | Stick, bottom left |
| Use (console, repair, emergency button) | `E` or `Space` | Use |
| Report a body | `R` | Report |
| Station map | `M` or `Tab` | Map |
| Your role's ability | `F` | Named after it |
| **Impostor, Sheriff:** kill, shoot | `Q` | Kill, Shoot |
| **Impostor, Engineer:** enter / leave a vent | `V` | Vent |
| **Impostor, Engineer:** travel between vents | arrows / `A` `D` | Tap the arrow |
| **Impostor:** sabotage lights / doors / reactor | `1` `2` `3`, or from the map | Sabotage |
| **Ghost:** open the chat | `T` | Chat |

## Roles

| Role | Side | What it does |
| --- | --- | --- |
| Crew | Crew | **Scan** (6 s, every 40 s): anything moving nearby shows as an unnamed blip, through walls, in the dark and inside vents |
| Engineer | Crew | Uses the vents, 12 s at a time with a 20 s wait. **Override** fixes one sabotage a game from anywhere |
| Medic | Crew | **Shield** one person a round: the next attack on them fails, and only the Medic and the attacker know. Reporting a body tells the Medic how long it had been there |
| Tracker | Crew | **Tag** somebody and an arrow, and the map, show where they are. Tagging a Mimic in disguise shows the name they were using |
| Sheriff | Crew | One bullet a round. Shoot anyone who is not crew and they die. Shoot crew and the Sheriff dies instead |
| Jester | Neutral | Wins by being voted out. **Play dead** lies down like a body. It cannot be reported |
| Scavenger | Neutral | Wins by **eating** two bodies, or three with nine or more players. Arrows lead to them |
| Impostor | Impostor | Kills, vents, sabotages. Can stand at a console and pretend to work |
| Mimic | Impostor | **Disguise** as anyone for 15 s, suit and name. Anyone watching sees the change |
| Cleaner | Impostor | **Clean** a body away. It costs a full kill cooldown |

Every Impostor can kill, vent and sabotage: lights, sealing a room, or a reactor
meltdown the crew must reach in time. Mimic and Cleaner do something extra.

The lobby sets each special role to Off, Maybe or Always. Left on Maybe, the
Sheriff needs seven players and a neutral needs six; there is one neutral at
most, or two from ten players. Neutrals do not count as crew: their tasks are
only cover, and Impostors have to outlast them too.

### Adding a role

`src/data/stationRoles.ts` is the list. A new entry there gets a card, a
settings switch, a button and its keys. Then give its ability a case in
`StationHost.perform`, an icon in `Hud.tsx`, and something for bots to do with
it in `bots.ts`.

## Music

Nothing here is a recording. `scripts/music/deadlock.py` builds every track from
sine waves and noise and writes them to `public/audio/deadlock/`; change a note
and run it again. One tune runs through the lot.

| When | What plays |
| --- | --- |
| Walking about | `station`, a slow 83 second loop that picks up where it left off |
| Lights out | `dark`, mostly a heartbeat |
| Reactor meltdown | `meltdown`, exactly as long as the countdown, so the explosion lands on zero |
| Body reported, button pressed | `report`, `emergency` |
| Discussion, then the vote | `meeting`, then `vote`: the same bars with more going on, so one turns into the other mid-phrase |
| Your role card, your death, an ejection | `reveal`, `death`, `eject` |
| The end | `win`, `lose`, or `jester` if they fooled everybody |

`src/lib/score.ts` plays it and `src/hooks/useSoundtrack.ts` decides
which loop fits the moment, from the tables in `src/data/soundtracks.ts`. The
files come to 3.8 MB, fetched once a Deadlock game starts, and never by somebody
who is muted. The other games work the same way, each with its own music.

If the length of a sabotage changes, `meltdown` has to change with it.

## How it runs

- `src/data/stationMaps.ts` — a map is data: rooms, halls, furniture, consoles,
  doors, vents. A second map is a second object in this file.
- `src/lib/station/geometry.ts` — collision, line of sight and the visibility
  polygon, all read from one distance field built from the map.
- `src/lib/station/nav.ts` — pathfinding for bots.
- `src/lib/station/host.ts` — the rules. Runs only in the host's browser.
- `src/lib/station/bots.ts` — bots that walk, work, hunt, witness and remember.
- `src/lib/station/world.ts` — what this client can see right now. Kept out of
  the store, which writes to localStorage on every change.
- `src/components/screens/deadlock/Station.tsx` — the game screen: canvas, HUD,
  controls and whichever panel is open.
- `…/deadlock/render/` — everything drawn. There are no image files: the map,
  furniture and characters are Canvas 2D code.
- `…/deadlock/consoles/` — the puzzles. A new kind goes in `puzzles.tsx` and is
  named by a console in the map.

### Adding a map

Add another `StationMap` to `stationMaps.ts`: room outlines, halls, doors,
furniture, consoles, vents, the two repair points and the button. Collision,
sight, pathfinding, the drawing and the wall map are all built from it. What is
missing is the picker: `state.mapId` already travels with the game, but nothing
sets it to anything except the one map there is.

### Network

Each client moves itself immediately and reports its position 12 times a second.
The host checks it (speed, walls, sealed doors) and sends one combined update
to the room at the same rate, so traffic grows with the number of players and
not with its square. The relay server is untouched.

Things a player should not know are not sent, rather than sent and hidden:

- someone inside a vent is absent from the position update;
- ghost positions go only to the dead;
- cooldowns, task lists and fellow impostors go only to their owner;
- a disguised Mimic is sent under the name they are wearing, so no other browser
  knows it is them;
- a shield, a tag and a Medic's reading of a body go only to whoever they
  concern.

### Leaving and coming back

- A refresh puts a player back where they stood, with the same role, tasks and
  cooldowns. That includes the host, whose snapshot carries the whole station.
- If the host goes for good, another player's browser takes over the station
  after about twenty seconds, bots included. Until then everyone else is told
  why nothing is moving, and every countdown waits: a meltdown cannot be lost to
  a dropped connection.
- Someone who drops keeps their share of the tasks for 25 seconds. After that it
  stops counting, so one lost player cannot make the crew's win impossible.

## Watching

The host can choose **Watch** in the lobby, in any mode. They run the room but are
not in the game: no role, no vote, no place in the headcount.

On the station they get the same picture the players do with nothing hidden. It
is lit from end to end, vents are see-through, and a Mimic is labelled with their
own name and who they look like. Beside it is everyone aboard with their role,
their tasks, their cooldown and what they are doing, which for a bot includes
where it is heading and why. A log keeps what really happened. Follow somebody to
see how far they can see and the way they mean to walk.

| | |
|---|---|
| Follow somebody | Click them, or their row |
| Next or previous player | Right and left arrows |
| Whole station | Esc |
| Look around | Drag |
| Zoom | Wheel, pinch, or + and - |

In meetings, and in every phase of the other modes, one table shows each player's
role, what they know and what they are choosing as they choose it, with every chat
channel to read. When everyone playing is a bot, **Skip ahead** has them all act
at once and moves on. It is not offered while a person is playing.

- `src/components/watching/` holds the lobby switch, the table and the read-only
  chat. `deadlock/Watch.tsx` is the station, `render/camera.ts` its camera.
- A watching host is not in `players` at all, only in `spectator`, so nothing
  that deals, counts or votes had to learn about them.
- Nothing extra is sent to anybody who is playing. The view reads `networkManager.observe()`,
  which is what the host's browser holds anyway, and is null for anyone else.
- Everyone else is told in the lobby that the host is only watching.
- If a watching host leaves for good, the game passes to a player as usual, and
  that player goes on playing. They do not get the view.

## Balance

Who wins with nothing but bots at the table, 150 simulated games each, on
default settings:

| Players | Impostors | Crew | Impostors | Jester | Scavenger | Typical length |
| --- | --- | --- | --- | --- | --- | --- |
| 5 | 1 | 40% | 60% | | | 3.4 min |
| 6 | 1 | 47% | 42% | 5% | 5% | 4.0 min |
| 8 | 1 | 55% | 27% | 7% | 11% | 5.2 min |
| 12 | 2 | 51% | 27% | 19% | 2% | 5.4 min |

People will play differently from bots, so treat these as a starting point. The
knobs are in the lobby: impostors, tasks each, kill and sabotage cooldowns, and
which roles are in play.
