import { useState, useRef, useEffect } from 'react';
import { parseMentions, mentionQueryAt, matchRoster, applyMention } from '../lib/mentions';
import { useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import { Avatar } from './art';
import { clsx } from 'clsx';
import { Send, Lock, Ghost, MessageSquare, Mic, Eye } from 'lucide-react';

interface ChatBoxProps {
  channel?: 'global' | 'mafia' | 'dead';
  className?: string;
  /**
   * Show the conversation without letting this player join it.
   *
   * The dead watch the living talk — being cut off from the game entirely for
   * the rest of a long round is the dull part of dying — but they must not be
   * able to answer, so the composer is replaced with a notice rather than
   * merely disabled.
   */
  readOnly?: boolean;
  /** Why the composer is missing. Shown in its place. */
  readOnlyNote?: string;
  /** Overrides the channel's own heading, for a tabbed view. */
  title?: string;
}

/**
 * Per-channel styling.
 *
 * The global channel follows the active mode's accent, so chat belongs to
 * whichever game you are in. The private channels keep fixed colours, because
 * "this is the Mafia channel" has to read the same everywhere.
 */
const CHANNELS = {
  global: {
    title: 'Table talk',
    icon: MessageSquare,
    tag: null as string | null,
    mine: 'bg-accent text-print',
    theirs: 'bg-surface text-ink',
    placeholder: 'Say something',
    send: 'key text-print',
  },
  mafia: {
    title: 'Mafia only',
    icon: Lock,
    tag: 'Secret',
    mine: 'bg-[#d3243c] text-white',
    theirs: 'bg-surface text-ink',
    placeholder: 'Whisper to your partners',
    send: 'key key-danger text-white',
  },
  dead: {
    title: 'The dead',
    icon: Ghost,
    tag: null as string | null,
    mine: 'bg-[#c9b6ff] text-print',
    theirs: 'bg-surface text-ink',
    placeholder: 'Speak from beyond',
    send: 'key [--key:201_182_255] text-print',
  },
} as const;

export default function ChatBox({
  channel = 'global',
  className,
  readOnly = false,
  readOnlyNote,
  title,
}: ChatBoxProps) {
  const [input, setInput] = useState('');
  const [suggestIndex, setSuggestIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const myId = useGameStore(state => state.myId);
  const typingPlayers = useGameStore(state => state.typingPlayers);
  const players = useGameStore(state => state.players);

  const messages = useGameStore(state => state.messages.filter(m => {
    if (m.recipientId) {
      // Whispers only surface in the global channel, and only to the people in them.
      if (channel !== 'global') return false;
      return m.senderId === myId || m.recipientId === myId;
    }
    if (m.isSystem) return true;
    if (channel === 'mafia') return m.channel === 'mafia';
    if (channel === 'dead') return m.channel === 'dead';
    return !m.channel || m.channel === 'global';
  }));

  const listRef = useRef<HTMLDivElement>(null);

  // What the player is part-way through tagging, if anything.
  const [caret, setCaret] = useState(0);
  // Escape closes the list without clearing what was typed; it reopens on the
  // next keystroke.
  const [dismissed, setDismissed] = useState(false);
  const pending = readOnly || dismissed ? null : mentionQueryAt(input, caret);
  const suggestions = pending ? matchRoster(pending.query, players, { exclude: myId }) : [];
  const tagsMe = (content: string) =>
    parseMentions(content, players).some(p => p.kind === 'mention' && p.playerId === myId);

  const choose = (name: string) => {
    if (!pending) return;
    const next = applyMention(input, pending, name);
    setInput(next.value);
    setCaret(next.caret);
    setSuggestIndex(0);
    // Put the caret back where the text now ends, or the next keystroke lands
    // in the wrong place.
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  // `messages` is a new array on every render, so go by what is in it. Otherwise
  // nobody could scroll back: the next redraw would take them down again.
  const newest = messages[messages.length - 1]?.id;
  useEffect(() => {
    // Only the list itself. scrollIntoView would drag the whole page along.
    const list = listRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [newest, channel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    // `/w Name message` sends a private whisper.
    if (channel === 'global' && text.startsWith('/w ')) {
      const parts = text.split(' ');
      if (parts.length >= 3) {
        const targetName = parts[1];
        const content = parts.slice(2).join(' ');
        const target = Object.values(useGameStore.getState().players).find(
          p => p.name.toLowerCase() === targetName.toLowerCase()
        );
        if (target) networkManager.sendWhisper(target.id, content);
      }
    } else {
      networkManager.sendChatMessage(text, channel);
    }
    setInput('');
  };

  const cfg = CHANNELS[channel];
  const Icon = cfg.icon;
  const typing = Object.entries(typingPlayers || {})
    .filter(([id, isTyping]) => isTyping && players[id])
    .map(([id]) => players[id].name);

  return (
    <div className={clsx('flex h-[400px] w-full max-w-md flex-col overflow-hidden rounded-[32px] bg-elevated inset-tray', className)}>
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-5">
        <h3 className="flex items-center gap-2.5 font-display text-lg text-ink">
          <Icon size={20} strokeWidth={2.5} className="shrink-0 text-ink-muted" />
          {title ?? cfg.title}
        </h3>
        {readOnly ? (
          <span className="flex items-center gap-1.5 rounded-full bg-pit/40 px-3 py-1 text-sm font-bold text-ink"><Eye size={15} strokeWidth={2.5} /> Watching</span>
        ) : cfg.tag && (
          <span className="rounded-full bg-[#d3243c] px-3 py-1 text-sm font-bold text-white">{cfg.tag}</span>
        )}
      </header>

      <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 pt-1">
        {messages.length === 0 && <p className="m-auto text-ink-muted">Nobody has said anything yet.</p>}

        {messages.map((msg, i) => {
          const isMe = msg.senderId === myId;

          if (msg.isSystem) {
            return (
              <p key={msg.id} className="mx-auto my-1 max-w-[88%] rounded-2xl bg-pit/35 px-4 py-2 text-center text-sm font-bold leading-snug text-ink-muted">
                {msg.content}
              </p>
            );
          }

          if (msg.recipientId) {
            const senderName = isMe ? 'You' : players[msg.senderId]?.name || 'Unknown';
            const recipientName = msg.recipientId === myId ? 'you' : players[msg.recipientId]?.name || 'Unknown';
            return (
              <p key={msg.id} className="mx-auto flex max-w-[92%] items-start gap-2 rounded-2xl border-2 border-dashed border-ink/25 px-4 py-2.5 text-ink">
                <Mic size={17} strokeWidth={2.5} className="mt-1 shrink-0 text-ink-muted" />
                <span className="min-w-0 break-words leading-snug">
                  <strong>{senderName}</strong> whispered to <strong>{recipientName}</strong>: {msg.content}
                </span>
              </p>
            );
          }

          const sender = players[msg.senderId];
          const before = messages[i - 1];
          // A run of messages from one person carries their face once.
          const run = before && before.senderId === msg.senderId && !before.isSystem && !before.recipientId;
          return (
            <div key={msg.id} className={clsx('flex max-w-[88%] items-end gap-2.5 animate-in fade-in slide-in-from-bottom-1 duration-200', isMe ? 'self-end' : 'self-start', run && '-mt-1.5')}>
              {!isMe && (
                <span className="w-10 shrink-0 self-start">
                  {!run && (sender
                    ? <Avatar player={sender} dead={!sender.isAlive} className="h-10 w-10 rounded-xl" />
                    : <span className="grid h-10 w-10 place-items-center rounded-xl bg-pit/40 font-display text-ink-muted">?</span>)}
                </span>
              )}
              <div className="min-w-0">
                {!isMe && !run && <p className="mb-1 text-sm font-bold leading-none text-ink-muted">{msg.senderName}</p>}
                <div
                  className={clsx(
                    'w-fit max-w-full break-words rounded-2xl px-4 py-2.5 leading-snug',
                    isMe ? `${cfg.mine} ml-auto rounded-br-md` : `${cfg.theirs} rounded-tl-md`,
                    // Being named in a fast-moving discussion is easy to miss.
                    tagsMe(msg.content) && !isMe && 'ring-[3px] ring-accent'
                  )}
                >
                  {parseMentions(msg.content, players).map((part, j) =>
                    part.kind === 'mention'
                      ? <span key={j} className="font-extrabold underline decoration-2 underline-offset-2">{part.text}</span>
                      : <span key={j}>{part.text}</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {channel === 'global' && typing.length > 0 && (
          <div className="flex items-center gap-2.5 px-1 text-sm text-ink-muted">
            <span className="flex gap-1">
              {[0, 1, 2].map(i => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-muted" style={{ animationDelay: `${i * 130}ms` }} />)}
            </span>
            {typing.length === 1 ? `${typing[0]} is typing` : `${typing.length} people are typing`}
          </div>
        )}
      </div>

      {readOnly ? (
        <div className="shrink-0 bg-pit/30 px-5 py-4">
          <p className="text-center text-sm leading-snug text-ink-muted">
            {readOnlyNote ?? 'You can read this channel, but not write to it.'}
          </p>
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="relative flex shrink-0 gap-2.5 p-4 pt-1">
        {suggestions.length > 0 && (
          <ul
            role="listbox"
            aria-label="Mention a player"
            className="absolute bottom-full left-4 right-4 mb-2 overflow-hidden rounded-2xl bg-paper text-print solid-shadow-sm"
          >
            {suggestions.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === suggestIndex}
                  // The input must keep focus, or the caret position is lost.
                  onMouseDown={e => { e.preventDefault(); choose(p.name); }}
                  className={clsx(
                    'flex min-h-[48px] w-full items-center gap-3 px-3 py-2 text-left',
                    i === suggestIndex ? 'bg-print/10' : 'hover:bg-print/5'
                  )}
                >
                  <Avatar player={p} dead={!p.isAlive} className="h-9 w-9 rounded-xl" />
                  <span className="font-extrabold">@{p.name}</span>
                  {!p.isAlive && <span className="text-sm text-print/60">dead</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={e => {
            setInput(e.target.value);
            setCaret(e.target.selectionStart ?? e.target.value.length);
            setSuggestIndex(0);
            setDismissed(false);
          }}
          onKeyUp={e => setCaret((e.target as HTMLInputElement).selectionStart ?? 0)}
          onClick={e => setCaret((e.target as HTMLInputElement).selectionStart ?? 0)}
          onKeyDown={e => {
            if (suggestions.length === 0) return;
            // While the list is open these keys belong to it, not to the form.
            if (e.key === 'ArrowDown') { e.preventDefault(); setSuggestIndex(i => (i + 1) % suggestions.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSuggestIndex(i => (i - 1 + suggestions.length) % suggestions.length); }
            else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(suggestions[suggestIndex].name); }
            else if (e.key === 'Escape') { e.preventDefault(); setDismissed(true); }
          }}
          placeholder={cfg.placeholder}
          aria-label={`Message ${cfg.title}`}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-2xl bg-paper px-4 text-lg font-medium text-print placeholder:text-print/45"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          aria-label="Send"
          className={clsx(
            'grid h-12 w-12 shrink-0 place-items-center rounded-2xl',
            'disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50',
            cfg.send
          )}
        >
          <Send size={20} strokeWidth={2.5} />
        </button>
      </form>
      )}
    </div>
  );
}
