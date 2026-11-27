import { EMPTY_PROFILE } from '../../domain/defaults.js';
import { SpeakUpError } from '../../domain/errors.js';
import type { StyleProfile } from '../../domain/types.js';
import { assertValid, coerceProfile, validateIntake } from '../../domain/validation.js';
import type { ProfileRepository } from '../../ports/index.js';
import type { HybridInferenceOrchestrator } from '../inference/orchestrator.js';
import { PROFILE_SCHEMA } from '../inference/outputParser.js';
import { getPrompts } from '../prompts/promptLibrary.js';

/**
 * Caregiver/SLP use cases for the style profile.
 * Flow: intake (long, consented) → cloud distillation → caregiver review → versioned save → syncs to device.
 */
export class ProfileService {
  constructor(
    private readonly repo: ProfileRepository,
    private readonly orchestrator: HybridInferenceOrchestrator,
    private readonly promptVersion: () => string,
  ) {}

  /** Runs the cloud task and returns a validated *draft* (not saved: a human reviews first). */
  async buildDraft(speakerUid: string, intakeText: string, actorUid: string, signal?: AbortSignal): Promise<StyleProfile> {
    const intake = assertValid(validateIntake(intakeText));
    await this.repo.addIntake(speakerUid, intake, actorUid);
    const { t } = getPrompts(this.promptVersion());
    const raw = await this.orchestrator.runCloudTask({ task: 'buildProfile', prompt: t.profile(intake), schema: PROFILE_SCHEMA, signal });
    const draft = coerceProfile(raw, 0);
    if (!draft.summary) throw new SpeakUpError('INVALID_OUTPUT', 'The model returned an empty profile; try adding more detail', { retryable: true });
    return draft;
  }

  /** Saves with optimistic concurrency (version must equal current + 1). */
  async save(speakerUid: string, draft: Omit<StyleProfile, 'version'>, expectedVersion: number, actorUid: string): Promise<StyleProfile> {
    const clean = coerceProfile(draft, expectedVersion + 1);
    const { version: _v, ...body } = clean;
    return this.repo.save(speakerUid, body, expectedVersion, actorUid);
  }

  async current(speakerUid: string): Promise<StyleProfile> {
    return (await this.repo.get(speakerUid)) ?? { ...EMPTY_PROFILE };
  }

  subscribe(speakerUid: string, cb: (p: StyleProfile) => void): () => void {
    return this.repo.subscribe(speakerUid, (p) => cb(p ?? { ...EMPTY_PROFILE }));
  }
}
