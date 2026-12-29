import { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Cable, Brain, KeyRound } from 'lucide-react';

/**
 * Three short puzzles, shared by the classic night tasks and the Deadlock
 * station consoles.
 *
 * They are deliberately a few seconds long. In Deadlock that brevity is the
 * point: any time spent looking at a console is time not spent watching the
 * door.
 */

type TaskKind = 'wires' | 'memory' | 'keypad';

const WIRE_COLOURS = [
  { id: 'r', class: 'bg-[#f0525a]' },
  { id: 'b', class: 'bg-[#4aa8ff]' },
  { id: 'g', class: 'bg-[#3ddc84]' },
  { id: 'y', class: 'bg-[#ffc52e]' },
];

function shuffle<T>(xs: T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Connect each wire on the left to the matching colour on the right. */
function WireTask({ onDone }: { onDone: () => void }) {
  const [left] = useState(() => shuffle(WIRE_COLOURS));
  const [right] = useState(() => shuffle(WIRE_COLOURS));
  const [picked, setPicked] = useState<string | null>(null);
  const [joined, setJoined] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);

  const connect = (rightId: string) => {
    if (!picked) return;
    if (picked === rightId) {
      const next = [...joined, rightId];
      setJoined(next);
      setPicked(null);
      if (next.length === WIRE_COLOURS.length) onDone();
    } else {
      setWrong(rightId);
      setTimeout(() => setWrong(null), 400);
      setPicked(null);
    }
  };

  return (
    <div className="flex items-center justify-between gap-8 px-2">
      <div className="flex flex-col gap-3">
        {left.map(w => (
          <button
            key={w.id}
            disabled={joined.includes(w.id)}
            onClick={() => setPicked(w.id)}
            className={clsx(
              'h-11 w-16 rounded-xl transition-all duration-200 shadow-[inset_0_3px_0_rgb(255_255_255/0.35),0_4px_0_rgb(var(--pit))]',
              w.class,
              joined.includes(w.id) && 'opacity-30',
              picked === w.id && `ring-4 ring-paper scale-105`
            )}
            aria-label={`Wire ${w.id}`}
          />
        ))}
      </div>

      <div className="flex-1 border-t-4 border-dotted border-ink/25" />

      <div className="flex flex-col gap-3">
        {right.map(w => (
          <button
            key={w.id}
            disabled={joined.includes(w.id)}
            onClick={() => connect(w.id)}
            className={clsx(
              'h-11 w-16 rounded-xl transition-all duration-200 shadow-[inset_0_3px_0_rgb(255_255_255/0.35),0_4px_0_rgb(var(--pit))]',
              w.class,
              joined.includes(w.id) && 'opacity-30',
              wrong === w.id && 'animate-shake'
            )}
            aria-label={`Terminal ${w.id}`}
          />
        ))}
      </div>
    </div>
  );
}

/** Watch a sequence light up, then repeat it. */
function MemoryTask({ onDone }: { onDone: () => void }) {
  const sequence = useMemo(
    () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 9)),
    []
  );
  const [showing, setShowing] = useState(true);
  const [lit, setLit] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    let i = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const playNext = () => {
      if (i >= sequence.length) {
        timers.push(setTimeout(() => { setLit(null); setShowing(false); }, 400));
        return;
      }
      const cell = sequence[i++];
      setLit(cell);
      timers.push(setTimeout(() => {
        setLit(null);
        timers.push(setTimeout(playNext, 180));
      }, 450));
    };
    timers.push(setTimeout(playNext, 500));
    return () => timers.forEach(clearTimeout);
  }, [sequence]);

  const press = (cell: number) => {
    if (showing) return;
    if (sequence[step] === cell) {
      const next = step + 1;
      setStep(next);
      if (next === sequence.length) onDone();
    } else {
      // Wrong tile just restarts the input — no penalty beyond the time lost.
      setWrong(true);
      setStep(0);
      setTimeout(() => setWrong(false), 400);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="font-bold text-ink">
        {showing ? 'Watch the lights' : `Your turn: ${step} of ${sequence.length}`}
      </p>
      <div className={clsx('grid grid-cols-3 gap-2', wrong && 'animate-shake')}>
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            onClick={() => press(i)}
            disabled={showing}
            className={clsx(
              'h-14 w-14 rounded-2xl transition-all duration-150 solid-shadow-sm',
              lit === i ? 'scale-110 bg-accent' : 'bg-surface enabled:hover:brightness-110 enabled:active:bg-accent'
            )}
            aria-label={`Tile ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

/** Read the code, punch it in. */
function KeypadTask({ onDone }: { onDone: () => void }) {
  const code = useMemo(
    () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join(''),
    []
  );
  const [entry, setEntry] = useState('');
  const [wrong, setWrong] = useState(false);

  const press = (digit: string) => {
    const next = entry + digit;
    if (next.length < code.length) { setEntry(next); return; }

    if (next === code) { setEntry(next); onDone(); }
    else {
      setWrong(true);
      setEntry('');
      setTimeout(() => setWrong(false), 400);
    }
  };

  // A number pad on screen that ignores the one under your hand feels broken.
  const latest = useRef(press);
  latest.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (/^[0-9]$/.test(e.key) && !e.repeat) latest.current(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="font-bold text-ink">The code is <span className="ml-1 font-display text-2xl text-accent">{code}</span></p>
      <div className={clsx(
        'grid h-12 min-w-[9rem] place-items-center rounded-2xl bg-paper px-4 font-display text-xl text-print',
        wrong && 'animate-shake'
      )}>
        {entry.padEnd(code.length, '·')}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {['1','2','3','4','5','6','7','8','9','0'].map(d => (
          <button
            key={d}
            onClick={() => press(d)}
            aria-label={`Key ${d}`}
            className={clsx(
              'grid h-12 w-14 place-items-center rounded-2xl font-display text-lg text-ink key key-surface',
              d === '0' && 'col-start-2'
            )}
          >
            {d}
          </button>
        ))}
      </div>
    </div>
  );
}


export const MINIGAME_META: Record<TaskKind, { title: string; blurb: string; icon: typeof Cable }> = {
  wires: { title: 'Repair the wiring', blurb: 'Match each wire to its terminal.', icon: Cable },
  memory: { title: 'Check the panel', blurb: 'Watch the sequence, then repeat it.', icon: Brain },
  keypad: { title: 'Unlock the door', blurb: 'Punch in the code.', icon: KeyRound },
};

export const MINIGAME_KINDS: TaskKind[] = ['wires', 'memory', 'keypad'];

/** Picks a puzzle at random, optionally avoiding the one just played. */
export function pickMinigame(exclude?: TaskKind): TaskKind {
  const pool = exclude ? MINIGAME_KINDS.filter(k => k !== exclude) : MINIGAME_KINDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Renders whichever puzzle was picked. */
export function Minigame({ kind, onDone }: { kind: TaskKind; onDone: () => void }) {
  if (kind === 'wires') return <WireTask onDone={onDone} />;
  if (kind === 'memory') return <MemoryTask onDone={onDone} />;
  return <KeypadTask onDone={onDone} />;
}

export type { TaskKind };
