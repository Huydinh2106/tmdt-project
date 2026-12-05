import { getAiServerConfig } from "@/lib/env/server";
import type { AiChatRequestPayload, AiStreamEvent } from "../types";
import { createCodexLocalProvider } from "./codex-provider";

export type AiProviderRunInput = {
  payload: AiChatRequestPayload;
  userJwt: string;
  userId: string;
};

export interface AiAssistantProvider {
  readonly id: string;
  streamReply(
    input: AiProviderRunInput,
    emit: (event: AiStreamEvent) => void,
    signal: AbortSignal,
  ): Promise<void>;
}

export function resolveAiProvider(): AiAssistantProvider | null {
  const config = getAiServerConfig();
  if (config.provider === "codex-local") {
    return createCodexLocalProvider(config);
  }
  return null;
}
