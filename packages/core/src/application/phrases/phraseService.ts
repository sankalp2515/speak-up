import { SpeakUpError } from '../../domain/errors.js';
import type { Phrase, StyleProfile } from '../../domain/types.js';
import { LIMITS, assertValid, validatePhraseText } from '../../domain/validation.js';
import type { IdGenerator, PhraseRepository } from '../../ports/index.js';
import type { HybridInferenceOrchestrator } from '../inference/orchestrator.js';
import { suggestionsSchema } from '../inference/outputParser.js';
import { getPrompts } from '../prompts/promptLibrary.js';

/** Quick-phrase management + topic packs ("prepare online, use offline"). */
export class PhraseService {
  constructor(
    private readonly repo: PhraseRepository,
    private readonly ids: IdGenerator,
    private readonly orchestrator: HybridInferenceOrchestrator,
    private readonly promptVersion: () => string,
  ) {}

  async add(speakerUid: string, text: string, category = '', pinned = false): Promise<Phrase> {
    const existing = await this.repo.list(speakerUid);
    if (existing.length >= LIMITS.maxPhrases) throw new SpeakUpError('VALIDATION_FAILED', `Phrase limit (${LIMITS.maxPhrases}) reached`);
    const phrase: Phrase = {
      id: this.ids.id(), // client-generated → retry-safe (idempotent upsert)
      text: assertValid(validatePhraseText(text)),
      category: category.trim().slice(0, LIMITS.phraseCategory),
      pinned,
      source: 'manual',
    };
    await this.repo.upsert(speakerUid, phrase);
    return phrase;
  }

  async update(speakerUid: string, phrase: Phrase): Promise<void> {
    await this.repo.upsert(speakerUid, { ...phrase, text: assertValid(validatePhraseText(phrase.text)) });
  }

  remove(speakerUid: string, id: string): Promise<void> {
    return this.repo.remove(speakerUid, id);
  }

  subscribe(speakerUid: string, cb: (p: Phrase[]) => void): () => void {
    return this.repo.subscribe(speakerUid, cb);
  }

  /** P1: caregiver prepares phrases for an upcoming situation; saved as pack + phrases (offline-ready). */
  async buildTopicPack(speakerUid: string, title: string, context: string, profile: StyleProfile, actorUid: string, count = 12): Promise<string[]> {
    const { t } = getPrompts(this.promptVersion());
    const raw = await this.orchestrator.runCloudTask<unknown>({
      task: 'buildTopicPack',
      prompt: t.topicPack(context, profile, count),
      schema: suggestionsSchema(count),
    });
    const list = (Array.isArray(raw) ? raw : []).filter((x): x is string => typeof x === 'string')
      .map((s) => s.trim()).filter((s) => s && s.length <= LIMITS.phraseText).slice(0, LIMITS.topicPackPhrases);
    if (!list.length) throw new SpeakUpError('INVALID_OUTPUT', 'No phrases generated', { retryable: true });
    await this.repo.addTopicPack(speakerUid, { title: title.trim().slice(0, LIMITS.topicPackTitle), context: context.slice(0, LIMITS.topicPackContext), phrases: list }, actorUid);
    await Promise.all(list.map((text) => this.repo.upsert(speakerUid, { id: this.ids.id(), text, category: title.slice(0, LIMITS.phraseCategory), pinned: false, source: 'topicPack' })));
    return list;
  }
}
