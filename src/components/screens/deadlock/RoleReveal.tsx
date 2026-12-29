import { useEffect } from 'react';
import { MapPin } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { getConsole, getStationRoom } from '../../../data/stationMaps';
import type { StationRole } from '../../../data/stationRoles';
import { rolesInPlay, stationRole } from '../../../data/stationRoles';
import { stationScore } from '../../../lib/station/score';
import { Avatar } from '../../art';
import { DealtCard } from '../../game/RoleCards';
import { Key } from '../../ui/Key';

const SIDE_LINES = {
  crew: 'You are on the crew',
  neutral: 'You are on nobody\'s side',
  impostor: 'You are an impostor',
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

  const role = stationRole(myModeRoleId);
  const mates = deadlock.teammates.filter(id => id !== myId && players[id]);
  const others = rolesInPlay(chances).filter(r => r.id !== role.id);

  return (
    <DealtCard role={role.id} side={SIDE_LINES[role.side]} waiting="The doors open in a moment." wide>
      <p className="mt-3 text-lg leading-snug">{role.card}</p>

      {players[myId] && (
        <ul className="mt-5 flex flex-wrap gap-4">
          {[myId, ...mates].map(id => (
            <li key={id} className="flex items-center gap-3">
              <Avatar player={players[id]} className="h-14 w-14 rounded-2xl" />
              <span className="font-bold leading-tight">
                {id === myId ? 'Your suit' : players[id].name}
                {id !== myId && <span className="block text-sm text-[#c01f38]">With you</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {deadlock.myTasks.length > 0 && (
        <div className="mt-5 rounded-3xl border-[3px] border-dashed border-print/20 px-5 py-4">
          <p className="font-extrabold">{role.side === 'crew' ? 'Your tasks' : 'Your cover story'}</p>
          <ul className="mt-2 space-y-1.5">
            {deadlock.myTasks.map(id => {
              const c = getConsole(id);
              return (
                <li key={id} className="flex items-start gap-2 leading-snug">
                  <MapPin size={18} strokeWidth={2.5} className="mt-0.5 shrink-0 text-print/45" />
                  <span>{c?.name} <span className="text-print/60">in {getStationRoom(c?.roomId)?.name}</span></span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2.5 font-medium [@media(hover:none)]:hidden">
        {keysFor(role).map(([key, what]) => (
          <li key={what} className="flex items-center gap-2 [&_kbd]:bg-print [&_kbd]:text-paper"><Key>{key}</Key> {what}</li>
        ))}
      </ul>

      {others.length > 0 && (
        <p className="mt-5 text-sm leading-snug text-print/65">Also possibly aboard: {others.map(r => r.name).join(', ')}.</p>
      )}
    </DealtCard>
  );
}
