/**
 * Request scheduler for a contended resource (the on-device GPU model).
 *
 *  - latest-wins per channel: starting a new job aborts the previous in-flight job on that channel,
 *    because a stale partner turn is worthless once a new one arrives.
 *  - single-flight per key: identical concurrent requests share one promise (e.g. the speculative
 *    request and the final-transcript request for the same text).
 */
export class LatestWinsScheduler {
  private readonly current = new Map<string, { key: string; controller: AbortController; promise: Promise<unknown> }>();

  run<T>(channel: string, key: string, job: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const inFlight = this.current.get(channel);
    if (inFlight && inFlight.key === key && !inFlight.controller.signal.aborted) {
      return inFlight.promise as Promise<T>; // single-flight
    }
    inFlight?.controller.abort(new DOMExceptionLike('Superseded by a newer request', 'AbortError'));

    const controller = new AbortController();
    const promise = job(controller.signal).finally(() => {
      const cur = this.current.get(channel);
      if (cur && cur.controller === controller) this.current.delete(channel);
    });
    this.current.set(channel, { key, controller, promise });
    return promise;
  }

  cancel(channel: string): void {
    const cur = this.current.get(channel);
    if (cur) {
      cur.controller.abort(new DOMExceptionLike('Cancelled', 'AbortError'));
      this.current.delete(channel);
    }
  }

  isBusy(channel: string): boolean {
    return this.current.has(channel);
  }
}

/** DOMException is not guaranteed in every runtime (e.g. older Node); keep the AbortError shape. */
class DOMExceptionLike extends Error {
  constructor(message: string, override readonly name: string) {
    super(message);
  }
}

/** Races a promise against a timeout and an AbortSignal; aborts the child controller on timeout. */
export function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms: number,
  parent: AbortSignal,
  onTimeout: () => Error,
): Promise<T> {
  const child = new AbortController();
  const abortFromParent = () => child.abort(parent.reason);
  if (parent.aborted) child.abort(parent.reason);
  else parent.addEventListener('abort', abortFromParent, { once: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = onTimeout();
      child.abort(err);
      reject(err);
    }, ms);
  });
  const aborted = new Promise<never>((_, reject) => {
    const fail = () => reject(child.signal.reason instanceof Error ? child.signal.reason : new DOMExceptionLike('Aborted', 'AbortError'));
    if (child.signal.aborted) fail();
    else child.signal.addEventListener('abort', fail, { once: true });
  });
  return Promise.race([run(child.signal), timeout, aborted]).finally(() => {
    clearTimeout(timer);
    parent.removeEventListener('abort', abortFromParent);
  });
}
