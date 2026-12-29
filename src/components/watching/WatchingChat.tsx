import { useState } from 'react';
import { clsx } from 'clsx';
import { useGameStore } from '../../lib/store';
import ChatBox from '../ChatBox';

type Channel = 'global' | 'mafia' | 'dead';

/** Every channel there is, to read. A host who knows it all does not get to talk. */
export default function WatchingChat({ className }: { className?: string }) {
  const gameMode = useGameStore(state => state.gameMode);
  const [channel, setChannel] = useState<Channel>('global');
  const tabs: Array<[Channel, string]> = [
    ['global', 'Everyone'],
    ...(gameMode === 'classic_mafia' ? [['mafia', 'Mafia'] as [Channel, string]] : []),
    ['dead', 'The dead'],
  ];

  return (
    <div className={clsx('flex min-h-0 select-text flex-col', className)}>
      <div role="tablist" aria-label="Chat channels" className="mb-2 flex shrink-0 gap-1 rounded-xl border border-edge/60 bg-base/40 p-1">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={channel === id}
            onClick={() => setChannel(id)}
            className={clsx(
              'min-h-[36px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors',
              channel === id ? 'bg-surface text-ink' : 'text-ink-muted hover:text-ink'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <ChatBox
        channel={channel}
        title={tabs.find(([id]) => id === channel)?.[1]}
        readOnly
        readOnlyNote="You are watching, so nobody can hear you."
        className="h-auto min-h-0 max-w-none flex-1"
      />
    </div>
  );
}
