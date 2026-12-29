import { useGameStore } from '../lib/store';
import { isMafiaRole, isTownRole, type Role } from '../lib/types';
import { roleDescriptions } from '../data/roleText';
import { Avatar } from './art';
import { DealtCard } from './game/RoleCards';

const sideLine = (role: Role) =>
  isMafiaRole(role) ? 'You are with the Mafia' : isTownRole(role) ? 'You are with the Town' : 'You are on your own side';

/** Classic Mafia: who you are tonight, and who is in it with you. */
export default function RoleCard() {
  const { myRole, partners } = useGameStore(state => ({
    myRole: state.myRole,
    partners: state.mafiaPartners.filter(id => id !== state.myId).flatMap(id => state.players[id] ?? []),
  }));
  if (!myRole) return <p className="font-bold text-ink-muted">Dealing the cards.</p>;

  return (
    <DealtCard role={myRole} side={sideLine(myRole)} waiting="Night is coming.">
      <p className="mt-4 text-lg leading-snug text-print/85">{roleDescriptions[myRole]}</p>
      {isMafiaRole(myRole) && partners.length > 0 && (
        <div className="mt-5 border-t-2 border-dashed border-print/20 pt-4">
          <h2 className="font-extrabold">In it with you</h2>
          <ul className="mt-3 flex flex-wrap justify-center gap-4">
            {partners.map(p => (
              <li key={p.id} className="w-20">
                <Avatar player={p} className="mx-auto h-16 w-16 rounded-2xl" />
                <span className="mt-1.5 block truncate text-sm font-bold">{p.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </DealtCard>
  );
}
