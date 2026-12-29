import { useState } from 'react';
import { clsx } from 'clsx';
import { Bot, Crown, Play, Plus, Settings, Shuffle, X } from 'lucide-react';
import { useLobbyState } from '../../hooks/useLobbyState';
import { networkManager } from '../../lib/network';
import { useGameStore } from '../../lib/store';
import { faceOf, takenFaces } from '../../lib/faces';
import { GAME_LOBBY, GAME_NAMES } from '../../data/games';
import { getMode } from '../../modes/registry';
import GameSettingsUI from '../GameSettingsUI';
import InviteBar from '../InviteBar';
import ModeSelector from '../ModeSelector/ModeSelector';
import { VoiceRoomBar } from '../VoiceRoom';
import HostSeat from '../watching/HostSeat';
import { Avatar, Scene } from '../art';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import OpeningDoor from './OpeningDoor';
import FacePicker from '../game/FacePicker';

/** The lobby, once there is a room to have one in. */
export default function LobbyRoom() {
  const inRoom = useGameStore(s => !!s.hostId);
  return inRoom ? <Lobby /> : <OpeningDoor />;
}

/** Where a room gathers, whichever game it is about to play. */
function Lobby() {
  const {
    myId, players, isHost, gameMode,
    isSettingsOpen, setIsSettingsOpen,
    startGame, addBot, kickPlayer,
    playerCount, minPlayers, canStart,
  } = useLobbyState();
  const [open, setOpen] = useState<'games' | 'face' | null>(null);

  const roster = Object.values(players);
  const missing = Math.max(0, minPlayers - playerCount);
  const full = playerCount >= getMode(gameMode).maxPlayers;
  const station = gameMode === 'deadlock';
  const me = players[myId];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-24 lg:pb-0">
      {/* The box this game came in */}
      <section className="relative grid items-center gap-x-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Scene id={gameMode} eager className="mx-auto -mb-4 h-auto w-[78%] max-w-[330px] md:mb-0 md:w-full md:max-w-[460px]" />
        <div className="text-center md:text-left">
          <h2 className="font-display text-display text-ink poster-lg md:text-display-lg">{GAME_NAMES[gameMode]}</h2>
          <p className="mt-3 text-lg text-ink-muted">{GAME_LOBBY[gameMode]}</p>
          {isHost && <InviteBar className="mt-5" />}
        </div>
      </section>

      <VoiceRoomBar />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-[32px] bg-elevated p-5 inset-tray sm:p-7">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="font-display text-xl text-ink">{station ? 'Crew aboard' : 'Who\u2019s in'}</h3>
            <p className="font-bold text-ink-muted">
              {missing > 0 ? `${missing} more to start` : `${playerCount} ready`}
            </p>
          </div>

          <HostSeat className="mb-6" />

          <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5">
            {roster.map(player => {
              const mine = player.id === myId;
              return (
                <li key={player.id} className="relative min-w-0 animate-pop text-center">
                  <div className="relative">
                    <Avatar player={player} className={clsx('aspect-square w-full rounded-3xl solid-shadow-sm', mine && 'ring-4 ring-accent')} />
                    {player.isHost && (
                      <span title="Host" className="absolute -left-2 -top-2 grid h-9 w-9 -rotate-12 place-items-center rounded-xl bg-accent text-print">
                        <Crown size={19} strokeWidth={2.5} aria-label="Host" />
                      </span>
                    )}
                    {isHost && !mine && (
                      <button
                        onClick={() => kickPlayer(player.id)}
                        className="absolute -right-2 -top-2 grid h-9 w-9 place-items-center rounded-xl bg-pit text-ink-muted transition-colors hover:bg-danger hover:text-print"
                        title={`Remove ${player.name}`}
                        aria-label={`Remove ${player.name}`}
                      >
                        <X size={17} strokeWidth={3} />
                      </button>
                    )}
                    {mine && !station && (
                      <button
                        onClick={() => setOpen('face')}
                        className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-print hover:brightness-110"
                      >
                        New face
                      </button>
                    )}
                  </div>
                  <p className="mt-3 truncate font-bold leading-tight text-ink">{player.name}</p>
                  <p className="text-sm text-ink-muted">{mine ? 'You' : player.isBot ? 'Bot' : player.isHost ? 'Host' : '\u00a0'}</p>
                </li>
              );
            })}

            {Array.from({ length: missing }, (_, i) => (
              <li key={`empty-${i}`} aria-hidden="true">
                <div className="grid aspect-square w-full place-items-center rounded-3xl border-[3px] border-dashed border-ink/20 font-display text-2xl text-ink/20">?</div>
              </li>
            ))}

            {isHost && !full && (
              <li>
                <button
                  onClick={addBot}
                  className="group flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-3xl key key-surface text-ink"
                >
                  <span className="relative">
                    <Bot size={30} strokeWidth={2.2} />
                    <Plus size={16} strokeWidth={4} className="absolute -right-3 -top-2 text-accent" />
                  </span>
                  <span className="text-sm font-extrabold">Add bot</span>
                </button>
              </li>
            )}
          </ul>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          {isHost ? (
            <>
              <Button size="lg" fullWidth disabled={!canStart} onClick={startGame} className="min-h-[76px] font-display !text-2xl">
                <Play size={26} className="fill-current" /> Start game
              </Button>
              {!canStart && (
                <p className="text-center text-ink-muted">
                  You need {minPlayers} players. Invite friends or add bots.
                </p>
              )}
              <Button variant="secondary" fullWidth onClick={() => setIsSettingsOpen(true)}>
                <Settings size={20} strokeWidth={2.5} /> Game settings
              </Button>
              <Button variant="secondary" fullWidth onClick={() => setOpen('games')}>
                <Shuffle size={20} strokeWidth={2.5} /> Play another game
              </Button>
            </>
          ) : (
            <>
              <div className="rounded-3xl bg-surface p-6 text-center solid-shadow-sm">
                <p className="font-display text-xl text-ink">Waiting for the host</p>
                <p className="mt-2 text-ink-muted">Get your alibi straight while you wait.</p>
                <span className="mx-auto mt-4 flex w-fit gap-2" aria-hidden="true">
                  {[0, 1, 2].map(i => <span key={i} className="h-3 w-3 animate-bounce rounded-full bg-accent" style={{ animationDelay: `${i * 140}ms` }} />)}
                </span>
              </div>
              <Button variant="secondary" fullWidth onClick={() => setIsSettingsOpen(true)}>
                <Settings size={20} strokeWidth={2.5} /> View settings
              </Button>
            </>
          )}
        </aside>
      </div>

      <Modal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} title="Game settings">
        <GameSettingsUI />
      </Modal>
      <Modal isOpen={open === 'games'} onClose={() => setOpen(null)} title="Play another game" className="max-w-3xl">
        <ModeSelector onPicked={() => setOpen(null)} />
      </Modal>
      <Modal isOpen={open === 'face'} onClose={() => setOpen(null)} title="Pick a face" className="max-w-lg">
        {me && (
          <FacePicker
            value={faceOf(me)}
            taken={takenFaces(players, myId)}
            onPick={face => { networkManager.pickFace(face); setOpen(null); }}
            className="p-5 pt-1"
          />
        )}
      </Modal>
    </div>
  );
}
