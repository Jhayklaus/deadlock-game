import { useState } from 'react';
import { clsx } from 'clsx';
import { Ghost, Eye } from 'lucide-react';
import ChatBox from './ChatBox';
import { segItem, segTray } from './ui/segments';

type Tab = 'dead' | 'town';

/**
 * What a dead player gets instead of one channel.
 *
 * Dying used to cut you off from the conversation entirely: you could whisper
 * to the other ghosts, but the game itself carried on somewhere you could not
 * see, which is a long time to sit through. The living channel is now readable
 * from here — just readable. The composer is gone on that tab, and the host
 * drops anything a dead player tries to send to it, so being able to watch is
 * not a way back into the argument.
 *
 * The messages were always being delivered; only the view was missing.
 */
export default function DeadChat({ className }: { className?: string }) {
  const [tab, setTab] = useState<Tab>('dead');

  return (
    <div className={clsx('flex w-full max-w-md flex-col', className)}>
      <div
        role="tablist"
        aria-label="Chat channels"
        className={clsx(segTray, 'mb-3')}
      >
        {([['dead', 'The dead', Ghost], ['town', 'The living', Eye]] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={segItem(tab === id, 'flex-1')}
          >
            <Icon size={18} strokeWidth={2.5} /> {label}
          </button>
        ))}
      </div>

      {tab === 'dead' ? (
        <ChatBox channel="dead" className="min-h-0 max-w-none flex-1" />
      ) : (
        <ChatBox
          channel="global"
          title="The living"
          readOnly
          readOnlyNote="The living cannot hear you. Talk to the other ghosts instead."
          className="min-h-0 max-w-none flex-1"
        />
      )}
    </div>
  );
}
