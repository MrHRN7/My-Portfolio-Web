import { ArrowUpLeft, Mail } from 'lucide-react';
import type { PageId, ProfileData, PublicStatsData } from '../types/portfolio';

function toFaDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function HomePage({
  profile,
  projectsCount,
  stats,
  onNavigate,
}: {
  profile: ProfileData;
  projectsCount: number;
  stats: PublicStatsData;
  onNavigate: (page: PageId) => void;
}) {
  return (
    <section className="min-h-[68vh] flex flex-col justify-center py-8 md:py-16">
      <div className="max-w-3xl space-y-6">
        <p className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {profile.displayName}
        </p>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold leading-[1.22] tracking-tight text-zinc-500 dark:text-zinc-400">
          {profile.headline}
        </h1>

        <p className="text-base sm:text-lg leading-[1.9] text-zinc-700 dark:text-zinc-300 max-w-2xl">
          {profile.shortBio}
        </p>

        <div className="flex flex-nowrap items-center gap-2 sm:gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 text-[13px] sm:text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>نمونه کار</span>
            <ArrowUpLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 text-[13px] sm:text-sm font-medium rounded-lg text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 border border-zinc-300 dark:border-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>ارسال پیام</span>
          </button>

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-zinc-200 dark:bg-zinc-800 mx-0.5 shrink-0"
          />

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <a
              href="https://t.me/hamiidreza_nr"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="تلگرام @hamiidreza_nr"
              title="تلگرام"
              className="group w-9 h-9 sm:w-10 sm:h-10 rounded-full shrink-0 inline-flex items-center justify-center bg-zinc-900 text-zinc-200 border border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200 dark:border-zinc-800 shadow-sm shadow-black/30 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/60 hover:text-white hover:shadow-[0_0_20px_-4px_rgba(139,92,246,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="w-4 h-4 sm:w-[17px] sm:h-[17px] -translate-x-[1px] transition-transform duration-200 group-hover:scale-110"
              >
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
            </a>

            <a
              href="https://instagram.com/hamiidreza.nr"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="اینستاگرام hamiidreza.nr"
              title="اینستاگرام"
              className="group w-9 h-9 sm:w-10 sm:h-10 rounded-full shrink-0 inline-flex items-center justify-center bg-zinc-900 text-zinc-200 border border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200 dark:border-zinc-800 shadow-sm shadow-black/30 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/60 hover:text-white hover:shadow-[0_0_20px_-4px_rgba(139,92,246,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] transition-transform duration-200 group-hover:scale-110"
              >
                <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </div>
        </div>

        <div className="pt-10 border-t border-zinc-200/80 dark:border-zinc-800/70 grid grid-cols-3 gap-6 max-w-lg min-h-[96px]">
          <div>
            <div className="text-2xl font-bold font-mono-num leading-8 text-zinc-900 dark:text-white">
              {toFaDigits(projectsCount)}+
            </div>
            <div className="text-xs leading-5 text-zinc-500 mt-1">پروژه ثبت‌شده</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono-num leading-8 text-zinc-900 dark:text-white">
              {toFaDigits(stats.totalVisits)}
            </div>
            <div className="text-xs leading-5 text-zinc-500 mt-1">بازدید پورتفولیو</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono-num leading-8 text-zinc-900 dark:text-white">
              {toFaDigits(stats.profileLikes)}
            </div>
            <div className="text-xs leading-5 text-zinc-500 mt-1">پسند بازدیدکنندگان</div>
          </div>
        </div>
      </div>
    </section>
  );
}
