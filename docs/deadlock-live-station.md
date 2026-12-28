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

Roles are unchanged: **Crew** and **Impostor**.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | `W A S D` or arrows | Stick, bottom left |
| Use (console, repair, emergency button) | `E` or `Space` | Use |
| Report a body | `R` | Report |
| Station map | `M` or `Tab` | Map |
| **Crew:** motion scan | `F` | Scan |
| **Impostor:** kill | `Q` | Kill |
| **Impostor:** enter / leave a vent | `V` | Vent |
| **Impostor:** travel between vents | arrows / `A` `D` | Tap the arrow |
| **Impostor:** sabotage lights / doors / reactor | `1` `2` `3`, or from the map | Sabotage |
| **Ghost:** open the chat | `T` | Chat |

## Abilities

- **Crew: motion scan.** For a few seconds, anything moving nearby shows as an
  unnamed blip, through walls, in the dark, and inside vents. It says *someone
  is there*, never who.
- **Impostor: kill, vents, sabotage.** Killing needs reach and a clear line.
  Vents hide you completely. Sabotage cuts the lights, seals a room of your
  choice, or starts a reactor meltdown the crew must reach in time.
  Impostors can also stand at a console and *pretend* to work.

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
- cooldowns, task lists and fellow impostors go only to their owner.

### Leaving and coming back

- A refresh puts a player back where they stood, with the same role, tasks and
  cooldowns. That includes the host, whose snapshot carries the whole station.
- If the host goes for good, another player's browser takes over the station
  after about twenty seconds, bots included. Until then everyone else is told
  why nothing is moving, and every countdown waits: a meltdown cannot be lost to
  a dropped connection.
- Someone who drops keeps their share of the tasks for 25 seconds. After that it
  stops counting, so one lost player cannot make the crew's win impossible.

## Balance

Impostor wins with nothing but bots at the table, 150 simulated games each, on
default settings:

| Players | Impostors | Impostor wins | Typical length |
| --- | --- | --- | --- |
| 5 | 1 | 57% | 3.6 min |
| 6 | 1 | 37% | 4.7 min |
| 8 | 1 | 32% | 6.2 min |
| 12 | 2 | 43% | 6.7 min |

People will play differently from bots, so treat these as a starting point. The
knobs are in the lobby: impostors, tasks each, kill and sabotage cooldowns.
