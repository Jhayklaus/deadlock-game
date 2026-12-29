/**
 * How voices carry on the station.
 *
 * Close up you hear somebody plainly. Further off they fade, and past
 * `EARSHOT` they are gone. A wall or a shut door does not stop a voice, but it
 * takes the edge off it, so you can tell that people are talking next door
 * without quite catching what they say.
 *
 * Pure sums, no audio: `voice.ts` turns the answer into sound.
 */
import type { StationDoor } from '../../data/stationMaps';
import type { Sound } from '../voice';
import { canHear } from './geometry';
import type { StationGeometry } from './geometry';

/** As loud as it gets, up to here: the other side of a table. */
export const CLEAR = 150;
/** Nothing at all past here. A little further than a crew member can see. */
export const EARSHOT = 480;
/** What is left of a voice that has come through a wall. */
const THROUGH_WALLS = 0.3;

export const SILENCE: Sound = { volume: 0, muffled: false, pan: 0 };

interface Spot { x: number; y: number }

export function hear(
  g: StationGeometry, ear: Spot, from: Spot, shut: ReadonlyArray<StationDoor> = []
): Sound {
  const d = Math.hypot(from.x - ear.x, from.y - ear.y);
  if (d >= EARSHOT) return SILENCE;
  const k = d <= CLEAR ? 1 : 1 - (d - CLEAR) / (EARSHOT - CLEAR);
  const muffled = !canHear(g, ear.x, ear.y, from.x, from.y, shut);
  return {
    volume: k * k * (muffled ? THROUGH_WALLS : 1),
    muffled,
    pan: Math.max(-0.75, Math.min(0.75, ((from.x - ear.x) / EARSHOT) * 1.1)),
  };
}
