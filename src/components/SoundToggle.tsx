import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { HeaderButton } from './HeaderButton';
import { soundManager } from '../lib/sound';

/**
 * Mutes the music and effects.
 *
 * The background loop previously had no off switch at all, which matters more
 * now that it is an actual beat rather than a quiet pad. The choice persists
 * across sessions.
 */
export default function SoundToggle() {
  const [muted, setMuted] = useState(() => soundManager.getMuted());

  useEffect(() => soundManager.onMuteChange(setMuted), []);

  return (
    <HeaderButton
      icon={muted ? VolumeX : Volume2}
      label={muted ? 'Unmute sound' : 'Mute sound'}
      aria-pressed={muted}
      onClick={() => soundManager.toggleMuted()}
      className={muted ? 'opacity-60' : undefined}
    />
  );
}
