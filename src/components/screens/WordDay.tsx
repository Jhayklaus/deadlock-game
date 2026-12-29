import { useGameStore } from '../../lib/store';
import { useVoting } from '../../hooks/useVoting';
import { WORD_GAMES } from '../../data/words';
import Graveyard from '../Graveyard';
import { Card } from '../ui/Card';
import { GhostView, Headline, Notice, Table, VoteBox } from '../game/Table';
import { Roster } from '../game/Roster';
import { SecretInHand } from '../game/Secret';

/** Talking, then pointing. */
export default function WordDay() {
  const { mode, isAlive, news } = useGameStore(state => ({
    mode: state.gameMode,
    isAlive: state.players[state.myId]?.isAlive,
    news: state.lastNightResult,
  }));
  const voting = useVoting();
  const game = WORD_GAMES[mode];
  if (!game) return null;
  if (!isAlive) return <GhostView title={game.out} line={game.outLine} />;

  return (
    <Table chat="global" side={<SecretInHand />}>
      <Card variant="glass" padding="lg">
        {voting.phase === 'voting' ? (
          <>
            <Headline art="ballot" title="Time to vote">{game.vote}</Headline>
            <VoteBox voting={voting} title="Tap a face" confirm={game.confirm} skip={game.skip} done={game.done} />
          </>
        ) : (
          <>
            <Headline art="shush" title={game.talk}>{game.talkLine}</Headline>
            <Notice label={game.table}>{news || game.opening}</Notice>
            <Roster />
          </>
        )}
      </Card>
      <Graveyard />
    </Table>
  );
}
