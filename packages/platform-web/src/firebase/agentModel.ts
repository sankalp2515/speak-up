/**
 * AgentModelPort over Firebase AI Logic function calling (cloud Gemini on Vertex AI, App Check enforced).
 * The model only proposes tool calls; core/application/agent runs them on the client, so the model never gets
 * direct data access and never sees conversation content (none exists off-device).
 */
import { getGenerativeModel, InferenceMode, type AI, type Content, type ObjectSchemaRequest } from 'firebase/ai';
import { SpeakUpError, type AgentCall, type AgentMessage, type AgentModelPort, type AgentToolSpec } from '@speakup/core';

export class AiLogicAgentModel implements AgentModelPort {
  constructor(private readonly ai: AI, private readonly model: () => string) {}

  async step(req: { system: string; messages: readonly AgentMessage[]; tools: readonly AgentToolSpec[]; signal?: AbortSignal }) {
    const gm = getGenerativeModel(this.ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: this.model(),
        systemInstruction: req.system,
        generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
        tools: [{
          functionDeclarations: req.tools.map((t) => ({
            name: t.name,
            description: t.description,
            ...(t.parameters ? { parameters: t.parameters as unknown as ObjectSchemaRequest } : {}),
          })),
        }],
      },
    });
    const contents: Content[] = req.messages.map((m): Content => {
      if (m.role === 'user') return { role: 'user', parts: [{ type: 'text', text: m.text }] };
      // Replay the model's own turn verbatim when we have it: Gemini 3 requires its thought signatures back.
      if (m.role === 'model') {
        if (m.raw) return m.raw as Content;
        return {
          role: 'model',
          parts: [
            ...(m.text ? [{ type: 'text' as const, text: m.text }] : []),
            ...(m.calls ?? []).map((c) => ({ type: 'functionCall' as const, functionCall: { name: c.name, args: c.args } })),
          ],
        };
      }
      return { role: 'function', parts: m.results.map((r) => ({ type: 'functionResponse' as const, functionResponse: { name: r.name, response: r.response } })) };
    });
    try {
      const res = await gm.generateContent({ contents }, { signal: req.signal });
      const calls: AgentCall[] = (res.response.functionCalls() ?? []).map((c) => ({ name: c.name, args: (c.args ?? {}) as Record<string, unknown> }));
      let text = '';
      try { text = res.response.text(); } catch { /* function-call-only turn */ }
      const raw = res.response.candidates?.[0]?.content;
      return calls.length ? { text, calls, raw } : { text };
    } catch (e) {
      throw SpeakUpError.from(e, 'UNKNOWN', 'cloud');
    }
  }
}
