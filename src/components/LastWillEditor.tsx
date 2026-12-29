import { useState } from 'react';
import { Check, ScrollText, X } from 'lucide-react';
import { networkManager } from '../lib/network';
import { Button } from './ui/Button';

/** A note that is read out if you die. */
export default function LastWillEditor() {
  const [content, setContent] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  return (
    <div>
      {!isOpen ? (
        <Button onClick={() => setIsOpen(true)} variant="paper">
          <ScrollText size={20} strokeWidth={2.5} /> Write your last will
        </Button>
      ) : (
        <div className="max-w-xl rounded-[28px] bg-paper p-5 text-print solid-shadow-lg animate-in slide-in-from-bottom-4 fade-in duration-200">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl">Last will</h3>
            <button onClick={() => setIsOpen(false)} aria-label="Close last will" className="-mr-1.5 grid h-11 w-11 place-items-center rounded-2xl hover:bg-print/10">
              <X size={20} strokeWidth={3} />
            </button>
          </div>
          <p className="mb-3 text-sm text-print/70">Everybody reads this if you die.</p>
          <textarea
            value={content}
            onChange={e => { setContent(e.target.value); setIsSaved(false); }}
            aria-label="Your last will"
            placeholder="It was the one with the moustache."
            className="h-36 w-full resize-none rounded-2xl bg-print/[0.07] p-4 text-lg leading-snug text-print placeholder:text-print/40"
          />
          <Button
            onClick={() => { networkManager.updateLastWill(content); setIsSaved(true); }}
            disabled={isSaved || !content.trim()}
            fullWidth
            className="mt-3"
          >
            {isSaved ? <><Check size={20} strokeWidth={3} /> Saved</> : 'Save it'}
          </Button>
        </div>
      )}
    </div>
  );
}
