import { useEffect, useRef } from 'react';
import { drawBody, drawCrew, drawGhost } from './render/crewArt';

/**
 * One crewmate, drawn by the same code that draws them on the station, for
 * the menus around it.
 */
export default function CrewPortrait({
  suit,
  size = 48,
  pose = 'standing',
  className,
}: {
  suit: number;
  /** Height in CSS pixels. */
  size?: number;
  pose?: 'standing' | 'body' | 'ghost';
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const lying = pose === 'body';
  // The figure's own size in drawing units, with a little air around it.
  const [w, h] = lying ? [88, 48] : [56, 92];
  const width = Math.round((size * w) / h);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(size * dpr);
    const k = canvas.height / h;
    ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height - (lying ? 18 : 9) * k);
    ctx.clearRect(-w, -h, w * 2, h * 2);
    const look = { suit, face: 90, gait: 0, action: 0, time: 1 };
    if (lying) drawBody(ctx, suit, 0.1);
    else if (pose === 'ghost') drawGhost(ctx, look);
    else drawCrew(ctx, look);
  }, [suit, size, pose, width, w, h, lying]);

  return <canvas ref={ref} aria-hidden="true" className={className} style={{ width, height: size }} />;
}
