/**
 * Allows up to `max` attempts per key in each window of time.
 * shortcut: the counts live in this process, move them to Postgres when Cloud Run runs more than one instance.
 */
export function createAttempts(max: number, windowMs: number) {
  const counts = new Map<string, number>();
  let endsAt = 0;
  return {
    /** Counts the attempt before it is tried, so that simultaneous ones cannot slip through. */
    allow(key: string, now = Date.now()): boolean {
      if (now >= endsAt) {
        counts.clear();
        endsAt = now + windowMs;
      }
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count <= max;
    },
    forget(key: string): void {
      counts.delete(key);
    },
  };
}
