// Kestrel Belt — the discovery log.
// One job: remember what the pilot found, in order, for the HUD panel.

export const LOG_CAPACITY = 30;

export function createLog() {
  return { entries: [], toasts: [] };
}

/** Add a line to the log and flash it as a toast. `kind`: 'find' | 'info' | 'warn' | 'good'. */
export function logAdd(log, text, kind = 'info') {
  const entry = { text, kind, at: performance.now() };
  log.entries.push(entry);
  if (log.entries.length > LOG_CAPACITY) log.entries.shift();
  log.toasts.push({ text, kind, until: performance.now() + 4200 });
  return entry;
}

/** Drop toasts whose time has passed. */
export function logTick(log, now) {
  log.toasts = log.toasts.filter((t) => t.until > now);
}

/** The most recent entries, newest last, up to `count`. */
export function logRecent(log, count) {
  return log.entries.slice(-count);
}
