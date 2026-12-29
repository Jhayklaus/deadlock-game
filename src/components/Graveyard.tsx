import { useGameStore } from '../lib/store';
import { roleLook } from '../data/roleLook';
import { Avatar, Prop } from './art';

/** Everyone who is out, and what they left behind. */
export default function Graveyard() {
  const { players, allRoles, myId, mode } = useGameStore(state => ({
    players: state.players,
    allRoles: state.allRoles,
    myId: state.myId,
    mode: state.gameMode,
  }));

  const dead = Object.values(players).filter(p => !p.isAlive);
  if (dead.length === 0) return null;
  // The living are not told who the dead were. The dead are told each other.
  const amIDead = players[myId] && !players[myId].isAlive;

  return (
    <section className="rounded-[32px] bg-elevated p-5 inset-tray sm:p-6">
      <h3 className="mb-4 flex items-center gap-3 font-display text-lg text-ink">
        <Prop id="grave" className="-my-3 h-14 w-14" /> Graveyard
      </h3>
      <ul className="grid gap-4 sm:grid-cols-2">
        {dead.map(player => {
          const role = amIDead ? player.role ?? allRoles?.[player.id] : null;
          return (
            <li key={player.id} className="min-w-0">
              <div className="flex items-center gap-3">
                <Avatar player={player} dead className="h-14 w-14 shrink-0 rounded-2xl opacity-75" />
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink line-through decoration-danger decoration-2">{player.name}</p>
                  {role && <p className="text-sm text-ink-muted">{roleLook(mode, role).name}</p>}
                </div>
              </div>
              {player.lastWill && (
                <blockquote className="mt-3 rounded-2xl bg-paper px-4 py-3 text-print">
                  <span className="block text-sm font-extrabold text-print/55">Last will</span>
                  <span className="break-words">{player.lastWill}</span>
                </blockquote>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
