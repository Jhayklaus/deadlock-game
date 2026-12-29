import { useEffect, useState } from 'react';
import { Check, Crosshair } from 'lucide-react';
import { useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import { soundManager } from '../lib/sound';
import { getNightAbility } from '../lib/nightRoles';
import { isMafiaRole } from '../lib/types';
import MyRoleBanner from './MyRoleBanner';
import LastWillEditor from './LastWillEditor';
import Graveyard from './Graveyard';
import NightTasks from './NightTasks';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { FaceBoard, GhostView, Headline, Table } from './game/Table';

const SLEEPERS: Record<string, string> = {
  spy: 'You listen in the dark. Whatever the Mafia does tonight, you will hear it.',
  executioner: 'Nothing to do but plan. Your work happens in daylight, in the vote.',
  medium: 'The dead are talking, and you can hear every word.',
};

/** Classic Mafia after dark. */
export default function NightPhase() {
  const { myRole, players, myId, mafiaPartners } = useGameStore(state => ({
    myRole: state.myRole,
    players: state.players,
    myId: state.myId,
    mafiaPartners: state.mafiaPartners,
  }));

  useEffect(() => { soundManager.playPhaseChange(); }, []);

  const [target, setTarget] = useState<string | null>(null);
  const [second, setSecond] = useState<string | null>(null);
  const [hasActed, setHasActed] = useState(false);

  if (!players[myId]?.isAlive) {
    return (
      <GhostView title="You are dead" line="The living are asleep. The dead can talk.">
        <MyRoleBanner />
      </GhostView>
    );
  }

  // What this role can do tonight. Nothing, for most of the town.
  const ability = getNightAbility(myRole);

  if (!ability || myRole === 'medium') {
    return (
      <Table chat={myRole === 'medium' ? 'dead' : undefined}>
        <Card variant="glass" padding="lg">
          <Headline art="moon" title="Night has fallen">{SLEEPERS[myRole ?? ''] ?? 'Sleep tight. The city is busy.'}</Headline>
          <MyRoleBanner />
        </Card>
        {myRole !== 'medium' && <NightTasks />}
        <Graveyard />
        <LastWillEditor />
      </Table>
    );
  }

  const isMafia = isMafiaRole(myRole ?? undefined);
  const partners = isMafia ? mafiaPartners.filter(id => id !== myId) : [];
  const alive = Object.values(players).filter(p => p.isAlive);
  const targets = alive.filter(p => p.id !== myId || ability.canTargetSelf);
  const needsSecond = !!ability.twoTargets;
  const ready = ability.selfTarget || (!!target && (!needsSecond || !!second));
  const targetName = target ? players[target]?.name : null;

  const act = () => {
    if (!ready) return;
    // Alert and vest act on the actor, so there is nobody to pick.
    if (ability.selfTarget) networkManager.sendNightAction(ability.action, myId);
    else if (needsSecond) networkManager.sendNightAction(ability.action, target!, second!);
    else networkManager.sendNightAction(ability.action, target!);
    setHasActed(true);
  };

  return (
    <Table chat={partners.length > 0 ? 'mafia' : undefined}>
      <Card variant="glass" padding="lg">
        <Headline art="moon" title={hasActed ? 'It is done' : 'Night has fallen'}>
          {hasActed ? 'Now wait for morning.' : 'Make your move before the sun comes up.'}
        </Headline>
        <MyRoleBanner className="mb-7" />

        {!hasActed && (
          <>
            <h3 className="text-xl font-extrabold text-ink">{ability.prompt}</h3>
            <p className="mb-5 mt-1 leading-snug text-ink-muted">
              {ability.hint}{ability.charges !== undefined && ` You can do this ${ability.charges} times in a game.`}
            </p>

            {!ability.selfTarget && (
              <FaceBoard
                players={targets}
                value={target}
                label={ability.prompt}
                onPick={id => { setTarget(id); setSecond(null); }}
                locked={p => partners.includes(p.id)}
                note={p => partners.includes(p.id) ? 'With you' : null}
              />
            )}

            {/* The Witch needs somewhere to send them, as well as somebody to send. */}
            {needsSecond && target && (
              <div className="mt-7 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="mb-4 text-xl font-extrabold text-ink">{ability.secondPrompt ?? 'Send them to'}</h3>
                <FaceBoard players={alive.filter(p => p.id !== target)} value={second} onPick={setSecond} label={ability.secondPrompt ?? 'Send them to'} />
              </div>
            )}

            <Button onClick={act} disabled={!ready} size="lg" fullWidth variant={ability.tone === 'danger' ? 'danger' : 'accent'} className="mt-7">
              {ability.tone === 'danger' ? <Crosshair size={22} strokeWidth={2.5} /> : <Check size={22} strokeWidth={3} />}
              <span className="truncate">{ability.label}{targetName && !needsSecond && ` ${targetName}`}</span>
            </Button>
          </>
        )}
      </Card>

      {/* Something to do with the rest of the night. */}
      {hasActed && <NightTasks />}
      <Graveyard />
      <LastWillEditor />
    </Table>
  );
}
