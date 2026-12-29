import assert from 'node:assert/strict';
import test from 'node:test';
import { buildKnowledgeBaseText, SITE_ROUTES } from '../data/siteKnowledge';
import {
  buildSystemPrompt,
  detectLanguage,
  extractBriefDraftFromMessages,
  extractJumpTargets,
  formatBriefAsContactPayload,
  sanitizeContextText,
} from './chatPrompt';
import {
  isSafeExternalHref,
  parseJumpHref,
  parseMarkdownBlocks,
} from './markdown';
import { isPrivateRoutePath } from './pageContext';
import {
  normalizeBaseUrl,
  parseOpenAiSseData,
  resolveChatProvider,
} from './openaiStream';
import type { ChatMessage } from '../types/chat';

test('detectLanguage identifies Persian, English, and mixed technical Persian correctly', () => {
  assert.equal(detectLanguage('سلام، هزینه طراحی فروشگاه اینترنتی چقدر است؟'), 'fa');
  assert.equal(detectLanguage('می‌خوام با React و Next.js یک داشبورد بسازم'), 'fa');
  assert.equal(detectLanguage('How much does a custom Next.js e-commerce site cost?'), 'en');
  assert.equal(detectLanguage('12345'), 'fa');
  assert.equal(detectLanguage('12345', 'en'), 'en');
});

test('siteKnowledge includes all public routes and clearly marked placeholders', () => {
  const kb = buildKnowledgeBaseText();
  for (const route of SITE_ROUTES) {
    assert.ok(kb.includes(route.path), `Expected route path ${route.path} in knowledge base`);
  }
  assert.ok(kb.includes('nr-projects.ir'));
  assert.ok(kb.includes('[PLACEHOLDER:'));
  assert.ok(kb.includes('nova-storefront'));
});

test('buildSystemPrompt isolates untrusted page context and excludes admin page scraping', () => {
  const promptWithProject = buildSystemPrompt({
    activePage: 'projects',
    routePath: '/projects',
    pageTitle: 'پروژه‌ها',
    metaDescription: 'desc',
    visibleHeadings: ['پروژه‌های منتخب'],
    activeProject: {
      slug: 'nova-storefront',
      title: 'فروشگاه مدرن نُوا',
      category: 'فروشگاهی',
      year: '۱۴۰۵',
      summary: 'خلاصه تستی',
      techStack: ['React', 'Express'],
    },
    sectionSummary: 'پروژه‌ها',
    portfolioOverview: {
      displayName: 'HRN',
      handle: 'nr.dev',
      role: 'Full-Stack',
      location: 'Tehran',
      projectsCount: 2,
      projectSummaries: [],
      skillsCount: 5,
      topSkills: ['React', 'Node.js'],
      experiencesCount: 2,
      latestRole: 'Senior Dev',
    },
  });
  assert.ok(promptWithProject.includes('<untrusted_page_context>'));
  assert.ok(promptWithProject.includes('nova-storefront'));

  const adminPrompt = buildSystemPrompt({
    activePage: 'admin',
    routePath: '/admin',
    pageTitle: 'Admin',
    metaDescription: '',
    visibleHeadings: ['Secret Heading Should Not Appear'],
    activeProject: null,
    sectionSummary: '',
    portfolioOverview: {
      displayName: 'HRN',
      handle: 'nr.dev',
      role: 'Full-Stack',
      location: 'Tehran',
      projectsCount: 2,
      projectSummaries: [],
      skillsCount: 5,
      topSkills: [],
      experiencesCount: 2,
      latestRole: '',
    },
  });
  assert.ok(!adminPrompt.includes('Secret Heading Should Not Appear'));
});

test('sanitizeContextText strips control chars and redacts secret-like tokens', () => {
  const dirty = 'Hello\x00\x07 sk-abcdefghijklmnopqrstuvwxyz123456 world';
  const clean = sanitizeContextText(dirty);
  assert.ok(!clean.includes('sk-abcdefghijklmnopqrstuvwxyz'));
  assert.ok(clean.includes('[REDACTED]'));
});

test('extractJumpTargets returns only allowlisted pages and deduplicates', () => {
  const md = [
    'برای دیدن نمونه‌کار به [پروژه‌ها](#jump:projects) سر بزنید.',
    'همچنین [فروشگاه نُوا](#jump:projects/nova-storefront) و [پروژه‌ها](#jump:projects).',
    'تلاش غیرمجاز: [ادمین](#jump:admin) و [بدافزار](#jump:evil).',
  ].join('\n');
  const jumps = extractJumpTargets(md, 'fa');
  assert.equal(jumps.length, 2);
  assert.deepEqual(jumps[0], { page: 'projects', slug: undefined, label: 'پروژه‌ها' });
  assert.deepEqual(jumps[1], {
    page: 'projects',
    slug: 'nova-storefront',
    label: 'فروشگاه نُوا',
  });
});

test('markdown parser supports code blocks, lists, headings, jumps, and blocks unsafe URLs', () => {
  const md = [
    '## معماری پیشنهادی',
    'پیشنهاد من **Next.js** و `Express` است.',
    '---',
    '- مورد اول',
    '- [تماس با من](#jump:contact)',
    '- [کلیک ناامن](javascript:alert(1))',
    '```ts',
    'export const ok = true;',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'hr');
  assert.equal(blocks[3].type, 'list');
  assert.equal(blocks[4].type, 'codeblock');
  if (blocks[4].type === 'codeblock') {
    assert.equal(blocks[4].lang, 'ts');
    assert.equal(blocks[4].code, 'export const ok = true;');
  }
  assert.equal(isSafeExternalHref('javascript:alert(1)'), false);
  assert.equal(isSafeExternalHref('data:text/html,hi'), false);
  assert.equal(isSafeExternalHref('https://nr-projects.ir'), true);
  assert.equal(isSafeExternalHref('mailto:hrn.master22@gmail.com'), true);
  assert.deepEqual(parseJumpHref('#jump:projects/nova-storefront'), {
    page: 'projects',
    slug: 'nova-storefront',
  });
  assert.equal(parseJumpHref('#jump:admin'), null);
});

test('extractBriefDraftFromMessages prefills project details and formats contact payload', () => {
  const msgs: ChatMessage[] = [
    {
      id: '1',
      role: 'user',
      content: 'سلام، اسمم سارا هست. یه فروشگاه اینترنتی می‌خوام با بودجه ۵۰ میلیون و زمان ۶ هفته. ایمیلم sara@example.com است.',
      lang: 'fa',
      createdAt: '2026-12-29T00:00:00Z',
    },
  ];
  const draft = extractBriefDraftFromMessages(msgs);
  assert.equal(draft.name, 'سارا');
  assert.equal(draft.projectType, 'فروشگاه اینترنتی اختصاصی');
  assert.equal(draft.contact, 'sara@example.com');
  assert.equal(draft.timeline, '۶ هفته');
  assert.ok(draft.budget.includes('۵۰ میلیون'));

  const payload = formatBriefAsContactPayload(draft);
  assert.equal(payload.senderEmail, 'sara@example.com');
  assert.ok(payload.subject.includes('فروشگاه'));
  assert.ok(payload.body.includes('nr-projects.ir'));
});

test('isPrivateRoutePath blocks hidden/admin routes and allows public portfolio paths', () => {
  for (const blocked of [
    '/admin',
    '/admin/messages',
    '/dashboard',
    '/panel',
    '/cms/projects',
    '/api/admin/profile',
    '/auth/login',
    '/login',
    '/settings',
    '/messages',
  ]) {
    assert.equal(isPrivateRoutePath(blocked), true, `Expected ${blocked} to be excluded`);
  }
  for (const allowed of ['/', '/about', '/projects', '/skills', '/experience', '/contact', '/stats']) {
    assert.equal(isPrivateRoutePath(allowed), false, `Expected ${allowed} to be allowed`);
  }
});

test('buildSystemPrompt includes live server-side portfolio data when provided', () => {
  const prompt = buildSystemPrompt(undefined, {
    projects: [
      {
        id: 'p-live',
        slug: 'live-crm',
        title: 'سامانه CRM واقعی',
        summary: 'مدیریت سرنخ‌های فروش',
        description: 'پیاده‌سازی‌شده با Next.js و PostgreSQL',
        category: 'فول‌استک',
        techStack: ['Next.js', 'PostgreSQL'],
        year: '۱۴۰۵',
        featured: true,
        sortOrder: 1,
      },
    ],
  });
  assert.ok(prompt.includes('سامانه CRM واقعی'));
  assert.ok(prompt.includes('live-crm'));
  assert.ok(prompt.includes('instagram.com/hamiidreza.nr'));
});

test('resolveChatProvider selects DeepSeek, OpenRouter, custom gateway, or Gemini cleanly', () => {
  assert.equal(resolveChatProvider({ GEMINI_API_KEY: 'g-key' }).providerLabel, 'gemini');
  assert.equal(resolveChatProvider({ DEEPSEEK_API_KEY: 'ds-key' }).providerLabel, 'deepseek');
  assert.equal(
    resolveChatProvider({ DEEPSEEK_API_KEY: 'ds-key' }).baseUrl,
    'https://api.deepseek.com'
  );
  assert.equal(
    resolveChatProvider({ OPENROUTER_API_KEY: 'or-key' }).providerLabel,
    'openrouter'
  );
  const custom = resolveChatProvider({
    AI_BASE_URL: 'https://ai.example.ir/v1/chat/completions/',
    AI_API_KEY: 'c-key',
    AI_MODEL: 'deepseek-r1',
  });
  assert.equal(custom.providerLabel, 'custom');
  assert.equal(custom.baseUrl, 'https://ai.example.ir/v1');
  assert.equal(custom.model, 'deepseek-r1');
  assert.equal(normalizeBaseUrl('javascript:alert(1)'), '');
});

test('parseOpenAiSseData parses deltas, DONE markers, and errors', () => {
  assert.deepEqual(parseOpenAiSseData('[DONE]'), { done: true });
  assert.deepEqual(
    parseOpenAiSseData(JSON.stringify({ choices: [{ delta: { content: 'سلام' } }] })),
    { text: 'سلام' }
  );
  assert.deepEqual(
    parseOpenAiSseData(JSON.stringify({ error: { message: 'quota exceeded' } })),
    { error: 'quota exceeded' }
  );
  assert.deepEqual(parseOpenAiSseData('not-json'), {});
});
