import { useState } from 'react';
import { clsx } from 'clsx';
import { BookOpen } from 'lucide-react';
import { ROLE_DEFINITIONS } from '../lib/roleData';
import { roleLook } from '../data/roleLook';
import type { Tone } from '../lib/watching';
import { Modal } from './ui/Modal';
import { HeaderButton } from './HeaderButton';
import { RoleChip, TONE_INK } from './game/RoleCards';

const SIDES: ReadonlyArray<[Tone, string]> = [['good', 'The Town'], ['bad', 'The Mafia'], ['odd', 'Out for themselves']];

const ROLES = ROLE_DEFINITIONS.map(def => {
  const id = def.name.toLowerCase().replace(/ /g, '_');
  return { ...def, id, tone: roleLook('classic_mafia', id).tone };
});

/** Every role in Classic Mafia, by whose side it is on. */
export default function CheatSheet() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <HeaderButton icon={BookOpen} label="Role guide" text="Roles" onClick={() => setIsOpen(true)} />
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Who could be who" className="max-w-5xl">
        <div className="space-y-8 p-5 pt-1">
          {SIDES.map(([tone, title]) => (
            <section key={tone}>
              <h3 className="mb-4 text-xl font-extrabold text-ink">{title}</h3>
              <ul className="grid gap-4 md:grid-cols-2">
                {ROLES.filter(r => r.tone === tone).map(role => (
                  <li key={role.id} className="flex gap-4 rounded-3xl bg-paper p-3 pr-5 text-print solid-shadow-sm">
                    <RoleChip role={role.id} className="h-24 w-24 rounded-2xl" />
                    <div className="min-w-0 py-1">
                      <h4 className={clsx('font-display text-lg leading-tight', TONE_INK[tone])}>{role.name}</h4>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-snug text-print/85 marker:text-print/40">
                        {role.details.map(d => <li key={d}>{d}</li>)}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Modal>
    </>
  );
}
