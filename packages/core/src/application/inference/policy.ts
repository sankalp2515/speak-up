import type { Route, RuntimeConfig, Settings, Task } from '../../domain/types.js';

/**
 * Policy engine: decides the ordered route ladder for a task given user settings and runtime config.
 * This is where the product's privacy promise is enforced in code (strict-local → no cloud route).
 */
export function routeLadder(task: Task, settings: Settings, config: RuntimeConfig): Route[] {
  switch (task) {
    case 'suggestReplies':
    case 'expandInitials': {
      const ladder: Route[] = [];
      if (settings.suggestionsEnabled && config.suggestionsEnabled) {
        ladder.push('device');
        if (!settings.strictLocal && settings.allowCloud && config.cloudFallbackEnabled) ladder.push('cloud');
      }
      ladder.push('phrasebank'); // deterministic last resort: never empty
      return ladder;
    }
    case 'buildProfile':
    case 'buildTopicPack':
      // Caregiver-initiated, consented, long-context tasks: cloud only (quality > latency).
      return ['cloud'];
  }
}

/** Human-readable explanation used by the UI's "why this source?" tooltip and the README table. */
export const ROUTE_RATIONALE: Record<Task, string> = {
  suggestReplies: 'High-frequency and intimate: on-device first (private, free, offline); cloud only if the speaker allows it.',
  expandInitials: 'Same as replies: runs per keystroke burst, so it must be local and free.',
  buildProfile: 'Rare, long intake, quality matters: cloud model, prepared online and used offline.',
  buildTopicPack: 'Rare, prepared before an appointment: cloud, then cached for offline use.',
};
