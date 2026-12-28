import { useGameStore } from '../../../lib/store';
import { getConsole, getStationRoom } from '../../../data/stationMaps';
import { Card } from '../../ui/Card';
import { MapPin } from 'lucide-react';
import CrewPortrait from './CrewPortrait';
import { useSuits } from './useSuits';

const CREW_KEYS = [
  ['WASD', 'walk'], ['E', 'use'], ['R', 'report a body'], ['F', 'motion scan'], ['M', 'map'],
];
const IMPOSTOR_KEYS = [
  ['WASD', 'walk'], ['Q', 'kill'], ['V', 'vent'], ['1 2 3', 'sabotage'], ['R', 'report'], ['M', 'map'],
];

export default function RoleReveal() {
  const { myId, players, myModeRoleId, deadlock } = useGameStore(state => ({
    myId: state.myId,
    players: state.players,
    myModeRoleId: state.myModeRoleId,
    deadlock: state.deadlock,
  }));

  const suits = useSuits();
  const isImpostor = myModeRoleId === 'station_impostor';
  const mates = deadlock.teammates.filter(id => id !== myId && players[id]);

  return (
    <div className="w-full max-w-lg mx-auto animate-in fade-in zoom-in-95 duration-500">
      <Card variant="glass" className="text-center py-8">
        <div className="flex items-end justify-center gap-3 mb-4">
          <CrewPortrait suit={suits[myId] ?? 0} size={132} />
          {isImpostor && mates.map(id => (
            <div key={id} className="text-center">
              <CrewPortrait suit={suits[id] ?? 0} size={92} className="mx-auto" />
              <p className="mt-1 text-xs font-semibold text-danger">{players[id].name}</p>
            </div>
          ))}
        </div>

        <p className="text-sm text-ink-muted mb-1">You are {isImpostor ? 'the' : 'on the'}</p>
        <h1 className={`font-display text-5xl mb-4 ${isImpostor ? 'text-danger' : 'text-accent'}`}>
          {isImpostor ? 'IMPOSTOR' : 'CREW'}
        </h1>

        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed mb-5">
          {isImpostor
            ? 'Kill the crew without being seen. Crawl through the vents to get away, and break the station when you need a distraction. The tasks below are only a cover story.'
            : 'Walk the station and finish your tasks. Report any body you find. Your motion scanner shows who is moving nearby, but not who they are.'}
        </p>

        <ul className="mb-5 flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-ink-muted">
          {(isImpostor ? IMPOSTOR_KEYS : CREW_KEYS).map(([key, what]) => (
            <li key={what} className="flex items-center gap-1.5">
              <kbd className="rounded border border-edge bg-base/70 px-1.5 py-0.5 font-mono text-[11px] text-ink">{key}</kbd> {what}
            </li>
          ))}
        </ul>

        {deadlock.myTasks.length > 0 && (
          <div className="mx-auto max-w-xs text-left rounded-xl border border-edge/60 bg-base/40 p-4">
            <p className="text-xs font-semibold text-ink mb-2">
              {isImpostor ? 'Your cover story' : 'Your tasks'}
            </p>
            <ul className="space-y-1.5">
              {deadlock.myTasks.map(id => {
                const c = getConsole(id);
                return (
                  <li key={id} className="flex items-center gap-2 text-sm text-ink">
                    <MapPin size={13} className="text-ink-muted shrink-0" />
                    <span>{c?.name} <span className="text-ink-muted">in {getStationRoom(c?.roomId)?.name}</span></span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
