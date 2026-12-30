import '@fontsource/jetbrains-mono/latin-400.css';
import { useEffect, useState } from 'react';
import { ArrowUpRight, GitFork, Heart, Loader2, Star } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchGitHubStats, sanitizeExternalUrl } from '../lib/portfolioService';
import type { GitHubStatsResponse, ProfileData, PublicStatsData } from '../types/portfolio';

function toFaDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function StatsPage({
  profile,
  stats,
  onLike,
  liked,
}: {
  profile: ProfileData;
  stats: PublicStatsData;
  onLike: () => void;
  liked: boolean;
}) {
  const [gh, setGh] = useState<GitHubStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const username = profile.githubUsername?.trim();
    if (!username) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchGitHubStats(username)
      .then((data) => {
        if (!cancelled) setGh(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'خطا در دریافت آمار گیت‌هاب.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile.githubUsername]);

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <p className="text-xs font-medium text-violet-600 dark:text-violet-400">آمار زنده</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-zinc-900 dark:text-white">
            آمار پورتفولیو و گیت‌هاب
          </h1>
        </div>

        <button
          type="button"
          onClick={onLike}
          disabled={liked}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
            liked
              ? 'bg-violet-600/15 border-violet-500/40 text-violet-600 dark:text-violet-300'
              : 'border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-violet-500'
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-violet-500 text-violet-500' : ''}`} />
          <span>{liked ? 'پسندیده شد' : 'پسندیدن پورتفولیو'}</span>
          <span className="font-mono-num text-xs opacity-80">{toFaDigits(stats.profileLikes)}</span>
        </button>
      </div>

      {/* Portfolio Database KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800/80">
        <div className="space-y-1">
          <div className="text-xs text-zinc-500">مجموع بازدیدها</div>
          <div className="text-3xl font-bold font-mono-num text-zinc-900 dark:text-white">
            {toFaDigits(stats.totalVisits)}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-zinc-500">پسندهای ثبت‌شده</div>
          <div className="text-3xl font-bold font-mono-num text-zinc-900 dark:text-white">
            {toFaDigits(stats.profileLikes)}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-zinc-500">دانلود رزومه</div>
          <div className="text-3xl font-bold font-mono-num text-zinc-900 dark:text-white">
            {toFaDigits(stats.resumeDownloads)}
          </div>
        </div>
      </div>

      {/* Live GitHub Stats via Express Proxy */}
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
            فعالیت زنده در گیت‌هاب{' '}
            {profile.githubUsername && (
              <span className="text-sm font-normal text-zinc-500 font-latin">
                (@{profile.githubUsername})
              </span>
            )}
          </h2>
        </div>

        {loading && (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            در حال دریافت اطلاعات زنده از سرور پروکسی گیت‌هاب...
          </div>
        )}

        {error && !loading && (
          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
            {error}
          </div>
        )}

        {gh && !loading && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">مخازن عمومی</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.publicRepos)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">دنبال‌کنندگان</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.followers)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">مجموع ستاره‌ها</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.totalStars)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4">
                <div className="text-xs text-zinc-500">مجموع فورک‌ها</div>
                <div className="text-2xl font-bold font-mono-num mt-1 text-zinc-900 dark:text-white">
                  {toFaDigits(gh.totalForks)}
                </div>
              </div>
            </div>

            {gh.languages.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-5 space-y-4">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  توزیع زبان‌های برنامه‌نویسی مخازن
                </h3>
                <div className="h-56 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={gh.languages} layout="vertical" margin={{ left: 10, right: 20 }}>
                      <XAxis type="number" hide />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={95}
                        tick={{ fill: '#a1a1aa', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(124,58,237,0.08)' }}
                        contentStyle={{
                          backgroundColor: '#111114',
                          borderColor: '#27272a',
                          borderRadius: '10px',
                          color: '#fafafa',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="#7c3aed" radius={[0, 6, 6, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {gh.topRepos.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {gh.topRepos.map((repo) => {
                  const safeRepoUrl = sanitizeExternalUrl(repo.html_url);
                  const content = (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm font-latin text-zinc-900 dark:text-white truncate">
                          {repo.name}
                        </span>
                        {safeRepoUrl && <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                      </div>
                      {repo.description && (
                        <p className="text-xs text-zinc-500 line-clamp-2">{repo.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-zinc-500 font-mono-num pt-1">
                        {repo.language && <span className="font-latin">{repo.language}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3" /> {repo.stargazers_count}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GitFork className="w-3 h-3" /> {repo.forks_count}
                        </span>
                      </div>
                    </>
                  );
                  return safeRepoUrl ? (
                    <a
                      key={repo.name}
                      href={safeRepoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4 hover:border-violet-500/50 transition-colors space-y-2"
                      dir="ltr"
                    >
                      {content}
                    </a>
                  ) : (
                    <div
                      key={repo.name}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4 space-y-2"
                      dir="ltr"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default StatsPage;
