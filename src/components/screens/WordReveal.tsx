import { useGameStore } from '../../lib/store';
import { WORD_GAMES } from '../../data/words';
import { DealtCard } from '../game/RoleCards';
import { SecretFace } from '../game/Secret';

export default function WordReveal() {
  const { mode, role } = useGameStore(state => ({ mode: state.gameMode, role: state.myModeRoleId }));
  const game = WORD_GAMES[mode];
  if (!game || !role) return null;
  const { side, advice } = game.roles[role] ?? { side: '', advice: '' };

  return (
    <DealtCard role={role} side={side} waiting={game.waiting}>
      <div className="my-5 rounded-3xl border-[3px] border-dashed border-print/25 px-4 py-5"><SecretFace /></div>
      <p className="leading-snug text-print/80">{advice}</p>
    </DealtCard>
  );
}
