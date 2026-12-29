import { ArrowRight, Check, Copy, Download, Loader2, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatBriefAsContactPayload, formatBriefForExport } from '../lib/chatPrompt';
import { isValidEmailAddress, submitContactMessage } from '../lib/portfolioService';
import type { ChatLanguage, ProjectBriefDraft } from '../types/chat';

interface ProjectBriefFormProps {
  initialDraft: ProjectBriefDraft;
  lang: ChatLanguage;
  onBack: () => void;
  onSubmitted: (summaryText: string) => void;
}

const PROJECT_TYPES: Array<{ fa: string; en: string }> = [
  { fa: 'وب‌اپلیکیشن فول‌استک', en: 'Full-Stack Web App' },
  { fa: 'فروشگاه اینترنتی اختصاصی', en: 'Custom E-Commerce Store' },
  { fa: 'داشبورد / سامانه SaaS', en: 'Dashboard / SaaS Platform' },
  { fa: 'وب‌سایت شرکتی / لندینگ', en: 'Corporate Site / Landing Page' },
  { fa: 'API / بک‌اند و استقرار', en: 'API / Backend & DevOps' },
  { fa: 'فرانت‌اند / بهینه‌سازی و سئو', en: 'Frontend / Performance & SEO' },
];

const BUDGET_PRESETS_FA = [
  'هنوز مشخص نیست / نیاز به مشاوره',
  'اقتصادی (پروژه کوچک / MVP سبک)',
  'متوسط (سایت اختصاصی / فروشگاه)',
  'بزرگ (پلتفرم / سامانه سازمانی)',
];

const BUDGET_PRESETS_EN = [
  'TBD / Need consultation',
  'Starter (Small site / Lightweight MVP)',
  'Mid-range (Custom web app / Storefront)',
  'Large (Full platform / Enterprise)',
];

export function ProjectBriefForm({
  initialDraft,
  lang,
  onBack,
  onSubmitted,
}: ProjectBriefFormProps) {
  const isEn = lang === 'en';
  const defaultBudget = isEn ? BUDGET_PRESETS_EN[0] : BUDGET_PRESETS_FA[0];
  const [name, setName] = useState(initialDraft.name);
  const [contact, setContact] = useState(initialDraft.contact);
  const [projectType, setProjectType] = useState(
    initialDraft.projectType || PROJECT_TYPES[0].fa
  );
  const [budget, setBudget] = useState(initialDraft.budget || defaultBudget);
  const [timeline, setTimeline] = useState(initialDraft.timeline);
  const [summary, setSummary] = useState(initialDraft.summary);
  const [website, setWebsite] = useState(''); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedOk, setSubmittedOk] = useState(false);

  const budgetPresets = isEn ? BUDGET_PRESETS_EN : BUDGET_PRESETS_FA;
  const draft: ProjectBriefDraft = {
    name: name.trim(),
    contact: contact.trim(),
    projectType: projectType.trim(),
    budget: budget.trim(),
    timeline: timeline.trim(),
    summary: summary.trim(),
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatBriefForExport(draft));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const text = formatBriefForExport(draft);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'project-brief-nr-projects.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (draft.name.length < 2) {
      setErrorMsg(isEn ? 'Please enter your name (at least 2 characters).' : 'لطفاً نام خود را وارد کنید (حداقل ۲ کاراکتر).');
      return;
    }

    const payload = formatBriefAsContactPayload(draft);
    if (!isValidEmailAddress(payload.senderEmail)) {
      setErrorMsg(
        isEn
          ? 'Please enter a valid email address to submit directly, or copy/download the brief below to send on Telegram.'
          : 'برای ارسال مستقیم به صندوق مدیریت، یک ایمیل معتبر وارد کنید (یا با دکمه کپی/دانلود، بریف را در تلگرام ارسال کنید).'
      );
      return;
    }

    if (draft.summary.length < 5) {
      setErrorMsg(
        isEn
          ? 'Please add a short summary of your project goals.'
          : 'لطفاً خلاصه‌ای کوتاه از پروژه و هدف آن بنویسید.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({
        ...payload,
        website,
      });
      setSubmittedOk(true);
      onSubmitted(
        isEn
          ? `Project brief submitted for "${draft.projectType}". I will reply to ${payload.senderEmail}.`
          : `بریف پروژه «${draft.projectType}» با موفقیت ثبت شد. پاسخ به ${payload.senderEmail} ارسال خواهد شد.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not send brief. You can copy or download it below.'
            : 'ثبت بریف ناموفق بود. می‌توانید از دکمه کپی یا دانلود استفاده کنید.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedOk) {
    return (
      <div className="p-5 flex flex-col items-center justify-center text-center h-full space-y-4">
        <div className="w-11 h-11 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center">
          <Check className="w-5 h-5" />
        </div>
        <div className="space-y-1.5 max-w-xs">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
            {isEn ? 'Project brief received' : 'بریف پروژه با موفقیت ثبت شد'}
          </h3>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {isEn
              ? 'Your inquiry is saved directly in the nr-projects.ir inbox. You can also download a copy for your records.'
              : 'درخواست شما مستقیماً در صندوق مدیریت nr-projects.ir ذخیره شد. می‌توانید یک نسخه از آن را هم کپی یا دانلود کنید.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Download className="w-3.5 h-3.5" />
            {isEn ? 'Download' : 'دانلود بریف'}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
          >
            {isEn ? 'Back to chat' : 'بازگشت به گفتگو'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      dir={isEn ? 'ltr' : 'rtl'}
      className="flex-1 overflow-y-auto p-4 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
            {isEn ? 'Send Project Brief' : 'ارسال بریف و درخواست برآورد'}
          </h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {isEn
              ? 'Pre-filled from your chat. Saved directly to /api/contact.'
              : 'از روی گفتگو پیش‌پر شده · ذخیره مستقیم در صندوق مدیریت.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          aria-label={isEn ? 'Back to chat' : 'بازگشت به گفتگو'}
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors shrink-0"
        >
          <ArrowRight className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Honeypot */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="brief-name" className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
            {isEn ? 'Your Name' : 'نام و نام خانوادگی'}
          </label>
          <input
            id="brief-name"
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isEn ? 'e.g. Sara Karimi' : 'مثلاً سارا کریمی'}
            className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="brief-contact" className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
            {isEn ? 'Email (for direct submit)' : 'ایمیل (برای ثبت مستقیم)'}
          </label>
          <input
            id="brief-contact"
            type="text"
            dir="ltr"
            required
            maxLength={160}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white font-latin focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="brief-type" className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
            {isEn ? 'Project Type' : 'نوع پروژه'}
          </label>
          <select
            id="brief-type"
            value={projectType}
            onChange={(e) => setProjectType(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          >
            {PROJECT_TYPES.map((opt) => (
              <option key={opt.fa} value={opt.fa}>
                {isEn ? opt.en : opt.fa}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="brief-timeline" className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
            {isEn ? 'Target Timeline' : 'زمان‌بندی مدنظر'}
          </label>
          <input
            id="brief-timeline"
            type="text"
            maxLength={80}
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            placeholder={isEn ? 'e.g. 6 weeks' : 'مثلاً ۶ هفته'}
            className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="brief-budget" className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
          {isEn ? 'Estimated Budget' : 'بودجه تقریبی'}
        </label>
        <input
          id="brief-budget"
          type="text"
          list="brief-budget-presets"
          maxLength={100}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          placeholder={isEn ? 'Range or TBD' : 'مبلغ یا نیاز به مشاوره'}
          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40"
        />
        <datalist id="brief-budget-presets">
          {budgetPresets.map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
      </div>

      <div className="space-y-1">
        <label htmlFor="brief-summary" className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
          {isEn ? 'Project Summary & Goals' : 'خلاصه نیاز، اهداف و تکنولوژی دلخواه'}
        </label>
        <textarea
          id="brief-summary"
          required
          rows={4}
          maxLength={2000}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder={
            isEn
              ? 'Describe the main features, users, and goals...'
              : 'امکانات اصلی، مخاطبان و هدف پروژه را کوتاه توضیح دهید...'
          }
          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40 resize-y"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-2.5 rounded-lg text-[11.5px] bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{isEn ? 'Submit Brief' : 'ثبت و ارسال بریف'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={isEn ? 'Copy brief' : 'کپی بریف'}
          className="inline-flex items-center gap-1 px-3 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? (isEn ? 'Copied' : 'کپی شد') : isEn ? 'Copy' : 'کپی'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownload}
          aria-label={isEn ? 'Export brief' : 'دانلود بریف'}
          className="inline-flex items-center gap-1 px-3 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="sr-only sm:not-sr-only">{isEn ? 'Export' : 'خروجی'}</span>
        </button>
      </div>
    </form>
  );
}
