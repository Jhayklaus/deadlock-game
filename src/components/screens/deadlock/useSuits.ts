import { useMemo } from 'react';
import { useGameStore } from '../../../lib/store';
import { suitsFor } from '../../../lib/station/state';

/** Everyone's suit colour, including before the station has sent its first update. */
export function useSuits(): Record<string, number> {
  const { colors, players } = useGameStore(state => ({ colors: state.deadlock.colors, players: state.players }));
  return useMemo(
    () => {
      const ids = Object.keys(players);
      // Colours left over from the last game do not cover someone who has just joined.
      return ids.every(id => id in colors) ? colors : suitsFor(ids);
    },
    [colors, players]
  );
}
