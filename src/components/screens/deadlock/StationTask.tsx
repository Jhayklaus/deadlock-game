import { useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { clsx } from 'clsx';
import { X, Check, VenetianMask, TriangleAlert, Wrench } from 'lucide-react';
import { Minigame } from '../../minigames';
import type { ConsoleTask, StationConsole } from '../../../data/stationMaps';
import { getStationRoom } from '../../../data/stationMaps';
import { soundManager } from '../../../lib/sound';
import type { PuzzleProps } from './consoles/parts';
import * as P from './consoles/puzzles';

const PUZZLES: Record<ConsoleTask, ComponentType<PuzzleProps>> = {
  wires: ({ onDone }) => <Minigame kind="wires" onDone={onDone} />,
  memory: ({ onDone }) => <Minigame kind="memory" onDone={onDone} />,
  keypad: ({ onDone }) => <Minigame kind="keypad" onDone={onDone} />,
  course: P.CoursePuzzle,
  shields: P.ShieldsPuzzle,
  dish: P.DishPuzzle,
  upload: P.UploadPuzzle,
  filter: P.FilterPuzzle,
  sample: P.SamplePuzzle,
  fuel: P.FuelPuzzle,
  count: P.CountPuzzle,
  scan: P.ScanPuzzle,
  coolant: P.CoolantPuzzle,
  rods: P.RodsPuzzle,
  pressure: P.PressurePuzzle,
  clock: P.ClockPuzzle,
  waste: P.WastePuzzle,
  breakers: P.BreakersPuzzle,
  stabilise: P.StabilisePuzzle,
};

/**
 * A console, opened.
 *
 * It covers the middle of the screen on purpose. The edges stay visible, so
 * you might just catch somebody walking in, but you are not watching the door.
 */
export default function StationTask({ console: at, kind, onComplete, onClose }: {
  console: StationConsole;
  /** `fake` is an impostor keeping up appearances: it plays, but counts for nothing. */
  kind: 'task' | 'fake' | 'repair';
  onComplete: () => void;
  onClose: () => void;
}) {
  const [done, setDone] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const Puzzle = PUZZLES[at.task];

  useEffect(() => {
    panel.current?.focus();
    return () => clearTimeout(timer.current);
  }, []);

  const finish = () => {
    setDone(true);
    if (kind !== 'fake') soundManager.playTaskDone();
    // Counted now rather than after the flourish: being killed in between
    // should not undo finished work.
    onComplete();
    timer.current = setTimeout(onClose, 650);
  };

  const Icon = kind === 'fake' ? VenetianMask : kind === 'repair' ? TriangleAlert : Wrench;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={at.name}
        className={clsx(
          'relative max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border bg-elevated p-5 shadow-2xl outline-none edge-light',
          'animate-in fade-in zoom-in-95 duration-200',
          kind === 'task' ? 'border-edge/70' : 'border-danger/50'
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className={clsx('shrink-0 rounded-lg p-2', kind === 'task' ? 'bg-accent/10 text-accent' : 'bg-danger/10 text-danger')}>
              <Icon size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-ink-muted">{getStationRoom(at.roomId)?.name}</p>
              <h3 className="truncate font-heading text-[1rem] font-semibold text-ink">{at.name}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface hover:text-ink"
            aria-label="Leave the console"
          >
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="py-10 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full border border-success/40 bg-success/15">
              <Check size={22} className="text-success" />
            </div>
            <p className="font-semibold text-ink">{kind === 'fake' ? 'Looked convincing.' : 'Done.'}</p>
          </div>
        ) : (
          <div className="grid min-h-[190px] place-items-center">
            <Puzzle onDone={finish} />
          </div>
        )}

        {!done && kind === 'fake' && (
          <p className="mt-4 text-center text-xs text-danger">
            You are only pretending. This will not move the crew’s progress bar.
          </p>
        )}
      </div>
    </div>
  );
}
