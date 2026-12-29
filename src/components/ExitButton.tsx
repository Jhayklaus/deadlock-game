import { LogOut } from 'lucide-react';
import { HeaderButton } from './HeaderButton';
import { networkManager } from '../lib/network';

/** Leaves the game for good, after asking. */
export default function ExitButton() {
  return (
    <HeaderButton
      icon={LogOut}
      label="Exit game"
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
    />
  );
}
