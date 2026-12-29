import { useGameStore } from '../lib/store';
import { useVoting } from '../hooks/useVoting';
import LastWillEditor from './LastWillEditor';
import Graveyard from './Graveyard';
import { Card } from './ui/Card';
import { GhostView, Headline, Notice, Table, VoteBox } from './game/Table';
import { Roster } from './game/Roster';

/** Classic Mafia by daylight: the news, the arguing, and the vote. */
export default function DayPhase() {
  const { news, isAlive } = useGameStore(state => ({
    news: state.lastNightResult,
    isAlive: state.players[state.myId]?.isAlive,
  }));
  const voting = useVoting();

  if (!isAlive) return <GhostView title="You are dead" line="You can watch, but you cannot speak to the living." />;

  return (
    <Table chat="global">
      <Card variant="glass" padding="lg">
        {voting.phase === 'voting' ? (
          <>
            <Headline art="ballot" title="Time to vote">Somebody here did it. Who goes on trial?</Headline>
            <VoteBox voting={voting} title="Tap a face" confirm="Vote for" skip="Skip vote" done="Waiting for the rest of the town." />
          </>
        ) : (
          <>
            <Headline art="sun" title="Good morning">Talk it over. Who is lying?</Headline>
            <Notice label="Morning news">{news || 'The night was quiet.'}</Notice>
            <Roster />
          </>
        )}
      </Card>
      <Graveyard />
      <LastWillEditor />
    </Table>
  );
}
