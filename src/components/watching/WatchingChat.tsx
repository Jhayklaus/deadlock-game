import { useState } from 'react';
import { clsx } from 'clsx';
import { useGameStore } from '../../lib/store';
import ChatBox from '../ChatBox';
import { segItem, segTray } from '../ui/segments';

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
      <div role="tablist" aria-label="Chat channels" className={clsx(segTray, 'mb-3 shrink-0')}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={channel === id}
            onClick={() => setChannel(id)}
            className={segItem(channel === id, 'flex-1')}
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
