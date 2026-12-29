import { clsx } from 'clsx';
import { useGameStore } from '../../lib/store';
import { FACES, faceOf } from '../../lib/faces';
import type { GameModeId, Player } from '../../lib/types';
import { SUITS } from '../screens/deadlock/render/palette';
import { useSuits } from '../screens/deadlock/useSuits';

/** Everything in `public/art` is drawn by `scripts/art`. */
const art = (path: string) => `/art/${path}.webp`;

export type SceneId = GameModeId | 'lineup' | 'door';

const SCENE_SIZE: Record<string, [number, number]> = { lineup: [1600, 640], door: [660, 870] };

/** One of the big set pieces. */
export function Scene({ id, className, eager = false }: { id: SceneId; className?: string; eager?: boolean }) {
  const [width, height] = SCENE_SIZE[id] ?? [1000, 833];
  return (
    <img
      src={art(`scenes/${id}`)}
      width={width}
      height={height}
      alt=""
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={clsx('select-none', className)}
    />
  );
}

export type PropId = 'ballot' | 'grave' | 'ghost' | 'trophy' | 'moon' | 'sun' | 'stand' | 'dock' | 'envelope' | 'shush';

export function Prop({ id, className }: { id: PropId; className?: string }) {
  return (
    <img src={art(`props/${id}`)} width={440} height={440} alt="" draggable={false} decoding="async"
      className={clsx('select-none', className)} />
  );
}

/** The figure for a role in any of the games. */
export function RoleArt({ role, className }: { role: string; className?: string }) {
  return (
    <img src={art(`roles/${role}`)} width={520} height={520} alt="" draggable={false} decoding="async"
      className={clsx('select-none', className)} />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <img src={art('logo')} width={1400} height={340} alt="MAFIEUX" draggable={false}
      className={clsx('select-none', className)} />
  );
}

/** A face on its own, for picking one. */
export function FaceArt({ face, className, dead }: { face: number; className?: string; dead?: boolean }) {
  const { id, back } = FACES[face];
  return (
    <span className={clsx('block overflow-hidden', className)} style={{ backgroundColor: back }}>
      <img src={art(`faces/${id}`)} width={256} height={256} alt="" draggable={false} decoding="async"
        className={clsx('h-full w-full select-none object-cover', dead && 'grayscale')} />
    </span>
  );
}

/**
 * A player, as everyone in the room sees them.
 *
 * On the station they are wearing their suit, so they look like the person
 * walking about on the map. Everywhere else they wear the face they picked.
 */
export function Avatar({ player, className, dead }: {
  player: Pick<Player, 'id' | 'face'>;
  /** Sets the size and the corners. */
  className?: string;
  dead?: boolean;
}) {
  const station = useGameStore(state => state.gameMode === 'deadlock');
  if (station) return <SuitArt playerId={player.id} className={className} dead={dead} />;
  return <FaceArt face={faceOf(player)} className={className} dead={dead} />;
}

function SuitArt({ playerId, className, dead }: { playerId: string; className?: string; dead?: boolean }) {
  const suits = useSuits();
  const suit = (suits[playerId] ?? 0) % SUITS.length;
  return (
    <span className={clsx('block overflow-hidden', className)} style={{ backgroundColor: SUITS[suit].dark }}>
      <CrewArt suit={suit} className={clsx('h-full w-full object-cover', dead && 'grayscale')} />
    </span>
  );
}

/** A player's face, cut out, to stand behind something. */
export function BustArt({ player, className }: { player: Pick<Player, 'id' | 'face'>; className?: string }) {
  return (
    <img src={art(`faces/${FACES[faceOf(player)].id}`)} width={256} height={256} alt="" draggable={false} decoding="async"
      className={clsx('select-none', className)} />
  );
}

/** Somebody off the station, cut out, in the suit they are wearing. */
export function CrewArt({ suit, className }: { suit: number; className?: string }) {
  return (
    <img src={art(`crew/${suit % SUITS.length}`)} width={384} height={384} alt="" draggable={false} decoding="async"
      className={clsx('select-none', className)} />
  );
}
