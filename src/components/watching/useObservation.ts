import { networkManager } from '../../lib/network';
import type { Observation } from '../../lib/network';
import { useNow } from '../screens/deadlock/useNow';

/**
 * Everything the host knows, read again a few times a second.
 *
 * The network layer keeps votes, roles and night moves to itself so that they
 * can never end up in the store by accident. Null unless this is a watching
 * host.
 */
export function useObservation(everyMs = 250): Observation | null {
  useNow(everyMs);
  return networkManager.observe();
}
