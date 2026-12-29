import { useState } from 'react';
import { clsx } from 'clsx';
import { Check, Copy, Link2, Share2 } from 'lucide-react';
import { useLobbyState } from '../hooks/useLobbyState';
import { getMode } from '../modes/registry';
import { Button } from './ui/Button';

/**
 * The host's share block.
 *
 * The link is the headline action, not the code: it carries the mode, so an
 * invited player cannot land in the wrong game by picking the wrong card off
 * the picker. The code stays on screen for anyone reading it out loud.
 *
 * Colours come from themed tokens, so this renders in each mode's own accent
 * without a per-mode variant.
 */
export default function InviteBar({
  label = 'Room code',
  className,
}: {
  /** Per-mode wording, e.g. Frequency Spy calls it an access code. */
  label?: string;
  className?: string;
}) {
  const { roomCode, inviteUrl, gameMode, copyInviteLink, copyCode, copySuccess } =
    useLobbyState();

  const [shareFailed, setShareFailed] = useState(false);
  const canShare =
    !shareFailed && typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  if (!roomCode) return null;

  const share = async () => {
    try {
      await navigator.share({
        title: `Join my ${getMode(gameMode).name} game`,
        text: `Room ${roomCode} — tap to join.`,
        url: inviteUrl,
      });
    } catch (err) {
      // A cancelled share throws AbortError; only a real failure should make
      // us fall back to the copy button for good.
      if ((err as Error)?.name !== 'AbortError') setShareFailed(true);
    }
  };

  return (
    <div className={clsx('mx-auto flex max-w-md flex-col gap-3 md:mx-0', className)}>
      <div className="flex items-center justify-between gap-3 rounded-3xl bg-paper py-2 pl-5 pr-2 text-print solid-shadow-sm">
        <span className="text-left">
          <span className="block text-sm font-bold text-print/60">{label}</span>
          <code className="block font-display text-3xl leading-none text-print">{roomCode}</code>
        </span>
        <button
          onClick={copyCode}
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-print/70 transition-colors hover:bg-print/10 hover:text-print"
          title="Copy room code"
          aria-label="Copy room code"
        >
          {copySuccess === 'Code copied!' ? <Check size={24} strokeWidth={3} /> : <Copy size={22} strokeWidth={2.5} />}
        </button>
      </div>

      <div className="flex gap-3">
        <Button onClick={copyInviteLink} className="flex-1" title={inviteUrl}>
          {copySuccess === 'Link copied!' ? <Check size={20} strokeWidth={3} /> : <Link2 size={20} strokeWidth={2.5} />}
          {copySuccess === 'Link copied!' ? 'Link copied' : 'Copy invite link'}
        </Button>
        {canShare && (
          <Button variant="secondary" size="icon" onClick={share} title="Share invite link" aria-label="Share invite link">
            <Share2 size={20} strokeWidth={2.5} />
          </Button>
        )}
      </div>
    </div>
  );
}
