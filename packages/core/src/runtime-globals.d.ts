/**
 * The few runtime globals @speakup/core relies on. They exist in every target runtime
 * (browsers, Node ≥ 18, workers), so core stays free of the full DOM lib on purpose:
 * domain code cannot accidentally touch `document`, `window` or `navigator`.
 */
declare global {
  interface AbortSignal {
    readonly aborted: boolean;
    readonly reason: unknown;
    addEventListener(type: 'abort', listener: () => void, options?: { once?: boolean }): void;
    removeEventListener(type: 'abort', listener: () => void): void;
  }
  var AbortSignal: { prototype: AbortSignal };
  interface AbortController {
    readonly signal: AbortSignal;
    abort(reason?: unknown): void;
  }
  var AbortController: { prototype: AbortController; new (): AbortController };
  function setTimeout(handler: () => void, timeout?: number): unknown;
  function clearTimeout(handle: unknown): void;
}
export {};
