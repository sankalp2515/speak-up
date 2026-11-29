import { SpeakUpError } from '../../domain/errors.js';
import type { AccountDataRepository, Clock, LocalStore } from '../../ports/index.js';
import type { UtteranceLog } from '../log/utteranceLog.js';

/** Local stores that hold on-device data (must match the platform's LocalStore schema). */
export const LOCAL_STORES = ['utterances', 'suggestionCache', 'metricsOutbox', 'kv'] as const;
export const ERASE_CONFIRMATION = 'DELETE';
export const EXPORT_SCHEMA = 'speakup-export/1';

/**
 * BE-22: export and erase everything, remote and local.
 * - Export is a single portable JSON document (right of access / portability).
 * - Erase is remote-first: if the network fails nothing local is lost, so the user can retry.
 *   Local data (authorship log, suggestion cache, metrics outbox) is cleared only after the server confirms.
 * Deleting the auth account itself is the platform's job (it needs a recent sign-in).
 */
export class AccountService {
  constructor(
    private readonly remote: AccountDataRepository,
    private readonly log: UtteranceLog,
    private readonly local: LocalStore,
    private readonly clock: Pick<Clock, 'now'>,
  ) {}

  async exportAll(speakerUid: string): Promise<string> {
    const [remote, utterances, storyBank] = await Promise.all([
      this.remote.exportAll(speakerUid), this.log.list(), this.local.get('kv', 'storyBank').catch(() => undefined),
    ]);
    return JSON.stringify({
      schema: EXPORT_SCHEMA,
      exportedAt: new Date(this.clock.now()).toISOString(),
      speakerUid,
      remote,
      local: { utterances, storyBank: storyBank ?? [] },
    }, null, 2);
  }

  /** Requires the user to type the confirmation word: erasure is irreversible. */
  async eraseEverything(speakerUid: string, confirmation: string): Promise<{ remoteDeleted: number }> {
    if (confirmation.trim().toUpperCase() !== ERASE_CONFIRMATION) {
      throw new SpeakUpError('VALIDATION_FAILED', `Type ${ERASE_CONFIRMATION} to confirm`);
    }
    const { deleted } = await this.remote.deleteAll(speakerUid);
    await this.log.clear();
    await Promise.all(LOCAL_STORES.map((s) => this.local.clear(s).catch(() => undefined)));
    return { remoteDeleted: deleted };
  }
}
