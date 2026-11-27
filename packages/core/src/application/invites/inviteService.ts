import { SpeakUpError } from '../../domain/errors.js';
import type { Invite, Role } from '../../domain/types.js';
import { INVITE_ALPHABET, INVITE_CODE_LENGTH, isValidInviteCode, normalizeInviteCode } from '../../domain/validation.js';
import type { Clock, IdGenerator, MembershipRepository } from '../../ports/index.js';

export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Caregiver linking without a server: a single-use, 24 h code (~50 bits of entropy).
 * Redemption is one atomic Firestore batch validated by security rules (ARCHITECTURE.md §5.2).
 */
export class InviteService {
  constructor(private readonly repo: MembershipRepository, private readonly ids: IdGenerator, private readonly clock: Clock) {}

  async create(speakerUid: string, speakerDisplayName: string, role: Role = 'caregiver'): Promise<Invite> {
    const invite: Invite = {
      code: this.ids.random(INVITE_CODE_LENGTH, INVITE_ALPHABET),
      speakerUid,
      speakerDisplayName: speakerDisplayName.slice(0, 60),
      role,
      // A minute of slack under the rules' 24 h cap absorbs client/server clock skew.
      expiresAt: new Date(this.clock.now() + INVITE_TTL_MS - 60_000),
    };
    await this.repo.createInvite(invite);
    return invite;
  }

  async redeem(rawCode: string, memberUid: string, memberDisplayName: string): Promise<Invite> {
    const code = normalizeInviteCode(rawCode);
    if (!isValidInviteCode(code)) throw new SpeakUpError('INVITE_INVALID', 'That code is not valid');
    const invite = await this.repo.getInvite(code);
    if (!invite) throw new SpeakUpError('INVITE_INVALID', 'That code is not valid or was already used');
    if (invite.expiresAt.getTime() <= this.clock.now()) throw new SpeakUpError('INVITE_EXPIRED', 'That code has expired; ask for a new one');
    if (invite.speakerUid === memberUid) throw new SpeakUpError('INVITE_INVALID', 'You cannot redeem your own invite');
    await this.repo.redeemInvite(invite, memberUid, memberDisplayName.slice(0, 60));
    return invite;
  }

  cancel(code: string): Promise<void> {
    return this.repo.cancelInvite(code);
  }

  /** Display helper: "ABCDE-FGHJK" is easier to read aloud. */
  static format(code: string): string {
    return code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
  }
}
