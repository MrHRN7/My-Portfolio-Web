import { GoogleGenAI } from '@google/genai';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  buildSystemPrompt,
  detectLanguage,
  extractJumpTargets,
} from '../src/lib/chatPrompt.ts';
import {
  parseOpenAiSseData,
  resolveChatProvider,
  type ProviderConfig,
} from '../src/lib/openaiStream.ts';
import type { ChatStreamEvent, PageContextSnapshot } from '../src/types/chat.ts';
import { getPortfolioData } from './localStore.ts';

function getGeminiClient(apiKey: string): GoogleGenAI | null {
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const projectSummarySchema = z.object({
  slug: z.string().max(80),
  title: z.string().max(120),
  category: z.string().max(60),
  year: z.string().max(24),
  summary: z.string().max(300),
  techStack: z.array(z.string().max(50)).max(12),
});

const pageContextSchema = z.object({
  activePage: z.enum([
    'home',
    'about',
    'projects',
    'skills',
    'experience',
    'contact',
    'stats',
    'admin',
  ]),
  routePath: z.string().max(120),
  pageTitle: z.string().max(160),
  metaDescription: z.string().max(300),
  visibleHeadings: z.array(z.string().max(120)).max(12),
  activeProject: projectSummarySchema.nullable(),
  sectionSummary: z.string().max(400),
  portfolioOverview: z.object({
    displayName: z.string().max(120),
    handle: z.string().max(60),
    role: z.string().max(120),
    location: z.string().max(80),
    projectsCount: z.number().min(0).max(200),
    projectSummaries: z.array(projectSummarySchema).max(16),
    skillsCount: z.number().min(0).max(200),
    topSkills: z.array(z.string().max(60)).max(24),
    experiencesCount: z.number().min(0).max(100),
    latestRole: z.string().max(160),
  }),
});

const MAX_MESSAGE_CHARS = 2000;
const MAX_TOTAL_HISTORY_CHARS = 12000;

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z
          .string()
          .trim()
          .min(1, 'متن پیام نمی‌تواند خالی باشد.')
          .max(
            MAX_MESSAGE_CHARS,
            `طول هر پیام نباید بیشتر از ${MAX_MESSAGE_CHARS} کاراکتر باشد.`
          ),
      })
    )
    .min(1, 'پیام کاربر خالی است.')
    .max(20, 'تعداد پیام‌های ارسالی بیش از حد مجاز است.')
    .refine(
      (msgs) => msgs.reduce((sum, m) => sum + m.content.length, 0) <= MAX_TOTAL_HISTORY_CHARS,
      'حجم کل تاریخچه گفتگو بیش از حد مجاز است. لطفاً گفتگوی جدیدی شروع کنید.'
    ),
  pageContext: pageContextSchema.optional(),
  preferredLanguage: z.enum(['fa', 'en']).optional(),
});

function writeSseEvent(res: Response, payload: ChatStreamEvent): void {
  if (res.writableEnded) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function classifyProviderError(err: unknown, lang: 'fa' | 'en'): {
  status: number;
  code: string;
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const statusHint =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status)
      : 0;

  if (
    statusHint === 401 ||
    statusHint === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|invalid api key|unauthorized/i.test(rawMessage)
  ) {
    return {
      status: 503,
      code: 'API_KEY_INVALID',
      message:
        lang === 'en'
          ? 'The AI API key on the server is missing or invalid. Please check your provider API key in the server environment.'
          : 'کلید سرویس هوش مصنوعی روی سرور معتبر نیست یا تنظیم نشده است. لطفاً متغیر محیطی کلید API را در تنظیمات سرور بررسی کنید.',
    };
  }

  if (statusHint === 429 || /RESOURCE_EXHAUSTED|quota|rate limit|insufficient_balance/i.test(rawMessage)) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        lang === 'en'
          ? 'AI request quota is temporarily exhausted. Please try again shortly or submit a project brief directly.'
          : 'سقف یا اعتبار درخواست‌های هوش مصنوعی پر شده است. لطفاً کمی بعد دوباره تلاش کنید یا فرم بریف پروژه را ارسال کنید.',
    };
  }

  if (statusHint === 404 || /NOT_FOUND|model.*not found/i.test(rawMessage)) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message:
        lang === 'en'
          ? 'Configured AI model was not found on the upstream API. Check AI_MODEL / GEMINI_MODEL on the server.'
          : 'مدل هوش مصنوعی تنظیم‌شده روی سرور در دسترس نیست. لطفاً متغیر AI_MODEL یا GEMINI_MODEL را بررسی کنید.',
    };
  }

  if (/timeout|abort|ETIMEDOUT/i.test(rawMessage)) {
    return {
      status: 504,
      code: 'UPSTREAM_TIMEOUT',
      message:
        lang === 'en'
          ? 'The AI response timed out. Please try again with a shorter question.'
          : 'پاسخ‌دهی هوش مصنوعی بیش از حد طول کشید. لطفاً دوباره امتحان کنید.',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message:
      lang === 'en'
        ? 'Could not reach the AI service right now. You can retry or send your project brief directly below.'
        : 'اتصال به سرویس هوش مصنوعی در حال حاضر برقرار نشد. می‌توانید دوباره تلاش کنید یا مستقیم بریف پروژه را ارسال کنید.',
  };
}

async function streamOpenAiCompatible(
  provider: ProviderConfig,
  systemInstruction: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  onDelta: (text: string) => void,
  signal: AbortSignal
): Promise<string> {
  const endpoint = `${provider.baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${provider.apiKey}`,
  };
  if (provider.providerLabel === 'openrouter') {
    headers['HTTP-Referer'] = 'https://nr-projects.ir';
    headers['X-Title'] = 'nr-projects.ir Portfolio Assistant';
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: provider.model,
      stream: true,
      max_tokens: 1000,
      messages: [{ role: 'system', content: systemInstruction }, ...history],
    }),
    signal,
  });

  if (!upstream.ok) {
    const err = new Error(`Upstream HTTP ${upstream.status}`) as Error & { status?: number };
    err.status = upstream.status;
    throw err;
  }

  const reader = upstream.body?.getReader();
  if (!reader) {
    throw new Error('Upstream stream body unavailable');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const chunk = parseOpenAiSseData(line.slice(5));
      if (chunk.error) {
        throw new Error(chunk.error);
      }
      if (chunk.text) {
        fullText += chunk.text;
        onDelta(chunk.text);
      }
      if (chunk.done) {
        return fullText;
      }
    }
  }

  return fullText;
}

export function handleChatStatus(_req: Request, res: Response): void {
  res.setHeader('Cache-Control', 'no-store');
  const provider = resolveChatProvider(process.env);
  const configured =
    provider.kind === 'gemini'
      ? Boolean(provider.apiKey)
      : Boolean(provider.apiKey && provider.baseUrl);
  res.json({
    ok: true,
    configured,
    provider: provider.providerLabel,
    model: provider.model,
  });
}

export async function handleChatStream(req: Request, res: Response): Promise<void> {
  res.setHeader('Cache-Control', 'no-cache, no-transform');

  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_REQUEST',
      error: parsed.error.issues[0]?.message || 'اطلاعات درخواست چت نامعتبر است.',
    });
    return;
  }

  const lastUserMsg = [...parsed.data.messages].reverse().find((m) => m.role === 'user');
  const detectedLang = lastUserMsg
    ? detectLanguage(lastUserMsg.content, parsed.data.preferredLanguage || 'fa')
    : parsed.data.preferredLanguage || 'fa';

  const provider = resolveChatProvider(process.env);
  const isConfigured =
    provider.kind === 'gemini'
      ? Boolean(provider.apiKey)
      : Boolean(provider.apiKey && provider.baseUrl);

  if (!isConfigured) {
    res.status(503).json({
      ok: false,
      code: 'API_KEY_MISSING',
      error:
        detectedLang === 'en'
          ? 'No AI provider API key is configured on the server yet. Set DEEPSEEK_API_KEY, OPENROUTER_API_KEY, AI_BASE_URL + AI_API_KEY, or GEMINI_API_KEY in your server environment. In the meantime, you can use the Project Brief form right here.'
          : 'کلید هیچ سرویس هوش مصنوعی هنوز روی سرور تنظیم نشده است. می‌توانید یکی از متغیرهای DEEPSEEK_API_KEY، OPENROUTER_API_KEY، (AI_BASE_URL + AI_API_KEY) یا GEMINI_API_KEY را در تنظیمات سرور اضافه کنید. تا آن زمان فرم «ارسال بریف پروژه» فعال است.',
    });
    return;
  }

  const livePortfolio = getPortfolioData();
  const systemInstruction = buildSystemPrompt(
    parsed.data.pageContext as PageContextSnapshot | undefined,
    {
      profile: livePortfolio.profile,
      projects: livePortfolio.projects,
      skills: livePortfolio.skills,
      experiences: livePortfolio.experiences,
    }
  );

  const trimmedHistory = parsed.data.messages.slice(-16);

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const upstreamAbort = new AbortController();
  const timeoutId = setTimeout(() => upstreamAbort.abort(), 30_000);
  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      upstreamAbort.abort();
    }
  });

  writeSseEvent(res, { type: 'start', model: provider.model });

  let fullText = '';

  try {
    if (provider.kind === 'openai-compatible') {
      fullText = await streamOpenAiCompatible(
        provider,
        systemInstruction,
        trimmedHistory,
        (delta) => {
          if (!clientClosed) {
            writeSseEvent(res, { type: 'delta', text: delta });
          }
        },
        upstreamAbort.signal
      );
    } else {
      const ai = getGeminiClient(provider.apiKey);
      if (!ai) {
        throw new Error('API_KEY_INVALID');
      }
      const inputSteps = trimmedHistory.map((m) => ({
        type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
        content: [{ type: 'text' as const, text: m.content }],
      }));
      const stream = await ai.interactions.create({
        model: provider.model,
        input: inputSteps,
        system_instruction: systemInstruction,
        ...(provider.model === 'gemini-3.5-flash-lite' || provider.model === 'gemini-helium'
          ? { generation_config: { thinking_level: 'minimal' as const } }
          : {}),
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          fullText += event.delta.text;
          writeSseEvent(res, { type: 'delta', text: event.delta.text });
        }
      }
    }

    if (!clientClosed) {
      if (!fullText.trim()) {
        writeSseEvent(res, {
          type: 'error',
          code: 'EMPTY_RESPONSE',
          message:
            detectedLang === 'en'
              ? 'No response text was returned. Please rephrase your question and try again.'
              : 'پاسخ متنی دریافت نشد. لطفاً سوال خود را کوتاه‌تر یا شفاف‌تر دوباره بپرسید.',
        });
      } else {
        const jumps = extractJumpTargets(fullText, detectedLang);
        writeSseEvent(res, { type: 'done', jumps });
      }
    }
  } catch (err) {
    if (!clientClosed) {
      const classified = classifyProviderError(err, detectedLang);
      writeSseEvent(res, {
        type: 'error',
        code: classified.code,
        message: classified.message,
      });
    }
  } finally {
    clearTimeout(timeoutId);
    if (!res.writableEnded) {
      res.end();
    }
  }
}
