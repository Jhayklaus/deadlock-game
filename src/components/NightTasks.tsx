import { useCallback, useState } from 'react';
import { clsx } from 'clsx';
import { useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Check, RefreshCw, Trophy } from 'lucide-react';
import { Minigame, MINIGAME_META, pickMinigame, type TaskKind } from './minigames';

/**
 * Small tasks for players with nothing to do at night.
 *
 * Civilians previously sat through every night phase watching a timer, which
 * is the longest stretch of dead time in the game. These are deliberately
 * short and low-stakes: they pass the time and feed a shared town progress
 * bar, nothing more.
 */

export default function NightTasks() {
  const { taskProgress, myTasksDone, enabled } = useGameStore(state => ({
    taskProgress: state.taskProgress,
    myTasksDone: state.myTasksDone,
    enabled: state.settings.nightTasksEnabled !== false,
  }));

  const [kind, setKind] = useState<TaskKind>(() => pickMinigame());
  const [round, setRound] = useState(0);
  const [justDone, setJustDone] = useState(false);

  const handleDone = useCallback(() => {
    setJustDone(true);
    networkManager.sendTaskComplete(kind);
  }, [kind]);

  const nextTask = () => {
    setJustDone(false);
    // Avoid handing out the same task twice in a row.
    setKind(pickMinigame(kind));
    setRound(r => r + 1);
  };

  if (!enabled) return null;

  const meta = MINIGAME_META[kind];
  const Icon = meta.icon;
  const pct = taskProgress.required > 0
    ? Math.min(100, Math.round((taskProgress.completed / taskProgress.required) * 100))
    : 0;
  const metQuota = taskProgress.required > 0 && taskProgress.completed >= taskProgress.required;

  return (
    <Card variant="glass" padding="lg">
      <div className="mb-5 flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-print"><Icon size={26} strokeWidth={2.5} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl text-ink">{meta.title}</h3>
          <p className="text-ink-muted">{meta.blurb}</p>
        </div>
        {myTasksDone > 0 && <span className="shrink-0 rounded-full bg-pit/40 px-3 py-1 text-sm font-bold text-ink">{myTasksDone} done</span>}
      </div>

      <div className="grid min-h-[230px] place-items-center rounded-3xl bg-pit/30 px-4 py-5">
        {justDone ? (
          <div className="text-center">
            <span className="mx-auto mb-4 grid h-20 w-20 animate-pop place-items-center rounded-full bg-success text-print"><Check size={44} strokeWidth={4} /></span>
            <Button onClick={nextTask} variant="secondary"><RefreshCw size={18} strokeWidth={3} /> Do another</Button>
          </div>
        ) : (
          <div key={`${kind}-${round}`} className="w-full animate-in fade-in duration-300">
            <Minigame kind={kind} onDone={handleDone} />
          </div>
        )}
      </div>

      {/* Shared town progress */}
      {taskProgress.required > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between font-bold">
            <span className="text-ink">The town&rsquo;s chores</span>
            <span className={clsx('tabular', metQuota ? 'text-success' : 'text-ink-muted')}>{taskProgress.completed} of {taskProgress.required}</span>
          </div>
          <div className="h-4 overflow-hidden rounded-full bg-pit/45">
            <div className={clsx('h-full rounded-full transition-all duration-500 ease-out-expo', metQuota ? 'bg-success' : 'bg-accent')} style={{ width: `${pct}%` }} />
          </div>
          {metQuota && (
            <p className="mt-2.5 flex items-center gap-2 font-bold text-success"><Trophy size={18} strokeWidth={2.5} /> All done. You get longer to talk tomorrow.</p>
          )}
        </div>
      )}
    </Card>
  );
}
