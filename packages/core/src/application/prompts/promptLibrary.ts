import { truncate } from '../../domain/text.js';
import type { ConversationTurn, Intent, Person, RefineMode, StyleProfile } from '../../domain/types.js';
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
  /** What the speaker means; every reply must carry it (agency: the speaker decides, the model finds words). */
  intent?: Intent | null;
  /** Who the speaker is talking with (register). */
  partner?: Person | null;
  /** Recent turns, oldest first. Held in memory only, never stored. */
  history?: readonly ConversationTurn[];
  /** Lines the speaker has said before (retrieved on device from the private log). */
  ownLines?: readonly string[];
  /** Fatigue-aware: keep replies very short. */
  brief?: boolean;
}

export interface RefineInput {
  text: string;
  mode: RefineMode;
  partnerTurn: string;
  profile: StyleProfile;
}

const INTENT_RULE: Record<Intent, string> = {
  yes: 'The speaker means YES: every reply must agree, each worded differently.',
  no: 'The speaker means NO: every reply must decline, each worded differently, kindly or bluntly as fits their voice.',
  later: 'The speaker means NOT NOW: every reply must defer to later, each worded differently.',
  askBack: 'Every reply must be a short question back to the partner.',
  joke: "Every reply must be light and funny, in the speaker's own humour.",
  feeling: 'Every reply must say how the speaker feels.',
};

const REFINE_RULE: Record<RefineMode, string> = {
  shorter: 'Make it shorter: at most 5 words, same meaning.',
  warmer: 'Make it warmer and more affectionate, same meaning, at most 10 words.',
  funnier: "Make it funnier in the speaker's own humour, same meaning, at most 10 words.",
  detail: 'Add one specific, plausible detail from the profile, at most 14 words.',
  // Prepare: improve the speaker's own prepared answer, never replace it.
  clearer: 'Make it clearer and better ordered. Reuse their own words and phrases; same meaning; no longer than the original.',
  example: 'Add one short concrete example only if it is implied by what they said. Never invent facts. Keep their words.',
  lead: 'Put the main point first; if it is a story, order it as situation, what they did, result. Keep their words; no longer than the original.',
};

/** Prepare rewrites keep long answers (interviews); Talk rewrites stay short. */
export const isPrepMode = (m: RefineMode): boolean => m === 'clearer' || m === 'example' || m === 'lead';

export interface FollowUpInput {
  who: string;
  context: string;
  question: string;
  answer: string;
}

const FORMAL = /doctor|nurse|therap|consultant|clinic|\bgp\b|carer|physio|specialist|\bdr\b/i;

/** Formal partners (clinicians) get clear, factual wording; family and friends get warmth and teasing. */
export const isFormalPartner = (p: Person): boolean => FORMAL.test(p.relation) || FORMAL.test(p.name);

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

/** Conversation context (≤ ~700 chars): who is here, what was just said, how the speaker really talks, what they mean. */
export function renderContext(i: Omit<SuggestInput, 'replyCount' | 'profile'>): string {
  const out: string[] = [];
  if (i.partner?.name) {
    out.push(
      `Talking with: ${i.partner.name}${i.partner.relation ? ` (${i.partner.relation})` : ''}. ` +
        (isFormalPartner(i.partner) ? 'Use clear, factual, polite wording.' : 'Warm and familiar; teasing is fine if it fits.'),
    );
  }
  const hist = (i.history ?? []).slice(-6);
  if (hist.length) out.push('Earlier in this conversation (context only; reply only to what the partner just said):\n' + hist.map((t) => `${t.who === 'me' ? 'Me' : 'Partner'}: ${truncate(t.text, 120)}`).join('\n'));
  const own = (i.ownLines ?? []).slice(0, 3);
  if (own.length) out.push('Things I have said before (match this voice; reuse one if it fits): ' + own.map((x) => `"${truncate(x, 90)}"`).join(' '));
  if (i.intent) out.push(INTENT_RULE[i.intent]);
  if (i.brief) out.push('Keep each reply under 5 words.');
  return out.join('\n');
}

const withContext = (i: SuggestInput): string => {
  const c = renderContext(i);
  return c ? c + '\n' : '';
};

type Template = {
  suggest(i: SuggestInput): BuiltPrompt;
  expand(i: SuggestInput & { initials: string[] }): BuiltPrompt;
  profile(intake: string): BuiltPrompt;
  topicPack(context: string, profile: StyleProfile, count: number): BuiltPrompt;
  refine(i: RefineInput): BuiltPrompt;
  followUp(i: FollowUpInput): BuiltPrompt;
};

const v1: Template = {
  suggest: (i) => ({
    system:
      `You draft short spoken replies for a person who cannot speak and uses a communication aid.\n` +
      `Speaker profile:\n${renderProfile(i.profile)}\n` +
      `Rules: write in first person as the speaker; each reply max ${i.brief ? 5 : 8} words; ` +
      (i.intent ? '' : `vary the replies (yes / no / feeling / question-back where sensible); `) +
      `keep their humour and slang, never sanitise; never invent medical facts; plain text.`,
    prompt:
      withContext(i) +
      `Partner said: "${truncate(i.partnerTurn, LIMITS.partnerTurn)}"\n` +
      `Return a JSON array of exactly ${i.replyCount} different replies.`,
  }),
  expand: (i) => ({
    system:
      `You expand word initials typed by a person who cannot speak into ONE natural sentence they would say.\n` +
      `Speaker profile:\n${renderProfile(i.profile)}\n` +
      `Rules: one word per initial, in order; first person; max 12 words.`,
    prompt:
      withContext({ ...i, intent: null, brief: false }) +
      (i.partnerTurn ? `Partner said: "${truncate(i.partnerTurn, LIMITS.partnerTurn)}"\n` : '') +
      `Initials: ${i.initials.join(' ')}\nReturn a JSON array of up to 3 alternative sentences.`,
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
  refine: ({ text, mode, partnerTurn, profile }) => ({
    system:
      `You rewrite one line a person who cannot speak is about to say, keeping it in their voice.\n` +
      `Speaker profile:\n${renderProfile(profile)}\n` +
      `${REFINE_RULE[mode]} First person; never change the meaning; plain text.`,
    prompt:
      (partnerTurn ? `Partner said: "${truncate(partnerTurn, LIMITS.partnerTurn)}"\n` : '') +
      `Line: "${truncate(text, isPrepMode(mode) ? 1200 : 200)}"\nReturn a JSON array of 2 alternatives.`,
  }),
  followUp: ({ who, context, question, answer }) => ({
    system:
      `You play ${truncate(who, 40)} in a practice conversation. Situation: ${truncate(context, 200)}\n` +
      `Ask ONE short, natural follow-up question (max 16 words) about what the person just said. ` +
      `Do not answer for them, do not give feedback, do not praise.`,
    prompt: `You asked: "${truncate(question, 200)}"\nThey answered: "${truncate(answer, 1200)}"\nReturn a JSON array with 1 question.`,
  }),
};

/** v2: terser system prompt (lower prefill cost) for A/B against v1 via Remote Config. */
const v2: Template = {
  ...v1,
  suggest: (i) => ({
    system: `Draft first-person spoken replies (max ${i.brief ? 5 : 8} words each) for this AAC user. Keep their humour.\n${renderProfile(i.profile)}`,
    prompt: withContext(i) + `Partner: "${truncate(i.partnerTurn, LIMITS.partnerTurn)}"\nJSON array of ${i.replyCount} ${i.intent ? '' : 'varied '}replies.`,
  }),
};

const LIBRARY: Record<string, Template> = { v1, v2 };

export const PROMPT_VERSIONS = Object.keys(LIBRARY);

export function getPrompts(version: string): { version: string; t: Template } {
  const t = LIBRARY[version];
  return t ? { version, t } : { version: 'v1', t: v1 };
}
