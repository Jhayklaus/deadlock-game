import { useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Check, VenetianMask, TriangleAlert, Wrench } from 'lucide-react';
import { Minigame } from '../../minigames';
import type { ConsoleTask, StationConsole } from '../../../data/stationMaps';
import { getStationRoom } from '../../../data/stationMaps';
import { soundManager } from '../../../lib/sound';
import type { PuzzleProps } from './consoles/parts';
import Panel from './Panel';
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
    <Panel
      panelRef={panel}
      label={at.name}
      title={at.name}
      note={getStationRoom(at.roomId)?.name}
      icon={<Icon size={24} strokeWidth={2.5} />}
      danger={kind !== 'task'}
      onClose={onClose}
      closeLabel="Leave the console"
      className="max-w-sm"
    >
      {done ? (
        <div className="py-10 text-center">
          <span className="mx-auto mb-4 grid h-20 w-20 animate-pop place-items-center rounded-full bg-success text-print"><Check size={44} strokeWidth={4} /></span>
          <p className="font-display text-xl text-ink">{kind === 'fake' ? 'Looked convincing.' : 'Done!'}</p>
        </div>
      ) : (
        <div className="grid min-h-[190px] place-items-center"><Puzzle onDone={finish} /></div>
      )}

      {!done && kind === 'fake' && (
        <p className="mt-4 text-center font-medium leading-snug text-danger">You are only pretending. This will not move the crew&rsquo;s progress bar.</p>
      )}
    </Panel>
  );
}
