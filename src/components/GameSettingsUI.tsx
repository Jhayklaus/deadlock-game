import type { ReactNode } from 'react';
import { clsx } from 'clsx';
import { Dices, Minus, Plus } from 'lucide-react';
import { useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import type { GameSettings } from '../lib/types';
import type { RoleChance } from '../data/stationRoles';
import { chanceOf, OPTIONAL_ROLES, rolesInPlay, SIDE_NAMES } from '../data/stationRoles';
import { getStationMap, STATION_MAPS, SURPRISE_MAP } from '../data/stationMaps';
import { roleLook } from '../data/roleLook';
import { VoiceRoomSetting } from './VoiceRoom';
import { RoleChip } from './game/RoleCards';
import { useVoiceAvailable } from '../hooks/useVoice';
import { segItem, segTray } from './ui/segments';
import StationPlan from './screens/deadlock/StationPlan';

/** Roles grouped by the side they win with. */
const ROLE_GROUPS = [
  { label: 'The Town', roles: ['detective', 'doctor', 'bodyguard', 'vigilante', 'mayor', 'medium', 'escort', 'veteran', 'lookout', 'spy'] },
  { label: 'The Mafia', roles: ['mafia', 'framer'] },
  { label: 'Out for themselves', roles: ['serial_killer', 'jester', 'survivor', 'executioner', 'witch'] },
] as const;

const CHANCES: ReadonlyArray<[RoleChance, string]> = [['off', 'Off'], ['maybe', 'Maybe'], ['always', 'Always']];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-elevated p-5 inset-tray">
      <h3 className="text-xl font-extrabold text-ink">{title}</h3>
      {hint && <p className="mt-1 leading-snug text-ink-muted">{hint}</p>}
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}

function Slider({ label, value, unit = '', min, max, step, onChange }: {
  label: string; value: number; unit?: string; min: number; max: number; step: number; onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between gap-3 font-bold text-ink">
        {label} <span className="font-display text-lg text-accent">{value}{unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(parseInt(e.target.value))} className="w-full" />
    </label>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-5">
      <span>
        <span className="block font-bold text-ink">{label}</span>
        <span className="mt-0.5 block text-sm leading-snug text-ink-muted">{hint}</span>
      </span>
      <input type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} className="switch shrink-0" />
    </label>
  );
}

/** Every map with its shape, and one card for leaving it to chance. */
function MapPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const card = (on: boolean) => clsx(
    'flex w-full flex-col rounded-3xl p-3 text-left transition-transform duration-100',
    on ? 'bg-paper text-print solid-shadow-sm' : 'bg-surface text-ink hover:-translate-y-0.5'
  );
  return (
    <div role="radiogroup" aria-label="Map" className="grid gap-3 sm:grid-cols-2">
      {Object.values(STATION_MAPS).map(map => {
        const on = value === map.id;
        return (
          <button key={map.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(map.id)} className={card(on)}>
            <StationPlan map={map} className="h-32 w-full rounded-2xl bg-[#0b0f16] p-2" />
            <span className="mt-3 block font-display">{map.name}</span>
            <span className={clsx('mt-1 block text-sm leading-snug', on ? 'text-print/75' : 'text-ink-muted')}>{map.blurb}</span>
          </button>
        );
      })}
      <button
        type="button" role="radio" aria-checked={value === SURPRISE_MAP} onClick={() => onChange(SURPRISE_MAP)}
        className={clsx(card(value === SURPRISE_MAP), 'sm:col-span-2 !flex-row items-center gap-3.5')}
      >
        <Dices size={30} strokeWidth={2.5} className="shrink-0" />
        <span>
          <span className="block font-display">Surprise us</span>
          <span className={clsx('block text-sm leading-snug', value === SURPRISE_MAP ? 'text-print/75' : 'text-ink-muted')}>A coin toss before every game.</span>
        </span>
      </button>
    </div>
  );
}

export default function GameSettingsUI() {
  const { settings, isHost, gameMode, playerCount } = useGameStore(state => ({
    settings: state.settings,
    isHost: state.myId === state.hostId,
    gameMode: state.gameMode,
    playerCount: Object.keys(state.players).length,
  }));

  const voice = useVoiceAvailable();

  const isClassic = gameMode === 'classic_mafia';
  const isDeadlock = gameMode === 'deadlock';
  // Never offer so many impostors that they would start at parity and win at once.
  const maxImpostors = Math.max(1, Math.floor((playerCount - 1) / 2));

  if (!isHost) {
    const roles = rolesInPlay(settings.deadlockRoles);
    const times: Array<[string, number]> = [
      ...(isClassic ? [['Night', settings.nightDuration] as [string, number]] : []),
      ['Talking', settings.discussionDuration],
      ['Voting', settings.votingDuration],
    ];
    return (
      <div className="space-y-4 p-5 pt-1">
        <p className="text-ink-muted">The host picks these. This is what you are in for.</p>
        <dl className="flex gap-3">
          {times.map(([label, seconds]) => (
            <div key={label} className="flex-1 rounded-3xl bg-elevated px-3 py-4 text-center inset-tray">
              <dd className="font-display text-2xl text-accent">{seconds}s</dd>
              <dt className="mt-1 font-bold text-ink">{label}</dt>
            </div>
          ))}
        </dl>
        {isDeadlock && (
          <Section title="Where you are going">
            {settings.deadlockMap === SURPRISE_MAP ? (
              <p className="leading-snug text-ink-muted">Nobody knows. The map is picked when the game starts.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <StationPlan map={getStationMap(settings.deadlockMap)} className="h-28 w-40 shrink-0 rounded-2xl bg-[#0b0f16] p-2" />
                <p className="min-w-[10rem] flex-1 leading-snug text-ink-muted">
                  <strong className="font-display font-normal text-ink">{getStationMap(settings.deadlockMap).name}.</strong> {getStationMap(settings.deadlockMap).blurb}
                </p>
              </div>
            )}
          </Section>
        )}
        {isDeadlock && roles.length > 0 && (
          <Section title="Roles you might get">
            <ul className="space-y-3">
              {roles.map(r => (
                <li key={r.id} className="flex items-center gap-4">
                  <RoleChip role={r.id} className="h-16 w-16 rounded-2xl" />
                  <p className="leading-snug text-ink-muted"><strong className="font-display font-normal text-ink">{r.name}.</strong> {r.brief}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    );
  }

  // Route through the network manager rather than the store directly, so the
  // change is broadcast to everyone already sitting in the lobby.
  const updateSetting = (key: keyof GameSettings, value: number) => {
    networkManager.updateSettings({ ...settings, [key]: value });
  };

  const updateRole = (role: keyof GameSettings['roles'], key: 'count' | 'chance', value: number) => {
    networkManager.updateSettings({
      ...settings,
      roles: {
        ...settings.roles,
        [role]: { ...settings.roles[role], [key]: value }
      }
    });
  };

  return (
    <div className="w-full space-y-4 p-5 pt-1">
      {isDeadlock && (
        <>
          <Section title="Where to">
            <MapPicker value={settings.deadlockMap ?? getStationMap().id} onChange={id => networkManager.updateSettings({ ...settings, deadlockMap: id })} />
          </Section>

          <Section title="The game">
            <div>
              <p className="mb-2 font-bold text-ink">Impostors</p>
              <div className={segTray}>
                {Array.from({ length: Math.min(3, maxImpostors) + 1 }, (_, i) => i).map(n => (
                  <button
                    key={n}
                    aria-pressed={(settings.deadlockImpostors ?? 0) === n}
                    onClick={() => networkManager.updateSettings({ ...settings, deadlockImpostors: n })}
                    className={segItem((settings.deadlockImpostors ?? 0) === n, 'flex-1')}
                  >
                    {n === 0 ? 'Auto' : n}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                {!settings.deadlockImpostors
                  ? 'One up to 8 players, two from 9.'
                  : playerCount < 5
                  ? 'Add more players to unlock higher counts.'
                  : `Up to ${Math.min(3, maxImpostors)} with ${playerCount} players.`}
              </p>
            </div>
            {([
              { label: 'Tasks each', key: 'deadlockTasks', min: 1, max: 10, step: 1, unit: '' },
              { label: 'Kill cooldown', key: 'deadlockKillCooldown', min: 10, max: 60, step: 5, unit: 's' },
              { label: 'Sabotage cooldown', key: 'deadlockSabotageCooldown', min: 15, max: 90, step: 5, unit: 's' },
            ] as const).map(({ key, ...rest }) => (
              <Slider key={key} {...rest} value={(settings[key] as number) ?? rest.min} onChange={v => updateSetting(key, v)} />
            ))}
            {voice && (
              <Toggle
                label="Nearby voice"
                hint="Talk while you walk, and only the people close to you can hear. Turn it off and everyone is quiet until a meeting."
                on={settings.deadlockVoice !== false}
                onChange={on => networkManager.updateSettings({ ...settings, deadlockVoice: on })}
              />
            )}
          </Section>

          <Section title="Special roles" hint="Maybe keeps people guessing. Always deals the role every game, as long as there is a seat for it.">
            {(['crew', 'neutral', 'impostor'] as const).map(side => (
              <div key={side}>
                <h4 className="mb-2.5 font-bold text-ink-muted">{SIDE_NAMES[side]}</h4>
                <ul className="space-y-3">
                  {OPTIONAL_ROLES.filter(r => r.side === side).map(r => {
                    const chance = chanceOf(settings.deadlockRoles, r.id);
                    return (
                      <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-surface p-3">
                        <RoleChip role={r.id} className={clsx('h-16 w-16 rounded-2xl', chance === 'off' && 'opacity-50 grayscale')} />
                        <div className="min-w-[9rem] flex-1">
                          <p className="font-display text-ink">{r.name}</p>
                          <p className="mt-0.5 text-sm leading-snug text-ink-muted">{r.brief}</p>
                        </div>
                        <div role="radiogroup" aria-label={r.name} className={clsx(segTray, 'w-full sm:w-auto')}>
                          {CHANCES.map(([value, label]) => (
                            <button
                              key={value}
                              type="button"
                              role="radio"
                              aria-checked={chance === value}
                              onClick={() => networkManager.updateSettings({ ...settings, deadlockRoles: { ...settings.deadlockRoles, [r.id]: value } })}
                              className={segItem(chance === value, 'flex-1 text-sm')}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </Section>
        </>
      )}

      <Section title="The clock">
        {isClassic && <Slider label="Night" unit="s" min={10} max={120} step={5} value={settings.nightDuration} onChange={v => updateSetting('nightDuration', v)} />}
        <Slider label="Talking" unit="s" min={30} max={300} step={10} value={settings.discussionDuration} onChange={v => updateSetting('discussionDuration', v)} />
        <Slider label="Voting" unit="s" min={15} max={120} step={5} value={settings.votingDuration} onChange={v => updateSetting('votingDuration', v)} />
      </Section>

      <Section title="House rules">
        <Toggle
          label="Show the card of whoever is voted out"
          hint="Off to begin with. Not knowing gives the table something to argue about."
          on={settings.revealRoleOnElimination === true}
          onChange={on => networkManager.updateSettings({ ...settings, revealRoleOnElimination: on })}
        />
        {isClassic && (
          <>
            <Toggle
              label="Night tasks"
              hint="Chores for anyone with nothing to do at night. Finish enough and the next day runs longer."
              on={settings.nightTasksEnabled !== false}
              onChange={on => networkManager.updateSettings({ ...settings, nightTasksEnabled: on })}
            />
            <Toggle
              label="A trial before anyone goes"
              hint="The accused gets to speak, then the town votes guilty or innocent."
              on={settings.trialEnabled !== false}
              onChange={on => networkManager.updateSettings({ ...settings, trialEnabled: on })}
            />
            {settings.trialEnabled !== false && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Slider label="Speaking" unit="s" min={10} max={120} step={5} value={settings.defenseDuration ?? 30} onChange={v => updateSetting('defenseDuration', v)} />
                <Slider label="Verdict" unit="s" min={10} max={120} step={5} value={settings.verdictDuration ?? 30} onChange={v => updateSetting('verdictDuration', v)} />
              </div>
            )}
          </>
        )}
      </Section>

      <VoiceRoomSetting />

      {isClassic && (
        <Section title="Who is in town" hint="How many of each to deal, and how likely each one is to turn up. Everybody else is a Civilian.">
          {ROLE_GROUPS.map(group => (
            <div key={group.label}>
              <h4 className="mb-2.5 font-bold text-ink-muted">{group.label}</h4>
              <ul className="grid gap-3 sm:grid-cols-2">
                {group.roles.map(role => {
                  const { count, chance } = settings.roles[role];
                  const on = count > 0;
                  const { name } = roleLook('classic_mafia', role);
                  return (
                    <li key={role} className={clsx('rounded-3xl p-3', on ? 'bg-surface' : 'bg-pit/25')}>
                      <div className="flex items-center gap-3">
                        <RoleChip role={role} className={clsx('h-14 w-14 rounded-2xl', !on && 'opacity-45 grayscale')} />
                        <span className={clsx('min-w-0 flex-1 font-bold leading-tight', on ? 'text-ink' : 'text-ink-muted')}>{name}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          <Step icon={Minus} label={`One fewer ${name}`} disabled={count === 0} onClick={() => updateRole(role, 'count', count - 1)} />
                          <span className={clsx('w-7 text-center font-display text-lg', on ? 'text-accent' : 'text-ink-muted')}>{count}</span>
                          <Step icon={Plus} label={`One more ${name}`} disabled={count >= 5} onClick={() => updateRole(role, 'count', count + 1)} />
                        </span>
                      </div>
                      {on && (
                        <label className="mt-3 flex items-center gap-3 text-sm font-bold text-ink-muted">
                          <input type="range" min={0} max={100} step={10} value={chance} onChange={e => updateRole(role, 'chance', parseInt(e.target.value))} className="min-w-0 flex-1" aria-label={`Chance of a ${name}`} />
                          <span className="w-10 text-right">{chance}%</span>
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

function Step({ icon: Icon, label, ...rest }: { icon: typeof Plus; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button aria-label={label} className="grid h-10 w-10 place-items-center rounded-xl bg-pit/40 text-ink hover:bg-pit/70 disabled:opacity-30" {...rest}>
      <Icon size={17} strokeWidth={3.5} />
    </button>
  );
}
