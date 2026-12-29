import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { ArrowLeft, ArrowRight, Check, Clock, HelpCircle, Users, X } from 'lucide-react';
import { getModeGuide, type GuideIcon } from '../data/modeGuides';
import type { GameModeId } from '../lib/types';
import { getMode } from '../modes/registry';
// Side-effect import: ensures the registry is populated before we read it.
import '../modes/index';
import { Prop, RoleArt, Scene, type PropId } from './art';
import { HeaderButton } from './HeaderButton';
import { Button } from './ui/Button';

const SEEN_KEY = 'mafieux-guide-seen';

/** Modes whose walkthrough this browser has already been shown. */
function readSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    // Private browsing, blocked storage, corrupt value — treat as unseen.
    return [];
  }
}

function markSeen(modeId: GameModeId) {
  try {
    const seen = readSeen();
    if (!seen.includes(modeId)) {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, modeId]));
    }
  } catch {
    // Storage unavailable — the guide simply offers itself again next time.
  }
}

export function hasSeenGuide(modeId: GameModeId): boolean {
  return readSeen().includes(modeId);
}


interface ModeGuideProps {
  modeId: GameModeId;
  isOpen: boolean;
  onClose: () => void;
}

export default function ModeGuide({ modeId, isOpen, onClose }: ModeGuideProps) {
  const guide = useMemo(() => getModeGuide(modeId), [modeId]);
  // Player counts come from the mode definition, never a second copy.
  const def = useMemo(() => getMode(modeId), [modeId]);
  const [index, setIndex] = useState(0);

  const total = guide.steps.length;
  const step = guide.steps[index];
  const isLast = index === total - 1;

  // Restart from the top whenever the guide is opened, or the mode changes.
  useEffect(() => {
    if (isOpen) setIndex(0);
  }, [isOpen, modeId]);

  const finish = useCallback(() => {
    markSeen(modeId);
    onClose();
  }, [modeId, onClose]);

  const next = useCallback(() => {
    if (isLast) finish();
    else setIndex(i => Math.min(i + 1, total - 1));
  }, [isLast, finish, total]);

  const back = useCallback(() => setIndex(i => Math.max(i - 1, 0)), []);

  // Arrow keys page through; Escape dismisses.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, next, back, finish]);

  if (!isOpen || !step) return null;

  return createPortal(
    <div data-theme={modeId} className="fixed inset-0 z-[60] flex items-center justify-center p-3 font-sans text-ink sm:p-6">
      <div className="absolute inset-0 bg-pit/85 animate-in fade-in duration-200" onClick={finish} />

      <div
        role="dialog"
        aria-modal="true"
        data-takes-keys
        aria-label={`How to play ${guide.name}`}
        className="relative flex max-h-[92dvh] w-full max-w-lg animate-pop flex-col overflow-hidden rounded-[32px] bg-base solid-shadow-lg sideways:max-w-3xl sideways:flex-row"
      >
        {/* The picture book */}
        <div className="relative h-52 shrink-0 overflow-hidden bg-surface sm:h-60 sideways:h-auto sideways:w-2/5">
          <span className="sunburst absolute inset-0 opacity-50" aria-hidden="true" />
          <div key={index} className="absolute inset-x-0 bottom-0 top-3 flex animate-pop items-end justify-center">
            <GuideArt mode={modeId} icon={step.icon} />
          </div>
          <p className="absolute left-4 top-4 rounded-2xl bg-paper px-3.5 py-1.5 font-display text-print">{guide.name}</p>
          <button
            onClick={finish}
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-2xl key key-paper text-print"
            aria-label="Close guide"
          >
            <X size={20} strokeWidth={3} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div key={index} className="flex-1 overflow-y-auto px-6 pb-4 pt-5 animate-in fade-in slide-in-from-right-3 duration-300">
            {index === 0 && (
              <p className="mb-2 flex flex-wrap gap-x-4 gap-y-1 font-bold text-ink-muted">
                <span className="flex items-center gap-1.5"><Users size={17} strokeWidth={2.5} /> {def.minPlayers} to {def.maxPlayers} players</span>
                <span className="flex items-center gap-1.5"><Clock size={17} strokeWidth={2.5} /> {guide.length}</span>
              </p>
            )}
            <h2 className="font-display text-display-sm text-ink">{step.title}</h2>
            <p className="mt-3 text-lg leading-snug text-ink-muted">{step.body}</p>

            {step.example && (
              <div className="mt-5 rounded-3xl bg-paper px-5 py-4 text-print">
                <p className="text-sm font-extrabold text-print/55">{step.example.label}</p>
                {step.example.lines.map((line, i) => <p key={i} className="mt-1.5 font-medium leading-snug">{line}</p>)}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-4 px-6 pb-6 pt-3">
            {/* A row of dots does not fit beside the buttons on a phone. */}
            <p className="font-display text-ink-muted tabular sm:hidden" aria-hidden="true">{index + 1}/{total}</p>
            <div className="hidden items-center sm:flex" role="tablist" aria-label="Guide progress">
              {guide.steps.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  aria-label={`Step ${i + 1} of ${total}`}
                  aria-selected={i === index}
                  role="tab"
                  className="group flex h-8 items-center px-[3px]"
                >
                  <span className={clsx('block h-3 rounded-full transition-all duration-300 ease-out-expo', i === index ? 'w-7 bg-accent' : 'w-3 bg-ink/25 group-hover:bg-ink/50')} />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2.5">
              {index > 0 && (
                <Button onClick={back} variant="secondary" size="icon" aria-label="Back"><ArrowLeft size={22} strokeWidth={3} /></Button>
              )}
              <Button onClick={next}>
                {isLast ? <>Got it <Check size={20} strokeWidth={3} /></> : <>Next <ArrowRight size={20} strokeWidth={3} /></>}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

const PROPS: Partial<Record<GuideIcon, PropId>> = {
  moon: 'moon', sun: 'sun', vote: 'ballot', trophy: 'trophy', skull: 'grave', key: 'envelope', message: 'shush',
};

/** Somebody from the game in question, for the steps that are about people. */
const PEOPLE: Record<GameModeId, Partial<Record<GuideIcon, string>>> = {
  classic_mafia: { eye: 'detective', lightbulb: 'civilian', radio: 'spy' },
  word_impostor: { eye: 'impostor', lightbulb: 'crewmate', radio: 'crewmate' },
  undercover: { eye: 'undercover', lightbulb: 'common', radio: 'blank' },
  frequency_spy: { eye: 'frequency_spy', lightbulb: 'operative', radio: 'operative' },
  deadlock: { eye: 'station_tracker', lightbulb: 'station_engineer', radio: 'station_medic', skull: 'station_impostor', key: 'station_crew' },
};

function GuideArt({ mode, icon }: { mode: GameModeId; icon: GuideIcon }) {
  const who = PEOPLE[mode][icon];
  if (who) return <RoleArt role={who} className="h-full w-auto" />;
  const prop = PROPS[icon];
  return prop ? <Prop id={prop} className="h-full w-auto" /> : <Scene id={mode} className="h-full w-auto" />;
}

/**
 * Header control that opens the walkthrough, and shows it unprompted the
 * first time this browser sees a given mode's lobby.
 */
export function HowToPlayButton({ modeId, autoOpenInLobby }: { modeId: GameModeId; autoOpenInLobby: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [autoShown, setAutoShown] = useState(false);

  useEffect(() => {
    if (!autoOpenInLobby || autoShown) return;
    if (hasSeenGuide(modeId)) return;
    setIsOpen(true);
    setAutoShown(true);
  }, [autoOpenInLobby, autoShown, modeId]);

  // One that opened by itself must not sit on top of the game once it starts:
  // the first thing it would hide is the player's own role.
  useEffect(() => {
    if (!autoOpenInLobby) setIsOpen(false);
  }, [autoOpenInLobby]);

  // A different mode gets its own first-time showing.
  useEffect(() => setAutoShown(false), [modeId]);

  return (
    <>
      <HeaderButton icon={HelpCircle} label="How to play" text="How to play" onClick={() => setIsOpen(true)} />
      <ModeGuide modeId={modeId} isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
