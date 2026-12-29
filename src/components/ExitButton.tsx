import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { networkManager } from '../lib/network';
import { isWatching, useGameStore } from '../lib/store';
import type { GameState } from '../lib/types';
import { HeaderButton } from './HeaderButton';
import { ConfirmModal } from './ui/ConfirmModal';

function leave() {
  networkManager.disconnect();
  localStorage.removeItem('tno-game-storage');
  // Go to the root rather than reloading: the current URL is
  // an invite link, and reloading it would rejoin the room
  // the player just chose to leave.
  window.location.href = '/';
}

/** What walking out actually does, which depends on who is left behind. */
function whatHappens(s: GameState): string {
  const playing = s.phase !== 'lobby' && s.phase !== 'game_over';
  const company = Object.values(s.players).some(p => p.id !== s.myId && !p.isBot && p.isOnline !== false);
  if (s.hostId === s.myId) {
    if (!company) return playing ? 'There is nobody else to run it, so the game ends here.' : 'There is nobody else here, so the room closes behind you.';
    if (playing && !isWatching(s)) return 'Somebody else takes over the room, and the game goes on without you. You will not get your seat back.';
    return playing ? 'Somebody else takes over the room, and the game goes on.' : 'Somebody else takes over the room.';
  }
  if (playing) return 'The game goes on without you, and you will not get your seat back.';
  return s.phase === 'lobby' ? 'You can come back with the same link.' : 'The game is over, so you will not miss anything.';
}

/** Leaves the game for good, after asking. */
export default function ExitButton() {
  const [asking, setAsking] = useState(false);
  const { playing, line } = useGameStore(state => ({
    playing: state.phase !== 'lobby' && state.phase !== 'game_over',
    line: whatHappens(state),
  }));
  return (
    <>
      <HeaderButton icon={LogOut} label="Exit game" onClick={() => setAsking(true)} />
      <ConfirmModal
        isOpen={asking}
        title={playing ? 'Walk out on the game?' : 'Leave the room?'}
        art="dock"
        yes="Leave"
        no="Stay"
        onYes={leave}
        onNo={() => setAsking(false)}
      >
        {line}
      </ConfirmModal>
    </>
  );
}
