/** How long a failed or empty lookup is remembered, so a dead symbol is not refetched on every request. */
const MISS_TTL_MS = 30_000;

/**
 * Stale-while-revalidate cache with in-flight de-duplication.
 * - fresh (age < ttlMs): served from memory.
 * - stale (age < ttlMs + staleMs): served from memory while one background refresh runs.
 * - otherwise: callers wait for the (shared) load.
 * Loaders return `null` for "no value". A failed refresh keeps the previous value until it is too stale.
 */
export class SwrCache {
  #entries = new Map(); // key -> { value, expiresAt, staleUntil }
  #inflight = new Map(); // key -> Promise

  /** `missStaleMs`: like staleMs, but for "no value" results. Leave at 0 when callers should wait for a retry. */
  constructor({ ttlMs, staleMs = 0, missStaleMs = 0 }) {
    this.ttlMs = ttlMs;
    this.staleMs = staleMs;
    this.missStaleMs = missStaleMs;
  }

  async getOrLoad(key, load) {
    const now = Date.now();
    const hit = this.#entries.get(key);
    if (hit && now < hit.expiresAt) return hit.value;
    const pending = this.#load(key, load);
    return hit && now < hit.staleUntil ? hit.value : pending;
  }

  #load(key, load) {
    const running = this.#inflight.get(key);
    if (running) return running;
    const promise = (async () => {
      let value = null;
      try {
        value = await load();
      } catch {
        // Treated as a miss below.
      }
      const now = Date.now();
      let entry;
      if (value != null) {
        const expiresAt = now + this.ttlMs;
        entry = { value, expiresAt, staleUntil: expiresAt + this.staleMs };
      } else {
        const old = this.#entries.get(key);
        const retryAt = now + MISS_TTL_MS;
        entry = old?.value != null && now < old.staleUntil
          // Never outlive staleUntil, or a dead provider's last price would look fresh.
          ? { ...old, expiresAt: Math.min(retryAt, old.staleUntil) }
          : { value: null, expiresAt: retryAt, staleUntil: retryAt + this.missStaleMs };
      }
      this.#entries.set(key, entry);
      this.#inflight.delete(key);
      return entry.value;
    })();
    this.#inflight.set(key, promise);
    return promise;
  }

  /** Current values, for diagnostics only (/api/dev/status). */
  dump() {
    const now = Date.now();
    return [...this.#entries]
      .filter(([, entry]) => entry.value != null)
      .map(([key, { value, expiresAt }]) => ({
        key,
        value,
        expiresAt,
        ttlRemainingMs: Math.max(0, expiresAt - now),
      }));
  }
}
