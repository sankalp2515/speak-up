import { truncate } from '../../domain/text.js';
import type { StyleProfile } from '../../domain/types.js';
import { LIMITS } from '../../domain/validation.js';

/**
 * Versioned prompt templates. Remote Config `prompt_version` selects a version at runtime,
 * enabling A/B tests and instant rollback without a deploy. Prompts are token-budgeted because
 * on-device latency is dominated by prefill + session setup (see hack/SPEED-TEST.md).
 */
export interface BuiltPrompt {
  system: string;
  prompt: string;
}

export interface SuggestInput {
  partnerTurn: string;
  profile: StyleProfile;
  replyCount: number;
  initials?: string[];
}

/** Compact profile rendering (≤ ~700 chars) shared by all conversation prompts. */
export function renderProfile(p: StyleProfile): string {
  const lines: string[] = [];
  if (p.summary) lines.push(truncate(p.summary, LIMITS.profileSummary));
  if (p.people.length) lines.push('People: ' + p.people.slice(0, 8).map((x) => `${x.name} (${x.relation})`).join(', '));
  if (p.interests.length) lines.push('Likes: ' + p.interests.slice(0, 8).join(', '));
  if (p.tone) lines.push('Tone: ' + p.tone);
  if (p.signaturePhrases.length) lines.push('Says things like: ' + p.signaturePhrases.slice(0, 4).map((s) => `"${s}"`).join(', '));
  return lines.join('\n') || 'No profile yet. Use a warm, natural, adult voice.';
}

type Template = {
  suggest(i: SuggestInput): BuiltPrompt;
  expand(i: SuggestInput & { initials: string[] }): BuiltPrompt;
  profile(intake: string): BuiltPrompt;
  topicPack(context: string, profile: StyleProfile, count: number): BuiltPrompt;
};

const v1: Template = {
  suggest: ({ partnerTurn, profile, replyCount }) => ({
    system:
      `You draft short spoken replies for a person who cannot speak and uses a communication aid.\n` +
      `Speaker profile:\n${renderProfile(profile)}\n` +
      `Rules: write in first person as the speaker; each reply max 8 words; vary the replies ` +
      `(yes / no / feeling / question-back where sensible); never invent medical facts; plain text.`,
    prompt:
      `Partner said: "${truncate(partnerTurn, LIMITS.partnerTurn)}"\n` +
      `Return a JSON array of exactly ${replyCount} different replies.`,
  }),
  expand: ({ partnerTurn, profile, initials }) => ({
    system:
      `You expand word initials typed by a person who cannot speak into ONE natural sentence they would say.\n` +
      `Speaker profile:\n${renderProfile(profile)}\n` +
      `Rules: one word per initial, in order; first person; max 12 words.`,
    prompt:
      (partnerTurn ? `Partner said: "${truncate(partnerTurn, LIMITS.partnerTurn)}"\n` : '') +
      `Initials: ${initials.join(' ')}\nReturn a JSON array of up to 3 alternative sentences.`,
  }),
  profile: (intake) => ({
    system:
      `You turn a caregiver's notes about a person with ALS into a compact profile used to draft replies in that person's voice.\n` +
      `Return JSON with: summary (max 500 characters, third person, who they are and how they talk), ` +
      `people [{name, relation}] (max 12), interests (max 12 short items), signaturePhrases (max 10 things they often say, ` +
      `in their words), tone (max 10 words). Use only facts present in the notes. Omit medical details unless relevant to communication.`,
    prompt: `Caregiver notes:\n"""\n${truncate(intake, LIMITS.intake)}\n"""`,
  }),
  topicPack: (context, profile, count) => ({
    system:
      `You prepare short phrases a person who cannot speak may need in an upcoming situation.\n` +
      `Speaker profile:\n${renderProfile(profile)}\n` +
      `Rules: first person; each phrase max 10 words; practical and specific to the situation.`,
    prompt: `Situation: ${truncate(context, LIMITS.topicPackContext)}\nReturn a JSON array of ${count} phrases.`,
  }),
};

/** v2: terser system prompt (lower prefill cost) for A/B against v1 via Remote Config. */
const v2: Template = {
  ...v1,
  suggest: ({ partnerTurn, profile, replyCount }) => ({
    system: `Draft first-person spoken replies (max 8 words each) for this AAC user.\n${renderProfile(profile)}`,
    prompt: `Partner: "${truncate(partnerTurn, LIMITS.partnerTurn)}"\nJSON array of ${replyCount} varied replies.`,
  }),
};

const LIBRARY: Record<string, Template> = { v1, v2 };

export const PROMPT_VERSIONS = Object.keys(LIBRARY);

export function getPrompts(version: string): { version: string; t: Template } {
  const t = LIBRARY[version];
  return t ? { version, t } : { version: 'v1', t: v1 };
}
