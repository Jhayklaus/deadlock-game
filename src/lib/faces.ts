/**
 * The faces players wear.
 *
 * Twenty of them, one for each seat in the biggest game, so nobody in a room
 * has to share. The order is the number that travels between players: add new
 * ones at the end, and never move the others.
 */
import type { Player } from './types';

export interface Face {
  readonly id: string;
  /** What it is, for anyone who cannot see it. */
  readonly label: string;
  /** The colour behind it. */
  readonly back: string;
}

export const FACES: ReadonlyArray<Face> = [
  { id: 'red', label: 'Red in a bobble hat', back: '#ffc9a8' },
  { id: 'blue', label: 'Blue in a cap', back: '#ffd98a' },
  { id: 'yellow', label: 'Yellow with a propeller hat', back: '#8fd3ff' },
  { id: 'green', label: 'Green with a sprout', back: '#ffd1dc' },
  { id: 'purple', label: 'Purple with a bow', back: '#c9f2b8' },
  { id: 'orange', label: 'Orange in glasses', back: '#a9dcff' },
  { id: 'pink', label: 'Pink with cat ears', back: '#a8ecd8' },
  { id: 'teal', label: 'Teal in a sun hat', back: '#ffb9a3' },
  { id: 'white', label: 'White in a chef hat', back: '#f0808c' },
  { id: 'ink', label: 'Grey in a top hat', back: '#ffcf5e' },
  { id: 'lime', label: 'Lime with a mohawk', back: '#c6b2ff' },
  { id: 'brown', label: 'Brown in a cowboy hat', back: '#a6e0d2' },
  { id: 'sky', label: 'Sky blue in a paper hat', back: '#ff9f8a' },
  { id: 'coral', label: 'Coral with a flower', back: '#b5e39a' },
  { id: 'indigo', label: 'Indigo in a party hat', back: '#ffc4dd' },
  { id: 'mint', label: 'Mint with a moustache', back: '#ffb37c' },
  { id: 'magenta', label: 'Magenta in star glasses', back: '#ffe07a' },
  { id: 'sand', label: 'Sand in a green cap', back: '#c04a5e' },
  { id: 'steel', label: 'Steel with a saucepan', back: '#ffa7b8' },
  { id: 'plum', label: 'Plum in a headwrap', back: '#9fe0ec' },
];

const SAVED = 'mafieux-face';

/** The face this browser picked last time, or null. */
export function savedFace(): number | null {
  try {
    const raw = localStorage.getItem(SAVED);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n >= 0 && n < FACES.length ? n : null;
  } catch {
    return null;
  }
}

export function saveFace(face: number) {
  try {
    localStorage.setItem(SAVED, String(face));
  } catch {
    // Private browsing: they pick again next time.
  }
}

export function takenFaces(players: Record<string, Player>, except?: string): Set<number> {
  return new Set(Object.values(players).filter(p => p.id !== except).flatMap(p => p.face ?? []));
}

/** The face they asked for if it is free, otherwise any that is. */
export function freeFace(players: Record<string, Player>, wanted?: number | null): number {
  const taken = takenFaces(players);
  if (typeof wanted === 'number' && FACES[wanted] && !taken.has(wanted)) return wanted;
  const free = FACES.map((_, i) => i).filter(i => !taken.has(i));
  const from = free.length ? free : FACES.map((_, i) => i);
  return from[Math.floor(Math.random() * from.length)];
}

/** Somebody's face. A room opened before faces existed still gives everyone one. */
export function faceOf(player: Pick<Player, 'id' | 'face'>): number {
  if (typeof player.face === 'number' && FACES[player.face]) return player.face;
  let n = 0;
  for (const c of player.id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return n % FACES.length;
}
