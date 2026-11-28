/** Services context: the composition root's result, plus hooks that bind React to core stores. */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { ConversationState } from '@speakup/core';
import type { AppServices } from './platform/createServices';

const Ctx = createContext<AppServices | null>(null);

export function ServicesProvider({ services, children }: { services: AppServices; children: ReactNode }) {
  return <Ctx.Provider value={services}>{children}</Ctx.Provider>;
}

export function useServices(): AppServices {
  const s = useContext(Ctx);
  if (!s) throw new Error('ServicesProvider missing');
  return s;
}

/** The whole conversation state (status, suggestions, draft, settings, profile, phrases…), live. */
export function useConversation(): ConversationState {
  const { conversation } = useServices();
  return useSyncExternalStore(conversation.store.subscribe, conversation.store.getSnapshot, conversation.store.getSnapshot);
}
