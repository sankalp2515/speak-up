// @speakup/core — public API (domain + application). Zero runtime dependencies.
export * from './domain/types.js';
export * from './domain/errors.js';
export * from './domain/defaults.js';
export * from './domain/validation.js';
export * from './domain/text.js';
export * from './ports/index.js';

export { Store } from './application/store.js';
export { HybridInferenceOrchestrator, extractCompletedStrings, deterministicShorter } from './application/inference/orchestrator.js';
export type { SuggestRequest, RefineRequest, RefineResult, CloudTaskRequest, OrchestratorDeps, OrchestratorDiagnostics } from './application/inference/orchestrator.js';
export { retrieveOwnLines, isOwnWords, keepsVoice } from './application/memory/ownWords.js';
export { routeLadder, ROUTE_RATIONALE } from './application/inference/policy.js';
export { CircuitBreaker } from './application/inference/circuitBreaker.js';
export { CloudBudget } from './application/inference/cloudBudget.js';
export { LruTtlCache } from './application/inference/lruCache.js';
export { LatestWinsScheduler, withTimeout } from './application/inference/scheduler.js';
export { parseSuggestionList, parseSingleSentence, cleanSuggestion, suggestionsSchema, PROFILE_SCHEMA } from './application/inference/outputParser.js';
export { getPrompts, renderProfile, renderContext, isFormalPartner, PROMPT_VERSIONS } from './application/prompts/promptLibrary.js';
export { rankPhrases, reorderByInitials } from './application/phrases/phraseRanker.js';
export { PhraseService } from './application/phrases/phraseService.js';
export { deriveLearnedPhrases, DEFAULT_LEARN_OPTIONS } from './application/phrases/learnedPhrases.js';
export type { LearnOptions } from './application/phrases/learnedPhrases.js';
export { AccountService, LOCAL_STORES, ERASE_CONFIRMATION, EXPORT_SCHEMA } from './application/account/accountService.js';
export { ProfileService } from './application/profile/profileService.js';
export { InviteService, INVITE_TTL_MS } from './application/invites/inviteService.js';
export { UtteranceLog, MAX_UTTERANCES } from './application/log/utteranceLog.js';
export { MetricsAggregator } from './application/metrics/metricsAggregator.js';
export { PauseDetector } from './application/conversation/pauseDetector.js';
export { FatigueTracker, DEFAULT_FATIGUE } from './application/conversation/fatigue.js';
export { PrepController, feedbackFor } from './application/prep/prepController.js';
export type { PrepState, PrepDeps, AnswerFeedback, PracticeItem } from './application/prep/prepController.js';
export { StoryBank, cueFor, recalled, matchPrepared } from './application/prep/storyBank.js';

export type { FatigueOptions } from './application/conversation/fatigue.js';
export { ConversationController, HISTORY_IDLE_MS, STARTUP_PROBE_MS } from './application/conversation/conversationController.js';
export type { ConversationState, ConversationStatus, ConversationDeps } from './application/conversation/conversationController.js';
export { runCaregiverAgent, caregiverTools, summarizeUsage, AGENT_SYSTEM } from './application/agent/caregiverAgent.js';
export type {
  AgentCall, AgentMessage, AgentModelPort, AgentResult, AgentTool, AgentToolSpec, AgentTraceEntry, CaregiverAgentData,
} from './application/agent/caregiverAgent.js';
