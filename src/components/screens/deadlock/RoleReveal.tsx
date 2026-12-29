import { useEffect } from 'react';
import { useGameStore } from '../../../lib/store';
import { getConsole, getStationRoom } from '../../../data/stationMaps';
import type { StationRole } from '../../../data/stationRoles';
import { rolesInPlay, stationRole } from '../../../data/stationRoles';
import { Card } from '../../ui/Card';
import { MapPin } from 'lucide-react';
import { stationScore } from '../../../lib/station/score';
import CrewPortrait from './CrewPortrait';
import { useSuits } from './useSuits';

const SIDE_LINES = {
  crew: ['You are on the crew', 'text-accent'],
  neutral: ['You are on nobody\'s side', 'text-fuchsia-300'],
  impostor: ['You are an impostor', 'text-danger'],
} as const;

/** The keys this role has a use for. */
function keysFor(role: StationRole): Array<[string, string]> {
  return [
    ['WASD', 'walk'],
    ['E', 'use'],
    ...(role.canKill ? [['Q', role.side === 'impostor' ? 'kill' : 'shoot'] as [string, string]] : []),
    ...(role.canVent ? [['V', 'vent'] as [string, string]] : []),
    ...(role.ability ? [['F', role.ability.label.toLowerCase()] as [string, string]] : []),
    ...(role.side === 'impostor' ? [['1 2 3', 'sabotage'] as [string, string]] : []),
    ['R', 'report'],
    ['M', 'map'],
  ];
}

export default function RoleReveal() {
  const { myId, players, myModeRoleId, deadlock, chances } = useGameStore(state => ({
    myId: state.myId,
    players: state.players,
    myModeRoleId: state.myModeRoleId,
    deadlock: state.deadlock,
    chances: state.settings.deadlockRoles,
  }));

  useEffect(() => stationScore.sting('reveal'), []);

  const suits = useSuits();
  const role = stationRole(myModeRoleId);
  const [line, tone] = SIDE_LINES[role.side];
  const mates = deadlock.teammates.filter(id => id !== myId && players[id]);
  const others = rolesInPlay(chances).filter(r => r.id !== role.id);

  return (
    <div className="w-full max-w-lg mx-auto animate-in fade-in zoom-in-95 duration-500">
      <Card variant="glass" className="text-center py-7">
        <div className="flex items-end justify-center gap-3 mb-3">
          <CrewPortrait suit={suits[myId] ?? 0} size={118} />
          {mates.map(id => (
            <div key={id} className="text-center">
              <CrewPortrait suit={suits[id] ?? 0} size={86} className="mx-auto" />
              <p className="mt-1 text-xs font-semibold text-danger">{players[id].name}</p>
            </div>
          ))}
        </div>

        <p className="text-sm text-ink-muted mb-1">{line}</p>
        <h1 className={`font-display text-4xl sm:text-5xl mb-3 uppercase ${tone}`}>{role.name}</h1>

        <p className="text-sm text-ink max-w-sm mx-auto leading-relaxed mb-4">{role.card}</p>

        <ul className="mb-4 flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-ink-muted [@media(hover:none)]:hidden">
          {keysFor(role).map(([key, what]) => (
            <li key={what} className="flex items-center gap-1.5">
              <kbd className="rounded border border-edge bg-base/70 px-1.5 py-0.5 font-mono text-[11px] text-ink">{key}</kbd> {what}
            </li>
          ))}
        </ul>

        {deadlock.myTasks.length > 0 && (
          <div className="mx-auto max-w-xs text-left rounded-xl border border-edge/60 bg-base/40 p-3.5">
            <p className="text-xs font-semibold text-ink mb-2">
              {role.side === 'crew' ? 'Your tasks' : 'Your cover story'}
            </p>
            <ul className="space-y-1">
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

        {others.length > 0 && (
          <p className="mx-auto mt-4 max-w-sm text-xs leading-relaxed text-ink-muted">
            Also possibly aboard: {others.map(r => r.name).join(', ')}.
          </p>
        )}
      </Card>
    </div>
  );
}
