import { describe, expect, it } from 'vitest';
import { PUSH_COOLDOWN_MS, buildHelpPush, isDeadToken, shouldPush } from '../src/helpAlert';

const tok = (n: number) => `token-${'x'.repeat(30)}-${n}`;

describe('help alert push (Cloud Function logic)', () => {
  it('builds one content-free push for every distinct caregiver device', () => {
    const p = buildHelpPush('u1', 'Sam', 1000, [
      { cgUid: 'a', tokenId: '1', token: tok(1) }, { cgUid: 'b', tokenId: '2', token: tok(1) }, { cgUid: 'b', tokenId: '3', token: tok(2) },
      { cgUid: 'c', tokenId: '4', token: 'short' },
    ])!;
    expect(p.tokens).toEqual([tok(1), tok(2)]);
    expect(p.data).toMatchObject({ kind: 'help', speakerUid: 'u1', title: 'Sam asked for help', url: '/app/#/caregiver', at: '1000' });
    expect(Object.keys(p.data).sort()).toEqual(['at', 'body', 'kind', 'speakerUid', 'title', 'url']);
  });
  it('sends nothing without devices, and falls back to a neutral name', () => {
    expect(buildHelpPush('u1', 'Sam', 0, [])).toBeNull();
    expect(buildHelpPush('u1', '', 0, [{ cgUid: 'a', tokenId: '1', token: tok(1) }])!.data.title).toBe('Your speaker asked for help');
  });
  it('one push per burst of presses; dead tokens are recognised', () => {
    expect(shouldPush(1000, null)).toBe(true);
    expect(shouldPush(1000 + PUSH_COOLDOWN_MS - 1, 1000)).toBe(false);
    expect(shouldPush(1000 + PUSH_COOLDOWN_MS, 1000)).toBe(true);
    expect(isDeadToken('messaging/registration-token-not-registered')).toBe(true);
    expect(isDeadToken('messaging/internal-error')).toBe(false);
  });
});
