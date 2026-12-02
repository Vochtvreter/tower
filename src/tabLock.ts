/**
 * One tab plays at a time. Two tabs that both climbed would both save, and
 * the one that saved last would wipe out what the other had done. The tab
 * that holds a Web Lock plays; any other tab shows that the game is open
 * elsewhere and can take over, which asks the playing tab to save and step
 * back first. Browsers without Web Locks play in every tab, as before.
 */

const LOCK = 'tower-play';
const CHANNEL = 'tower-play';
/** How long a takeover waits for the playing tab to save and let go before it takes the lock anyway. */
const TAKE_WAIT_MS = 3000;

export type TabState = 'checking' | 'here' | 'elsewhere';

let channel: BroadcastChannel | null = null;
let release: (() => void) | null = null;

function locks(): LockManager | null {
  return typeof navigator !== 'undefined' && navigator.locks ? navigator.locks : null;
}

/**
 * Try to become the playing tab. `onState` hears 'here' or 'elsewhere' once
 * that is known. If another tab takes over later, `onLeave` runs while this
 * tab can still save (unless that tab had to force its way in), and then
 * `onState('elsewhere')`.
 */
export function claimTab(onState: (state: TabState) => void, onLeave: (canSave: boolean) => void) {
  const lm = locks();
  if (!lm) {
    onState('here');
    return;
  }
  try {
    channel = new BroadcastChannel(CHANNEL);
  } catch {
    channel = null;
  }
  let held = false;
  const leave = (canSave: boolean) => {
    if (!held) return;
    held = false;
    onLeave(canSave);
    onState('elsewhere');
    release?.();
    release = null;
  };
  if (channel) channel.onmessage = (e) => e.data === 'take' && leave(true);
  lm.request(LOCK, { ifAvailable: true }, (lock) => {
    if (!lock) {
      onState('elsewhere');
      return undefined;
    }
    held = true;
    onState('here');
    return new Promise<void>((done) => (release = done));
  }).catch(() => {
    // Another tab stole the lock: it has stopped waiting for this one, so this one must not save again.
    leave(false);
  });
}

/**
 * Play in this tab instead: ask the playing tab to save and let go, wait
 * for the lock (taking it if that tab does not answer), then reload so this
 * tab starts from what was saved last.
 */
export function takeTab() {
  const lm = locks();
  let done = false;
  const reload = () => {
    if (done) return new Promise<void>(() => {});
    done = true;
    location.reload();
    // Hold the lock until the page is gone; the reloaded page claims it afresh.
    return new Promise<void>(() => {});
  };
  if (!lm) {
    location.reload();
    return;
  }
  channel?.postMessage('take');
  lm.request(LOCK, reload).catch(() => {});
  setTimeout(() => {
    if (!done) lm.request(LOCK, { steal: true }, reload).catch(() => {});
  }, TAKE_WAIT_MS);
}
