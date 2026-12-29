import { clsx } from 'clsx';
import { useGameStore } from '../lib/store';
import { isMafiaRole } from '../lib/types';
import { roleDescriptions } from '../data/roleText';
import { roleLook } from '../data/roleLook';
import { RoleChip, TONE_INK } from './game/RoleCards';

/**
 * A reminder of your own role, for the night screens.
 *
 * Forgetting is costly in this game and nobody can safely ask, so the card you
 * were dealt stays where you can see it, partners included.
 */
export default function MyRoleBanner({ className }: { className?: string }) {
  const { myRole, mafiaPartners, players, myId } = useGameStore(state => ({
    myRole: state.myRole,
    mafiaPartners: state.mafiaPartners,
    players: state.players,
    myId: state.myId,
  }));
  if (!myRole) return null;

  const look = roleLook('classic_mafia', myRole);
  const partners = isMafiaRole(myRole)
    ? mafiaPartners.filter(id => id !== myId).map(id => players[id]?.name).filter(Boolean)
    : [];

  return (
    <div className={clsx('flex items-center gap-4 rounded-3xl bg-paper p-3 pr-5 text-left text-print solid-shadow-sm', className)}>
      <RoleChip role={myRole} className="h-20 w-20 self-start rounded-2xl sm:h-24 sm:w-24" />
      <div className="min-w-0 flex-1 py-1">
        <p className="text-sm font-extrabold text-print/55">You are</p>
        <p className={clsx('font-display text-xl leading-tight', TONE_INK[look.tone])}>{look.name}</p>
        <p className="mt-1.5 leading-snug text-print/80">{roleDescriptions[myRole]}</p>
        {partners.length > 0 && (
          <p className="mt-1.5 leading-snug"><strong>With you:</strong> {partners.join(', ')}</p>
        )}
      </div>
    </div>
  );
}
