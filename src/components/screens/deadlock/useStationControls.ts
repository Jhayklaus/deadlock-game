import { useEffect, useRef } from 'react';
import { stationWorld } from '../../../lib/station/world';

/** What a key can ask for. Movement is separate, because it is held. */
export type StationAction =
  | 'use' | 'report' | 'kill' | 'vent' | 'ability' | 'map' | 'chat' | 'close' | 'mic'
  | 'lights' | 'doors' | 'reactor' | 'vent-prev' | 'vent-next';

const KEYS: Record<string, StationAction> = {
  KeyE: 'use', Space: 'use', Enter: 'use',
  KeyR: 'report',
  KeyQ: 'kill',
  KeyV: 'vent',
  KeyF: 'ability',
  KeyM: 'map', Tab: 'map',
  KeyT: 'chat',
  KeyN: 'mic',
  Escape: 'close',
  Digit1: 'lights', Digit2: 'doors', Digit3: 'reactor',
};

const MOVES: Record<string, readonly [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

/**
 * The keyboard.
 *
 * Uses the physical key rather than the letter on it, so WASD is the same
 * shape under the hand on every keyboard layout.
 */
export function useStationControls(onAction: (action: StationAction) => void, panelOpen: boolean) {
  const act = useRef(onAction);
  act.current = onAction;
  const blocked = useRef(panelOpen);
  blocked.current = panelOpen;

  useEffect(() => {
    const held = new Set<string>();

    const steer = () => {
      let x = 0;
      let y = 0;
      if (!blocked.current) {
        for (const code of held) {
          x += MOVES[code][0];
          y += MOVES[code][1];
        }
      }
      x = Math.sign(x);
      y = Math.sign(y);
      const n = Math.hypot(x, y) || 1;
      stationWorld.input = { x: x / n, y: y / n };
    };

    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (typing(e.target)) {
        // Escape still gets you out of the chat box.
        if (e.code === 'Escape') act.current('close');
        return;
      }
      // The guide pages with the arrow keys, and any window closes with Escape.
      if (document.querySelector('[data-takes-keys]')) return;
      const move = MOVES[e.code];
      if (move) {
        // Arrow keys and page scrolling, or a puzzle's own sliders.
        if (blocked.current) return;
        e.preventDefault();
        if (stationWorld.vent) {
          if (!e.repeat && move[0] !== 0) act.current(move[0] < 0 ? 'vent-prev' : 'vent-next');
          return;
        }
        held.add(e.code);
        steer();
        return;
      }
      const action = KEYS[e.code];
      if (!action) return;
      // Inside a panel, Space and Enter belong to whatever is focused there.
      if (blocked.current && action !== 'close' && action !== 'map' && action !== 'mic') return;
      e.preventDefault();
      if (!e.repeat) act.current(action);
    };
    const up = (e: KeyboardEvent) => {
      if (held.delete(e.code)) steer();
    };
    // Letting go of a key in another window never reaches us.
    const release = () => { held.clear(); steer(); };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      release();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, []);

  // Opening a panel stops you where you are.
  useEffect(() => {
    if (panelOpen) stationWorld.input = { x: 0, y: 0 };
  }, [panelOpen]);
}
