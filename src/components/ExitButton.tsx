import { LogOut } from 'lucide-react';
import { networkManager } from '../lib/network';

/** Leaves the game for good, after asking. */
export default function ExitButton() {
  return (
    <button
      onClick={() => {
        if (confirm('Are you sure you want to exit?')) {
          networkManager.disconnect();
          localStorage.removeItem('tno-game-storage');
          // Go to the root rather than reloading: the current URL is
          // an invite link, and reloading it would rejoin the room
          // the player just chose to leave.
          window.location.href = '/';
        }
      }}
      className="grid h-11 w-11 place-items-center rounded-xl text-ink-muted
        transition-colors hover:bg-danger/10 hover:text-danger"
      title="Exit Game"
      aria-label="Exit game"
    >
      <LogOut size={18} />
    </button>
  );
}
