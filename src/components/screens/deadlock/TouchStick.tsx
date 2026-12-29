import { useRef, useState } from 'react';
import { stationWorld } from '../../../lib/station/world';

const REACH = 52;

/**
 * A stick that appears under your thumb.
 *
 * It has no fixed home: wherever on the left half you put your thumb down is
 * its centre, so there is nothing to look for while you are being chased.
 */
export default function TouchStick() {
  const [base, setBase] = useState<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pointer = useRef<number | null>(null);

  const release = () => {
    pointer.current = null;
    setBase(null);
    setKnob({ x: 0, y: 0 });
    stationWorld.input = { x: 0, y: 0 };
  };

  return (
    <div
      className="absolute bottom-0 left-0 top-28 z-0 w-1/2 touch-none"
      data-testid="touch-stick"
      onPointerDown={e => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setBase({ x: e.clientX, y: e.clientY });
      }}
      onPointerMove={e => {
        if (e.pointerId !== pointer.current || !base) return;
        const dx = e.clientX - base.x;
        const dy = e.clientY - base.y;
        const far = Math.hypot(dx, dy);
        const k = far > REACH ? REACH / far : 1;
        setKnob({ x: dx * k, y: dy * k });
        // Full speed a little before the rim, so nobody has to strain for it.
        const push = Math.min(1, far / (REACH * 0.72));
        stationWorld.input = far < 6 ? { x: 0, y: 0 } : { x: (dx / far) * push, y: (dy / far) * push };
      }}
      onPointerUp={e => { if (e.pointerId === pointer.current) release(); }}
      onPointerCancel={e => { if (e.pointerId === pointer.current) release(); }}
      onContextMenu={e => e.preventDefault()}
    >
      {base ? (
        <div
          className="pointer-events-none fixed h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pit/60 ring-4 ring-paper/40"
          style={{ left: base.x, top: base.y }}
        >
          <div
            className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-paper shadow-[0_4px_0_rgb(var(--pit))]"
            style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
          />
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-10 left-10 grid h-28 w-28 place-items-center rounded-full bg-pit/45 text-center font-extrabold leading-tight text-paper/80 ring-4 ring-paper/25">
          drag to<br />walk
        </div>
      )}
    </div>
  );
}
