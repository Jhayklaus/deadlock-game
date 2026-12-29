import { useState } from 'react';
import { useGameStore } from '../../lib/store';
import { networkManager } from '../../lib/network';
import { Avatar, RoleArt } from '../art';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import { Notice, Table } from '../game/Table';

/** They were caught, but naming the word still wins it. Everybody else watches. */
export default function ImpostorGuess() {
  const { myId, guesser, guesserId, category, result, isAlive } = useGameStore(state => ({
    myId: state.myId,
    guesser: state.impostorGuessPlayerId ? state.players[state.impostorGuessPlayerId] : null,
    guesserId: state.impostorGuessPlayerId,
    category: state.myAssignedCategory,
    result: state.wordGuessResult,
    isAlive: !!state.players[state.myId]?.isAlive,
  }));
  const [guess, setGuess] = useState('');
  const [sent, setSent] = useState(false);

  const mine = myId === guesserId;
  const name = guesser?.name ?? 'The Impostor';

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim() || sent) return;
    setSent(true);
    networkManager.submitImpostorGuess(guess.trim());
  };

  return (
    <Table chat={isAlive ? 'global' : 'dead'}>
      <Card variant="glass" padding="lg" className="text-center">
        <div className="relative mx-auto w-fit">
          <RoleArt role="impostor" className="h-52 w-52 animate-pop sm:h-64 sm:w-64" />
          {guesser && <Avatar player={guesser} className="absolute -bottom-1 -right-4 h-20 w-20 rounded-3xl ring-[5px] ring-paper" />}
        </div>
        <h2 className="mt-4 font-display text-display-sm text-ink poster sm:text-display">
          {mine ? 'One last chance' : `${name} gets one guess`}
        </h2>
        <p className="mx-auto mb-6 mt-3 max-w-md text-lg leading-snug text-ink-muted">
          {mine ? 'Name the word and you still win.' : 'If they name the word, they win after all.'}
        </p>

        {category && <Notice label="The word was about">{category}</Notice>}

        {result ? (
          <div className="rounded-3xl bg-surface p-6 solid-shadow-sm animate-pop">
            <p className="font-bold text-ink-muted">{mine ? 'You' : name} said</p>
            <p className="mt-1 break-words font-display text-display text-ink">{result.guess || 'nothing'}</p>
            <p className="mt-3 text-lg font-extrabold text-accent">{result.correct ? 'That is the word. The Impostor wins.' : 'Not even close. The Crewmates win.'}</p>
          </div>
        ) : mine ? (
          <form onSubmit={send} className="flex flex-col gap-4 sm:flex-row">
            <Input
              value={guess}
              onChange={e => setGuess(e.target.value)}
              placeholder="Type the secret word"
              aria-label="The secret word"
              disabled={sent}
              autoFocus
              className="flex-1"
            />
            <Button type="submit" size="lg" disabled={!guess.trim() || sent}>{sent ? 'Sent' : 'Guess'}</Button>
          </form>
        ) : (
          <p className="text-lg font-bold text-ink">They are thinking about it.</p>
        )}
      </Card>
    </Table>
  );
}
