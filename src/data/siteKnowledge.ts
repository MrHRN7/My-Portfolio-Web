import type { ExperienceItem, PageId, ProfileData, ProjectItem, SkillItem } from '../types/portfolio.ts';

export interface SiteRouteKnowledge {
  id: PageId;
  path: string;
  titleFa: string;
  titleEn: string;
  summaryFa: string;
  summaryEn: string;
  keyTopics: string[];
}

export interface ServiceOffering {
  id: string;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  descriptionEn: string;
  typicalStack: string[];
  estimatedTimeline: string;
  pricingPlaceholder: string;
}

export interface EngagementModel {
  id: string;
  nameFa: string;
  nameEn: string;
  bestForFa: string;
  bestForEn: string;
  pricingNote: string;
}

export interface KnowledgeFaq {
  questionFa: string;
  questionEn: string;
  answerFa: string;
  answerEn: string;
  relatedPage: PageId;
}

export const SITE_META = {
  domain: 'nr-projects.ir',
  canonicalUrl: 'https://nr-projects.ir/',
  brandHandle: 'nr-projects',
  ownerNameFa: 'حمیدرضا نوری',
  ownerNameEn: 'Hamidreza Nouri',
  roleFa: 'توسعه‌دهنده فول‌استک',
  roleEn: 'Full-Stack Web Developer',
  locationFa: 'تهران، ایران (همکاری ریموت با سراسر ایران و خارج)',
  locationEn: 'Tehran, Iran (available remotely)',
  primaryLanguage: 'fa',
  supportedLanguages: ['fa', 'en'] as const,
  contactChannels: {
    email: 'hrn.master22@gmail.com',
    telegram: 'https://t.me/hamiidreza_nr',
    instagram: 'https://instagram.com/hamiidreza.nr',
    github: 'https://github.com/MrHRN7',
  },
  // Fill these placeholders with real business metrics before production launch.
  businessPlaceholders: {
    hourlyRateRange: '[PLACEHOLDER: نرخ ساعتی یا رنج قیمت پروژه توسط صاحب سایت تکمیل شود]',
    avgResponseTime: '[PLACEHOLDER: میانگین زمان پاسخ‌گویی، مثلاً کمتر از ۲۴ ساعت کاری]',
    warrantyAndSla: '[PLACEHOLDER: شرایط پشتیبانی و SLA پس از تحویل توسط صاحب سایت تکمیل شود]',
    availabilityStatus: '[PLACEHOLDER: وضعیت پذیرش پروژه جدید برای ماه جاری]',
    verifiedClientMetrics: '[PLACEHOLDER: شاخص‌های واقعی پروژه‌های مشتریان (تبدیل، ترافیک، رضایت)]',
  },
} as const;

export const SITE_ROUTES: SiteRouteKnowledge[] = [
  {
    id: 'home',
    path: '/',
    titleFa: 'معرفی (صفحه اصلی)',
    titleEn: 'Home / Introduction',
    summaryFa:
      'صفحه اصلی پورتفولیو nr-projects شامل معرفی حمیدرضا نوری به عنوان توسعه‌دهنده فول‌استک، بیوگرافی کوتاه، دکمه‌های دسترسی سریع به نمونه‌کارها و تماس، لینک‌های شبکه‌های اجتماعی (تلگرام و اینستاگرام) و آمار زنده پورتفولیو.',
    summaryEn:
      'Main landing page introducing Hamidreza Nouri (nr-projects), a full-stack web developer, with quick CTAs to Projects and Contact, Telegram/Instagram links, and live portfolio metrics.',
    keyTopics: ['معرفی', 'بیوگرافی', 'آمار کلی', 'شروع همکاری'],
  },
  {
    id: 'about',
    path: '/about',
    titleFa: 'درباره من',
    titleEn: 'About Me',
    summaryFa:
      'روایت مسیر مهندسی نرم‌افزار حمیدرضا نوری، تمرکز روی اکوسیستم JavaScript/TypeScript، و سه ستون اصلی کاری: تمرکز فرانت‌اند (سریع، مینیمال، RTL و دوپوسته)، قدرت بک‌اند (APIهای امن Node.js/Express و اعتبارسنجی دقیق)، و پایداری و مقیاس (کش، محدودسازی نرخ درخواست و امنیت سمت سرور).',
    summaryEn:
      'Engineering background focused on JavaScript/TypeScript ecosystems across three pillars: fast RTL-first frontend craft, secure Node.js/Express backend APIs, and production reliability/scaling.',
    keyTopics: ['مسیر حرفه‌ای', 'فلسفه کدنویسی', 'فرانت‌اند', 'بک‌اند', 'پایداری'],
  },
  {
    id: 'projects',
    path: '/projects',
    titleFa: 'پروژه‌ها و نمونه‌کارها',
    titleEn: 'Projects & Case Studies',
    summaryFa:
      'مجموعه پروژه‌های منتخب با فیلتر دسته‌بندی (فول‌استک، فرانت‌اند، فروشگاهی، خدماتی، شرکتی، آموزشی) و مودال جزئیات کامل شامل توضیحات، استک فنی، لینک دمو و کد. محتوای زنده پروژه‌ها از پنل مدیریت و دیتابیس سایت بارگذاری می‌شود.',
    summaryEn:
      'Selected portfolio projects with category filters (Full-Stack, Frontend, E-Commerce, Service, Corporate, Educational) and interactive detail modals showing description, tech stack, live demo, and repository links.',
    keyTopics: ['نمونه‌کار', 'فروشگاهی', 'فول‌استک', 'فرانت‌اند', 'تکنولوژی‌ها'],
  },
  {
    id: 'skills',
    path: '/skills',
    titleFa: 'مهارت‌ها و ابزارها',
    titleEn: 'Skills & Tools',
    summaryFa:
      'فهرست دسته‌بندی‌شده مهارت‌های فنی (فرانت‌اند، بک‌اند، پایگاه‌داده، DevOps و سرور، ابزارها) به همراه درصد تسلط و توضیحات کاربردی مثل React & Next.js، TypeScript، Tailwind CSS، Node.js & Express، اعتبارسنجی Zod، PostgreSQL/MongoDB، Firebase/Firestore، Docker و Linux/Nginx.',
    summaryEn:
      'Categorized technical skills (Frontend, Backend, Database, DevOps & Server, Tools) including React & Next.js, TypeScript, Tailwind CSS, Node.js & Express, Zod validation & auth, PostgreSQL/MongoDB, Firebase/Firestore, Docker & CI/CD, Git, and Linux/Nginx.',
    keyTopics: ['React', 'Next.js', 'TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'MongoDB', 'Firebase', 'Docker', 'Nginx'],
  },
  {
    id: 'experience',
    path: '/experience',
    titleFa: 'تجربیات و سوابق کاری',
    titleEn: 'Experience',
    summaryFa:
      'سوابق حرفه‌ای شامل فعالیت به عنوان توسعه‌دهنده فول‌استک (ارشد) در استودیو نرم‌افزاری مستقل (۱۴۰۳ تا اکنون) و توسعه‌دهنده فرانت‌اند و API در تیم محصول دیجیتال (۱۴۰۱ تا ۱۴۰۳). تمرکز بر کاهش زمان بارگذاری تا ۴۵٪، APIهای امن Express و دیزاین سیستم RTL.',
    summaryEn:
      'Work history including Senior Full-Stack Developer at an independent software studio (1403–present) and Frontend & API Developer on a digital product team (1401–1403), highlighting 45% page-load speed gains, secure Express APIs, and RTL design systems.',
    keyTopics: ['سابقه کاری', 'بهینه‌سازی سرعت', 'امنیت API', 'دیزاین سیستم RTL'],
  },
  {
    id: 'contact',
    path: '/contact',
    titleFa: 'تماس با من و ثبت سفارش',
    titleEn: 'Contact & Project Inquiry',
    summaryFa:
      'فرم ارتباط مستقیم که پیام را با اعتبارسنجی Zod و محافظت ضداسپم در صندوق مدیریت سرور (`/api/contact`) ذخیره می‌کند، به همراه ایمیل مستقیم (hrn.master22@gmail.com)، گیت‌هاب، لینکدین و تلگرام.',
    summaryEn:
      'Direct contact form backed by `/api/contact` with validation and anti-spam protection, plus direct email (hrn.master22@gmail.com), GitHub, LinkedIn, and Telegram.',
    keyTopics: ['تماس', 'ارسال پیام', 'ثبت پروژه', 'ایمیل', 'تلگرام'],
  },
  {
    id: 'stats',
    path: '/stats',
    titleFa: 'آمار پورتفولیو و گیت‌هاب',
    titleEn: 'Portfolio & GitHub Stats',
    summaryFa:
      'نمایش آمار بازدید، پسند و دانلود رزومه پورتفولیو به همراه اتصال پروکسی زنده به گیت‌هاب (`@MrHRN7`) برای نمایش مخازن عمومی، ستاره‌ها، فورک‌ها و نمودار توزیع زبان‌ها.',
    summaryEn:
      'Displays live portfolio counters (visits, likes, resume downloads) and GitHub proxy statistics for `@MrHRN7` including repositories, stars, forks, and language breakdown.',
    keyTopics: ['آمار زنده', 'گیت‌هاب', 'مخازن متن‌باز'],
  },
];

export const SERVICE_OFFERINGS: ServiceOffering[] = [
  {
    id: 'fullstack-webapp',
    titleFa: 'توسعه اپلیکیشن و سامانه وب فول‌استک',
    titleEn: 'Custom Full-Stack Web Applications',
    descriptionFa:
      'طراحی و پیاده‌سازی سامانه‌های اختصاصی، پنل‌های مدیریت، داشبوردهای تحلیلی و پلتفرم‌های SaaS با معماری ماژولار، احراز هویت امن و عملکرد بالا.',
    descriptionEn:
      'End-to-end custom web apps, admin panels, analytics dashboards, and SaaS platforms with modular TypeScript architecture, secure auth, and fast performance.',
    typicalStack: ['React / Next.js', 'TypeScript', 'Tailwind CSS', 'Node.js / Express', 'PostgreSQL / MongoDB / Firebase'],
    estimatedTimeline: '[PLACEHOLDER: معمولاً بر اساس اسکوپ در جلسه کشف مشخص می‌شود — به طور عمومی ۴ تا ۱۲ هفته برای MVP]',
    pricingPlaceholder: '[PLACEHOLDER: قیمت دقیق پس از بررسی نیازمندی‌ها و اسکوپ فنی ارائه می‌شود]',
  },
  {
    id: 'ecommerce',
    titleFa: 'فروشگاه اینترنتی اختصاصی و مدرن',
    titleEn: 'Custom E-Commerce Storefronts',
    descriptionFa:
      'فروشگاه‌های سریع و موبایل‌محور با جستجو و فیلتر لحظه‌ای، سبد خرید روان، مدیریت سفارش‌ها و اتصال امن به درگاه پرداخت و پنل ادمین.',
    descriptionEn:
      'Mobile-first online stores with real-time search/filtering, smooth cart checkout, order management, and custom admin dashboards.',
    typicalStack: ['React / Next.js', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Express'],
    estimatedTimeline: '[PLACEHOLDER: معمولاً ۴ تا ۱۰ هفته بسته به امکانات درگاه، انبار و SEO]',
    pricingPlaceholder: '[PLACEHOLDER: رنج قیمت فروشگاه اختصاصی توسط صاحب سایت پر شود]',
  },
  {
    id: 'frontend-rtl',
    titleFa: 'طراحی رابط کاربری سریع، مینیمال و RTL فارسی',
    titleEn: 'High-Speed RTL Frontend & Design Systems',
    descriptionFa:
      'تبدیل طرح‌های Figma یا بازطراحی سایت‌های قدیمی به رابط‌های واکنش‌گرا با پشتیبانی حرفه‌ای از فارسی (RTL)، حالت تاریک/روشن، انیمیشن سبک و بهینه‌سازی Core Web Vitals.',
    descriptionEn:
      'Converting Figma designs or legacy sites into fast, accessible, responsive UIs with native Persian RTL typography, dark/light themes, and Core Web Vitals tuning.',
    typicalStack: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS'],
    estimatedTimeline: '[PLACEHOLDER: معمولاً ۲ تا ۵ هفته بسته به تعداد صفحات و کامپوننت‌ها]',
    pricingPlaceholder: '[PLACEHOLDER: رنج قیمت فرانت‌اند/دیزاین سیستم توسط صاحب سایت پر شود]',
  },
  {
    id: 'api-backend-cms',
    titleFa: 'طراحی API، امنیت بک‌اند و CMS اختصاصی',
    titleEn: 'Secure APIs, Backend Architecture & Custom CMS',
    descriptionFa:
      'ساخت REST APIهای تایپ‌امن با Node.js و Express، اعتبارسنجی Zod، احراز هویت ایمن، محدودسازی نرخ درخواست (Rate Limiting)، کش سرور و پنل مدیریت محتوای اختصاصی.',
    descriptionEn:
      'Building type-safe REST APIs with Node.js/Express, Zod validation, session/JWT security, rate limiting, server caching, and tailored CMS panels.',
    typicalStack: ['Node.js', 'Express', 'Zod', 'PostgreSQL / MongoDB', 'Docker / Nginx'],
    estimatedTimeline: '[PLACEHOLDER: معمولاً ۲ تا ۶ هفته بسته به تعداد ماژول‌ها و یکپارچه‌سازی‌ها]',
    pricingPlaceholder: '[PLACEHOLDER: رنج قیمت بک‌اند/API توسط صاحب سایت پر شود]',
  },
  {
    id: 'performance-deploy',
    titleFa: 'بهینه‌سازی سرعت، سئو فنی و استقرار (DevOps)',
    titleEn: 'Performance, Technical SEO & Deployment',
    descriptionFa:
      'افزایش سرعت بارگذاری (کاهش حجم باندل، کش سمت سرور)، پیکربندی Nginx/SSL/Docker، استقرار روی سرورهای ابری یا هاستینگ ایران (مثل لیارا) و سئو فنی.',
    descriptionEn:
      'Bundle optimization, server caching, Docker/Nginx/SSL deployment (including local cloud platforms such as Liara), and technical SEO fundamentals.',
    typicalStack: ['Docker', 'Linux', 'Nginx', 'CI/CD', 'GitHub Actions'],
    estimatedTimeline: '[PLACEHOLDER: معمولاً ۱ تا ۳ هفته بسته به وضعیت فعلی پروژه]',
    pricingPlaceholder: '[PLACEHOLDER: هزینه آدیت یا بهینه‌سازی توسط صاحب سایت پر شود]',
  },
];

export const ENGAGEMENT_MODELS: EngagementModel[] = [
  {
    id: 'fixed-scope',
    nameFa: 'پروژه‌ای با اسکوپ مشخص (Fixed-Scope)',
    nameEn: 'Fixed-Scope Project',
    bestForFa: 'مناسب پروژه‌های با محدوده و خروجی شفاف مثل سایت شرکتی، لندینگ، MVP مشخص یا فروشگاه استاندارد.',
    bestForEn: 'Best for well-defined deliverables such as a corporate site, custom landing page, clear MVP, or storefront.',
    pricingNote: '[PLACEHOLDER: برآورد دقیق پس از دریافت بریف و بررسی نیازمندی‌ها]',
  },
  {
    id: 'milestone-based',
    nameFa: 'فازبندی‌شده (Milestone-Based)',
    nameEn: 'Milestone-Based Delivery',
    bestForFa: 'مناسب اپلیکیشن‌های بزرگ‌تر که به صورت مرحله‌ای (کشف و معماری، فرانت‌اند، بک‌اند، تست و استقرار) تحویل و تسویه می‌شوند.',
    bestForEn: 'Ideal for larger web apps delivered and reviewed across clear milestones (discovery, UI, API, QA & deploy).',
    pricingNote: '[PLACEHOLDER: درصدبندی پرداخت هر فاز در قرارداد توافق می‌شود]',
  },
  {
    id: 'retainer-consulting',
    nameFa: 'همکاری مستمر / مشاوره فنی',
    nameEn: 'Ongoing Retainer & Technical Consulting',
    bestForFa: 'مناسب تیم‌ها و محصولاتی که به توسعه مداوم فیچر، رفع گلوگاه‌های پرفورمنس، بازبینی معماری یا پشتیبانی نیاز دارند.',
    bestForEn: 'For teams needing continuous feature development, performance tuning, architecture reviews, or maintenance.',
    pricingNote: '[PLACEHOLDER: شرایط قرارداد ماهانه یا ساعتی در جلسه معرفی تعیین می‌شود]',
  },
];

export const KNOWLEDGE_FAQS: KnowledgeFaq[] = [
  {
    questionFa: 'هزینه ساخت یک پروژه وب چقدر است؟',
    questionEn: 'How much does a web project cost?',
    answerFa:
      'در سایت nr-projects.ir قیمت ثابت عمومی درج نشده است؛ چون هزینه به عواملی مثل نوع محصول (سایت شرکتی، فروشگاهی، SaaS)، پیچیدگی بک‌اند و احراز هویت، طراحی UI اختصاصی، یکپارچه‌سازی با درگاه/سرویس‌های خارجی و ددلاین بستگی دارد. با ارسال یک بریف کوتاه یا جلسه بررسی نیازمندی‌ها، برآورد شفاف و فازبندی‌شده ارائه می‌شود.',
    answerEn:
      'nr-projects.ir does not publish fixed public prices because cost depends on scope (corporate site, e-commerce, SaaS), backend/auth complexity, custom UI/UX, third-party integrations, and timeline. Submit a brief for a tailored quote and milestone breakdown.',
    relatedPage: 'contact',
  },
  {
    questionFa: 'چطور می‌توانم سفارش پروژه ثبت کنم یا تماس بگیرم؟',
    questionEn: 'How can I start a project or get in touch?',
    answerFa:
      'از طریق همین فرم «ارسال بریف پروژه» داخل چت، یا بخش «تماس با من» (ایمیل hrn.master22@gmail.com) و تلگرام (@hamiidreza_nr) می‌توانید مستقیم پیام بفرستید.',
    answerEn:
      'You can use the inline "Send Project Brief" form right in this chat, visit the Contact section, email hrn.master22@gmail.com, or message on Telegram (@hamiidreza_nr).',
    relatedPage: 'contact',
  },
  {
    questionFa: 'آیا پروژه‌ها روی سرور ایران هم قابل استقرار هستند؟',
    questionEn: 'Can projects be deployed on Iranian servers or local cloud?',
    answerFa:
      'بله! همین پورتفولیو (nr-projects.ir) با معماری مستقل Node.js و Express و فونت‌های محلی پیاده‌سازی شده تا بدون وابستگی شکننده به سرویس‌های خارجی روی سرورهایی مثل لیارا و لینوکس/Nginx اجرا شود.',
    answerEn:
      'Yes! nr-projects.ir itself runs a self-hosted Node.js/Express stack with locally bundled fonts and zero fragile external dependencies, ready for Liara or Linux/Nginx hosting.',
    relatedPage: 'projects',
  },
  {
    questionFa: 'آیا سایت‌هایی که می‌سازید برای موبایل و سئو بهینه هستند؟',
    questionEn: 'Are the websites mobile-responsive and SEO-ready?',
    answerFa:
      'بله؛ تمرکز اصلی روی طراحی واکنش‌گرا (موبایل و دسکتاپ)، تایپوگرافی استاندارد RTL فارسی، سرعت بارگذاری بالا (کاهش حجم باندل و کش) و متادیتا/ساختار معنایی مناسب برای موتورهای جستجو است.',
    answerEn:
      'Yes. Projects prioritize responsive mobile/desktop layouts, native RTL typography, fast load times (bundle optimization and caching), and clean semantic metadata for technical SEO.',
    relatedPage: 'about',
  },
];

export function buildKnowledgeBaseText(liveData?: {
  profile?: ProfileData;
  projects?: ProjectItem[];
  skills?: SkillItem[];
  experiences?: ExperienceItem[];
}): string {
  const routesBlock = SITE_ROUTES.map(
    (r) => `- [${r.id}] ${r.titleFa} (${r.titleEn}, path: ${r.path}): ${r.summaryFa}`
  ).join('\n');

  const servicesBlock = SERVICE_OFFERINGS.map(
    (s) =>
      `- ${s.titleFa} (${s.titleEn}): ${s.descriptionFa} | استک رایج: ${s.typicalStack.join(', ')} | زمان تقریبی: ${s.estimatedTimeline} | قیمت: ${s.pricingPlaceholder}`
  ).join('\n');

  const engagementBlock = ENGAGEMENT_MODELS.map(
    (m) => `- ${m.nameFa}: ${m.bestForFa} | ${m.pricingNote}`
  ).join('\n');

  const faqBlock = KNOWLEDGE_FAQS.map(
    (f) => `- Q: ${f.questionFa}\n  A: ${f.answerFa} (بخش مرتبط: [${f.relatedPage}])`
  ).join('\n');

  const liveProjectsBlock =
    liveData?.projects && liveData.projects.length > 0
      ? liveData.projects
          .map(
            (p) =>
              `- [${p.slug}] «${p.title}» (${p.category} · ${p.year}): ${p.summary} | توضیحات: ${p.description} | استک: ${p.techStack.join(', ')}`
          )
          .join('\n')
      : '- پروژه‌های پیش‌فرض: فروشگاه مدرن نُوا (nova-storefront) و پورتفولیو و CMS شخصی (hrn-portfolio-cms).';

  const liveSkillsBlock =
    liveData?.skills && liveData.skills.length > 0
      ? liveData.skills
          .map((s) => `${s.name} (${s.category}, ${s.proficiency}%${s.note ? ` - ${s.note}` : ''})`)
          .join(' | ')
      : '';

  const liveExpBlock =
    liveData?.experiences && liveData.experiences.length > 0
      ? liveData.experiences
          .map(
            (e) =>
              `- ${e.role} @ ${e.company} (${e.period}): ${e.description} | دستاوردها: ${e.highlights.join('؛ ')}`
          )
          .join('\n')
      : '';

  return [
    `## هویت و اطلاعات پایه سایت (Verified Site Facts — ${SITE_META.domain})`,
    `- نام برند/هندل: ${liveData?.profile?.handle || SITE_META.brandHandle} | دامنه: ${SITE_META.domain}`,
    `- نام و نقش: ${liveData?.profile?.displayName || `${SITE_META.roleFa} | ${SITE_META.ownerNameFa}`}`,
    `- موقعیت: ${liveData?.profile?.location || SITE_META.locationFa}`,
    `- ایمیل: ${liveData?.profile?.email || SITE_META.contactChannels.email}`,
    `- تلگرام: ${liveData?.profile?.telegramUrl || SITE_META.contactChannels.telegram}`,
    `- اینستاگرام: ${SITE_META.contactChannels.instagram}`,
    `- گیت‌هاب: https://github.com/${liveData?.profile?.githubUsername || 'MrHRN7'}`,
    `- موارد تکمیل‌نشده (نباید حدس زده شوند):`,
    `  - نرخ/قیمت: ${SITE_META.businessPlaceholders.hourlyRateRange}`,
    `  - زمان پاسخ‌گویی: ${SITE_META.businessPlaceholders.avgResponseTime}`,
    `  - گارانتی/SLA: ${SITE_META.businessPlaceholders.warrantyAndSla}`,
    `  - ظرفیت ماه جاری: ${SITE_META.businessPlaceholders.availabilityStatus}`,
    '',
    '## صفحات و بخش‌های سایت (برای ارجاع دقیق و لینک پرش)',
    routesBlock,
    '',
    '## خدمات و قابلیت‌های قابل ارائه (مبتنی بر پورتفولیو)',
    servicesBlock,
    '',
    '## مدل‌های همکاری',
    engagementBlock,
    '',
    '## نمونه‌کارها / پروژه‌های فعلی',
    liveProjectsBlock,
    ...(liveSkillsBlock ? ['', '## مهارت‌های ثبت‌شده در سایت', liveSkillsBlock] : []),
    ...(liveExpBlock ? ['', '## سوابق کاری ثبت‌شده', liveExpBlock] : []),
    '',
    '## سوالات پرتکرار',
    faqBlock,
  ].join('\n');
}
