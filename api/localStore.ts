import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredProfile {
  displayName: string;
  handle: string;
  role: string;
  headline: string;
  shortBio: string;
  aboutParagraphs: string[];
  email: string;
  location?: string;
  githubUsername?: string;
  linkedinUrl?: string;
  telegramUrl?: string;
  resumeUrl?: string;
  updatedAt: string;
}

export interface StoredProject {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  techStack: string[];
  imageUrl?: string;
  liveUrl?: string;
  repoUrl?: string;
  year: string;
  featured: boolean;
  sortOrder: number;
  updatedAt: string;
}

export type SkillCategory = 'frontend' | 'backend' | 'database' | 'devops' | 'tools';

export interface StoredSkill {
  id: string;
  name: string;
  category: SkillCategory;
  proficiency: number;
  note?: string;
  sortOrder: number;
}

export interface StoredExperience {
  id: string;
  role: string;
  company: string;
  period: string;
  location?: string;
  description: string;
  highlights: string[];
  current: boolean;
  sortOrder: number;
}

export interface StoredStats {
  totalVisits: number;
  profileLikes: number;
  resumeDownloads: number;
  updatedAt: string;
}

export type MessageStatus = 'unread' | 'read' | 'archived';

export interface StoredMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  status: MessageStatus;
  createdAt: string;
}

export interface PortfolioDatabase {
  profile: StoredProfile;
  projects: StoredProject[];
  skills: StoredSkill[];
  experiences: StoredExperience[];
  stats: StoredStats;
}

interface AuthStoreData {
  adminEmail: string;
  passwordSalt?: string;
  passwordHash?: string;
  sessionSecret: string;
  tokenVersion?: number;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');

export const DEFAULT_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'hrn.master22@gmail.com')
  .trim()
  .toLowerCase();

const IMAGE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function ensureDirs(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDirs();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function createSeedPortfolio(): PortfolioDatabase {
  const now = new Date().toISOString();
  return {
    profile: {
      displayName: 'توسعه‌دهنده فول‌استک | حمیدرضا نوری',
      handle: 'hrn.dev',
      role: 'توسعه‌دهنده فول‌استک',
      headline: 'روزها کدنویس، شب‌ها حل‌کننده‌ی مسئله!',
      shortBio:
        'من یک توسعه دهنده متعهد با تمرکز بر توسعه‌ی وب فول‌استک هستم. به ساخت راهکارهای وب واکنش‌گرا و سریع با تکنولوژی‌های مدرن مثل React، Next.js، TypeScript، Tailwind CSS، Node.js، Express و Firebase علاقه دارم و در کنار آن اصول DevOps و معماری تمیز را برای تحویل محصولاتی باکیفیت، مقیاس‌پذیر و کاربرمحور به کار می‌گیرم.',
      aboutParagraphs: [
        'از اولین روزی که یک خط کد توانست یک ایده‌ی خام را به یک ابزار واقعی و قابل لمس تبدیل کند، شیفته‌ی مهندسی نرم‌افزار شدم. برای من برنامه‌نویسی فقط نوشتن سینتکس نیست؛ طراحی تجربه‌ای روان، سریع و قابل اعتماد برای انسان‌ها است.',
        'بیشترین تمرکز من روی اکوسیستم جاوااسکریپت و تایپ‌اسکریپت است؛ از رابط‌های کاربری مینیمال و دقیق در React و Next.js گرفته تا APIهای امن، بهینه و مقیاس‌پذیر در Node.js، Express و پایگاه‌داده‌های مدرن.',
        'در پروژه‌ها همیشه به جزئیات ریز توجه می‌کنم: ساختار پوشه‌بندی تمیز، سرعت بارگذاری بالا، امنیت سمت سرور، دسترسی‌پذیری واقعی و طراحی واکنش‌گرا در موبایل و دسکتاپ. هر زمان که چالش جدیدی پیش بیاید، آن را فرصتی برای عمیق‌تر شدن در مهندسی نرم‌افزار می‌بینم.',
      ],
      email: 'hrn.master22@gmail.com',
      location: 'تهران، ایران',
      githubUsername: 'MrHRN7',
      linkedinUrl: 'https://linkedin.com/',
      telegramUrl: 'https://t.me/hamiidreza_nr',
      resumeUrl: '',
      updatedAt: now,
    },
    projects: [
      {
        id: 'proj-storefront',
        title: 'فروشگاه مدرن نُوا',
        slug: 'nova-storefront',
        summary:
          'بازطراحی کامل فروشگاه اینترنتی مدرن با سبد خرید لحظه‌ای، فیلتر سریع و تجربه‌ی خرید روان در موبایل.',
        description:
          'این پروژه یک فروشگاه اینترنتی فول‌استک با تمرکز بر سرعت بالا و رابط کاربری مینیمال است. مدیریت وضعیت سبد خرید، جستجوی آنی محصولات، احراز هویت امن کاربران و داشبورد مدیریت سفارش‌ها همگی با معماری ماژولار و تایپ‌اسکریپت پیاده‌سازی شده‌اند.',
        category: 'فروشگاهی',
        techStack: ['React', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Express'],
        imageUrl: '/src/assets/images/project_ecommerce_ui_1798172453289.jpg',
        liveUrl: 'https://github.com/',
        repoUrl: 'https://github.com/',
        year: '۱۴۰۵',
        featured: true,
        sortOrder: 1,
        updatedAt: now,
      },
      {
        id: 'proj-workspace',
        title: 'پورتفولیو و CMS شخصی',
        slug: 'hrn-portfolio-cms',
        summary:
          'همین وب‌سایت شخصی فارسی با طراحی مینیمال، پخش‌کننده‌ی موزیک داخلی و پنل مدیریت اختصاصی روی سرور ایران.',
        description:
          'پورتفولیویی سریع و دوپوسته (تاریک و روشن) با جهت‌گیری کاملاً فارسی (RTL)، فونت‌های محلی، پخش‌کننده‌ی موزیک بدون وابستگی خارجی، صندوق پیام‌های تماس امن و پنل مدیریت کامل محتوا برای ویرایش همه‌ی بخش‌ها و آپلود مستقیم تصاویر.',
        category: 'فرانت‌اند',
        techStack: ['React', 'Tailwind CSS', 'Express', 'TypeScript'],
        imageUrl: '/src/assets/images/project_workspace_setup_1798172452460.jpg',
        liveUrl: 'https://github.com/',
        repoUrl: 'https://github.com/',
        year: '۱۴۰۵',
        featured: true,
        sortOrder: 2,
        updatedAt: now,
      },
    ],
    skills: [
      { id: 'sk-react', name: 'React & Next.js', category: 'frontend', proficiency: 95, note: 'App Router, Hooks, Performance', sortOrder: 1 },
      { id: 'sk-ts', name: 'TypeScript', category: 'frontend', proficiency: 92, note: 'Strict typing & architecture', sortOrder: 2 },
      { id: 'sk-tw', name: 'Tailwind CSS', category: 'frontend', proficiency: 95, note: 'Design systems & RTL UI', sortOrder: 3 },
      { id: 'sk-node', name: 'Node.js & Express', category: 'backend', proficiency: 90, note: 'REST APIs, Middleware, Security', sortOrder: 4 },
      { id: 'sk-zod', name: 'API Validation & Auth', category: 'backend', proficiency: 88, note: 'Zod, Sessions, Rate Limiting', sortOrder: 5 },
      { id: 'sk-db', name: 'PostgreSQL / MongoDB', category: 'database', proficiency: 86, note: 'Data modeling & indexing', sortOrder: 6 },
      { id: 'sk-firebase', name: 'Firebase & Firestore', category: 'database', proficiency: 92, note: 'Security Rules, Real-time sync', sortOrder: 7 },
      { id: 'sk-docker', name: 'Docker & CI/CD', category: 'devops', proficiency: 78, note: 'Containers & automated deploy', sortOrder: 8 },
      { id: 'sk-git', name: 'Git & GitHub Actions', category: 'tools', proficiency: 92, note: 'Clean workflows & reviews', sortOrder: 9 },
      { id: 'sk-linux', name: 'Linux & Nginx', category: 'devops', proficiency: 80, note: 'Reverse proxy & SSL', sortOrder: 10 },
    ],
    experiences: [
      {
        id: 'exp-1',
        role: 'توسعه‌دهنده فول‌استک (ارشد)',
        company: 'استودیو نرم‌افزاری مستقل',
        period: '۱۴۰۳ تا اکنون',
        location: 'تهران / دورکاری',
        description:
          'طراحی و پیاده‌سازی سامانه‌های وب اختصاصی برای استارتاپ‌ها و کسب‌وکارهای دیجیتال با تمرکز بر معماری تمیز، امنیت بک‌اند و تجربه‌ی کاربری سریع.',
        highlights: [
          'کاهش زمان بارگذاری صفحات اصلی تا ۴۵ درصد از طریق بهینه‌سازی باندل و کش سمت سرور',
          'راه‌اندازی APIهای ایمن Express همراه با اعتبارسنجی Zod و محدودسازی هوشمند نرخ درخواست',
          'ساخت پنل‌های مدیریت محتوای اختصاصی برای ویرایش بی‌درنگ اطلاعات و آپلود مستقیم تصاویر',
        ],
        current: true,
        sortOrder: 1,
      },
      {
        id: 'exp-2',
        role: 'توسعه‌دهنده فرانت‌اند و API',
        company: 'تیم محصول دیجیتال',
        period: '۱۴۰۱ تا ۱۴۰۳',
        location: 'تهران',
        description:
          'همکاری نزدیک با طراحان رابط کاربری برای تبدیل طرح‌ها به کامپوننت‌های قابل استفاده‌ی مجدد در React و اتصال آن‌ها به سرویس‌های Node.js.',
        highlights: [
          'طراحی دیزاین سیستم داخلی با پشتیبانی کامل از حالت تاریک و روشن و RTL فارسی',
          'توسعه‌ی ماژول‌های جستجوی زنده، فیلترهای ترکیبی و داشبوردهای گزارش‌گیری',
        ],
        current: false,
        sortOrder: 2,
      },
    ],
    stats: {
      totalVisits: 9,
      profileLikes: 0,
      resumeDownloads: 0,
      updatedAt: now,
    },
  };
}

export function getPortfolioData(): PortfolioDatabase {
  const existing = readJsonSafe<PortfolioDatabase>(PORTFOLIO_FILE);
  if (
    existing &&
    existing.profile &&
    Array.isArray(existing.projects) &&
    Array.isArray(existing.skills) &&
    Array.isArray(existing.experiences) &&
    existing.stats
  ) {
    existing.projects.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    existing.skills.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    existing.experiences.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    return existing;
  }
  const seed = createSeedPortfolio();
  writeJsonAtomic(PORTFOLIO_FILE, seed);
  return seed;
}

export function savePortfolioData(data: PortfolioDatabase): void {
  data.projects.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  data.skills.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  data.experiences.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  writeJsonAtomic(PORTFOLIO_FILE, data);
}

export function getMessagesData(): StoredMessage[] {
  const list = readJsonSafe<StoredMessage[]>(MESSAGES_FILE);
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function saveMessagesData(list: StoredMessage[]): void {
  writeJsonAtomic(MESSAGES_FILE, list.slice(0, 500));
}

// Local uploaded project images stored safely inside data/uploads/
export function saveLocalImage(
  imageId: string,
  buffer: Buffer,
  contentType: 'image/webp' | 'image/jpeg' | 'image/png'
): void {
  if (!IMAGE_ID_REGEX.test(imageId)) {
    throw new Error('شناسه تصویر نامعتبر است.');
  }
  ensureDirs();
  const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  const target = path.join(UPLOADS_DIR, `${imageId}.${ext}`);
  const metaTarget = path.join(UPLOADS_DIR, `${imageId}.json`);
  const tmpImg = `${target}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpImg, buffer);
  fs.renameSync(tmpImg, target);
  writeJsonAtomic(metaTarget, { contentType, ext, updatedAt: new Date().toISOString() });
}

export function readLocalImage(
  imageId: string
): { buffer: Buffer; contentType: string } | null {
  if (!IMAGE_ID_REGEX.test(imageId)) return null;
  const metaPath = path.resolve(path.join(UPLOADS_DIR, `${imageId}.json`));
  if (!metaPath.startsWith(UPLOADS_DIR + path.sep)) return null;
  const meta = readJsonSafe<{ contentType?: string; ext?: string }>(metaPath);
  if (!meta || !meta.contentType || !meta.ext) return null;
  if (!['png', 'jpg', 'webp'].includes(meta.ext)) return null;
  const imgPath = path.join(UPLOADS_DIR, `${imageId}.${meta.ext}`);
  const resolved = path.resolve(imgPath);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return {
    buffer: fs.readFileSync(resolved),
    contentType: meta.contentType,
  };
}

export function deleteLocalImage(imageId: string): void {
  if (!IMAGE_ID_REGEX.test(imageId)) return;
  const metaPath = path.resolve(path.join(UPLOADS_DIR, `${imageId}.json`));
  if (!metaPath.startsWith(UPLOADS_DIR + path.sep)) return;
  const meta = readJsonSafe<{ ext?: string }>(metaPath);
  if (meta?.ext && ['png', 'jpg', 'webp'].includes(meta.ext)) {
    const imgPath = path.join(UPLOADS_DIR, `${imageId}.${meta.ext}`);
    const resolved = path.resolve(imgPath);
    if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  }
  if (fs.existsSync(metaPath)) {
    fs.unlinkSync(metaPath);
  }
}

export function extractUploadedImageId(rawUrl?: string): string | null {
  const prefix = '/api/project-image/';
  const trimmed = (rawUrl || '').trim();
  if (!trimmed.startsWith(prefix)) return null;
  const id = trimmed.slice(prefix.length);
  return IMAGE_ID_REGEX.test(id) ? id : null;
}

// Self-hosted password authentication using Node.js scrypt + HMAC-SHA256 signed cookies
function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function getAuthStore(): AuthStoreData {
  const existing = readJsonSafe<AuthStoreData>(AUTH_FILE);
  if (existing && typeof existing.sessionSecret === 'string' && existing.sessionSecret.length >= 32) {
    return existing;
  }
  const initial: AuthStoreData = {
    adminEmail: DEFAULT_ADMIN_EMAIL,
    sessionSecret: (process.env.SESSION_SECRET || '').trim().length >= 32
      ? (process.env.SESSION_SECRET || '').trim()
      : crypto.randomBytes(32).toString('hex'),
    tokenVersion: 1,
    updatedAt: new Date().toISOString(),
  };
  writeJsonAtomic(AUTH_FILE, initial);
  return initial;
}

function getActiveSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 32) return envSecret;
  return getAuthStore().sessionSecret;
}

export function getAdminAuthStatus(): {
  adminEmail: string;
  setupRequired: boolean;
  managedByEnv: boolean;
} {
  const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
  const store = getAuthStore();
  const hasStoredPassword = Boolean(store.passwordHash && store.passwordSalt);
  return {
    adminEmail: DEFAULT_ADMIN_EMAIL,
    setupRequired: !envPassword && !hasStoredPassword,
    managedByEnv: Boolean(envPassword),
  };
}

export function setAdminPassword(newPassword: string): void {
  const store = getAuthStore();
  const salt = crypto.randomBytes(16).toString('hex');
  store.adminEmail = DEFAULT_ADMIN_EMAIL;
  store.passwordSalt = salt;
  store.passwordHash = hashPassword(newPassword, salt);
  store.tokenVersion = Math.max(1, Number(store.tokenVersion || 1)) + 1;
  if ((process.env.SESSION_SECRET || '').trim().length < 32) {
    store.sessionSecret = crypto.randomBytes(32).toString('hex');
  }
  store.updatedAt = new Date().toISOString();
  writeJsonAtomic(AUTH_FILE, store);
}

export function verifyAdminCredentials(emailInput: string, passwordInput: string): boolean {
  const normalizedEmail = emailInput.trim().toLowerCase();
  if (normalizedEmail !== DEFAULT_ADMIN_EMAIL) return false;

  // Allow password from environment variable first
  const envPassword = process.env.ADMIN_PASSWORD;
  if (envPassword && envPassword.length > 0) {
    const a = Buffer.from(passwordInput, 'utf8');
    const b = Buffer.from(envPassword, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const store = getAuthStore();
  if (!store.passwordHash || !store.passwordSalt) return false;
  const candidate = hashPassword(passwordInput, store.passwordSalt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(store.passwordHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const SESSION_COOKIE_NAME = 'hrn_admin_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function createSessionToken(email: string): string {
  const store = getAuthStore();
  const tokenVersion = Math.max(1, Number(store.tokenVersion || 1));
  const payload = Buffer.from(
    JSON.stringify({
      email,
      ver: tokenVersion,
      exp: Date.now() + SESSION_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getActiveSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { email: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getActiveSessionSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      ver?: number;
      exp?: number;
    };
    if (!parsed.email || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    const store = getAuthStore();
    const activeVersion = Math.max(1, Number(store.tokenVersion || 1));
    if (typeof parsed.ver === 'number' && parsed.ver !== activeVersion) {
      return null;
    }
    if (parsed.email.toLowerCase() !== DEFAULT_ADMIN_EMAIL) return null;
    return { email: parsed.email };
  } catch {
    return null;
  }
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

// Initialize data files on first import so first request is instant
getPortfolioData();
getAuthStore();
