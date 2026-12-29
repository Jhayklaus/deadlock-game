import { clsx } from 'clsx';
import { FACES } from '../../lib/faces';
import { FaceArt } from '../art';

/** Every face there is. The ones somebody else is wearing are greyed out. */
export default function FacePicker({ value, taken, onPick, className }: {
  value: number | null;
  taken?: ReadonlySet<number>;
  onPick: (face: number) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Pick a face" className={clsx('grid grid-cols-5 gap-2 sm:gap-2.5', className)}>
      {FACES.map((face, i) => {
        const gone = !!taken?.has(i) && value !== i;
        return (
          <button
            key={face.id}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={gone ? `${face.label}, taken` : face.label}
            title={gone ? 'Somebody has this one' : face.label}
            disabled={gone}
            onClick={() => onPick(i)}
            className={clsx(
              'relative rounded-2xl transition-transform duration-150',
              value === i ? 'z-10 scale-105 ring-4 ring-accent' : 'hover:-translate-y-0.5',
              gone && 'cursor-not-allowed opacity-30 grayscale'
            )}
          >
            <FaceArt face={i} className="aspect-square rounded-2xl" />
          </button>
        );
      })}
    </div>
  );
}
