import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';

/** What every console puzzle is given. */
export interface PuzzleProps {
  onDone: () => void;
}

/** Runs on every animation frame, with the seconds since the last one. */
export function useFrame(fn: (dt: number) => void, active = true) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    if (!active) return;
    let id = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      latest.current(dt);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [active]);
}

/** Calls `onDone` exactly once, however often the puzzle thinks it is solved. */
export function useOnce(onDone: () => void): () => void {
  const fired = useRef(false);
  return () => {
    if (fired.current) return;
    fired.current = true;
    onDone();
  };
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-center font-medium leading-snug text-ink-muted">{children}</p>;
}

/** The recessed screen most puzzles are drawn on. */
export function Screen({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={clsx('w-full overflow-hidden rounded-2xl bg-pit/75 inset-tray', className)}>
      {children}
    </div>
  );
}

export function Bar({ value, tone = 'accent' }: { value: number; tone?: 'accent' | 'danger' }) {
  return (
    <div className="h-4 w-full overflow-hidden rounded-full bg-pit/75">
      <div
        className={clsx('h-full rounded-full', tone === 'danger' ? 'bg-danger' : 'bg-accent')}
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
      />
    </div>
  );
}

export function BigButton({ children, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={clsx(
        'key min-h-[50px] w-full select-none rounded-2xl px-4 font-extrabold text-print disabled:opacity-40',
        className
      )}
    >
      {children}
    </button>
  );
}

/** A button that reports being held, by finger, mouse or space bar. */
export function HoldButton({ onHold, children, className, label }: {
  onHold: (held: boolean) => void;
  children: React.ReactNode;
  className?: string;
  label: string;
}) {
  const [held, setHeld] = useState(false);
  const set = (next: boolean) => {
    if (next === held) return;
    setHeld(next);
    onHold(next);
  };
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={held}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); set(true); }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } }}
      onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(false); } }}
      onBlur={() => set(false)}
      className={clsx(
        'min-h-[60px] w-full touch-none select-none rounded-2xl font-extrabold text-print',
        held ? 'translate-y-1 bg-accent-soft shadow-[0_1px_0_rgb(var(--pit))]' : 'key',
        className
      )}
    >
      {children}
    </button>
  );
}

/** An upright slider. Drag it, or use the arrow keys. */
export function Riser({ value, onChange, target, ok, label }: {
  /** 0 at the bottom, 100 at the top. */
  value: number;
  onChange: (value: number) => void;
  target: number;
  ok: boolean;
  label: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const move = (clientY: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return;
    onChange(Math.round(Math.max(0, Math.min(100, ((box.bottom - 12 - clientY) / (box.height - 24)) * 100))));
  };
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      data-target={target}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientY); }}
      onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') move(e.clientY); }}
      onKeyDown={e => {
        const by = e.key === 'ArrowUp' ? 4 : e.key === 'ArrowDown' ? -4 : 0;
        if (!by) return;
        e.preventDefault();
        onChange(Math.max(0, Math.min(100, value + by)));
      }}
      className="relative h-40 w-14 cursor-grab touch-none rounded-2xl bg-pit/75 inset-tray active:cursor-grabbing"
    >
      {/* Where it should end up */}
      <span
        className="absolute inset-x-1 h-6 rounded-lg border-2 border-dashed border-accent/80 bg-accent/15"
        style={{ bottom: `calc(${target}% * 0.85)` }}
      />
      <span
        className={clsx(
          'absolute inset-x-1.5 h-6 rounded-lg shadow-[inset_0_2px_0_rgb(255_255_255/0.5),0_3px_0_rgb(var(--pit))]',
          ok ? 'bg-success' : 'bg-paper'
        )}
        style={{ bottom: `calc(${value}% * 0.85)` }}
      />
    </div>
  );
}

export function shuffle<T>(xs: ReadonlyArray<T>): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
