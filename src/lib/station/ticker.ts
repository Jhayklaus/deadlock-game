/**
 * A clock that keeps going when the tab is in the background.
 *
 * The host's tab runs the game for everybody, and browsers slow a hidden tab's
 * timers to once a second and then once a minute. That was survivable when the
 * station moved in steps; with people walking around, the host checking a
 * message would freeze the whole room. Timers inside a worker are not slowed.
 */
export function startTicker(everyMs: number, onTick: () => void): () => void {
  let worker: Worker | null = null;
  let url: string | null = null;
  let fallback: ReturnType<typeof setInterval> | null = null;

  const useInterval = () => {
    if (!fallback) fallback = setInterval(onTick, everyMs);
  };

  try {
    url = URL.createObjectURL(new Blob(
      [`setInterval(() => postMessage(0), ${Math.round(everyMs)});`],
      { type: 'text/javascript' }
    ));
    worker = new Worker(url);
    worker.onmessage = onTick;
    // Workers from a blob can be refused by policy; the game must still run.
    worker.onerror = () => { worker?.terminate(); worker = null; useInterval(); };
  } catch {
    useInterval();
  }

  return () => {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    if (fallback) clearInterval(fallback);
  };
}
