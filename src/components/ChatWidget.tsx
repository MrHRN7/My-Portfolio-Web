import {
  ArrowUp,
  ArrowUpLeft,
  ClipboardList,
  MessageSquare,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  detectLanguage,
  extractBriefDraftFromMessages,
  extractJumpTargets,
  PAGE_LABELS_FA,
} from '../lib/chatPrompt';
import { collectPageContext } from '../lib/pageContext';
import type {
  ChatLanguage,
  ChatMessage,
  ChatStatusResponse,
  ChatStreamEvent,
  JumpTarget,
} from '../types/chat';
import type {
  ExperienceItem,
  PageId,
  ProfileData,
  ProjectItem,
  SkillItem,
} from '../types/portfolio';
import { MarkdownMessage } from './MarkdownMessage';
import { ProjectBriefForm } from './ProjectBriefForm';

interface ChatWidgetProps {
  activePage: PageId;
  activeProjectSlug?: string | null;
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  onNavigate: (page: PageId, projectSlug?: string) => void;
  defaultOpen?: boolean;
}

const QUICK_PROMPTS: Array<{ label: string; text: string; lang: ChatLanguage }> = [
  {
    label: 'برآورد هزینه فروشگاه اینترنتی',
    text: 'برای ساخت یک فروشگاه اینترنتی اختصاصی با React و Node.js چه عواملی روی هزینه و زمان‌بندی اثر می‌گذارد؟',
    lang: 'fa',
  },
  {
    label: 'مناسب‌ترین نمونه‌کار برای من',
    text: 'کدام نمونه‌کارهای سایت nr-projects.ir بیشترین شباهت را به یک سامانه یا پنل مدیریت اختصاصی دارند؟',
    lang: 'fa',
  },
  {
    label: 'معماری پیشنهادی برای MVP',
    text: 'برای راه‌اندازی سریع یک MVP مقیاس‌پذیر چه استکی (فرانت‌اند، بک‌اند، دیتابیس و استقرار) پیشنهاد می‌دهی؟',
    lang: 'fa',
  },
  {
    label: 'Ask in English',
    text: 'Can you summarize the services and tech stack offered on nr-projects.ir?',
    lang: 'en',
  },
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    lang: 'fa',
    createdAt: new Date().toISOString(),
    content:
      'سلام! من مشاور هوشمند **nr-projects.ir** هستم.\n\nدرباره [پروژه‌ها](#jump:projects)، [مهارت‌ها](#jump:skills)، مدل‌های همکاری، انتخاب استک فنی، معماری یا برآورد پروژه بپرسید. اگر انگلیسی بنویسید، به انگلیسی پاسخ می‌دهم.',
    jumps: [
      { page: 'projects', label: 'مشاهده پروژه‌ها' },
      { page: 'contact', label: 'تماس با من' },
    ],
  };
}

function getClientErrorMessage(code: string, fallback: string, lang: ChatLanguage): string {
  if (fallback) return fallback;
  if (code === 'API_KEY_MISSING' || code === 'API_KEY_INVALID') {
    return lang === 'en'
      ? 'AI service key is not configured on the server. You can send a Project Brief directly below.'
      : 'کلید سرویس هوش مصنوعی روی سرور تنظیم نشده است. می‌توانید مستقیم فرم بریف پروژه را ارسال کنید.';
  }
  return lang === 'en'
    ? 'Connection error. Please try again.'
    : 'ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.';
}

export function ChatWidget({
  activePage,
  activeProjectSlug,
  profile,
  projects,
  skills,
  experiences,
  onNavigate,
  defaultOpen = false,
}: ChatWidgetProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [view, setView] = useState<'chat' | 'brief'>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [apiStatus, setApiStatus] = useState<ChatStatusResponse | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const activeProjectTitle = useMemo(() => {
    if (!activeProjectSlug) return null;
    return projects.find((p) => p.slug === activeProjectSlug)?.title || null;
  }, [activeProjectSlug, projects]);

  const activeLang: ChatLanguage = useMemo(() => {
    if (input.trim()) return detectLanguage(input, 'fa');
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    return lastUser ? lastUser.lang : 'fa';
  }, [input, messages]);

  const briefDraft = useMemo(() => extractBriefDraftFromMessages(messages), [messages]);

  // Fetch non-sensitive configuration status once when widget opens
  useEffect(() => {
    if (!open || apiStatus) return;
    let cancelled = false;
    fetch('/api/chat/status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: ChatStatusResponse) => {
        if (!cancelled && data && typeof data.configured === 'boolean') {
          setApiStatus(data);
        }
      })
      .catch(() => {
        // Ignore status probe errors; real errors surface on send.
      });
    return () => {
      cancelled = true;
    };
  }, [open, apiStatus]);

  // Focus input when opened & support Escape key to close
  useEffect(() => {
    if (!open) return;
    if (view === 'chat') {
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open, view]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!open || view !== 'chat') return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open, view, isStreaming]);

  const handleJump = useCallback(
    (page: PageId, slug?: string) => {
      onNavigate(page, slug);
      // On narrow mobile screens, minimize drawer after jumping so user sees destination content immediately.
      if (window.innerWidth < 640) {
        setOpen(false);
      }
    },
    [onNavigate]
  );

  const handleStopStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const handleReset = () => {
    handleStopStream();
    setMessages([createWelcomeMessage()]);
    setInput('');
    setLastFailedPrompt(null);
    setView('chat');
  };

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isStreaming) return;

      const userLang = detectLanguage(text, 'fa');
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        lang: userLang,
        createdAt: new Date().toISOString(),
      };
      const assistantId = `a-${Date.now() + 1}`;
      const placeholderMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        lang: userLang,
        createdAt: new Date().toISOString(),
        streaming: true,
      };

      const historyPayload = [...messages, userMsg]
        .filter((m) => m.id !== 'welcome' && !m.error && m.content.trim().length > 0)
        .slice(-14)
        .map((m) => ({ role: m.role, content: m.content }));

      setInput('');
      setLastFailedPrompt(null);
      setView('chat');
      setMessages((prev) => [...prev, userMsg, placeholderMsg]);
      setIsStreaming(true);

      const pageContext = collectPageContext({
        activePage,
        activeProjectSlug,
        profile,
        projects,
        skills,
        experiences,
      });

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const resp = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            pageContext,
            preferredLanguage: userLang,
          }),
          signal: controller.signal,
        });

        const contentType = resp.headers.get('content-type') || '';

        if (!resp.ok || !contentType.includes('text/event-stream')) {
          const json = (await resp.json().catch(() => ({}))) as {
            code?: string;
            error?: string;
          };
          const errCode = json.code || `HTTP_${resp.status}`;
          const errText = getClientErrorMessage(errCode, json.error || '', userLang);
          setLastFailedPrompt(text);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    streaming: false,
                    error: true,
                    errorCode: errCode,
                    content: errText,
                  }
                : m
            )
          );
          return;
        }

        const reader = resp.body?.getReader();
        if (!reader) {
          throw new Error('Streaming body unavailable');
        }

        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let finalJumps: JumpTarget[] | undefined;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const dataLine = rawEvent
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!dataLine) continue;

            let event: ChatStreamEvent;
            try {
              event = JSON.parse(dataLine.slice(6)) as ChatStreamEvent;
            } catch {
              continue;
            }

            if (event.type === 'delta') {
              accumulated += event.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: accumulated, streaming: true }
                    : m
                )
              );
            } else if (event.type === 'done') {
              finalJumps = event.jumps;
            } else if (event.type === 'error') {
              setLastFailedPrompt(text);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        streaming: false,
                        error: true,
                        errorCode: event.code,
                        content: event.message,
                      }
                    : m
                )
              );
              return;
            }
          }
        }

        const computedJumps =
          finalJumps && finalJumps.length > 0
            ? finalJumps
            : extractJumpTargets(accumulated, userLang);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: accumulated,
                  streaming: false,
                  jumps: computedJumps,
                }
              : m
          )
        );
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    streaming: false,
                    content:
                      m.content ||
                      (userLang === 'en' ? 'Response stopped.' : 'پاسخ‌دهی متوقف شد.'),
                  }
                : m
            )
          );
          return;
        }
        setLastFailedPrompt(text);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  streaming: false,
                  error: true,
                  errorCode: 'NETWORK_ERROR',
                  content:
                    userLang === 'en'
                      ? 'Network error while reaching /api/chat. Please retry or send a project brief directly.'
                      : 'خطای شبکه در ارتباط با سرور چت. می‌توانید دوباره تلاش کنید یا فرم بریف پروژه را ارسال کنید.',
                }
              : m
          )
        );
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [activePage, activeProjectSlug, experiences, isStreaming, messages, profile, projects, skills]
  );

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const contextLabel = activeProjectTitle
    ? `پروژه: ${activeProjectTitle}`
    : `بخش: ${PAGE_LABELS_FA[activePage] || activePage}`;

  return (
    <>
      {/* Floating launcher (bottom-right, clear of MusicPlayer on bottom-left) */}
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="باز کردن دستیار مشاور پروژه nr-projects"
          aria-expanded={open}
          data-testid="chat-launcher"
          className="fixed bottom-4 right-4 z-40 h-11 px-3.5 sm:px-4 rounded-xl inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white shadow-lg shadow-black/25 border border-violet-500/40 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold hidden sm:inline">مشاور پروژه</span>
        </button>
      )}

      {/* Chat & Brief Drawer */}
      {open && (
        <aside
          role="dialog"
          aria-modal="false"
          aria-label="دستیار هوشمند مشاوره و پورتفولیو nr-projects"
          data-testid="chat-drawer"
          dir="rtl"
          className="fixed z-50 inset-x-2 bottom-2 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[410px] h-[min(86vh,680px)] sm:h-[min(600px,calc(100vh-5rem))] flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/[0.98] dark:bg-[#111114]/[0.98] backdrop-blur-md text-zinc-900 dark:text-zinc-100 shadow-2xl shadow-black/40 overflow-hidden animate-page-in"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                  مشاور هوشمند nr-projects
                </h2>
              </div>
              <p className="text-[11px] text-zinc-500 truncate mt-0.5">{contextLabel}</p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setView((v) => (v === 'brief' ? 'chat' : 'brief'))}
                aria-label={view === 'brief' ? 'نمایش گفتگو' : 'ارسال بریف پروژه'}
                title={view === 'brief' ? 'بازگشت به گفتگو' : 'ثبت بریف پروژه'}
                className={`h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  view === 'brief'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                <span>بریف</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                aria-label="شروع گفتگوی جدید"
                title="ریست گفتگو"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  launcherRef.current?.focus();
                }}
                aria-label="بستن چت"
                title="بستن"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Unconfigured Server Notice (honest, non-blocking) */}
          {apiStatus && !apiStatus.configured && view === 'chat' && (
            <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-[11.5px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2 shrink-0">
              <span>پاسخ زنده هوش مصنوعی هنوز کلید سرور ندارد.</span>
              <button
                type="button"
                onClick={() => setView('brief')}
                className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                ارسال بریف
              </button>
            </div>
          )}

          {/* Body */}
          {view === 'brief' ? (
            <ProjectBriefForm
              initialDraft={briefDraft}
              lang={activeLang}
              onBack={() => setView('chat')}
              onSubmitted={(summaryText) => {
                setMessages((prev) => [
                  ...prev,
                  {
                    id: `sys-${Date.now()}`,
                    role: 'assistant',
                    content: summaryText,
                    lang: activeLang,
                    createdAt: new Date().toISOString(),
                    jumps: [{ page: 'projects', label: 'مرور پروژه‌ها' }],
                  },
                ]);
              }}
            />
          ) : (
            <>
              <div
                className="flex-1 overflow-y-auto px-4 py-4 space-y-4 overscroll-contain"
                aria-live="polite"
                aria-busy={isStreaming}
              >
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        dir={msg.lang === 'en' ? 'ltr' : 'rtl'}
                        className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 ${
                          isUser
                            ? 'bg-violet-600 text-white text-[13.5px] leading-relaxed'
                            : msg.error
                              ? 'bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200'
                              : 'bg-zinc-100 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        ) : msg.streaming && !msg.content ? (
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {msg.lang === 'en' ? 'Thinking...' : 'در حال آماده‌سازی پاسخ...'}
                          </span>
                        ) : (
                          <MarkdownMessage
                            content={msg.content}
                            lang={msg.lang}
                            onJump={handleJump}
                          />
                        )}

                        {msg.error && (
                          <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-rose-500/20">
                            {lastFailedPrompt && (
                              <button
                                type="button"
                                onClick={() => void sendMessage(lastFailedPrompt)}
                                className="text-[11px] font-semibold underline underline-offset-2"
                              >
                                {msg.lang === 'en' ? 'Retry' : 'تلاش مجدد'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setView('brief')}
                              className="text-[11px] font-semibold underline underline-offset-2"
                            >
                              {msg.lang === 'en' ? 'Open Project Brief' : 'ارسال بریف پروژه'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Referenced site section jump links */}
                      {!isUser && !msg.streaming && msg.jumps && msg.jumps.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 px-1">
                          {msg.jumps.map((jump) => (
                            <button
                              key={`${msg.id}-${jump.page}-${jump.slug || ''}`}
                              type="button"
                              onClick={() => handleJump(jump.page, jump.slug)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-600 dark:text-violet-400 hover:underline"
                            >
                              <span>{jump.label}</span>
                              <ArrowUpLeft className="w-3 h-3" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Quick-reply suggestion chips on initial conversation */}
                {messages.length === 1 && !isStreaming && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] text-zinc-500">پیشنهاد برای شروع:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PROMPTS.map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          dir={chip.lang === 'en' ? 'ltr' : 'rtl'}
                          onClick={() => void sendMessage(chip.text)}
                          className="text-[11.5px] font-medium px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-zinc-700 dark:text-zinc-300 hover:border-violet-500/60 hover:text-zinc-950 dark:hover:text-white transition-colors text-right"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleFormSubmit}
                className="p-3 border-t border-zinc-200 dark:border-zinc-800 shrink-0 space-y-2"
              >
                <div className="flex items-end gap-2">
                  <label htmlFor="chat-input" className="sr-only">
                    پیام شما
                  </label>
                  <textarea
                    ref={inputRef}
                    id="chat-input"
                    rows={1}
                    maxLength={2000}
                    dir={activeLang === 'en' ? 'ltr' : 'rtl'}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleTextareaKeyDown}
                    placeholder={
                      activeLang === 'en'
                        ? 'Ask about projects, architecture, or scope...'
                        : 'درباره پروژه، معماری، استک یا هزینه بپرسید...'
                    }
                    className="flex-1 max-h-28 min-h-[40px] px-3 py-2 text-[13px] leading-relaxed rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 resize-none"
                  />

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={handleStopStream}
                      aria-label="توقف پاسخ‌دهی"
                      className="w-10 h-10 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white inline-flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="ارسال پیام"
                      className="w-10 h-10 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white inline-flex items-center justify-center shrink-0 transition-colors"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 px-0.5">
                  <span className="truncate">ارجاع به بخش‌های سایت · فارسی و English</span>
                  <button
                    type="button"
                    onClick={() => setView('brief')}
                    className="text-violet-600 dark:text-violet-400 hover:underline font-medium whitespace-nowrap shrink-0"
                  >
                    درخواست پیش‌فاکتور
                  </button>
                </div>
              </form>
            </>
          )}
        </aside>
      )}
    </>
  );
}

export default ChatWidget;
