import { useEffect, useState } from 'react';
import { useGameStore } from '../lib/store';
import { soundManager } from '../lib/sound';
import { clsx } from 'clsx';
import { Clock } from 'lucide-react';

interface TimerProps {
  className?: string;
}

export function Timer({ className }: TimerProps) {
  const { timerEnd, phase, uiScreen } = useGameStore(state => ({
    timerEnd: state.timerEnd,
    phase: state.phase,
    uiScreen: state.uiScreen,
  }));
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  /**
   * Phases that actually run a clock.
   *
   * `timerEnd` is persisted, so a finished or abandoned game left one in the
   * past and the pill sat there reading 0:00 on lobby and join screens where
   * nothing was being timed.
   */
  const timed =
    uiScreen === 'in_lobby' && phase !== 'lobby' && phase !== 'game_over';

  useEffect(() => {
    if (!timerEnd) {
      setTimeLeft(null);
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.ceil((timerEnd - now) / 1000);
      
      if (remaining <= 0) {
        setTimeLeft(0);
        clearInterval(interval);
      } else {
        setTimeLeft(remaining);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [timerEnd]);

  useEffect(() => {
    if (timeLeft !== null && timeLeft <= 10 && timeLeft > 0) {
      if (timeLeft <= 5) {
        soundManager.playCountdownUrgent();
      } else {
        soundManager.playCountdownTick();
      }
    }
  }, [timeLeft]);

  if (timeLeft === null || !timed) return null;

  const urgent = timeLeft <= 10;

  return (
    <div
      role="timer"
      aria-live="off"
      className={clsx(
        'flex items-center gap-2.5 rounded-2xl px-5 py-2.5 solid-shadow-sm transition-colors duration-300',
        urgent ? 'animate-throb bg-[#d3243c] text-white' : 'bg-paper text-print',
        className
      )}
    >
      <Clock size={20} strokeWidth={3} />
      {/* `tabular` keeps the digits from jittering as the count ticks down. */}
      <span className="font-display text-xl leading-none tabular">
        {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
      </span>
    </div>
  );
}
