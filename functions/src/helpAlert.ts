/**
 * Help-alert fan-out logic, free of Firebase imports so it is unit-tested directly (functions/test).
 *
 * Content-free by construction: the push says who asked for help and when. The alert document itself only has
 * {kind, at} (enforced by firestore.rules), so there is nothing else to leak.
 */
export interface DeviceToken { cgUid: string; tokenId: string; token: string }

export interface HelpPush {
  tokens: string[];
  data: Record<string, string>;
}

/** A burst of presses within this window sends one push (tremor, repeated presses). */
export const PUSH_COOLDOWN_MS = 30_000;

export function shouldPush(alertAtMs: number, previousAlertAtMs: number | null): boolean {
  return previousAlertAtMs === null || alertAtMs - previousAlertAtMs >= PUSH_COOLDOWN_MS;
}

export function buildHelpPush(speakerUid: string, speakerName: string, atMs: number, devices: DeviceToken[]): HelpPush | null {
  const tokens = [...new Set(devices.map((d) => d.token).filter((t) => typeof t === 'string' && t.length > 20 && t.length < 4096))];
  if (!tokens.length) return null;
  const name = (speakerName || 'Your speaker').slice(0, 60);
  return {
    tokens: tokens.slice(0, 500), // FCM multicast limit
    data: {
      kind: 'help',
      speakerUid,
      title: `${name} asked for help`,
      body: 'Help was pressed just now. Go to them, or call if you are away.',
      at: String(atMs),
      url: '/app/#/caregiver',
    },
  };
}

/** FCM error codes meaning the token will never work again: delete it. */
export function isDeadToken(code: string | undefined): boolean {
  return code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument';
}
