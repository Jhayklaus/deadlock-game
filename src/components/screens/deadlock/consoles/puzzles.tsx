/**
 * What each console asks of you.
 *
 * All of them are short, and none can be failed for good: a mistake costs time,
 * which is the only thing that matters while you have your back to the door.
 * Each one works with a mouse, a finger or the keyboard.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Box, Cylinder, Leaf, Package, Trash2 } from 'lucide-react';
import { Bar, BigButton, Hint, HoldButton, Riser, Screen, between, shuffle, useFrame, useOnce } from './parts';
import type { PuzzleProps } from './parts';

/** Tap the waypoints in order. */
export function CoursePuzzle({ onDone }: PuzzleProps) {
  const points = useMemo(
    () => Array.from({ length: 5 }, (_, i) => ({ x: 32 + i * 59, y: between(32, 138) })),
    []
  );
  const [at, setAt] = useState(0);
  const done = useOnce(onDone);
  const tap = (i: number) => {
    if (i !== at) return;
    setAt(i + 1);
    if (i + 1 === points.length) done();
  };
  return (
    <div className="w-full space-y-3">
      <Screen>
        <svg viewBox="0 0 300 170" className="block w-full">
          {Array.from({ length: 34 }, (_, i) => (
            <circle key={i} cx={((Math.sin(i * 12.9898) * 43758.5453) % 150) + 150} cy={((Math.sin(i * 78.233) * 12543.123) % 85) + 85} r={i % 5 ? 0.7 : 1.3} fill="#dbeafe" opacity={0.5} />
          ))}
          <polyline points={points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#7cc4ff" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 6" />
          <polyline points={points.slice(0, Math.max(1, at)).map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#6ee7b7" strokeWidth={3} />
          {points.map((p, i) => (
            <g
              key={i}
              role="button"
              tabIndex={0}
              aria-label={`Waypoint ${i + 1}`}
              onClick={() => tap(i)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') tap(i); }}
              className="cursor-pointer outline-none"
            >
              <circle cx={p.x} cy={p.y} r={24} fill="transparent" />
              {i === at && <circle cx={p.x} cy={p.y} r={17} fill="none" stroke="#6ee7b7" strokeWidth={2} className="animate-pulse" />}
              <circle cx={p.x} cy={p.y} r={11} fill={i < at ? '#6ee7b7' : '#12303f'} stroke="#7cc4ff" strokeWidth={2} />
              <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={i < at ? '#06281c' : '#dbeafe'}>{i + 1}</text>
            </g>
          ))}
        </svg>
      </Screen>
      <Hint>Tap the waypoints in order.</Hint>
    </div>
  );
}

const HEXES = [[0, 0], [1, 0], [0.5, 0.86], [-0.5, 0.86], [-1, 0], [-0.5, -0.86], [0.5, -0.86]];

/** Light every plate. */
export function ShieldsPuzzle({ onDone }: PuzzleProps) {
  const [down, setDown] = useState(() => shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, 5));
  const done = useOnce(onDone);
  const raise = (i: number) => {
    const next = down.filter(d => d !== i);
    setDown(next);
    if (next.length === 0) done();
  };
  const hex = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
    }).join(' ');
  return (
    <div className="w-full space-y-3">
      <svg viewBox="0 0 220 200" className="mx-auto block w-full max-w-[240px]">
        {HEXES.map(([x, y], i) => {
          const off = down.includes(i);
          return (
            <polygon
              key={i}
              points={hex(110 + x * 62, 100 + y * 62, 33)}
              role="button"
              tabIndex={0}
              aria-label={`Plate ${i + 1}, ${off ? 'down' : 'up'}`}
              onClick={() => raise(i)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') raise(i); }}
              className="cursor-pointer outline-none transition-[fill] duration-150"
              fill={off ? '#7f1d1d' : '#7dd3fc'}
              stroke={off ? '#f87171' : '#e0f2fe'}
              strokeWidth={3}
            />
          );
        })}
      </svg>
      <Hint>Raise every red plate.</Hint>
    </div>
  );
}

/** Slide until your wave sits on top of theirs. */
export function DishPuzzle({ onDone }: PuzzleProps) {
  const target = useMemo(() => (Math.random() < 0.5 ? between(12, 35) : between(65, 90)), []);
  const [value, setValue] = useState(50);
  const [lock, setLock] = useState(0);
  const done = useOnce(onDone);
  const close = Math.abs(value - target) <= 3;
  useFrame(dt => {
    const next = close ? Math.min(1, lock + dt / 0.8) : 0;
    if (next !== lock) setLock(next);
    if (next >= 1) done();
  });
  const wave = (v: number) =>
    Array.from({ length: 76 }, (_, i) => `${i * 4},${60 + Math.sin((i / 76) * Math.PI * (2 + v * 0.09)) * (14 + v * 0.28)}`).join(' ');
  return (
    <div className="w-full space-y-3" data-target={target}>
      <Screen>
        <svg viewBox="0 0 300 120" className="block w-full">
          <polyline points={wave(target)} fill="none" stroke="#c4a7ff" strokeWidth={7} strokeOpacity={0.35} />
          <polyline points={wave(value)} fill="none" stroke={close ? '#6ee7b7' : '#f5f3ff'} strokeWidth={2.5} />
        </svg>
      </Screen>
      <input
        type="range" min={0} max={100} value={value} aria-label="Frequency"
        onChange={e => setValue(Number(e.target.value))}
        className="h-11 w-full cursor-pointer accent-emerald-400"
      />
      <Bar value={lock} />
      <Hint>Match your signal to the purple one, and hold it there.</Hint>
    </div>
  );
}

/** Nothing to do but stand there. */
export function UploadPuzzle({ onDone }: PuzzleProps) {
  const [sent, setSent] = useState<number | null>(null);
  const done = useOnce(onDone);
  useFrame(dt => {
    if (sent === null) return;
    const next = Math.min(1, sent + dt / 7);
    setSent(next);
    if (next >= 1) done();
  }, sent !== null);
  return (
    <div className="w-full space-y-4">
      <Screen className="p-4 font-mono text-xs leading-6 text-violet-200">
        <p>station.log &rarr; relay</p>
        <p className="text-ink-muted">{sent === null ? 'waiting for operator' : `${Math.round(sent * 100)}% sent`}</p>
      </Screen>
      <Bar value={sent ?? 0} />
      {sent === null
        ? <BigButton onClick={() => setSent(0)}>Start sending</BigButton>
        : <Hint>Stay at the console until it finishes.</Hint>}
    </div>
  );
}

/** Pick the rubbish out of the vent. */
export function FilterPuzzle({ onDone }: PuzzleProps) {
  const leaves = useMemo(
    () => Array.from({ length: 7 }, (_, i) => ({
      x: 10 + ((i * 37) % 76), y: 12 + ((i * 53) % 62), turn: between(0, 359), size: between(26, 36),
    })),
    []
  );
  const [gone, setGone] = useState<number[]>([]);
  const done = useOnce(onDone);
  const flick = (i: number) => {
    if (gone.includes(i)) return;
    const next = [...gone, i];
    setGone(next);
    if (next.length === leaves.length) done();
  };
  return (
    <div className="w-full space-y-3">
      <Screen className="relative h-44">
        <div className="absolute inset-0 opacity-60 [background:repeating-linear-gradient(0deg,#33424e_0_7px,#10181f_7px_14px)]" />
        {leaves.map((l, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Leaf ${i + 1}`}
            onClick={() => flick(i)}
            disabled={gone.includes(i)}
            className={clsx(
              'absolute grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center text-lime-500 transition-all duration-300',
              gone.includes(i) && 'pointer-events-none translate-x-24 opacity-0'
            )}
            style={{ left: `${l.x + 4}%`, top: `${l.y + 8}%` }}
          >
            <Leaf size={l.size} fill="currentColor" stroke="#1a2e05" style={{ transform: `rotate(${l.turn}deg)` }} />
          </button>
        ))}
      </Screen>
      <Hint>Clear everything off the grille.</Hint>
    </div>
  );
}

/** Wait for the analysis, then pick the odd one out. */
export function SamplePuzzle({ onDone }: PuzzleProps) {
  const [bad, setBad] = useState(() => between(0, 4));
  const [progress, setProgress] = useState<number | null>(null);
  const [wrong, setWrong] = useState(false);
  const done = useOnce(onDone);
  const ready = progress !== null && progress >= 1;
  useFrame(dt => setProgress(p => Math.min(1, (p ?? 0) + dt / 3.5)), progress !== null && !ready);
  const pick = (i: number) => {
    if (!ready) return;
    if (i === bad) { done(); return; }
    setWrong(true);
    setTimeout(() => setWrong(false), 400);
    setBad(between(0, 4));
    setProgress(0);
  };
  return (
    <div className="w-full space-y-4">
      <div className={clsx('flex justify-center gap-3', wrong && 'animate-shake')}>
        {[0, 1, 2, 3, 4].map(i => (
          <button
            key={i}
            type="button"
            disabled={!ready}
            aria-label={ready && i === bad ? `Sample ${i + 1}, contaminated` : `Sample ${i + 1}`}
            onClick={() => pick(i)}
            className="relative h-28 w-11 overflow-hidden rounded-b-2xl rounded-t-md border-2 border-slate-300/50 bg-slate-100/10"
          >
            <span className={clsx(
              'absolute inset-x-0 bottom-0 h-3/5 transition-colors duration-500',
              ready && i === bad ? 'bg-red-500' : 'bg-sky-400'
            )} />
          </button>
        ))}
      </div>
      <Bar value={progress ?? 0} />
      {progress === null
        ? <BigButton onClick={() => setProgress(0)}>Run the analysis</BigButton>
        : <Hint>{ready ? 'Pick out the bad sample.' : 'Analysing…'}</Hint>}
    </div>
  );
}

/** Hold to pour, and let go between the lines. */
export function FuelPuzzle({ onDone }: PuzzleProps) {
  const [level, setLevel] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [spilled, setSpilled] = useState(false);
  const done = useOnce(onDone);
  useFrame(dt => {
    setLevel(l => {
      const next = l + dt / 3.4;
      if (next < 1) return next;
      setSpilled(true);
      setPouring(false);
      setTimeout(() => setSpilled(false), 900);
      return 0;
    });
  }, pouring);
  const hold = (held: boolean) => {
    setPouring(held && !spilled);
    if (!held && level >= 0.76 && level <= 0.95) done();
  };
  return (
    <div className="flex w-full items-stretch gap-5">
      <div
        className="relative h-44 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-slate-400/50 bg-base/80"
        data-level={Math.round(level * 100)}
      >
        <div className="absolute inset-x-0 bottom-0 bg-orange-500/90" style={{ height: `${level * 100}%` }} />
        <div className="absolute inset-x-0 border-y-2 border-dashed border-success bg-success/15" style={{ bottom: '76%', height: '19%' }} />
      </div>
      <div className="flex flex-1 flex-col justify-between gap-3">
        <Hint>{spilled ? 'Overfilled. Start again.' : 'Hold to pour. Let go between the green lines.'}</Hint>
        <HoldButton onHold={hold} label="Pour fuel" className="flex-1">Hold to pour</HoldButton>
      </div>
    </div>
  );
}

const STOCK = [
  { name: 'crates', icon: Package, tone: 'text-amber-400' },
  { name: 'tanks', icon: Cylinder, tone: 'text-sky-400' },
  { name: 'parts', icon: Box, tone: 'text-rose-400' },
] as const;

export function CountPuzzle({ onDone }: PuzzleProps) {
  const [seed, setSeed] = useState(0);
  const [wrong, setWrong] = useState(false);
  const done = useOnce(onDone);
  const { shelf, asked, answer, options } = useMemo(() => {
    const items = Array.from({ length: 16 }, () => between(0, 2));
    const which = between(0, 2);
    const n = items.filter(i => i === which).length;
    const near = [n - 2, n - 1, n + 1, n + 2, n + 3].filter(x => x >= 0);
    return { shelf: items, asked: which, answer: n, options: [n, ...shuffle(near).slice(0, 3)].sort((a, b) => a - b) };
    // A wrong answer is a new shelf, or guessing would be quicker than counting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);
  const pick = (n: number) => {
    if (n === answer) { done(); return; }
    setWrong(true);
    setTimeout(() => setWrong(false), 400);
    setSeed(s => s + 1);
  };
  return (
    <div className="w-full space-y-4" data-answer={answer}>
      <Screen className={clsx('grid grid-cols-8 gap-1 p-3', wrong && 'animate-shake')}>
        {shelf.map((k, i) => {
          const { icon: Icon, tone } = STOCK[k];
          return <Icon key={i} size={26} className={clsx('mx-auto', tone)} />;
        })}
      </Screen>
      <p className="text-center text-sm text-ink">How many <strong>{STOCK[asked].name}</strong> are there?</p>
      <div className="grid grid-cols-4 gap-2">
        {options.map(n => (
          <BigButton key={n} onClick={() => pick(n)} className="px-0 font-mono text-lg">{n}</BigButton>
        ))}
      </div>
    </div>
  );
}

const READINGS = ['Pulse', 'Breathing', 'Suit seal', 'Blood oxygen', 'Core temperature'];

/** Stand on the pad and be looked at. */
export function ScanPuzzle({ onDone }: PuzzleProps) {
  const [progress, setProgress] = useState(0);
  const done = useOnce(onDone);
  useFrame(dt => {
    const next = Math.min(1, progress + dt / 8);
    setProgress(next);
    if (next >= 1) done();
  }, progress < 1);
  return (
    <div className="w-full space-y-4">
      <Screen className="p-4">
        <ul className="space-y-1.5 font-mono text-xs">
          {READINGS.map((r, i) => {
            const read = progress > (i + 1) / (READINGS.length + 0.4);
            return (
              <li key={r} className="flex justify-between">
                <span className="text-ink-muted">{r}</span>
                <span className={read ? 'text-teal-300' : 'text-ink-muted/50'}>{read ? 'normal' : '···'}</span>
              </li>
            );
          })}
        </ul>
      </Screen>
      <Bar value={progress} />
      <Hint>Hold still. Anyone walking in can see you being scanned.</Hint>
    </div>
  );
}

/** Stop the needle in the green, three times. */
export function CoolantPuzzle({ onDone }: PuzzleProps) {
  const [hits, setHits] = useState(0);
  const [zone, setZone] = useState(() => between(20, 62));
  const [miss, setMiss] = useState(false);
  const [needle, setNeedle] = useState(0);
  const clock = useRef(0);
  const done = useOnce(onDone);
  useFrame(dt => {
    clock.current += dt * (0.62 + hits * 0.14);
    const k = clock.current % 2;
    setNeedle((k < 1 ? k : 2 - k) * 100);
  }, hits < 3);
  const stop = () => {
    if (hits >= 3) return;
    if (needle < zone - 1 || needle > zone + 20) {
      setMiss(true);
      setTimeout(() => setMiss(false), 400);
      return;
    }
    const next = hits + 1;
    setHits(next);
    if (next >= 3) done();
    else setZone(between(6, 74));
  };
  return (
    <div className="w-full space-y-4" data-needle={Math.round(needle)} data-zone={zone}>
      <div className={clsx('relative h-12 overflow-hidden rounded-xl border border-edge/70 bg-base/80', miss && 'animate-shake')}>
        <div className="absolute inset-y-0 bg-success/40" style={{ left: `${zone}%`, width: '19%' }} />
        <div className="absolute inset-y-0 w-1 -translate-x-1/2 bg-ink" style={{ left: `${needle}%` }} />
      </div>
      <div className="flex justify-center gap-2" aria-label={`${hits} of 3 valves set`}>
        {[0, 1, 2].map(i => (
          <span key={i} className={clsx('h-3 w-10 rounded-full', i < hits ? 'bg-success' : 'bg-surface')} />
        ))}
      </div>
      <BigButton onClick={stop}>Shut the valve</BigButton>
      <Hint>Press while the needle is in the green.</Hint>
    </div>
  );
}

/** Put each rod on its mark. */
export function RodsPuzzle({ onDone }: PuzzleProps) {
  const targets = useMemo(() => Array.from({ length: 4 }, () => between(18, 94)), []);
  const [rods, setRods] = useState([0, 0, 0, 0]);
  const done = useOnce(onDone);
  const ok = (i: number, v = rods[i]) => Math.abs(v - targets[i]) <= 6;
  const allSet = rods.every((v, i) => ok(i, v));
  useEffect(() => {
    if (!allSet) return;
    // A beat on the mark, so sweeping past the last one does not count.
    const t = setTimeout(done, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSet]);
  return (
    <div className="w-full space-y-3">
      <div className="flex justify-center gap-4">
        {rods.map((v, i) => (
          <Riser
            key={i} label={`Rod ${i + 1}`} value={v} target={targets[i]} ok={ok(i)}
            onChange={next => setRods(r => r.map((x, j) => (j === i ? next : x)))}
          />
        ))}
      </div>
      <Hint>Drag each rod onto its mark.</Hint>
    </div>
  );
}

/** Pump against the leak, and keep it in the green. */
export function PressurePuzzle({ onDone }: PuzzleProps) {
  const [level, setLevel] = useState(8);
  const [held, setHeld] = useState(0);
  const done = useOnce(onDone);
  const good = level >= 58 && level <= 86;
  useFrame(dt => {
    setLevel(l => Math.max(0, l - dt * 13));
    const next = good ? Math.min(1, held + dt / 2) : Math.max(0, held - dt);
    if (next !== held) setHeld(next);
    if (next >= 1) done();
  });
  const angle = -120 + level * 2.4;
  const arc = (from: number, to: number) => {
    const at = (v: number) => {
      const a = ((-120 + v * 2.4 - 90) * Math.PI) / 180;
      return `${100 + Math.cos(a) * 70} ${88 + Math.sin(a) * 70}`;
    };
    return `M ${at(from)} A 70 70 0 ${to - from > 75 ? 1 : 0} 1 ${at(to)}`;
  };
  return (
    <div className="w-full space-y-3" data-level={Math.round(level)}>
      <svg viewBox="0 0 200 140" className="mx-auto block w-full max-w-[230px]">
        <path d={arc(0, 100)} fill="none" stroke="#33424e" strokeWidth={13} strokeLinecap="round" />
        <path d={arc(58, 86)} fill="none" stroke="#4ade80" strokeWidth={13} />
        <g transform={`rotate(${angle} 100 88)`}>
          <line x1={100} y1={88} x2={100} y2={30} stroke="#f8fafc" strokeWidth={4} strokeLinecap="round" />
        </g>
        <circle cx={100} cy={88} r={8} fill="#f8fafc" />
      </svg>
      <Bar value={held} />
      <BigButton onClick={() => setLevel(l => Math.min(100, l + 11))}>Pump</BigButton>
      <Hint>It leaks. Keep the needle in the green for two seconds.</Hint>
    </div>
  );
}

/** Wind the clock to the right time. */
export function ClockPuzzle({ onDone }: PuzzleProps) {
  const target = useMemo(() => ({ h: between(1, 12), m: between(0, 11) * 5 }), []);
  const [time, setTime] = useState(() => {
    const h = ((target.h + between(2, 5) - 1) % 12) + 1;
    return { h, m: (target.m + between(2, 5) * 5) % 60 };
  });
  const done = useOnce(onDone);
  const set = (h: number, m: number) => {
    const next = { h: ((h + 11) % 12) + 1, m: (m + 60) % 60 };
    setTime(next);
    if (next.h === target.h && next.m === target.m) done();
  };
  const two = (n: number) => String(n).padStart(2, '0');
  const step = 'grid h-11 w-full place-items-center rounded-lg border border-edge/60 bg-surface/60 text-ink hover:border-accent/50 active:bg-accent/20';
  return (
    <div className="w-full space-y-4" data-target={`${target.h}:${target.m}`}>
      <p className="text-center text-sm text-ink-muted">
        Set it to <strong className="font-mono text-lg text-accent">{two(target.h)}:{two(target.m)}</strong>
      </p>
      <div className="mx-auto grid max-w-[220px] grid-cols-2 gap-3">
        <button type="button" className={step} aria-label="Hour up" onClick={() => set(time.h + 1, time.m)}>▲</button>
        <button type="button" className={step} aria-label="Minute up" onClick={() => set(time.h, time.m + 5)}>▲</button>
        <span className="text-center font-mono text-4xl text-ink" aria-label="Hour">{two(time.h)}</span>
        <span className="text-center font-mono text-4xl text-ink" aria-label="Minute">{two(time.m)}</span>
        <button type="button" className={step} aria-label="Hour down" onClick={() => set(time.h - 1, time.m)}>▼</button>
        <button type="button" className={step} aria-label="Minute down" onClick={() => set(time.h, time.m - 5)}>▼</button>
      </div>
    </div>
  );
}

/** Pull the lever and keep pulling. */
export function WastePuzzle({ onDone }: PuzzleProps) {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(1);
  const done = useOnce(onDone);
  useFrame(dt => {
    const next = Math.max(0, left - dt / 3);
    setLeft(next);
    if (next <= 0) done();
  }, open && left > 0);
  return (
    <div className="w-full space-y-3">
      <Screen className="relative h-36">
        {Array.from({ length: 12 }, (_, i) => (
          <Trash2
            key={i}
            size={22}
            className="absolute text-ink-muted transition-all duration-500"
            style={{
              left: `${6 + ((i * 29) % 84)}%`,
              top: `${left * 12 > i ? 18 + ((i * 41) % 56) : 118}%`,
              transform: `rotate(${i * 47}deg)`,
            }}
          />
        ))}
        <div className={clsx(
          'absolute inset-x-0 bottom-0 h-3 bg-gradient-to-r from-amber-500 to-amber-600 transition-transform duration-200',
          open && 'translate-y-full'
        )} />
      </Screen>
      <HoldButton onHold={setOpen} label="Open the chute">Hold to open the chute</HoldButton>
      <Hint>Keep holding until it is empty.</Hint>
    </div>
  );
}

/** Get every breaker up. */
export function BreakersPuzzle({ onDone }: PuzzleProps) {
  const [up, setUp] = useState(() => {
    const off = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4);
    return [0, 1, 2, 3, 4, 5].map(i => !off.includes(i));
  });
  const done = useOnce(onDone);
  const flip = (i: number) => {
    const next = up.map((v, j) => (j === i ? !v : v));
    setUp(next);
    if (next.every(Boolean)) done();
  };
  return (
    <div className="w-full space-y-4">
      <div className="flex justify-center gap-2.5">
        {up.map((on, i) => (
          <button
            key={i}
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={`Breaker ${i + 1}`}
            onClick={() => flip(i)}
            className="flex h-32 w-10 flex-col items-center gap-2 rounded-lg border border-edge/70 bg-base/80 p-1.5"
          >
            <span className={clsx('h-2.5 w-2.5 rounded-full', on ? 'bg-yellow-300 shadow-[0_0_8px_#fde047]' : 'bg-red-900')} />
            <span className="relative w-full flex-1 rounded bg-black/50">
              <span className={clsx(
                'absolute inset-x-1 h-9 rounded transition-all duration-150',
                on ? 'top-1 bg-yellow-400' : 'bottom-1 bg-slate-500'
              )} />
            </span>
          </button>
        ))}
      </div>
      <Hint>Switch every breaker up.</Hint>
    </div>
  );
}

/** Catch the surge as it jumps between cells. */
export function StabilisePuzzle({ onDone }: PuzzleProps) {
  const needed = 6;
  const [hits, setHits] = useState(0);
  const [hot, setHot] = useState(() => between(0, 8));
  const done = useOnce(onDone);
  const press = (i: number) => {
    if (i !== hot || hits >= needed) return;
    const next = hits + 1;
    setHits(next);
    if (next >= needed) { setHot(-1); done(); return; }
    setHot((hot + between(1, 8)) % 9);
  };
  return (
    <div className="w-full space-y-4">
      <div className="mx-auto grid max-w-[216px] grid-cols-3 gap-2.5">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={i === hot ? `Cell ${i + 1}, surging` : `Cell ${i + 1}`}
            onPointerDown={() => press(i)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') press(i); }}
            className={clsx(
              'aspect-square touch-manipulation rounded-xl border-2',
              i === hot ? 'border-red-300 bg-red-500 shadow-[0_0_20px_rgba(248,113,113,0.7)]' : 'border-edge/70 bg-base/80'
            )}
          />
        ))}
      </div>
      <Bar value={hits / needed} tone="danger" />
      <Hint>Press each cell as it surges.</Hint>
    </div>
  );
}
