export type ResolvedProviderKind = 'gemini' | 'openai-compatible';

export interface ProviderConfig {
  kind: ResolvedProviderKind;
  providerLabel: string;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    // Keep path without trailing /chat/completions so callers append consistently.
    const cleanPath = parsed.pathname.replace(/\/chat\/completions\/?$/i, '').replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return '';
  }
}

export function resolveChatProvider(env: Record<string, string | undefined>): ProviderConfig {
  const explicit = (env.AI_PROVIDER || 'auto').trim().toLowerCase();
  const customBaseUrl = normalizeBaseUrl(env.AI_BASE_URL || '');
  const customKey = (env.AI_API_KEY || '').trim();
  const customModel = (env.AI_MODEL || '').trim();

  const deepseekKey = (env.DEEPSEEK_API_KEY || '').trim();
  const deepseekBase = normalizeBaseUrl(env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com');
  const deepseekModel = (env.DEEPSEEK_MODEL || 'deepseek-chat').trim();

  const openrouterKey = (env.OPENROUTER_API_KEY || '').trim();
  const openrouterModel = (env.OPENROUTER_MODEL || 'deepseek/deepseek-chat-v3-0324:free').trim();

  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  const geminiModelRaw = (env.GEMINI_MODEL || '').trim();
  const geminiModel = /^[a-zA-Z0-9._-]{3,80}$/.test(geminiModelRaw)
    ? geminiModelRaw
    : 'gemini-3.5-flash-lite';

  if (explicit === 'gemini') {
    return {
      kind: 'gemini',
      providerLabel: 'gemini',
      model: geminiModel,
      apiKey: geminiKey,
    };
  }

  if (explicit === 'deepseek') {
    return {
      kind: 'openai-compatible',
      providerLabel: 'deepseek',
      model: customModel || deepseekModel,
      apiKey: customKey || deepseekKey,
      baseUrl: customBaseUrl || deepseekBase,
    };
  }

  if (explicit === 'openrouter') {
    return {
      kind: 'openai-compatible',
      providerLabel: 'openrouter',
      model: customModel || openrouterModel,
      apiKey: customKey || openrouterKey,
      baseUrl: customBaseUrl || 'https://openrouter.ai/api/v1',
    };
  }

  if (explicit === 'openai-compatible' || explicit === 'custom') {
    return {
      kind: 'openai-compatible',
      providerLabel: 'custom',
      model: customModel || deepseekModel,
      apiKey: customKey || deepseekKey || openrouterKey,
      baseUrl: customBaseUrl || deepseekBase,
    };
  }

  // auto mode: prefer explicit custom OpenAI-compatible gateway, then DeepSeek, then OpenRouter, then Gemini
  if (customBaseUrl && customKey) {
    return {
      kind: 'openai-compatible',
      providerLabel: 'custom',
      model: customModel || deepseekModel,
      apiKey: customKey,
      baseUrl: customBaseUrl,
    };
  }

  if (deepseekKey) {
    return {
      kind: 'openai-compatible',
      providerLabel: 'deepseek',
      model: customModel || deepseekModel,
      apiKey: deepseekKey,
      baseUrl: deepseekBase,
    };
  }

  if (openrouterKey) {
    return {
      kind: 'openai-compatible',
      providerLabel: 'openrouter',
      model: customModel || openrouterModel,
      apiKey: openrouterKey,
      baseUrl: 'https://openrouter.ai/api/v1',
    };
  }

  return {
    kind: 'gemini',
    providerLabel: 'gemini',
    model: geminiModel,
    apiKey: geminiKey,
  };
}

/**
 * Extract incremental text delta from a single OpenAI-compatible SSE `data:` JSON line.
 * Returns `{ done: true }` on `[DONE]`, `{ text }` on content delta, or `{}` otherwise.
 */
export function parseOpenAiSseData(rawData: string): { text?: string; done?: boolean; error?: string } {
  const trimmed = (rawData || '').trim();
  if (!trimmed) return {};
  if (trimmed === '[DONE]') return { done: true };
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { message?: string };
      choices?: Array<{
        delta?: { content?: string | null };
        message?: { content?: string | null };
      }>;
    };
    if (parsed.error?.message) {
      return { error: String(parsed.error.message).slice(0, 240) };
    }
    const content = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content;
    if (typeof content === 'string' && content.length > 0) {
      return { text: content };
    }
    return {};
  } catch {
    return {};
  }
}
