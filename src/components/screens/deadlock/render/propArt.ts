/**
 * Furniture and consoles.
 *
 * Everything is a footprint on the floor and a height. `box` and `drum` turn
 * that into a top and a front, which is all the tilted view ever shows, and
 * each prop adds its own details on top of those.
 */
import type { StationCamera, StationConsole, StationMonitor, StationProp } from '../../../../data/stationMaps';

type Ctx = CanvasRenderingContext2D;

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function shadow(ctx: Ctx, x: number, y: number, w: number, d: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y + 4, w + 8, d + 3, 8);
  ctx.fill();
}

interface Faces { top: string; front: string; edge?: string; r?: number }

function box(ctx: Ctx, x: number, y: number, w: number, d: number, h: number, f: Faces) {
  const r = f.r ?? 4;
  rr(ctx, x, y - h + d * 0.5, w, h + d * 0.5, r, f.front);
  // Darker towards the floor
  const g = ctx.createLinearGradient(0, y + d - h, 0, y + d);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y + d - h, w, h, [0, 0, r, r]); ctx.fill();
  rr(ctx, x, y - h, w, d, r, f.top);
  ctx.fillStyle = f.edge ?? 'rgba(255,255,255,0.16)';
  ctx.fillRect(x + r / 2, y + d - h - 1, w - r, 2);
}

function drum(ctx: Ctx, x: number, y: number, w: number, d: number, h: number, f: Faces) {
  const cx = x + w / 2;
  const cy = y + d / 2;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.35)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  for (const fill of [f.front, g]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w / 2, d / 2, 0, 0, Math.PI);
    ctx.lineTo(x, cy - h);
    ctx.ellipse(cx, cy - h, w / 2, d / 2, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = f.top;
  ctx.beginPath(); ctx.ellipse(cx, cy - h, w / 2, d / 2, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = f.edge ?? 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, cy - h, w / 2 - 1, d / 2 - 1, 0, 0.1, Math.PI - 0.1); ctx.stroke();
}

function screen(ctx: Ctx, x: number, y: number, w: number, h: number, glow: string, kind = 0) {
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 3, '#0b1218');
  rr(ctx, x, y, w, h, 2, '#0e2229');
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = glow;
  ctx.fillStyle = glow;
  ctx.lineWidth = 1.4;
  if (kind === 0) {
    ctx.beginPath();
    for (let i = 0; i <= w; i += 3) {
      const v = y + h / 2 + Math.sin(i * 0.5) * h * 0.28;
      if (i === 0) ctx.moveTo(x + i, v); else ctx.lineTo(x + i, v);
    }
    ctx.stroke();
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 3, y + 3 + i * (h / 4.4), w * [0.7, 0.45, 0.6, 0.3][i], 1.8);
  } else {
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.32, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w / 2, y + h / 2); ctx.lineTo(x + w / 2 + h * 0.3, y + h * 0.32); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.6, y); ctx.lineTo(x + w * 0.2, y + h); ctx.lineTo(x, y + h); ctx.fill();
  ctx.restore();
}

/** Draws a prop at its own place in the world. The reactor core is drawn live instead. */
export function drawProp(ctx: Ctx, p: StationProp) {
  const { x, y, w, d, h } = p;
  const v = p.v ?? 0;
  const cx = x + w / 2;
  if (p.round) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(cx, y + d / 2 + 4, w / 2 + 4, d / 2 + 4, 0, 0, 7); ctx.fill();
  } else {
    shadow(ctx, x, y, w, d);
  }

  switch (p.kind) {
    case 'table': {
      if (p.round) {
        drum(ctx, x + w * 0.3, y + d * 0.32, w * 0.4, d * 0.4, h, { top: '#24313c', front: '#1c2731' });
        const cy = y + d / 2 - h;
        ctx.fillStyle = '#22303b';
        ctx.beginPath(); ctx.ellipse(cx, cy + 7, w / 2, d / 2, 0, 0, 7); ctx.fill();
        const g = ctx.createLinearGradient(0, cy - d / 2, 0, cy + d / 2);
        g.addColorStop(0, '#4a5f70');
        g.addColorStop(1, '#374a59');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, d / 2, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(110,231,183,0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(cx, cy, w / 2 - 9, d / 2 - 7, 0, 0, 7); ctx.stroke();
        // The button
        rr(ctx, cx - 24, cy - 13, 48, 28, 6, '#e9b949');
        ctx.fillStyle = '#1b1405';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          const sx = cx - 22 + i * 12;
          ctx.moveTo(sx, cy + 14); ctx.lineTo(sx + 6, cy + 14); ctx.lineTo(sx + 11, cy + 8); ctx.lineTo(sx + 5, cy + 8);
          ctx.fill();
        }
        ctx.fillStyle = '#5b0d10';
        ctx.beginPath(); ctx.ellipse(cx, cy - 1, 14, 9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#e5484d';
        ctx.beginPath(); ctx.ellipse(cx, cy - 5, 13, 8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.ellipse(cx - 4, cy - 8, 5, 2, -0.2, 0, 7); ctx.fill();
        // Mugs, tablet
        rr(ctx, cx - 70, cy - 8, 22, 15, 2, '#111a21');
        rr(ctx, cx - 68, cy - 6, 18, 11, 1, '#2dd4bf55');
        drum(ctx, cx + 48, cy + 8, 11, 7, 9, { top: '#5b4632', front: '#d6dde4' });
        drum(ctx, cx + 34, cy - 34, 11, 7, 9, { top: '#5b4632', front: '#e5865a' });
        return;
      }
      box(ctx, x, y, w, d, h, { top: '#6d5947', front: '#4a3b2e' });
      drum(ctx, x + 18, y - h + 24, 13, 8, 9, { top: '#5b4632', front: '#d6dde4' });
      rr(ctx, x + 50, y - h + 14, 30, 20, 3, '#cfd8e0');
      ctx.fillStyle = '#e8c46a';
      ctx.beginPath(); ctx.ellipse(x + 65, y - h + 24, 9, 6, 0, 0, 7); ctx.fill();
      for (let i = 0; i < 3; i++) rr(ctx, x + 92 + i * 9, y - h + 30 - i * 5, 14, 9, 1.5, i % 2 ? '#f3f5f7' : '#d94f4f');
      return;
    }
    case 'desk': {
      box(ctx, x, y, w, d, h, { top: '#3a4b59', front: '#27343f' });
      const glow = v === 3 ? '#c4a7ff' : '#7cc4ff';
      const n = Math.max(1, Math.floor(w / 84));
      for (let i = 0; i < n; i++) {
        const mx = x + (w / n) * (i + 0.5);
        // Back of the desk, so the screens stand behind the keyboard.
        rr(ctx, mx - 3, y - h - 10, 6, 14, 1, '#18222b');
        screen(ctx, mx - 27, y - h - 33, 54, 26, glow, i % 3);
        rr(ctx, mx - 19, y - h + d - 17, 38, 9, 2, '#1c2730');
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let k = 0; k < 8; k++) ctx.fillRect(mx - 16 + k * 4.2, y - h + d - 15, 2.6, 2);
      }
      ctx.fillStyle = glow;
      for (let i = 0; i < w / 22 - 1; i++) {
        ctx.globalAlpha = i % 3 ? 0.35 : 0.9;
        ctx.fillRect(x + 12 + i * 22, y + d - h + 9, 9, 3);
      }
      ctx.globalAlpha = 1;
      return;
    }
    case 'chair': {
      drum(ctx, x + w * 0.35, y + 6, w * 0.3, 8, 10, { top: '#1b242c', front: '#141b22' });
      rr(ctx, x, y - 14, w, d, 8, '#33424f');
      rr(ctx, x + 3, y - 13, w - 6, d - 8, 6, '#465a6a');
      // Back rest towards the camera, since people sit facing the wall
      rr(ctx, x + 2, y + d - 44, w - 4, 32, 8, '#2c3944');
      rr(ctx, x + 6, y + d - 41, w - 12, 9, 4, '#3f5160');
      return;
    }
    case 'rack': {
      box(ctx, x, y, w, d, h, { top: '#2a3540', front: '#18212a' });
      const medical = v === 1;
      for (let r = 0; r < 6; r++) {
        const ry = y + d - h + 6 + r * ((h - 12) / 6);
        rr(ctx, x + 5, ry, w - 10, (h - 12) / 6 - 3, 1.5, medical ? '#dfe7ec' : '#0f161c');
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = medical
            ? ['#e5484d', '#5bc8af', '#f2c230', '#8fa0b0', '#5b8def'][(i + r) % 5]
            : ['#2dd4bf', '#a78bfa', '#2dd4bf', '#334155', '#f2c230'][(i * 3 + r) % 5];
          if (medical) ctx.fillRect(x + 8 + i * 8, ry + 1.5, 5, 6);
          else ctx.fillRect(x + 9 + i * 7, ry + 3, 3.4, 2.4);
        }
      }
      return;
    }
    case 'bunk': {
      const blanket = v === 1 ? '#7c5cbf' : '#c96a3b';
      box(ctx, x, y, w, d, 20, { top: '#e8e2d5', front: '#39454f' });
      rr(ctx, x + 40, y - 20, w - 40, d, 4, blanket);
      rr(ctx, x + 6, y - 15, 28, d - 12, 6, '#f8f5ee');
      // Posts and the upper bunk
      ctx.fillStyle = '#55636f';
      for (const px of [x, x + w - 6]) ctx.fillRect(px, y + d - h - 8, 6, h + 6);
      box(ctx, x, y - 4, w, d - 6, h - 10, { top: '#ddd6c8', front: 'rgba(0,0,0,0)' });
      rr(ctx, x, y + d - h - 4, w, 12, 3, '#46535e');
      rr(ctx, x + 44, y - h + 6, w - 44, d - 6, 4, v === 1 ? '#3f8f7f' : '#54749c');
      rr(ctx, x + 6, y - h + 11, 28, d - 18, 6, '#f8f5ee');
      return;
    }
    case 'crate': {
      const [top, front, line] = [
        ['#8a7a58', '#655839', '#4a4028'],
        ['#5d7284', '#435563', '#303e49'],
        ['#a0643c', '#77462a', '#54301b'],
      ][v % 3];
      box(ctx, x, y, w, d, h, { top, front });
      ctx.strokeStyle = line;
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 6, y - h + 6, w - 12, d - 12);
      ctx.strokeRect(x + 6, y + d - h + 6, w - 12, h - 12);
      ctx.beginPath();
      ctx.moveTo(x + 8, y + d - h + 8); ctx.lineTo(x + w - 8, y + d - 8);
      ctx.stroke();
      rr(ctx, x + w - 34, y + d - h + 12, 20, 13, 1, '#e9e3cf');
      ctx.fillStyle = '#33302a';
      ctx.fillRect(x + w - 31, y + d - h + 15, 14, 2);
      ctx.fillRect(x + w - 31, y + d - h + 19, 9, 2);
      return;
    }
    case 'barrel': {
      const c = v === 1 ? '#3b7fb0' : '#c4502e';
      drum(ctx, x, y, w, d, h, { top: c, front: c });
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (const k of [0.3, 0.68]) {
        ctx.beginPath();
        ctx.ellipse(cx, y + d / 2 - h * k, w / 2, d / 2, 0, 0, Math.PI);
        ctx.ellipse(cx, y + d / 2 - h * k - 4, w / 2, d / 2, 0, Math.PI, 0, true);
        ctx.fill();
      }
      ctx.fillStyle = '#1b242c';
      ctx.beginPath(); ctx.ellipse(cx + 7, y + d / 2 - h - 2, 4, 2.6, 0, 0, 7); ctx.fill();
      return;
    }
    case 'bed': {
      box(ctx, x, y, w, d, h, { top: '#dfe9ec', front: '#8da2ab', r: 7 });
      rr(ctx, x + 38, y - h + 3, w - 42, d - 6, 5, v === 1 ? '#6fb8ab' : '#8ecfc3');
      rr(ctx, x + 7, y - h + 8, 26, d - 16, 7, '#ffffff');
      // Monitor on a pole
      ctx.fillStyle = '#5b6b77';
      ctx.fillRect(x + 4, y - h - 40, 4, 44);
      screen(ctx, x - 8, y - h - 60, 32, 20, '#5eead4', 0);
      return;
    }
    case 'generator': {
      box(ctx, x, y, w, d, h, { top: '#5a5136', front: '#3c3626', r: 8 });
      rr(ctx, x + 8, y - h + 8, w - 16, d - 18, 6, '#6e6340');
      // Fans on top
      for (const fx of [x + w * 0.3, x + w * 0.7]) {
        ctx.fillStyle = '#231f14';
        ctx.beginPath(); ctx.ellipse(fx, y - h + d / 2 - 2, 25, 21, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#8b7d4d';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + v;
          ctx.beginPath(); ctx.moveTo(fx, y - h + d / 2 - 2);
          ctx.lineTo(fx + Math.cos(a) * 22, y - h + d / 2 - 2 + Math.sin(a) * 18);
          ctx.stroke();
        }
      }
      // Grille, gauge and hazard stripe on the front
      rr(ctx, x + 14, y + d - h + 14, w * 0.52, h - 40, 3, '#1b180f');
      ctx.fillStyle = '#ffb83d';
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 0.25 + (i % 2) * 0.3;
        ctx.fillRect(x + 19, y + d - h + 19 + i * ((h - 50) / 5), w * 0.52 - 10, 4);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e8edf1';
      ctx.beginPath(); ctx.arc(x + w - 34, y + d - h + 30, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x + w - 34, y + d - h + 30); ctx.lineTo(x + w - 26, y + d - h + 23); ctx.stroke();
      for (let sx = 0; sx < w - 12; sx += 18) {
        ctx.fillStyle = '#e9b949';
        ctx.beginPath();
        ctx.moveTo(x + 6 + sx, y + d - 6); ctx.lineTo(x + 15 + sx, y + d - 6);
        ctx.lineTo(x + 21 + sx, y + d - 15); ctx.lineTo(x + 12 + sx, y + d - 15);
        ctx.fill();
      }
      return;
    }
    case 'plant': {
      drum(ctx, x + 3, y, w - 6, d, 20, { top: '#33241a', front: '#c9d3da' });
      const by = y + d / 2 - 22;
      for (let i = 0; i < 11; i++) {
        const a = -Math.PI / 2 + (i - 5) * 0.33;
        const len = 27 + ((i * 7) % 5) * 3;
        ctx.save();
        ctx.translate(cx, by);
        ctx.rotate(a);
        ctx.fillStyle = ['#2f9e5b', '#24804a', '#48bf76'][i % 3];
        ctx.beginPath(); ctx.ellipse(len * 0.62, 0, len * 0.55, 5.4, 0, 0, 7); ctx.fill();
        ctx.restore();
      }
      return;
    }
    case 'locker': {
      box(ctx, x, y, w, d, h, { top: '#5a6f80', front: '#41525f' });
      ctx.strokeStyle = '#2c3943'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + d - h + 5, w / 2 - 5, h - 11);
      ctx.strokeRect(x + w / 2 + 1, y + d - h + 5, w / 2 - 5, h - 11);
      ctx.fillStyle = '#22303a';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + 9, y + d - h + 12 + i * 5, w / 2 - 15, 2);
        ctx.fillRect(x + w / 2 + 6, y + d - h + 12 + i * 5, w / 2 - 15, 2);
      }
      return;
    }
    case 'suit': {
      // An empty suit on a stand
      box(ctx, x, y + 6, w, d - 6, 10, { top: '#3d4b56', front: '#2a353e' });
      const c = v === 1 ? '#d8dee4' : '#e8a33c';
      rr(ctx, x + 11, y + d - 34, 9, 24, 4, c);
      rr(ctx, x + 24, y + d - 34, 9, 24, 4, c);
      rr(ctx, x + 7, y + d - 60, 30, 32, 9, c);
      rr(ctx, x + 1, y + d - 58, 9, 25, 4.5, c);
      rr(ctx, x + 34, y + d - 58, 9, 25, 4.5, c);
      rr(ctx, x + 8, y + d - 84, 28, 27, 12, '#f4f7f9');
      rr(ctx, x + 12, y + d - 79, 20, 15, 7, '#3b2f12');
      rr(ctx, x + 14, y + d - 77, 9, 4, 2, 'rgba(255,220,140,0.6)');
      return;
    }
    case 'cart': {
      box(ctx, x, y, w, d, h, { top: v === 1 ? '#dfe9ec' : '#6b7c89', front: 'rgba(20,28,35,0.7)' });
      rr(ctx, x + 6, y - h + 8, 22, 16, 2, v === 1 ? '#5bc8af' : '#c98a3b');
      rr(ctx, x + 34, y - h + 12, 16, 12, 2, v === 1 ? '#e5484d' : '#7c8c98');
      ctx.fillStyle = '#10161b';
      ctx.beginPath(); ctx.arc(x + 9, y + d, 4.5, 0, 7); ctx.arc(x + w - 9, y + d, 4.5, 0, 7); ctx.fill();
      return;
    }
    case 'sofa': {
      box(ctx, x, y, w, d, 18, { top: '#7a4f8f', front: '#573567', r: 8 });
      box(ctx, x, y - 6, w, 16, 38, { top: '#8c5da3', front: '#6c4580', r: 7 });
      rr(ctx, x + 10, y - 9, w / 2 - 14, d - 18, 6, '#94649f');
      rr(ctx, x + w / 2 + 4, y - 9, w / 2 - 14, d - 18, 6, '#94649f');
      return;
    }
    case 'planter': {
      const trough = h > 60 ? 34 : h - 8;
      box(ctx, x, y, w, d, trough, { top: '#2b1d13', front: '#7a5a3c' });
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let i = 1; i < 4; i++) ctx.fillRect(x + (w / 4) * i, y + d - trough + 3, 2, trough - 5);
      // Rows of whatever is growing: tall maize, tomatoes, or something low.
      const rows = h > 60 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < 9; i++) {
          const px = x + 12 + i * ((w - 24) / 8) + (r % 2) * 5;
          const py = y - trough + d * (rows === 2 ? 0.35 + r * 0.38 : 0.55);
          const tall = (h > 60 ? h - trough + 8 : 20) * (0.86 + ((i * 7 + r * 3) % 5) * 0.05);
          ctx.strokeStyle = '#2c7a3f'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ((i % 3) - 1) * 2, py - tall); ctx.stroke();
          for (let k = 0; k < (h > 60 ? 5 : 3); k++) {
            const ly = py - tall * (0.22 + k * (h > 60 ? 0.18 : 0.3));
            for (const side of [-1, 1]) {
              ctx.save();
              ctx.translate(px, ly);
              ctx.rotate(side * (0.5 + (k % 2) * 0.25));
              ctx.fillStyle = ['#3fae5c', '#2f9150', '#58c777'][(i + k + r) % 3];
              ctx.beginPath(); ctx.ellipse(side * 8, 0, 9, 3.4, 0, 0, 7); ctx.fill();
              ctx.restore();
            }
          }
          if (v === 1 && i % 2 === 0) { ctx.fillStyle = '#ef5b3f'; ctx.beginPath(); ctx.arc(px + 4, py - tall * 0.55, 4.2, 0, 7); ctx.fill(); }
          if (v === 0 && i % 3 === 1) rr(ctx, px - 3, py - tall * 0.7, 6, 14, 3, '#f2c94c');
          if (v === 2 && i % 2 === 1) { ctx.fillStyle = '#c084fc'; ctx.beginPath(); ctx.arc(px, py - tall, 4, 0, 7); ctx.fill(); }
        }
      }
      return;
    }
    case 'telescope': {
      drum(ctx, x, y, w, d, 26, { top: '#33424f', front: '#212c35', edge: 'rgba(125,211,252,0.6)' });
      drum(ctx, x + w * 0.27, y + d * 0.25, w * 0.46, d * 0.46, 58, { top: '#4b5d6b', front: '#33424e' });
      const by = y + d / 2 - 66;
      ctx.save();
      ctx.translate(cx - 6, by);
      ctx.rotate(-0.62);
      const tube = ctx.createLinearGradient(0, -20, 0, 20);
      tube.addColorStop(0, '#eef3f6'); tube.addColorStop(0.55, '#b9c6cf'); tube.addColorStop(1, '#7f8f9a');
      ctx.fillStyle = tube;
      ctx.beginPath(); ctx.roundRect(-46, -15, 58, 30, 6); ctx.fill();
      ctx.beginPath(); ctx.roundRect(4, -20, 74, 40, 6); ctx.fill();
      rr(ctx, 70, -21, 10, 42, 3, '#3b7fb0');
      ctx.fillStyle = '#0b1a2c';
      ctx.beginPath(); ctx.ellipse(79, 0, 6, 18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(125,211,252,0.7)';
      ctx.beginPath(); ctx.ellipse(79, -5, 3, 8, 0, 0, 7); ctx.fill();
      rr(ctx, -58, -7, 14, 14, 3, '#24303a');
      rr(ctx, -6, -23, 10, 46, 3, '#e08a3c');
      ctx.restore();
      return;
    }
    case 'rover': {
      // Three fat wheels a side, the near ones in front
      const wheel = (wx: number, wy: number) => {
        ctx.fillStyle = '#12100e';
        ctx.beginPath(); ctx.arc(wx, wy, 21, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3a322b'; ctx.lineWidth = 4; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(wx, wy, 18, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#c9b79f';
        ctx.beginPath(); ctx.arc(wx, wy, 8, 0, 7); ctx.fill();
      };
      const floor = y + d - 16;
      rr(ctx, x + 4, y - h + 34, w - 8, d + h - 74, 12, '#8d5a2b');
      box(ctx, x + 6, y - 14, w - 12, d - 6, h - 38, { top: '#e39a45', front: '#b06a2a', r: 12 });
      rr(ctx, x + 22, y - h + 32, 74, d - 34, 8, '#6d4420');
      // Cab
      rr(ctx, x + w - 88, y - h + 8, 72, d - 4, 12, '#f0b063');
      rr(ctx, x + w - 82, y - h + 38, 60, d - 42, 9, '#12242e');
      rr(ctx, x + w - 76, y - h + 43, 22, d - 56, 6, 'rgba(150,215,240,0.35)');
      // Load: tied-down cans
      drum(ctx, x + 30, y - h + 38, 24, 16, 20, { top: '#c4502e', front: '#a23f22' });
      drum(ctx, x + 60, y - h + 42, 24, 16, 20, { top: '#3b7fb0', front: '#2c638c' });
      for (const wx of [x + 34, x + w / 2, x + w - 34]) wheel(wx, floor);
      rr(ctx, x + w - 12, floor - 32, 9, 11, 3, '#fff2c4');
      return;
    }
    case 'tank': {
      const [top, front, glow] = v === 1
        ? ['#3b5d57', '#2a4843', '#5eead4']
        : ['#48627a', '#33495d', '#38bdf8'];
      drum(ctx, x, y, w, d, h, { top, front });
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (const k of [0.16, 0.84]) {
        ctx.beginPath();
        ctx.ellipse(cx, y + d / 2 - h * k, w / 2, d / 2, 0, 0, Math.PI);
        ctx.ellipse(cx, y + d / 2 - h * k - 6, w / 2, d / 2, 0, Math.PI, 0, true);
        ctx.fill();
      }
      // How full it is, down the front
      const gh = h * 0.5;
      const gy = y + d - h * 0.76;
      rr(ctx, cx - 9, gy, 18, gh, 7, '#0a141c');
      ctx.globalAlpha = 0.85;
      rr(ctx, cx - 6, gy + gh * 0.36, 12, gh * 0.64 - 3, 5, glow);
      ctx.globalAlpha = 1;
      drum(ctx, cx - 11, y + d / 2 - h - 9, 22, 14, 8, { top: '#8fa3b3', front: '#5d7284' });
      return;
    }
    case 'bench': {
      const wood = v === 2;
      box(ctx, x, y, w, d, h, wood ? { top: '#8a6a46', front: '#5b442c' } : { top: '#c9d6db', front: '#5f7682' });
      const ty = y - h;
      if (wood) {
        // A vice, a saw and somebody's half-finished something
        rr(ctx, x + 12, ty + 12, 26, 18, 3, '#4b5a66');
        rr(ctx, x + 20, ty + 6, 10, 28, 2, '#7d8f9c');
        ctx.fillStyle = '#d7dee3';
        ctx.beginPath(); ctx.moveTo(x + 58, ty + 18); ctx.lineTo(x + 104, ty + 12); ctx.lineTo(x + 104, ty + 24); ctx.closePath(); ctx.fill();
        rr(ctx, x + 102, ty + 9, 16, 17, 5, '#c4502e');
        rr(ctx, x + 132, ty + 10, 30, 22, 3, '#2b3a46');
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 138, ty + 26); ctx.lineTo(x + 148, ty + 14); ctx.lineTo(x + 156, ty + 26); ctx.stroke();
      } else {
        // Glassware
        const colours = v === 1 ? ['#f472b6', '#facc15', '#5eead4'] : ['#5eead4', '#a78bfa', '#7dd3fc'];
        for (let i = 0; i < 3; i++) {
          const fx = x + 26 + i * 26;
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath(); ctx.moveTo(fx - 3, ty - 6); ctx.lineTo(fx + 3, ty - 6); ctx.lineTo(fx + 10, ty + 20); ctx.lineTo(fx - 10, ty + 20); ctx.closePath(); ctx.fill();
          ctx.fillStyle = colours[i];
          ctx.beginPath(); ctx.moveTo(fx - 6, ty + 8); ctx.lineTo(fx + 6, ty + 8); ctx.lineTo(fx + 9, ty + 19); ctx.lineTo(fx - 9, ty + 19); ctx.closePath(); ctx.fill();
        }
        // Microscope
        rr(ctx, x + w - 58, ty + 18, 34, 9, 3, '#24303a');
        ctx.save(); ctx.translate(x + w - 38, ty + 6); ctx.rotate(0.5); rr(ctx, -5, -22, 11, 32, 3, '#33424f'); rr(ctx, -4, -28, 9, 8, 2, '#eef2f5'); ctx.restore();
        rr(ctx, x + 108, ty + 12, 18, 22, 2, '#f8fafc');
      }
      return;
    }
  }
}

/** Half the width of the wall of screens. */
export const MONITOR_HALF = 72;

/** The empty bank of screens. What is on them moves, so the scene paints that. */
export function drawMonitorFrame(ctx: Ctx, m: StationMonitor) {
  rr(ctx, m.x - MONITOR_HALF, m.y - 54, MONITOR_HALF * 2, 48, 6, '#0c1218');
  rr(ctx, m.x - MONITOR_HALF + 3, m.y - 51, MONITOR_HALF * 2 - 6, 42, 4, '#27343f');
}

/** What is on the screens: a grey picture of nothing much, or snow when the power is out. */
export function drawMonitorScreens(ctx: Ctx, m: StationMonitor, live: boolean, dead: boolean, near: boolean, time: number) {
  for (let i = 0; i < 4; i++) {
    const x = m.x - 65 + i * 33;
    const y = m.y - 47;
    rr(ctx, x, y, 30, 34, 2, dead ? '#15181c' : live ? '#1d4a52' : '#14303a');
    if (dead) {
      for (let k = 0; k < 14; k++) {
        const u = Math.abs(Math.sin(k * 12.9 + i * 7 + Math.floor(time * 12) * 3.1)) ;
        const w = Math.abs(Math.sin(k * 78.2 + i * 3 + Math.floor(time * 12) * 5.7));
        ctx.fillStyle = `rgba(200,210,220,${0.12 + u * 0.3})`;
        ctx.fillRect(x + u * 27, y + w * 32, 3, 1.6);
      }
      continue;
    }
    // Floor, walls, and somebody small going past
    ctx.fillStyle = 'rgba(160,230,235,0.28)';
    ctx.fillRect(x + 3, y + 17 - (i % 2) * 4, 24, 9);
    ctx.fillRect(x + 8 + i * 3, y + 6, 6, 24);
    ctx.fillStyle = live ? '#ffe08a' : 'rgba(255,224,138,0.5)';
    ctx.fillRect(x + 4 + ((time * (3 + i) + i * 9) % 21), y + 18 - (i % 2) * 4, 2.6, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y + ((time * 14 + i * 8) % 34), 30, 2);
  }
  if (near) {
    ctx.strokeStyle = `rgba(165,180,252,${0.55 + 0.3 * Math.sin(time * 3.4)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(m.x - MONITOR_HALF - 2, m.y - 56, MONITOR_HALF * 2 + 4, 52, 8); ctx.stroke();
  }
}

/** A camera on its bracket. The light is red for as long as somebody is watching. */
export function drawCamera(ctx: Ctx, c: StationCamera, live: boolean, time: number) {
  const { x } = c;
  const y = c.y - 30;
  const lean = Math.max(-1, Math.min(1, (c.look[0] - x) / 120));
  if (live) {
    const beat = 0.6 + 0.4 * Math.sin(time * 6);
    const g = ctx.createRadialGradient(x, y - 11, 1, x, y - 11, 34);
    g.addColorStop(0, `rgba(255,70,70,${0.75 * beat})`);
    g.addColorStop(1, 'rgba(255,70,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 36, y - 46, 72, 72);
  }
  rr(ctx, x - 5, y - 6, 10, 12, 2, '#11181e');
  ctx.save();
  ctx.translate(x, y + 3);
  ctx.rotate(lean * 0.35);
  rr(ctx, -14, -7, 28, 16, 4, '#0e1419');
  rr(ctx, -12.5, -6, 25, 13, 3, '#e6ecf0');
  ctx.fillStyle = '#0c1a22';
  ctx.beginPath(); ctx.arc(lean * 6, 2, 5.6, 0, 7); ctx.fill();
  ctx.fillStyle = live ? '#ff9d9d' : '#5b8296';
  ctx.beginPath(); ctx.arc(lean * 6 - 1.4, 0.6, 1.9, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0e1419';
  ctx.beginPath(); ctx.arc(x, y - 11, 5, 0, 7); ctx.fill();
  ctx.fillStyle = live ? '#ff4646' : '#4a1c1f';
  ctx.beginPath(); ctx.arc(x, y - 11, 3.4, 0, 7); ctx.fill();
}

const TASK_GLOW: Partial<Record<StationConsole['task'], string>> = {
  shields: '#7cc4ff', course: '#7cc4ff', dish: '#c4a7ff', upload: '#c4a7ff',
  filter: '#ffd9a0', clock: '#ffd9a0', wires: '#ffd166', memory: '#6ee7b7',
  fuel: '#ff9d5c', count: '#ff9d5c', scan: '#5eead4', sample: '#5eead4',
  coolant: '#7dd3fc', rods: '#86efac', pressure: '#cbd5e1', keypad: '#cbd5e1',
  waste: '#fca5a5', breakers: '#facc15', stabilise: '#f87171',
};

export function consoleGlow(c: StationConsole): string {
  return TASK_GLOW[c.task] ?? '#6ee7b7';
}

/** A console, wherever it is mounted. */
export function drawConsole(ctx: Ctx, c: StationConsole) {
  const glow = consoleGlow(c);
  const { x, y } = c;
  if (c.mount === 'wall') {
    const w = 70;
    rr(ctx, x - w / 2 - 3, y - 51, w + 6, 45, 6, '#10181f');
    rr(ctx, x - w / 2, y - 48, w, 39, 4, '#2b3a46');
    switch (c.task) {
      case 'wires':
        rr(ctx, x - 27, y - 44, 54, 31, 2, '#131b22');
        ['#e5484d', '#3f7ff2', '#2fae5b', '#f2c230'].forEach((col, i) => {
          ctx.strokeStyle = col; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x - 27, y - 40 + i * 7.6);
          ctx.bezierCurveTo(x - 6, y - 40 + i * 7.6, x + 4, y - 40 + ((i * 2 + 1) % 4) * 7.6, x + 27, y - 40 + ((i * 2 + 1) % 4) * 7.6);
          ctx.stroke();
        });
        return;
      case 'breakers':
        for (let i = 0; i < 5; i++) {
          rr(ctx, x - 29 + i * 12.4, y - 43, 9, 28, 2, '#11181e');
          rr(ctx, x - 27.5 + i * 12.4, y - 40 + (i % 2) * 11, 6, 11, 1.5, i % 2 ? '#e5484d' : '#facc15');
        }
        return;
      case 'filter':
        rr(ctx, x - 28, y - 44, 56, 31, 3, '#1a232b');
        ctx.fillStyle = '#4a5c69';
        for (let i = 0; i < 7; i++) ctx.fillRect(x - 25, y - 41 + i * 4.2, 50, 2);
        ctx.fillStyle = '#6b8f4e';
        ctx.beginPath(); ctx.ellipse(x - 9, y - 27, 7, 4, 0.5, 0, 7); ctx.ellipse(x + 13, y - 33, 5, 3, -0.4, 0, 7); ctx.fill();
        return;
      case 'keypad':
        screen(ctx, x - 25, y - 43, 24, 12, glow, 1);
        ctx.fillStyle = '#8fa3b3';
        for (let i = 0; i < 9; i++) ctx.fillRect(x + 6 + (i % 3) * 7.5, y - 43 + Math.floor(i / 3) * 9, 5, 6);
        rr(ctx, x - 25, y - 25, 24, 10, 2, '#e5484d');
        return;
      case 'fuel':
        rr(ctx, x - 26, y - 44, 20, 31, 3, '#11181e');
        rr(ctx, x - 23, y - 28, 14, 13, 1, '#ff9d5c');
        ctx.strokeStyle = '#0d1318'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x + 6, y - 40); ctx.bezierCurveTo(x + 32, y - 42, x + 26, y - 10, x + 12, y - 14); ctx.stroke();
        return;
      case 'pressure':
      case 'coolant':
        ctx.fillStyle = '#eef2f5';
        ctx.beginPath(); ctx.arc(x - 15, y - 28, 13, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 15, y - 28, 13, 0, 7); ctx.fill();
        ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x - 15, y - 28); ctx.lineTo(x - 7, y - 35);
        ctx.moveTo(x + 15, y - 28); ctx.lineTo(x + 9, y - 36);
        ctx.stroke();
        return;
      case 'stabilise':
        screen(ctx, x - 28, y - 44, 36, 28, glow, 2);
        rr(ctx, x + 14, y - 44, 14, 28, 3, '#11181e');
        rr(ctx, x + 16, y - 36, 10, 10, 2, '#f87171');
        return;
      default:
        screen(ctx, x - 28, y - 44, 56, 28, glow, c.task === 'dish' ? 2 : c.task === 'upload' ? 1 : 0);
    }
    return;
  }
  if (c.mount === 'stand') {
    shadow(ctx, x - 24, y - 14, 48, 26);
    box(ctx, x - 22, y - 10, 44, 20, 26, { top: '#33424f', front: '#24303a' });
    // Tilted screen
    ctx.fillStyle = '#10181f';
    ctx.beginPath();
    ctx.moveTo(x - 27, y - 33); ctx.lineTo(x + 27, y - 33);
    ctx.lineTo(x + 24, y - 60); ctx.lineTo(x - 24, y - 60);
    ctx.closePath(); ctx.fill();
    screen(ctx, x - 21, y - 56, 42, 19, glow, c.task === 'count' ? 1 : c.task === 'shields' ? 2 : 0);
    rr(ctx, x - 8, y - 8, 16, 4, 2, glow);
    return;
  }
  // Floor pad
  ctx.fillStyle = '#1b2730';
  ctx.beginPath(); ctx.ellipse(x, y, 44, 30, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = glow;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, 37, 24, 0, 0, 7); ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.beginPath(); ctx.ellipse(x, y, 25, 15, 0, 0, 7); ctx.stroke();
  ctx.globalAlpha = 1;
}

/** The reactor, which is never still. */
export function drawCore(ctx: Ctx, p: StationProp, time: number, critical: boolean) {
  const { x, y, w, d, h } = p;
  const cx = x + w / 2;
  const cy = y + d / 2;
  const rgb = critical ? '248,113,113' : '110,240,150';
  const pulse = 0.5 + 0.5 * Math.sin(time * (critical ? 9 : 2.2));

  ctx.fillStyle = `rgba(${rgb},${0.1 + pulse * 0.1})`;
  ctx.beginPath(); ctx.ellipse(cx, cy + 8, w * 0.72, d * 0.72, 0, 0, 7); ctx.fill();

  drum(ctx, x, y, w, d, 34, { top: '#2a3640', front: '#1c262e', edge: `rgba(${rgb},0.7)` });
  // Glass column
  const gw = w * 0.56;
  const gd = d * 0.5;
  const base = cy - 30;
  const top = base - (h - 66);
  const g = ctx.createLinearGradient(cx - gw / 2, 0, cx + gw / 2, 0);
  g.addColorStop(0, `rgba(${rgb},0.28)`);
  g.addColorStop(0.5, `rgba(${rgb},${0.7 + pulse * 0.3})`);
  g.addColorStop(1, `rgba(${rgb},0.24)`);
  ctx.fillStyle = '#0b1a14';
  ctx.beginPath();
  ctx.ellipse(cx, base, gw / 2, gd / 2, 0, 0, Math.PI);
  ctx.lineTo(cx - gw / 2, top);
  ctx.ellipse(cx, top, gw / 2, gd / 2, 0, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = g; ctx.fill();
  // Rising bands
  ctx.strokeStyle = `rgba(255,255,255,${critical ? 0.55 : 0.34})`;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const k = (time * (critical ? 0.9 : 0.3) + i / 4) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.beginPath(); ctx.ellipse(cx, base + (top - base) * k, gw / 2 - 5, gd / 2 - 5, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Struts and cap
  ctx.fillStyle = '#33424e';
  for (const k of [-0.9, 0.9]) ctx.fillRect(cx + (gw / 2) * k - 5, top, 10, base - top + 16);
  drum(ctx, cx - w * 0.36, top - d * 0.36, w * 0.72, d * 0.72, 24, { top: '#3a4a57', front: '#25313b', edge: `rgba(${rgb},0.8)` });
  ctx.fillStyle = `rgba(${rgb},${0.55 + pulse * 0.45})`;
  ctx.beginPath(); ctx.ellipse(cx, top - 24, w * 0.15, d * 0.14, 0, 0, 7); ctx.fill();
}

export const PROP_MARGIN = { side: 26, above: 70, below: 16 };
