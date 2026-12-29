import {
  DEFAULT_EXPERIENCES,
  DEFAULT_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_SKILLS,
  DEFAULT_STATS,
} from './defaultContent';
import type {
  ExperienceItem,
  GitHubStatsResponse,
  MessageItem,
  MessageStatus,
  ProfileData,
  ProjectItem,
  PublicStatsData,
  SkillItem,
} from '../types/portfolio';

export function sanitizeUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.includes('\\') || /[\r\n\t]/.test(trimmed)) return '';
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) return '';
    return /^\/[a-zA-Z0-9][a-zA-Z0-9._/\-]*$/.test(trimmed) ? trimmed : '';
  }
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.includes('\\') || /[\r\n\t]/.test(trimmed)) return '';
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isValidEmailAddress(email?: string): boolean {
  const trimmed = (email || '').trim();
  if (trimmed.length < 3 || trimmed.length > 160 || /[\r\n\t]/.test(trimmed)) return false;
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed);
}

export function sanitizeId(input: string, fallback = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || `${fallback}-${Date.now().toString(36)}`;
}

export interface LoadedPortfolioContent {
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  stats: PublicStatsData;
  seeded: boolean;
  hasStats: boolean;
  hadError: boolean;
  failedKeys: string[];
}

const PORTFOLIO_CACHE_KEY = 'hrn-portfolio-cache-v4';

export interface CachedPortfolioSnapshot {
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  stats: PublicStatsData;
  seeded: boolean;
  hasStats: boolean;
  cachedAt: number;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function readCachedPortfolioSnapshot(): CachedPortfolioSnapshot | null {
  try {
    const raw = localStorage.getItem(PORTFOLIO_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;

    const profile = parsed.profile;
    const stats = parsed.stats;
    if (
      !isPlainObject(profile) ||
      typeof profile.displayName !== 'string' ||
      !profile.displayName ||
      typeof profile.handle !== 'string' ||
      !profile.handle ||
      typeof profile.headline !== 'string' ||
      typeof profile.shortBio !== 'string' ||
      typeof profile.email !== 'string' ||
      !Array.isArray(profile.aboutParagraphs)
    ) {
      localStorage.removeItem(PORTFOLIO_CACHE_KEY);
      return null;
    }

    if (
      !Array.isArray(parsed.projects) ||
      !Array.isArray(parsed.skills) ||
      !Array.isArray(parsed.experiences)
    ) {
      localStorage.removeItem(PORTFOLIO_CACHE_KEY);
      return null;
    }

    if (
      !isPlainObject(stats) ||
      typeof stats.totalVisits !== 'number' ||
      !Number.isFinite(stats.totalVisits) ||
      typeof stats.profileLikes !== 'number' ||
      !Number.isFinite(stats.profileLikes) ||
      typeof stats.resumeDownloads !== 'number' ||
      !Number.isFinite(stats.resumeDownloads)
    ) {
      localStorage.removeItem(PORTFOLIO_CACHE_KEY);
      return null;
    }

    return {
      profile: profile as unknown as ProfileData,
      projects: parsed.projects as ProjectItem[],
      skills: parsed.skills as SkillItem[],
      experiences: parsed.experiences as ExperienceItem[],
      stats: stats as unknown as PublicStatsData,
      seeded: Boolean(parsed.seeded),
      hasStats: Boolean(parsed.hasStats),
      cachedAt: typeof parsed.cachedAt === 'number' ? parsed.cachedAt : 0,
    };
  } catch {
    return null;
  }
}

export function writeCachedPortfolioSnapshot(data: LoadedPortfolioContent): void {
  try {
    const failed = new Set(data.failedKeys);
    const prev = readCachedPortfolioSnapshot();
    if (!prev && failed.size === 5) return;

    const snapshot: CachedPortfolioSnapshot = {
      profile: !failed.has('profile') ? data.profile : prev?.profile ?? data.profile,
      projects: !failed.has('projects') ? data.projects : prev?.projects ?? data.projects,
      skills: !failed.has('skills') ? data.skills : prev?.skills ?? data.skills,
      experiences: !failed.has('experiences')
        ? data.experiences
        : prev?.experiences ?? data.experiences,
      stats: !failed.has('stats') ? data.stats : prev?.stats ?? data.stats,
      seeded: !failed.has('profile') ? data.seeded : prev?.seeded ?? data.seeded,
      hasStats: !failed.has('stats') ? data.hasStats : prev?.hasStats ?? data.hasStats,
      cachedAt: Date.now(),
    };

    localStorage.setItem(PORTFOLIO_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  let data: (T & { error?: string }) | null = null;
  try {
    data = (await resp.json()) as T & { error?: string };
  } catch {
    data = null;
  }
  if (!resp.ok) {
    throw new Error(data?.error || `درخواست ناموفق بود (${resp.status}).`);
  }
  return (data || ({} as T)) as T;
}

export async function loadPortfolioContent(_options?: {
  forceServer?: boolean;
}): Promise<LoadedPortfolioContent> {
  try {
    const json = await apiRequest<{
      ok?: boolean;
      hasProfile?: boolean;
      hasStats?: boolean;
      failedKeys?: string[];
      profile?: ProfileData | null;
      projects?: ProjectItem[] | null;
      skills?: SkillItem[] | null;
      experiences?: ExperienceItem[] | null;
      stats?: PublicStatsData | null;
    }>(`/api/portfolio?t=${Date.now()}`, {
      signal: AbortSignal.timeout(10000),
    });

    if (!json.ok || !json.profile) {
      throw new Error('پاسخ نامعتبر از سرور');
    }

    return {
      profile: json.profile,
      projects: Array.isArray(json.projects) ? json.projects : DEFAULT_PROJECTS,
      skills: Array.isArray(json.skills) ? json.skills : DEFAULT_SKILLS,
      experiences: Array.isArray(json.experiences) ? json.experiences : DEFAULT_EXPERIENCES,
      stats: json.stats || DEFAULT_STATS,
      seeded: true,
      hasStats: Boolean(json.hasStats),
      hadError: false,
      failedKeys: [],
    };
  } catch {
    return {
      profile: DEFAULT_PROFILE,
      projects: DEFAULT_PROJECTS,
      skills: DEFAULT_SKILLS,
      experiences: DEFAULT_EXPERIENCES,
      stats: DEFAULT_STATS,
      seeded: true,
      hasStats: false,
      hadError: true,
      failedKeys: ['profile', 'projects', 'skills', 'experiences', 'stats'],
    };
  }
}

export async function incrementPublicStat(
  field: 'totalVisits' | 'profileLikes' | 'resumeDownloads'
): Promise<boolean> {
  try {
    await apiRequest('/api/stats/increment', {
      method: 'POST',
      body: JSON.stringify({ field }),
    });
    return true;
  } catch {
    return false;
  }
}

export async function saveProfile(profile: ProfileData): Promise<void> {
  await apiRequest('/api/admin/profile', {
    method: 'PUT',
    body: JSON.stringify({
      displayName: profile.displayName.trim().slice(0, 120),
      handle: profile.handle.trim().slice(0, 60),
      role: profile.role.trim().slice(0, 120),
      headline: profile.headline.trim().slice(0, 200),
      shortBio: profile.shortBio.trim().slice(0, 1200),
      aboutParagraphs: profile.aboutParagraphs
        .map((p) => p.trim().slice(0, 1500))
        .filter(Boolean)
        .slice(0, 10),
      email: profile.email.trim().toLowerCase().slice(0, 160),
      location: (profile.location || '').trim().slice(0, 120),
      githubUsername: (profile.githubUsername || '').trim().slice(0, 39),
      linkedinUrl: sanitizeExternalUrl(profile.linkedinUrl).slice(0, 300),
      telegramUrl: sanitizeExternalUrl(profile.telegramUrl).slice(0, 300),
      resumeUrl: sanitizeExternalUrl(profile.resumeUrl).slice(0, 400),
    }),
  });
}

const UPLOADED_IMAGE_PREFIX = '/api/project-image/';
const MAX_IMAGE_BASE64_LEN = 1_600_000;

export function extractUploadedImageId(rawUrl?: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed.startsWith(UPLOADED_IMAGE_PREFIX)) return null;
  const id = trimmed.slice(UPLOADED_IMAGE_PREFIX.length);
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? id : null;
}

async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('فایل انتخاب‌شده یک تصویر معتبر نیست.'));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function encodeCanvasToBase64(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/jpeg',
  quality: number
): { contentType: 'image/webp' | 'image/jpeg'; dataBase64: string } | null {
  const dataUrl = canvas.toDataURL(mime, quality);
  const expectedPrefix = `data:${mime};base64,`;
  if (!dataUrl.startsWith(expectedPrefix)) return null;
  const base64 = dataUrl.slice(expectedPrefix.length);
  if (base64.length < 50) return null;
  return { contentType: mime, dataBase64: base64 };
}

export async function uploadProjectImage(
  file: File
): Promise<{ url: string; approxKb: number }> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('فرمت تصویر باید JPG، PNG یا WebP باشد.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('حجم فایل تصویر نباید بیشتر از ۱۲ مگابایت باشد.');
  }

  const img = await loadImageElement(file);
  const attempts: Array<{ maxW: number; maxH: number; quality: number }> = [
    { maxW: 1600, maxH: 1000, quality: 0.86 },
    { maxW: 1280, maxH: 850, quality: 0.78 },
    { maxW: 1080, maxH: 720, quality: 0.72 },
    { maxW: 800, maxH: 600, quality: 0.62 },
  ];

  let chosen: { contentType: 'image/webp' | 'image/jpeg'; dataBase64: string } | null = null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('مرورگر امکان پردازش تصویر را ندارد.');
  }

  for (const step of attempts) {
    const scale = Math.min(1, step.maxW / img.width, step.maxH / img.height);
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const webp = encodeCanvasToBase64(canvas, 'image/webp', step.quality);
    if (webp && webp.dataBase64.length <= MAX_IMAGE_BASE64_LEN) {
      chosen = webp;
      break;
    }
    const jpeg = encodeCanvasToBase64(canvas, 'image/jpeg', step.quality);
    if (jpeg && jpeg.dataBase64.length <= MAX_IMAGE_BASE64_LEN) {
      chosen = jpeg;
      break;
    }
  }

  if (!chosen) {
    throw new Error('تصویر پس از فشرده‌سازی همچنان بزرگ است. لطفاً تصویر سبک‌تری انتخاب کنید.');
  }

  const res = await apiRequest<{ ok: boolean; url: string; approxKb: number }>(
    '/api/admin/projects/image',
    {
      method: 'POST',
      body: JSON.stringify(chosen),
    }
  );
  return { url: res.url, approxKb: res.approxKb };
}

export async function deleteUploadedProjectImage(imageUrl?: string): Promise<void> {
  const imageId = extractUploadedImageId(imageUrl);
  if (!imageId) return;
  try {
    await apiRequest(`/api/admin/projects/image/${encodeURIComponent(imageId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Best-effort cleanup
  }
}

export async function saveProject(
  project: ProjectItem,
  _currentProjects?: ProjectItem[]
): Promise<string> {
  const res = await apiRequest<{ ok: boolean; id: string }>('/api/admin/projects', {
    method: 'POST',
    body: JSON.stringify({
      id: project.id,
      title: project.title,
      slug: sanitizeId(project.slug || project.id, 'proj'),
      summary: project.summary,
      description: project.description,
      category: project.category,
      techStack: project.techStack,
      imageUrl: project.imageUrl || '',
      liveUrl: project.liveUrl || '',
      repoUrl: project.repoUrl || '',
      year: project.year,
      featured: Boolean(project.featured),
      sortOrder: Number(project.sortOrder) || 1,
    }),
  });
  return res.id;
}

export async function deleteProject(
  id: string,
  _currentProjects?: ProjectItem[],
  _imageUrl?: string
): Promise<void> {
  await apiRequest(`/api/admin/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function saveSkill(
  skill: SkillItem,
  _currentSkills?: SkillItem[]
): Promise<string> {
  const res = await apiRequest<{ ok: boolean; id: string }>('/api/admin/skills', {
    method: 'POST',
    body: JSON.stringify(skill),
  });
  return res.id;
}

export async function deleteSkill(
  id: string,
  _currentSkills?: SkillItem[]
): Promise<void> {
  await apiRequest(`/api/admin/skills/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function saveExperience(
  item: ExperienceItem,
  _currentExperiences?: ExperienceItem[]
): Promise<string> {
  const res = await apiRequest<{ ok: boolean; id: string }>('/api/admin/experiences', {
    method: 'POST',
    body: JSON.stringify(item),
  });
  return res.id;
}

export async function deleteExperience(
  id: string,
  _currentExperiences?: ExperienceItem[]
): Promise<void> {
  await apiRequest(`/api/admin/experiences/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function submitContactMessage(input: {
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  website?: string;
}): Promise<string> {
  const res = await apiRequest<{ ok: boolean; id: string }>('/api/contact', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.id;
}

export async function fetchAdminMessages(): Promise<MessageItem[]> {
  const res = await apiRequest<{ ok: boolean; messages: MessageItem[] }>('/api/admin/messages');
  return Array.isArray(res.messages) ? res.messages : [];
}

export async function updateMessageStatus(id: string, status: MessageStatus): Promise<void> {
  await apiRequest(`/api/admin/messages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteMessage(id: string): Promise<void> {
  await apiRequest(`/api/admin/messages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function seedDatabaseWithDefaults(): Promise<void> {
  await apiRequest('/api/admin/seed', {
    method: 'POST',
    body: '{}',
  });
}

export async function fetchGitHubStats(username: string): Promise<GitHubStatsResponse> {
  const clean = username.trim().replace(/[^a-zA-Z0-9-]/g, '');
  if (!clean) {
    throw new Error('نام کاربری گیت‌هاب تنظیم نشده است.');
  }
  const resp = await fetch(`/api/github-stats?username=${encodeURIComponent(clean)}`);
  const json = (await resp.json()) as GitHubStatsResponse & { error?: string };
  if (!resp.ok) {
    throw new Error(json.error || 'خطا در دریافت آمار گیت‌هاب.');
  }
  return json;
}

export async function downloadResumeFromServer(payload: {
  profile: ProfileData;
  skills: SkillItem[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
}): Promise<void> {
  const resp = await fetch('/api/resume/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      profile: {
        displayName: payload.profile.displayName,
        handle: payload.profile.handle,
        role: payload.profile.role,
        shortBio: payload.profile.shortBio,
        email: payload.profile.email,
        location: payload.profile.location || '',
        githubUsername: payload.profile.githubUsername || '',
        linkedinUrl: payload.profile.linkedinUrl || '',
      },
      skills: payload.skills.map((s) => ({
        name: s.name,
        category: s.category,
        proficiency: s.proficiency,
      })),
      experiences: payload.experiences.map((e) => ({
        role: e.role,
        company: e.company,
        period: e.period,
        description: e.description,
        highlights: e.highlights,
      })),
      projects: payload.projects.map((p) => ({
        title: p.title,
        summary: p.summary,
        year: p.year,
        techStack: p.techStack,
        liveUrl: p.liveUrl || '',
      })),
    }),
  });

  if (!resp.ok) {
    throw new Error('ساخت فایل رزومه ناموفق بود.');
  }

  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `resume-${sanitizeId(payload.profile.handle, 'hrn')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
