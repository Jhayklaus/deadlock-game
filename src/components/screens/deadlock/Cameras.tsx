import { useEffect, useRef } from 'react';
import { Cctv, EyeOff } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { networkManager } from '../../../lib/network';
import { stationWorld } from '../../../lib/station/world';
import { CAMERA_FRAME } from '../../../data/stationMaps';
import type { StationCamera } from '../../../data/stationMaps';
import { stationRole } from '../../../data/stationRoles';
import { StationScene } from './render/scene';
import Panel from './Panel';

/** Slow on purpose. It is security footage, and there are four of them to paint. */
const FRAME_MS = 70;

/**
 * The wall of screens in Security.
 *
 * Four rooms at once, from where you are sitting, with your back to the door.
 * While this is open every camera on the map shows a red light, so whoever is
 * out there knows that somebody is looking, though not who.
 */
export default function Cameras({ onClose }: { onClose: () => void }) {
  const dark = useGameStore(state => state.deadlock.sabotage?.kind === 'lights');
  const { cameras } = stationWorld.map;
  const screens = useRef(new Map<string, HTMLCanvasElement>());

  // Sitting down and getting up. Said again now and then, in case it was missed.
  useEffect(() => {
    networkManager.sendDeadlockCams(true);
    const again = setInterval(() => networkManager.sendDeadlockCams(true), 3000);
    return () => {
      clearInterval(again);
      networkManager.sendDeadlockCams(false);
    };
  }, []);

  useEffect(() => {
    const scene = new StationScene(stationWorld);
    let frame = 0;
    let last = 0;
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      if (now - last < FRAME_MS) return;
      last = now;
      const state = useGameStore.getState();
      const noSignal = state.deadlock.sabotage?.kind === 'lights';
      const facts = {
        myId: state.myId, alive: true, role: stationRole(null), players: state.players, deadlock: state.deadlock, calm: true,
      };
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      for (const camera of stationWorld.map.cameras) {
        const canvas = screens.current.get(camera.id);
        const ctx = canvas?.getContext('2d', { alpha: false });
        if (!canvas || !ctx) continue;
        const w = canvas.clientWidth;
        const h = (w * CAMERA_FRAME.h) / CAMERA_FRAME.w;
        if (w === 0) continue;
        if (canvas.width !== Math.round(w * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        if (noSignal) {
          paintSnow(ctx, canvas.width, canvas.height);
        } else {
          scene.drawFeed(ctx, w, h, dpr, now / 1000, camera, facts);
          paintGlass(ctx, canvas.width, canvas.height, now / 1000, dpr);
        }
      }
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <Panel
      label="Security cameras"
      title="Security cameras"
      note={dark ? 'No power, no picture. Somebody has to reset the breakers.' : 'A red light is on at every camera while you watch.'}
      icon={<Cctv size={26} strokeWidth={2.5} />}
      onClose={onClose}
      closeLabel="Stop watching"
      className="max-w-fit"
    >
      {/* All four have to fit without scrolling: a camera you cannot see is no use. */}
      <div className="mx-auto grid w-[min(calc(100vw-4rem),calc((100dvh-13rem)*0.4),30rem)] gap-2.5 sm:w-[min(calc(100vw-5rem),calc((100dvh-11rem)*1.6),62rem)] sm:grid-cols-2 sideways:w-[min(calc(100vw-5rem),calc((100dvh-8.5rem)*1.6))] sideways:grid-cols-2">
        {cameras.map(c => (
          <Feed key={c.id} camera={c} dark={dark} hold={el => { if (el) screens.current.set(c.id, el); else screens.current.delete(c.id); }} />
        ))}
      </div>
    </Panel>
  );
}

function Feed({ camera, dark, hold }: { camera: StationCamera; dark: boolean; hold: (el: HTMLCanvasElement | null) => void }) {
  return (
    <figure className="relative overflow-hidden rounded-2xl bg-pit">
      <canvas
        ref={hold}
        className="block w-full"
        style={{ aspectRatio: `${CAMERA_FRAME.w} / ${CAMERA_FRAME.h}` }}
        role="img"
        aria-label={`Camera: ${camera.name}`}
      />
      <figcaption className="absolute left-2 top-2 flex items-center gap-1.5 rounded-lg bg-pit/80 px-2 py-0.5 text-sm font-bold text-ink">
        <span className={dark ? 'h-2 w-2 rounded-full bg-ink-muted' : 'h-2 w-2 animate-pulse rounded-full bg-danger'} />
        {camera.name}
      </figcaption>
      {dark && (
        <p className="absolute inset-0 grid place-items-center">
          <span className="flex items-center gap-2 rounded-xl bg-pit/85 px-3 py-1.5 font-extrabold text-ink"><EyeOff size={18} strokeWidth={2.5} /> No signal</span>
        </p>
      )}
    </figure>
  );
}

/** The look of a cheap screen: a cool tint, fine lines, and a band rolling down it. */
function paintGlass(ctx: CanvasRenderingContext2D, W: number, H: number, time: number, dpr: number) {
  ctx.fillStyle = 'rgba(90,190,200,0.07)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 0; y < H; y += 3 * dpr) ctx.fillRect(0, y, W, dpr);
  const band = ((time * 0.16) % 1.3) * H - H * 0.15;
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fillRect(0, band, W, H * 0.13);
}

function paintSnow(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = '#14171b';
  ctx.fillRect(0, 0, W, H);
  const s = Math.max(2, Math.round(W / 150));
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = `rgba(210,220,230,${Math.random() * 0.34})`;
    ctx.fillRect(Math.floor(Math.random() * (W / s)) * s, Math.floor(Math.random() * (H / s)) * s, s * 2, s);
  }
}
