/** A key on a keyboard, for saying which one to press. */
export function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-grid h-6 min-w-[1.5rem] place-items-center rounded-lg bg-paper px-1.5 font-sans text-xs font-extrabold leading-none text-print shadow-[0_2px_0_rgb(0_0_0/0.45)]">
      {children}
    </kbd>
  );
}
