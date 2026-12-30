import type { PageId } from './portfolio.ts';

export type ChatRole = 'user' | 'assistant';
export type ChatLanguage = 'fa' | 'en';

export interface JumpTarget {
  page: PageId;
  slug?: string;
  label: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  lang: ChatLanguage;
  createdAt: string;
  streaming?: boolean;
  error?: boolean;
  errorCode?: string;
  jumps?: JumpTarget[];
}

export interface ActiveProjectContext {
  slug: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  techStack: string[];
}

export interface PageContextSnapshot {
  activePage: PageId;
  routePath: string;
  pageTitle: string;
  metaDescription: string;
  visibleHeadings: string[];
  activeProject: ActiveProjectContext | null;
  sectionSummary: string;
  portfolioOverview: {
    displayName: string;
    handle: string;
    role: string;
    location: string;
    projectsCount: number;
    projectSummaries: Array<{
      slug: string;
      title: string;
      category: string;
      year: string;
      summary: string;
      techStack: string[];
    }>;
    skillsCount: number;
    topSkills: string[];
    experiencesCount: number;
    latestRole: string;
  };
}

export interface ChatRequestPayload {
  messages: Array<{ role: ChatRole; content: string }>;
  pageContext?: PageContextSnapshot;
  preferredLanguage?: ChatLanguage;
}

export interface ChatStatusResponse {
  ok: boolean;
  configured: boolean;
  model: string;
}

export type ChatStreamEvent =
  | { type: 'start'; model: string }
  | { type: 'delta'; text: string }
  | { type: 'done'; jumps?: JumpTarget[] }
  | { type: 'error'; code: string; message: string };

export interface ProjectBriefDraft {
  name: string;
  contact: string;
  projectType: string;
  budget: string;
  timeline: string;
  summary: string;
}
