import { SITE_ROUTES } from '../data/siteKnowledge';
import { sanitizeContextText } from './chatPrompt';
import type { ActiveProjectContext, PageContextSnapshot } from '../types/chat';
import type { ExperienceItem, PageId, ProfileData, ProjectItem, SkillItem } from '../types/portfolio';

export interface CollectContextInput {
  activePage: PageId;
  activeProjectSlug?: string | null;
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
}

function getVisibleMainHeadings(): string[] {
  if (typeof document === 'undefined') return [];
  const main = document.querySelector('main');
  if (!main) return [];
  const nodes = Array.from(main.querySelectorAll('h1, h2, h3'));
  const headings: string[] = [];
  for (const el of nodes) {
    if (el.closest('input, textarea, form[data-private="true"]')) continue;
    const text = sanitizeContextText(el.textContent || '', 90);
    if (text && !headings.includes(text)) {
      headings.push(text);
    }
    if (headings.length >= 8) break;
  }
  return headings;
}

function getOpenProjectSlugFromDom(): string | null {
  if (typeof document === 'undefined') return null;
  const dialog = document.querySelector('[data-active-project]');
  if (!dialog) return null;
  const slug = dialog.getAttribute('data-active-project');
  if (!slug || !/^[a-zA-Z0-9_-]{1,80}$/.test(slug)) return null;
  return slug;
}

export const PRIVATE_ROUTE_PATTERNS: ReadonlyArray<RegExp> = [
  /^\/admin(?:\/|$)/i,
  /^\/dashboard(?:\/|$)/i,
  /^\/panel(?:\/|$)/i,
  /^\/cms(?:\/|$)/i,
  /^\/api(?:\/|$)/i,
  /^\/auth(?:\/|$)/i,
  /^\/login(?:\/|$)/i,
  /^\/settings(?:\/|$)/i,
  /^\/messages(?:\/|$)/i,
];

export function isPrivateRoutePath(pathname: string): boolean {
  const normalized = (pathname || '/').trim();
  return PRIVATE_ROUTE_PATTERNS.some((re) => re.test(normalized));
}

export function collectPageContext(input: CollectContextInput): PageContextSnapshot {
  const safePage: PageId = input.activePage;
  const routeMeta = SITE_ROUTES.find((r) => r.id === safePage);
  const browserPath =
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  const rawRoutePath = routeMeta?.path || (safePage === 'admin' ? '/admin' : browserPath);

  // Exclude admin and any private/hidden routes completely from DOM & metadata extraction.
  const isPrivate =
    safePage === 'admin' ||
    isPrivateRoutePath(rawRoutePath) ||
    isPrivateRoutePath(browserPath);

  const visibleHeadings = isPrivate ? [] : getVisibleMainHeadings();
  const domSlug = isPrivate ? null : getOpenProjectSlugFromDom();
  const resolvedSlug = domSlug || (isPrivate ? null : input.activeProjectSlug) || null;

  let activeProject: ActiveProjectContext | null = null;
  if (!isPrivate && resolvedSlug) {
    const found = input.projects.find((p) => p.slug === resolvedSlug);
    if (found) {
      activeProject = {
        slug: found.slug,
        title: sanitizeContextText(found.title, 100),
        category: sanitizeContextText(found.category, 40),
        year: sanitizeContextText(found.year, 20),
        summary: sanitizeContextText(found.summary, 240),
        techStack: found.techStack.slice(0, 12).map((t) => sanitizeContextText(t, 40)),
      };
    }
  }

  const metaDesc =
    !isPrivate && typeof document !== 'undefined'
      ? sanitizeContextText(
          document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
          200
        )
      : '';

  const pageTitle =
    !isPrivate && typeof document !== 'undefined'
      ? sanitizeContextText(document.title || 'nr-projects.ir', 120)
      : 'nr-projects.ir';

  const latestExp = input.experiences[0];

  return {
    activePage: isPrivate ? 'admin' : safePage,
    routePath: isPrivate ? '/private' : rawRoutePath,
    pageTitle,
    metaDescription: metaDesc,
    visibleHeadings,
    activeProject,
    sectionSummary: isPrivate
      ? 'مسیر خصوصی/مدیریت (محتوای صفحه استخراج نمی‌شود).'
      : sanitizeContextText(routeMeta?.summaryFa || '', 260),
    portfolioOverview: {
      displayName: sanitizeContextText(input.profile.displayName, 100),
      handle: sanitizeContextText(input.profile.handle, 50),
      role: sanitizeContextText(input.profile.role, 80),
      location: sanitizeContextText(input.profile.location || '', 60),
      projectsCount: input.projects.length,
      projectSummaries: input.projects.slice(0, 12).map((p) => ({
        slug: sanitizeContextText(p.slug, 60),
        title: sanitizeContextText(p.title, 80),
        category: sanitizeContextText(p.category, 40),
        year: sanitizeContextText(p.year, 16),
        summary: sanitizeContextText(p.summary, 180),
        techStack: p.techStack.slice(0, 8).map((t) => sanitizeContextText(t, 30)),
      })),
      skillsCount: input.skills.length,
      topSkills: input.skills.slice(0, 18).map((s) => sanitizeContextText(s.name, 40)),
      experiencesCount: input.experiences.length,
      latestRole: latestExp
        ? sanitizeContextText(`${latestExp.role} @ ${latestExp.company} (${latestExp.period})`, 120)
        : '',
    },
  };
}
