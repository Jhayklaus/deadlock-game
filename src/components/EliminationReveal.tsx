import { createPortal } from 'react-dom';
import { isWatching, useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import { roleLook } from '../data/roleLook';
import { Avatar, Prop } from './art';
import { RoleChip } from './game/RoleCards';

/**
 * Shown after a vote resolves.
 *
 * Deliberately does NOT require a classic `Role`: the other games never fill in
 * `allRoles`. The host sends a readable `revealedRole` with the result, and the
 * figure for it is a bonus when we happen to know which one it is.
 */
export default function EliminationReveal() {
  const { result, players, allRoles, revealRole, mode } = useGameStore(state => ({
    result: state.eliminationResult,
    players: state.players,
    allRoles: state.allRoles,
    mode: state.gameMode,
    // A watching host already knows.
    revealRole: state.settings.revealRoleOnElimination === true || isWatching(state),
  }));
  if (!result) return null;

  const { eliminatedId, resultText, revealedRole } = result;
  const player = eliminatedId ? players[eliminatedId] : null;

  // Gated on the setting rather than on `revealedRole` being absent, because
  // the host holds everybody's role: reading it here would show the host
  // something nobody else can see.
  const watched = eliminatedId ? networkManager.observe() : null;
  const roleId = revealRole && eliminatedId ? allRoles?.[eliminatedId] || player?.role || watched?.roles[eliminatedId] : null;
  const roleName = roleId ? roleLook(mode, roleId).name : revealedRole ?? null;

  return createPortal(
    <div role="status" className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-base p-4 font-sans text-ink animate-in fade-in duration-300">
      <div className="wallpaper pointer-events-none absolute inset-0" />
      <div className="relative w-full max-w-lg text-center">
        {player ? (
          <>
            <div className="relative mx-auto h-52 w-52 sm:h-64 sm:w-64">
              <Avatar player={player} className="h-full w-full animate-pop rounded-[56px] solid-shadow-lg" />
              <span className="absolute -bottom-4 left-1/2 w-max -translate-x-1/2">
                <span className="block animate-stamp rounded-2xl border-[5px] border-paper bg-[#d3243c] px-5 py-2 font-display text-2xl text-paper [animation-delay:700ms] sm:text-3xl">
                  Voted out
                </span>
              </span>
            </div>
            <h2 className="mt-12 font-display text-display text-ink poster-lg sm:text-display-lg">{player.name}</h2>
            {roleName ? (
              <div className="mx-auto mt-6 flex w-fit animate-pop items-center gap-4 rounded-3xl bg-paper p-3 pr-6 text-left text-print solid-shadow [animation-delay:1200ms]">
                {roleId && <RoleChip role={roleId} className="h-20 w-20 rounded-2xl" />}
                <p className={roleId ? undefined : 'pl-3'}>
                  <span className="block text-sm font-extrabold text-print/55">They were</span>
                  <span className="font-display text-2xl leading-tight">{roleName}</span>
                </p>
              </div>
            ) : (
              <p className="mx-auto mt-5 max-w-sm text-lg leading-snug text-ink-muted">
                Their card goes with them. You will have to work out whether you got it right.
              </p>
            )}
          </>
        ) : (
          <>
            <Prop id="shush" className="mx-auto h-60 w-60 animate-pop sm:h-72 sm:w-72" />
            <h2 className="mt-2 font-display text-display text-ink poster-lg sm:text-display-lg">Nobody goes</h2>
            <p className="mx-auto mt-5 max-w-sm text-lg leading-snug text-ink-muted">{resultText}</p>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
