/**
 * Demo-mode agent model (no Firebase project). Not a language model: a fixed plan that calls the same tools the
 * real Gemini agent uses and writes a templated answer from their results, so the tool loop, the privacy
 * boundary and the review step can be tried on one device. The UI labels it "Demo agent (no model)".
 */
import type { AgentCall, AgentMessage, AgentModelPort } from '@speakup/core';

const PREP_PACK = [
  'My breathing is worse lying down.', 'I am choking more on thin drinks.', 'I sleep about five hours.',
  'Can we talk about the feeding tube?', 'Please speak to me, not to Priya.', 'Give me time to answer.',
  'What are the next steps?', 'Can you write that down for us?',
];

export class DemoAgentModel implements AgentModelPort {
  async step(req: { messages: readonly AgentMessage[] }): Promise<{ text?: string; calls?: AgentCall[] }> {
    await new Promise((r) => setTimeout(r, 450));
    const ask = (req.messages[0] as { text: string }).text.toLowerCase();
    const results = req.messages.filter((m): m is Extract<AgentMessage, { role: 'tool' }> => m.role === 'tool').flatMap((m) => m.results);
    const weekly = /week|insight|usage|progress|trend/.test(ask);
    if (!results.length) {
      return weekly
        ? { calls: [{ name: 'getUsageSummary', args: { days: 7 } }] }
        : { calls: [{ name: 'getStyleProfile', args: {} }, { name: 'listPhrases', args: {} }] };
    }
    if (!weekly && !results.some((r) => r.name === 'proposePhrasePack')) {
      const title = /dentist/.test(ask) ? 'Dentist visit' : /family|party|dinner/.test(ask) ? 'Family dinner' : 'Clinic appointment';
      return { calls: [{ name: 'proposePhrasePack', args: { title, phrases: PREP_PACK } }] };
    }
    if (weekly) {
      const u = results.find((r) => r.name === 'getUsageSummary')?.response as Record<string, number | null> | undefined;
      return {
        text: `This week: ${u?.conversationTurns ?? 0} conversation turns on ${u?.daysWithUse ?? 0} days.\n` +
          `Replies taken as suggested: ${u?.acceptedAsSuggestedPct ?? '–'}%, edited ${u?.editedPct ?? '–'}%, typed ${u?.typedFromScratchPct ?? '–'}%.\n` +
          `Effort: ${u?.selectionsPerReply ?? '–'} selections per reply. On device or cached: ${u?.onDeviceOrCachedPct ?? '–'}%.\n` +
          'Tip: if typed-from-scratch is high, add the lines he types often as phrases.',
      };
    }
    return {
      text: 'I staged 8 phrases for the appointment (review them below before saving).\n' +
        'Questions worth asking:\n• What should we watch for with breathing at night?\n• Is it time to discuss a feeding tube?\n• Who do we call between visits?\n' +
        'Tip: bring the laptop charged and ask the clinician to face Sam and wait for his reply.',
    };
  }
}
