export function getWemapToken() {
  if (process.env.WEMAP_MODE === "mock") return null;
  return process.env.WEMAP_WEB_TOKEN?.trim() || null;
}

export type AiReasoningEffort = "minimal" | "low" | "medium" | "high" | "xhigh";
export type AiVerbosity = "low" | "medium" | "high";

export type AiServerConfig = {
  provider: "codex-local" | "disabled";
  model?: string;
  reasoningEffort: AiReasoningEffort;
  verbosity: AiVerbosity;
  timeoutMs: number;
};

export function getAiServerConfig(): AiServerConfig {
  const rawProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
  const isDev = process.env.NODE_ENV === "development";
  const allowLocalCodex = isDev || process.env.AI_ALLOW_LOCAL_CODEX === "true";

  let provider: AiServerConfig["provider"] = "disabled";
  if (rawProvider === "disabled" || rawProvider === "none") {
    provider = "disabled";
  } else if (rawProvider === "codex-local" || (!rawProvider && allowLocalCodex)) {
    provider = allowLocalCodex ? "codex-local" : "disabled";
  }

  const rawEffort = process.env.AI_REASONING_EFFORT?.trim().toLowerCase();
  const reasoningEffort: AiReasoningEffort =
    rawEffort === "minimal" ||
    rawEffort === "low" ||
    rawEffort === "medium" ||
    rawEffort === "high" ||
    rawEffort === "xhigh"
      ? rawEffort
      : "high";

  const rawVerbosity = process.env.AI_VERBOSITY?.trim().toLowerCase();
  const verbosity: AiVerbosity =
    rawVerbosity === "low" || rawVerbosity === "medium" || rawVerbosity === "high"
      ? rawVerbosity
      : "high";

  const parsedTimeout = Number(process.env.AI_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(parsedTimeout)
    ? Math.min(180_000, Math.max(15_000, Math.round(parsedTimeout)))
    : 120_000;

  return {
    provider,
    model: process.env.AI_MODEL?.trim() || undefined,
    reasoningEffort,
    verbosity,
    timeoutMs,
  };
}
