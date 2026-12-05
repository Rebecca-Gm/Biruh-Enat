import { Injectable } from '@nestjs/common';

interface Rec {
  fails: number;
  lockedUntil: number;
  last: number;
}

/**
 * In-memory exponential back-off for tracking logins (NFR-SEC-05).
 * Keys are per network+reference and per network, so one attacker cannot lock a victim out.
 * Counts failures identically whether or not the reference exists.
 * Demo-grade: use Redis if you run more than one instance.
 */
@Injectable()
export class AttemptLimiter {
  private map = new Map<string, Rec>();
  private free = Number(process.env.TRACK_FREE_ATTEMPTS ?? 5);

  /** Seconds the caller must wait, or 0 if allowed. */
  check(keys: string[]): number {
    const now = Date.now();
    let wait = 0;
    for (const k of keys) {
      const r = this.map.get(k);
      if (r && r.lockedUntil > now) wait = Math.max(wait, Math.ceil((r.lockedUntil - now) / 1000));
    }
    return wait;
  }

  recordFailure(keys: string[]) {
    const now = Date.now();
    this.gc(now);
    for (const k of keys) {
      const r = this.map.get(k) ?? { fails: 0, lockedUntil: 0, last: now };
      r.fails += 1;
      r.last = now;
      if (r.fails > this.free) {
        const seconds = Math.min(900, 2 ** (r.fails - this.free));
        r.lockedUntil = now + seconds * 1000;
      }
      this.map.set(k, r);
    }
  }

  recordSuccess(keys: string[]) {
    for (const k of keys) this.map.delete(k);
  }

  private gc(now: number) {
    if (this.map.size < 10000) return;
    for (const [k, r] of this.map) if (now - r.last > 3600_000) this.map.delete(k);
  }
}
