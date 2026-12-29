import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MessageSquare, ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';
import { useGameStore } from '../lib/store';
import ChatBox from './ChatBox';
import DeadChat from './DeadChat';

interface MobileChatDrawerProps {
  channel?: 'global' | 'mafia' | 'dead';
}

export default function MobileChatDrawer({ channel = 'global' }: MobileChatDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  // What other people have said here, and how much of it was on screen.
  const said = useGameStore(state => state.messages.filter(m =>
    !m.isSystem && m.senderId !== state.myId && !m.recipientId && (m.channel ?? 'global') === channel
  ).length);
  const [seen, setSeen] = useState(said);
  const unread = isOpen ? 0 : Math.max(0, said - seen);
  const open = () => setIsOpen(true);
  const close = () => { setSeen(said); setIsOpen(false); };

  // Close on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(was => { if (was) setSeen(said); return false; });
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [said]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const content = (
    <>
      {/* The one thing on screen that is always in reach */}
      <button
        onClick={open}
        className={clsx(
          'fixed bottom-5 right-4 z-40 flex min-h-[56px] items-center gap-2.5 rounded-2xl px-5 text-lg font-extrabold lg:hidden',
          channel === 'mafia' ? 'key key-danger text-white' : channel === 'dead' ? 'key [--key:201_182_255] text-print' : 'key text-print'
        )}
        aria-label={unread > 0 ? `Open chat, ${unread} new` : 'Open chat'}
      >
        <MessageSquare size={22} strokeWidth={2.5} /> Chat
        {unread > 0 && (
          <span key={unread} className="absolute -right-2 -top-3 grid h-8 min-w-[2rem] animate-pop place-items-center rounded-full bg-paper px-2 font-display text-sm text-print">
            {unread > 99 ? '99' : unread}
          </span>
        )}
      </button>

      {/* Drawer Overlay */}
      <div
        className={clsx(
          "fixed inset-0 bg-pit/75 z-50 transition-opacity duration-300 lg:hidden",
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={close}
      />

      {/* Drawer Content */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={channel === 'mafia' ? 'Mafia chat' : channel === 'dead' ? 'Graveyard whispers' : 'Global chat'}
        aria-hidden={!isOpen}
        className={clsx(
          "fixed bottom-0 left-0 right-0 z-50 flex h-[85dvh] flex-col rounded-t-[32px] bg-elevated lg:hidden",
          "transition-[transform,visibility] duration-300 ease-out",
          isOpen ? "translate-y-0 visible" : "translate-y-full invisible delay-300"
        )}
      >
        <div className="flex shrink-0 justify-end px-4 pt-3">
          <button
            onClick={close}
            aria-label="Close chat"
            className="grid h-11 w-11 place-items-center rounded-2xl text-ink key key-surface"
          >
            <ChevronDown size={24} strokeWidth={3} />
          </button>
        </div>

        {/* Chat Content */}
        <div className={clsx("min-h-0 flex-1 overflow-hidden", channel === 'dead' ? "p-4 pt-3" : "-mt-12")}>
          {channel === 'dead' ? (
            <DeadChat className="h-full max-w-none" />
          ) : (
            <ChatBox channel={channel} className="h-full max-w-none !rounded-none !bg-transparent !shadow-none" />
          )}
        </div>
      </div>
    </>
  );

  return createPortal(content, document.body);
}
