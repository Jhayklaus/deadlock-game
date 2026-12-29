import { clsx } from 'clsx';
import {
  AirVent, Check, Flag, Lightbulb, Megaphone, ShieldPlus, Skull, Sparkles, Vote, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { StationEvent, StationEventKind } from '../../../lib/station/state';

const STYLES: Record<StationEventKind, [LucideIcon, string]> = {
  round: [Flag, 'text-ink-muted'],
  kill: [Skull, 'text-danger'],
  saved: [ShieldPlus, 'text-cyan-300'],
  vent: [AirVent, 'text-orange-300'],
  ability: [Sparkles, 'text-fuchsia-300'],
  task: [Check, 'text-success/80'],
  sabotage: [Lightbulb, 'text-warning'],
  fix: [Wrench, 'text-accent'],
  meeting: [Megaphone, 'text-sky-300'],
  vote: [Vote, 'text-sky-300'],
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What really happened, newest first. */
export default function EventLog({ log, className }: { log: ReadonlyArray<StationEvent>; className?: string }) {
  const start = log[0]?.at ?? 0;
  if (log.length === 0) return <p className={clsx('p-4 text-center text-sm text-ink-muted', className)}>Nothing has happened yet.</p>;
  return (
    <ol aria-label="What really happened" className={clsx('select-text', className)}>
      {[...log].reverse().map(e => {
        const [Icon, tone] = STYLES[e.kind];
        const quiet = e.kind === 'task' || e.kind === 'round';
        return (
          <li key={e.n} className={clsx('flex items-start gap-2.5 px-3 py-1.5 text-[13px] leading-snug', quiet ? 'text-ink-muted' : 'text-ink')}>
            <Icon size={14} className={clsx('mt-0.5 shrink-0', tone)} />
            <span className="min-w-0 flex-1">{e.text}</span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">{clock(e.at - start)}</span>
          </li>
        );
      })}
    </ol>
  );
}
