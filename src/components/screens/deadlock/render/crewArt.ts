/**
 * The people.
 *
 * Station engineers: a big round-shouldered helmet with a dark faceplate and
 * lit eyes, a work vest with reflective tape, boots. Every suit also has its
 * own eye shape, so telling people apart does not depend on seeing colour.
 *
 * Drawn from the feet up, so (0, 0) is where they are standing.
 */
import { suitFor } from './palette';

type Ctx = CanvasRenderingContext2D;

export interface Look {
  /** Index into the palette. Also picks the eyes. */
  suit: number;
  /** Degrees. 0 right, 90 towards the camera. */
  face: number;
  /** Distance walked so far. */
  gait: number;
  /** 0 standing, 1 walking, 2 working at a console. */
  action: number;
  /** Seconds, for breathing and blinking. */
  time: number;
}

const GLASS = '#0a1119';

function round(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function eyes(ctx: Ctx, suit: number, cx: number, cy: number, blink: boolean, colour: string) {
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  if (blink) {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy); ctx.lineTo(cx - 3.5, cy);
    ctx.moveTo(cx + 3.5, cy); ctx.lineTo(cx + 8, cy);
    ctx.stroke();
    return;
  }
  switch (suit % 6) {
    case 0: // bars
      round(ctx, cx - 8, cy - 4.5, 4, 9, 2); ctx.fill();
      round(ctx, cx + 4, cy - 4.5, 4, 9, 2); ctx.fill();
      return;
    case 1: // dots
      ctx.beginPath(); ctx.arc(cx - 5.6, cy, 3.1, 0, 7); ctx.arc(cx + 5.6, cy, 3.1, 0, 7); ctx.fill();
      return;
    case 2: // one long visor light
      round(ctx, cx - 9, cy - 2.2, 18, 4.4, 2.2); ctx.fill();
      return;
    case 3: // arches
      ctx.beginPath();
      ctx.arc(cx - 5.6, cy + 2, 3.4, Math.PI, 0);
      ctx.moveTo(cx + 9, cy + 2);
      ctx.arc(cx + 5.6, cy + 2, 3.4, 0, Math.PI, true);
      ctx.stroke();
      return;
    case 4: // slanted
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 8.5, cy - 2.6); ctx.lineTo(cx - 3.6, cy + 1.8);
      ctx.moveTo(cx + 8.5, cy - 2.6); ctx.lineTo(cx + 3.6, cy + 1.8);
      ctx.stroke();
      return;
    default: // squares
      ctx.fillRect(cx - 8.4, cy - 3, 6, 6);
      ctx.fillRect(cx + 2.4, cy - 3, 6, 6);
  }
}

/** The upper body, shared by the living and the ghosts. */
function upperBody(ctx: Ctx, look: Look, lift: number) {
  const suit = suitFor(look.suit);
  const rad = (look.face * Math.PI) / 180;
  const cx = Math.cos(rad);
  const cy = Math.sin(rad);
  const away = cy < -0.5;
  const swing = look.action === 1 ? Math.sin(look.gait * 0.085) : 0;
  const reach = look.action === 2 ? 1 : 0;

  ctx.save();
  ctx.translate(0, -lift);

  const arm = (side: -1 | 1, front: boolean) => {
    const s = swing * side;
    const ax = side * 15.5 + cx * s * 5 + (reach ? -side * 4 : 0);
    const ay = -25 + Math.abs(s) * -1.5 + cy * s * 3 - reach * (away ? 9 : 5);
    ctx.fillStyle = front ? suit.main : suit.dark;
    ctx.beginPath();
    ctx.ellipse(ax, ay, 5.2, 8.6, side * 0.22 + cx * s * 0.5, 0, 7);
    ctx.fill();
    // Glove
    ctx.fillStyle = '#26313c';
    ctx.beginPath();
    ctx.arc(ax + cx * s * 2 + side * 1.2, ay + 7.6 - reach * 12, 4.1, 0, 7);
    ctx.fill();
  };

  if (!away) { arm(-1, cx > -0.4); arm(1, cx < 0.4); }

  // Torso
  ctx.fillStyle = suit.dark;
  round(ctx, -14.5, -39, 29, 27, 10); ctx.fill();
  ctx.fillStyle = suit.main;
  round(ctx, -14.5, -40, 29, 23, 10); ctx.fill();

  if (away) {
    // Air pack
    ctx.fillStyle = '#2b3743';
    round(ctx, -10, -37, 20, 21, 5); ctx.fill();
    ctx.fillStyle = '#3e4e5d';
    round(ctx, -8, -35, 7, 17, 3.5); ctx.fill();
    round(ctx, 1, -35, 7, 17, 3.5); ctx.fill();
    ctx.fillStyle = suit.light;
    ctx.fillRect(-8, -29, 16, 2);
  } else {
    // Reflective tape
    ctx.fillStyle = 'rgba(255,250,220,0.82)';
    ctx.fillRect(-14.5, -24.5, 29, 3);
    ctx.fillRect(-9 + cx * 3, -38, 2.8, 14);
    ctx.fillRect(6.2 + cx * 3, -38, 2.8, 14);
  }
  if (away) { arm(-1, true); arm(1, true); }

  // Helmet
  const hx = cx * 1.6;
  const hy = -55 + cy * 0.8;
  // Aerial, on whichever side is furthest from the face
  ctx.strokeStyle = '#8fa0b0';
  ctx.lineWidth = 1.8;
  const as = cx > 0 ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(hx + as * 12, hy - 11);
  ctx.lineTo(hx + as * 14.5, hy - 22);
  ctx.stroke();
  ctx.fillStyle = suit.light;
  ctx.beginPath(); ctx.arc(hx + as * 14.5, hy - 23, 2.4, 0, 7); ctx.fill();

  ctx.fillStyle = suit.dark;
  round(ctx, hx - 19, hy - 14.5, 38, 32, 14.5); ctx.fill();
  ctx.fillStyle = suit.main;
  round(ctx, hx - 19, hy - 16, 38, 30, 14.5); ctx.fill();
  // Light from above
  ctx.fillStyle = suit.light;
  ctx.globalAlpha *= 0.55;
  ctx.beginPath(); ctx.ellipse(hx - 4, hy - 11, 10, 3, -0.12, 0, 7); ctx.fill();
  ctx.globalAlpha /= 0.55;
  // Ear cups
  ctx.fillStyle = '#26313c';
  if (cx < 0.6) { round(ctx, hx - 21.5, hy - 5, 6, 13, 3); ctx.fill(); }
  if (cx > -0.6) { round(ctx, hx + 15.5, hy - 5, 6, 13, 3); ctx.fill(); }

  if (away) {
    ctx.fillStyle = suit.dark;
    round(ctx, hx - 9, hy - 3, 18, 3, 1.5); ctx.fill();
    round(ctx, hx - 9, hy + 3, 18, 3, 1.5); ctx.fill();
  } else {
    const px = hx + cx * 5.5;
    const py = hy + 0.5 + cy * 1.6;
    ctx.fillStyle = '#1c2731';
    round(ctx, px - 14.5, py - 10.5, 29, 21, 9); ctx.fill();
    ctx.fillStyle = GLASS;
    round(ctx, px - 13, py - 9, 26, 18, 7.5); ctx.fill();
    const beat = (look.time + look.suit * 1.7) % 4.6;
    eyes(ctx, look.suit, px + cx * 1.6, py + 0.6, beat < 0.13, '#c8fbff');
    // Glare
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(px - 11, py - 7); ctx.lineTo(px - 3, py - 8); ctx.lineTo(px - 9, py + 3);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawCrew(ctx: Ctx, look: Look) {
  const suit = suitFor(look.suit);
  const rad = (look.face * Math.PI) / 180;
  const cx = Math.cos(rad);
  const cy = Math.sin(rad);
  const walking = look.action === 1;
  const phase = look.gait * 0.085;

  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath(); ctx.ellipse(0, 1, 19, 7.5, 0, 0, 7); ctx.fill();

  // Boots
  for (const side of [-1, 1] as const) {
    const s = walking ? Math.sin(phase) * side : 0;
    const up = walking ? Math.max(0, Math.cos(phase) * side) * 4 : 0;
    const bx = side * 7 * (1 - Math.abs(cx) * 0.35) + cx * s * 8;
    const by = cy * s * 4 - up;
    ctx.fillStyle = suit.dark;
    round(ctx, bx - 5, by - 17, 10, 14, 4); ctx.fill();
    ctx.fillStyle = '#1d262f';
    round(ctx, bx - 6 + cx * 1.5, by - 6, 12, 7.5, 3.4); ctx.fill();
  }

  const lift = walking ? Math.abs(Math.sin(phase)) * 2.4 : 0.6 + Math.sin(look.time * 2.1 + look.suit) * 0.6;
  upperBody(ctx, look, lift);

  if (look.action === 2) {
    // Working: small sparks off the console
    const k = (look.time * 2.6 + look.suit) % 1;
    ctx.fillStyle = `rgba(190,245,255,${(1 - k) * 0.9})`;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + Math.floor(look.time * 2.6);
      ctx.beginPath();
      ctx.arc(cx * 14 + Math.cos(a) * 13 * k, -34 + cy * 8 + Math.sin(a) * 9 * k - 5 * k, 1.7, 0, 7);
      ctx.fill();
    }
  }
}

export function drawGhost(ctx: Ctx, look: Look) {
  const suit = suitFor(look.suit);
  const sway = Math.sin(look.time * 2.4 + look.suit) * 3;
  ctx.save();
  ctx.globalAlpha *= 0.62;
  ctx.translate(0, -10 + Math.sin(look.time * 1.8 + look.suit) * 3);
  const g = ctx.createLinearGradient(0, -30, 0, 14);
  g.addColorStop(0, suit.main);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-14, -28);
  ctx.bezierCurveTo(-15, -8, -10 + sway, 0, -5 + sway * 1.6, 14);
  ctx.bezierCurveTo(-1 + sway, 4, 5 + sway, 8, 9 + sway * 1.3, 2);
  ctx.bezierCurveTo(14, -8, 15, -18, 14, -28);
  ctx.closePath();
  ctx.fill();
  upperBody(ctx, { ...look, action: 0 }, 0);
  ctx.restore();
}

/** Somebody who is not getting up. */
export function drawBody(ctx: Ctx, suitIndex: number, time: number) {
  const suit = suitFor(suitIndex);
  // What spilled
  ctx.fillStyle = 'rgba(96,14,20,0.85)';
  ctx.beginPath(); ctx.ellipse(4, 3, 33, 13, 0.06, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(140,24,32,0.8)';
  ctx.beginPath(); ctx.ellipse(-3, 1, 21, 8, -0.1, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(37, 9, 3.6, 0, 7); ctx.arc(-31, 8, 2.6, 0, 7); ctx.fill();

  // Boots, legs
  ctx.fillStyle = suit.dark;
  round(ctx, 13, -12, 19, 8, 4); ctx.fill();
  round(ctx, 13, -3, 18, 8, 4); ctx.fill();
  ctx.fillStyle = '#1d262f';
  round(ctx, 28, -14, 8, 11, 3.4); ctx.fill();
  round(ctx, 27, -4, 8, 11, 3.4); ctx.fill();
  // Torso on its side
  ctx.fillStyle = suit.dark;
  round(ctx, -9, -14, 27, 22, 9); ctx.fill();
  ctx.fillStyle = suit.main;
  round(ctx, -9, -16, 27, 20, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,220,0.75)';
  ctx.fillRect(3, -16, 3, 20);
  // An arm thrown out
  ctx.fillStyle = suit.main;
  ctx.beginPath(); ctx.ellipse(-1, 9, 10, 4.8, 0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#26313c';
  ctx.beginPath(); ctx.arc(9, 12, 4, 0, 7); ctx.fill();

  // Helmet, face up, cracked
  ctx.save();
  ctx.translate(-21, -8);
  ctx.rotate(-0.24);
  ctx.fillStyle = suit.dark;
  round(ctx, -17, -14, 34, 30, 13); ctx.fill();
  ctx.fillStyle = suit.main;
  round(ctx, -17, -16, 34, 29, 13); ctx.fill();
  ctx.fillStyle = GLASS;
  round(ctx, -12.5, -10, 25, 18, 7.5); ctx.fill();
  const flicker = Math.sin(time * 13) + Math.sin(time * 5.3) > 0.9 ? 0.95 : 0.4;
  ctx.strokeStyle = `rgba(255,92,92,${flicker})`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const ox of [-5.6, 5.6]) {
    ctx.moveTo(ox - 2.4, -3.4); ctx.lineTo(ox + 2.4, 1.4);
    ctx.moveTo(ox + 2.4, -3.4); ctx.lineTo(ox - 2.4, 1.4);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,240,255,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4, -10); ctx.lineTo(1, -4); ctx.lineTo(5, 0); ctx.lineTo(2, 7);
  ctx.moveTo(1, -4); ctx.lineTo(-6, -6);
  ctx.stroke();
  ctx.restore();
}
