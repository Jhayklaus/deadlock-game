import { clsx } from 'clsx';
import {
  AirVent, Cctv, Check, Flag, Lightbulb, Megaphone, ShieldPlus, Skull, Sparkles, Vote, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { StationEvent, StationEventKind } from '../../../lib/station/state';

const STYLES: Record<StationEventKind, [LucideIcon, string]> = {
  round: [Flag, 'text-ink-muted'],
  kill: [Skull, 'text-danger'],
  saved: [ShieldPlus, 'text-info'],
  vent: [AirVent, 'text-warning'],
  ability: [Sparkles, 'text-info'],
  task: [Check, 'text-success'],
  sabotage: [Lightbulb, 'text-warning'],
  fix: [Wrench, 'text-accent'],
  cams: [Cctv, 'text-ink-muted'],
  meeting: [Megaphone, 'text-info'],
  vote: [Vote, 'text-info'],
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What really happened, newest first. */
export default function EventLog({ log, className }: { log: ReadonlyArray<StationEvent>; className?: string }) {
  const start = log[0]?.at ?? 0;
  if (log.length === 0) return <p className={clsx('p-5 text-center text-ink-muted', className)}>Nothing has happened yet.</p>;
  return (
    <ol aria-label="What really happened" className={clsx('select-text', className)}>
      {[...log].reverse().map(e => {
        const [Icon, tone] = STYLES[e.kind];
        const quiet = e.kind === 'task' || e.kind === 'round' || e.kind === 'cams';
        return (
          <li key={e.n} className={clsx('flex items-start gap-3 px-4 py-2 text-sm leading-snug', quiet ? 'text-ink-muted' : 'text-ink')}>
            <Icon size={17} strokeWidth={2.5} className={clsx('mt-px shrink-0', tone)} />
            <span className="min-w-0 flex-1">{e.text}</span>
            <span className="shrink-0 text-xs font-bold tabular text-ink-muted">{clock(e.at - start)}</span>
          </li>
        );
      })}
    </ol>
  );
}
