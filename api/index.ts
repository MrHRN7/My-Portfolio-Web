import compression from 'compression';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import {
  DEFAULT_ADMIN_EMAIL,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  createSeedPortfolio,
  createSessionToken,
  deleteLocalImage,
  extractUploadedImageId,
  getAdminAuthStatus,
  getMessagesData,
  getPortfolioData,
  parseCookieHeader,
  readLocalImage,
  saveLocalImage,
  saveMessagesData,
  savePortfolioData,
  setAdminPassword,
  verifyAdminCredentials,
  verifySessionToken,
  type StoredExperience,
  type StoredMessage,
  type StoredProject,
  type StoredSkill,
} from './localStore.ts';
import { handleChatStatus, handleChatStream } from './chatHandler.ts';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const IS_PROD = process.env.NODE_ENV === 'production';

app.use(
  helmet({
    contentSecurityPolicy: IS_PROD
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
            mediaSrc: ["'self'", 'blob:'],
            fontSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
          },
        }
      : false,
    crossOriginEmbedderPolicy: IS_PROD ? { policy: 'credentialless' } : false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    frameguard: IS_PROD ? { action: 'deny' } : false,
    hsts: IS_PROD ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

app.get('/.well-known/security.txt', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(
    [
      'Contact: mailto:hrn.master22@gmail.com',
      'Expires: 2027-12-27T00:00:00.000Z',
      'Preferred-Languages: fa, en',
      'Canonical: https://nr-projects.ir/.well-known/security.txt',
      '',
    ].join('\n')
  );
});

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  next();
});

app.use(
  compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.path.startsWith('/api/project-image/')) return false;
      if (req.path === '/api/chat') return false;
      return compression.filter(req, res);
    },
  })
);

const imageUploadJsonParser = express.json({ limit: '4mb' });
const defaultJsonParser = express.json({ limit: '64kb' });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/api/admin/projects/image' && req.method === 'POST') {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً ۱۵ دقیقه دیگر تلاش کنید.' },
});

const strictLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'درخواست‌های شما موقتاً محدود شده است. لطفاً چند دقیقه دیگر تلاش کنید.' },
});

const githubLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'سقف درخواست آمار گیت‌هاب موقتاً پر شده است. لطفاً کمی بعد تلاش کنید.' },
});

const chatLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  keyGenerator: (req) => req.ip || 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    error: 'تعداد پیام‌های ارسالی از این IP موقتاً زیاد شده است. لطفاً چند دقیقه دیگر تلاش کنید.',
  },
});

const chatBurstLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 8,
  keyGenerator: (req) => req.ip || 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    error: 'سرعت ارسال پیام‌ها زیاد است. لطفاً کمی صبر کنید و دوباره امتحان کنید.',
  },
});

app.use('/api', apiLimiter);

function getExpectedHost(req: Request): string {
  const forwarded = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  return (forwarded || String(req.headers.host || '')).toLowerCase();
}

function isSameOriginRequest(req: Request): boolean {
  const expectedHost = getExpectedHost(req);
  if (!expectedHost) return true;

  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim().length > 0) {
    try {
      return new URL(origin).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = req.headers.referer;
  if (typeof referer === 'string' && referer.trim().length > 0) {
    try {
      return new URL(referer).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  return true;
}

// Enforce same-origin (CSRF protection) and JSON Content-Type for mutating API routes
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isSameOriginRequest(req)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    res.status(415).json({ error: 'فرمت درخواست باید JSON باشد.' });
    return;
  }
  next();
});

app.use('/api/admin', (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

function sanitizeId(input: string, fallback = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || `${fallback}-${Date.now().toString(36)}`;
}

function sanitizeUrl(raw?: string): string {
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

function sanitizeExternalUrl(raw?: string): string {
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

function safeExternalUrlHtml(raw: string): string {
  const clean = sanitizeExternalUrl(raw);
  return clean ? escapeHtml(clean) : '';
}

function safeAllowedHttpsUrl(raw: string, allowedHosts: string[]): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return '';
    if (!allowedHosts.includes(parsed.hostname.toLowerCase())) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

function clearSessionCookie(req: Request, res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
  });
}

function getAuthenticatedAdmin(req: Request): { email: string } | null {
  const cookies = parseCookieHeader(req.headers.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = getAuthenticatedAdmin(req);
  if (!session) {
    res.status(401).json({ error: 'برای انجام این عملیات ابتدا وارد پنل مدیریت شوید.' });
    return;
  }
  next();
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'portfolio-api-local',
    timestamp: new Date().toISOString(),
  });
});

// Public portfolio content from local storage (zero external dependencies)
app.get('/api/portfolio', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const data = getPortfolioData();
  res.json({
    ok: true,
    hasProfile: true,
    hasStats: true,
    failedKeys: [],
    profile: data.profile,
    projects: data.projects,
    skills: data.skills,
    experiences: data.experiences,
    stats: data.stats,
    fetchedAt: new Date().toISOString(),
  });
});

// Serve locally uploaded project cover images
const ALLOWED_IMAGE_MIME = new Set(['image/webp', 'image/jpeg', 'image/png']);
const PROJECT_IMAGE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function matchesImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

app.get('/api/project-image/:imageId', (req: Request, res: Response) => {
  const imageId = String(req.params.imageId || '');
  if (!PROJECT_IMAGE_ID_REGEX.test(imageId)) {
    res.status(400).json({ error: 'شناسه تصویر نامعتبر است.' });
    return;
  }

  const found = readLocalImage(imageId);
  if (!found) {
    res.status(404).json({ error: 'تصویر یافت نشد.' });
    return;
  }

  res.setHeader('Content-Type', found.contentType);
  res.setHeader('Content-Length', String(found.buffer.length));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'");
  res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  res.send(found.buffer);
});

// Increment public counters locally
const statSchema = z.object({
  field: z.enum(['totalVisits', 'profileLikes', 'resumeDownloads']),
});

app.post('/api/stats/increment', strictLimiter, (req: Request, res: Response) => {
  const parsed = statSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'فیلد نامعتبر است.' });
    return;
  }
  const db = getPortfolioData();
  db.stats[parsed.data.field] = Math.max(0, Number(db.stats[parsed.data.field] || 0)) + 1;
  db.stats.updatedAt = new Date().toISOString();
  savePortfolioData(db);
  res.json({ ok: true, stats: db.stats });
});

// Contact form validation & local storage
const contactSchema = z.object({
  senderName: z.string().trim().min(2, 'نام باید حداقل ۲ کاراکتر باشد.').max(120),
  senderEmail: z.string().trim().email('ایمیل واردشده معتبر نیست.').max(160),
  subject: z.string().trim().min(2, 'موضوع پیام باید حداقل ۲ کاراکتر باشد.').max(180),
  body: z.string().trim().min(5, 'متن پیام باید حداقل ۵ کاراکتر باشد.').max(3000),
  website: z.string().max(200).optional(),
});

function handleContactSubmit(req: Request, res: Response, persist: boolean): void {
  res.setHeader('Cache-Control', 'no-store');
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'اطلاعات فرم نامعتبر است.',
    });
    return;
  }

  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    res.status(400).json({ ok: false, error: 'درخواست نامعتبر است.' });
    return;
  }

  const stripCtl = (s: string, keepNewline = false) =>
    keepNewline
      ? s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim()
      : s.replace(/[\x00-\x1F\x7F]/g, '').trim();

  const sanitized = {
    senderName: stripCtl(parsed.data.senderName),
    senderEmail: stripCtl(parsed.data.senderEmail).toLowerCase(),
    subject: stripCtl(parsed.data.subject),
    body: stripCtl(parsed.data.body, true),
  };

  if (!persist) {
    res.json({ ok: true, sanitized });
    return;
  }

  const id = `msg-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}`;
  const messages = getMessagesData();
  const next: StoredMessage = {
    id,
    ...sanitized,
    status: 'unread',
    createdAt: new Date().toISOString(),
  };
  saveMessagesData([next, ...messages]);
  res.status(201).json({ ok: true, id });
}

app.post('/api/contact', strictLimiter, (req: Request, res: Response) => {
  handleContactSubmit(req, res, true);
});

app.post('/api/contact/validate', strictLimiter, (req: Request, res: Response) => {
  handleContactSubmit(req, res, false);
});

// Self-hosted Admin Authentication
app.get('/api/auth/session', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const status = getAdminAuthStatus();
  const session = getAuthenticatedAdmin(req);
  res.json({
    authenticated: Boolean(session),
    user: session ? { email: session.email } : null,
    adminEmail: session || status.setupRequired ? status.adminEmail : '',
    setupRequired: status.setupRequired,
    managedByEnv: status.managedByEnv,
  });
});

const setupSchema = z.object({
  password: z
    .string()
    .min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد.')
    .max(128)
    .refine((val) => val.trim().length >= 8, 'رمز عبور نباید فقط شامل فاصله باشد.'),
});

app.post('/api/auth/setup', authLimiter, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const status = getAdminAuthStatus();
  if (!status.setupRequired) {
    res.status(409).json({ error: 'رمز عبور مدیریت قبلاً تنظیم شده است.' });
    return;
  }
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'رمز عبور نامعتبر است.' });
    return;
  }
  setAdminPassword(parsed.data.password);
  const token = createSessionToken(DEFAULT_ADMIN_EMAIL);
  setSessionCookie(req, res, token);
  res.status(201).json({
    ok: true,
    user: { email: DEFAULT_ADMIN_EMAIL },
  });
});

const loginSchema = z.object({
  email: z.string().trim().email('ایمیل واردشده معتبر نیست.').max(160),
  password: z.string().min(1, 'رمز عبور را وارد کنید.').max(128),
});

app.post('/api/auth/login', authLimiter, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const status = getAdminAuthStatus();
  if (status.setupRequired) {
    res.status(400).json({ error: 'ابتدا رمز عبور پنل مدیریت را تعریف کنید.' });
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'اطلاعات ورود نامعتبر است.' });
    return;
  }
  if (!verifyAdminCredentials(parsed.data.email, parsed.data.password)) {
    res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه است.' });
    return;
  }
  const token = createSessionToken(DEFAULT_ADMIN_EMAIL);
  setSessionCookie(req, res, token);
  res.json({
    ok: true,
    user: { email: DEFAULT_ADMIN_EMAIL },
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'رمز عبور فعلی را وارد کنید.').max(128),
  newPassword: z
    .string()
    .min(8, 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد.')
    .max(128)
    .refine((val) => val.trim().length >= 8, 'رمز عبور جدید نباید فقط شامل فاصله باشد.'),
});

app.post('/api/auth/change-password', authLimiter, requireAdmin, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const status = getAdminAuthStatus();
  if (status.managedByEnv) {
    res.status(400).json({
      error: 'رمز عبور از طریق متغیر محیطی ADMIN_PASSWORD در پنل لیارا مدیریت می‌شود و از همان‌جا قابل تغییر است.',
    });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'اطلاعات نامعتبر است.' });
    return;
  }
  if (!verifyAdminCredentials(DEFAULT_ADMIN_EMAIL, parsed.data.currentPassword)) {
    res.status(401).json({ error: 'رمز عبور فعلی اشتباه است.' });
    return;
  }
  setAdminPassword(parsed.data.newPassword);
  const freshToken = createSessionToken(DEFAULT_ADMIN_EMAIL);
  setSessionCookie(req, res, freshToken);
  res.json({ ok: true });
});

// Admin CRUD APIs (protected by signed HttpOnly session cookie)
const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  handle: z.string().trim().min(1).max(60),
  role: z.string().trim().min(1).max(120),
  headline: z.string().trim().min(1).max(200),
  shortBio: z.string().trim().min(1).max(1200),
  aboutParagraphs: z.array(z.string().trim().min(1).max(1500)).min(1).max(10),
  email: z.string().trim().email().max(160),
  location: z.string().trim().max(120).optional().default(''),
  githubUsername: z.string().trim().max(39).optional().default(''),
  linkedinUrl: z.string().max(300).optional().default(''),
  telegramUrl: z.string().max(300).optional().default(''),
  resumeUrl: z.string().max(400).optional().default(''),
});

app.put('/api/admin/profile', requireAdmin, (req: Request, res: Response) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'اطلاعات پروفایل نامعتبر است.' });
    return;
  }
  const db = getPortfolioData();
  db.profile = {
    ...parsed.data,
    email: parsed.data.email.toLowerCase(),
    githubUsername: parsed.data.githubUsername.replace(/[^a-zA-Z0-9-]/g, '').replace(/^-+|-+$/g, ''),
    linkedinUrl: sanitizeExternalUrl(parsed.data.linkedinUrl).slice(0, 300),
    telegramUrl: sanitizeExternalUrl(parsed.data.telegramUrl).slice(0, 300),
    resumeUrl: sanitizeExternalUrl(parsed.data.resumeUrl).slice(0, 400),
    updatedAt: new Date().toISOString(),
  };
  savePortfolioData(db);
  res.json({ ok: true, profile: db.profile });
});

const uploadImageSchema = z.object({
  contentType: z.enum(['image/webp', 'image/jpeg', 'image/png']),
  dataBase64: z.string().min(50).max(2800000).regex(/^[A-Za-z0-9+/=]+$/),
});

app.post('/api/admin/projects/image', requireAdmin, imageUploadJsonParser, (req: Request, res: Response) => {
  const parsed = uploadImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'فرمت یا حجم تصویر نامعتبر است.' });
    return;
  }
  const { contentType, dataBase64 } = parsed.data;
  if (!ALLOWED_IMAGE_MIME.has(contentType)) {
    res.status(400).json({ error: 'فرمت تصویر پشتیبانی نمی‌شود.' });
    return;
  }
  const buffer = Buffer.from(dataBase64, 'base64');
  if (buffer.length > 2 * 1024 * 1024) {
    res.status(413).json({ error: 'حجم تصویر پس از فشرده‌سازی نباید بیش از ۲ مگابایت باشد.' });
    return;
  }
  if (!matchesImageMagicBytes(buffer, contentType)) {
    res.status(422).json({ error: 'محتوای فایل تصویر معتبر نیست.' });
    return;
  }

  const imageId = `img-${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}`;
  saveLocalImage(imageId, buffer, contentType);
  res.status(201).json({
    ok: true,
    url: `/api/project-image/${imageId}`,
    approxKb: Math.max(1, Math.round(buffer.length / 1024)),
  });
});

app.delete('/api/admin/projects/image/:imageId', requireAdmin, (req: Request, res: Response) => {
  const imageId = String(req.params.imageId || '');
  if (!PROJECT_IMAGE_ID_REGEX.test(imageId)) {
    res.status(400).json({ error: 'شناسه تصویر نامعتبر است.' });
    return;
  }
  deleteLocalImage(imageId);
  res.json({ ok: true });
});

const projectSchema = z.object({
  id: z.string().max(128).optional().default(''),
  title: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(80).optional().default(''),
  summary: z.string().trim().min(1).max(300),
  description: z.string().trim().min(1).max(2500),
  category: z.string().trim().min(1).max(60),
  techStack: z.array(z.string().trim().max(50)).max(12).default([]),
  imageUrl: z.string().max(500).optional().default(''),
  liveUrl: z.string().max(400).optional().default(''),
  repoUrl: z.string().max(400).optional().default(''),
  year: z.string().trim().min(1).max(12),
  featured: z.boolean().default(false),
  sortOrder: z.number().min(0).max(10000).default(1),
});

app.post('/api/admin/projects', requireAdmin, (req: Request, res: Response) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'اطلاعات پروژه نامعتبر است.' });
    return;
  }
  const slug = sanitizeId(parsed.data.slug || parsed.data.id, 'proj');
  const id = sanitizeId(parsed.data.id || slug, 'proj');
  const techStack = parsed.data.techStack.filter(Boolean).slice(0, 12);

  const item: StoredProject = {
    id,
    title: parsed.data.title,
    slug,
    summary: parsed.data.summary,
    description: parsed.data.description,
    category: parsed.data.category,
    techStack: techStack.length > 0 ? techStack : ['Web'],
    imageUrl: sanitizeUrl(parsed.data.imageUrl).slice(0, 500),
    liveUrl: sanitizeExternalUrl(parsed.data.liveUrl).slice(0, 400),
    repoUrl: sanitizeExternalUrl(parsed.data.repoUrl).slice(0, 400),
    year: parsed.data.year,
    featured: parsed.data.featured,
    sortOrder: Math.round(parsed.data.sortOrder),
    updatedAt: new Date().toISOString(),
  };

  const db = getPortfolioData();
  const idx = db.projects.findIndex((p) => p.id === id);
  const previousImageId = idx >= 0 ? extractUploadedImageId(db.projects[idx].imageUrl) : null;
  if (idx >= 0) {
    db.projects[idx] = item;
  } else {
    db.projects.push(item);
  }
  savePortfolioData(db);

  const nextImageId = extractUploadedImageId(item.imageUrl);
  if (previousImageId && previousImageId !== nextImageId) {
    const stillUsed = db.projects.some((p) => extractUploadedImageId(p.imageUrl) === previousImageId);
    if (!stillUsed) {
      deleteLocalImage(previousImageId);
    }
  }
  res.json({ ok: true, id, project: item });
});

app.delete('/api/admin/projects/:id', requireAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const db = getPortfolioData();
  const target = db.projects.find((p) => p.id === id);
  if (!target) {
    res.status(404).json({ error: 'پروژه یافت نشد.' });
    return;
  }
  db.projects = db.projects.filter((p) => p.id !== id);
  savePortfolioData(db);
  const imgId = extractUploadedImageId(target.imageUrl);
  if (imgId) {
    deleteLocalImage(imgId);
  }
  res.json({ ok: true });
});

const skillSchema = z.object({
  id: z.string().max(128).optional().default(''),
  name: z.string().trim().min(1).max(80),
  category: z.enum(['frontend', 'backend', 'database', 'devops', 'tools']),
  proficiency: z.number().min(1).max(100),
  note: z.string().trim().max(160).optional().default(''),
  sortOrder: z.number().min(0).max(10000).default(1),
});

app.post('/api/admin/skills', requireAdmin, (req: Request, res: Response) => {
  const parsed = skillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'اطلاعات مهارت نامعتبر است.' });
    return;
  }
  const id = sanitizeId(parsed.data.id || parsed.data.name, 'sk');
  const item: StoredSkill = {
    id,
    name: parsed.data.name,
    category: parsed.data.category,
    proficiency: Math.round(parsed.data.proficiency),
    note: parsed.data.note,
    sortOrder: Math.round(parsed.data.sortOrder),
  };
  const db = getPortfolioData();
  const idx = db.skills.findIndex((s) => s.id === id);
  if (idx >= 0) {
    db.skills[idx] = item;
  } else {
    db.skills.push(item);
  }
  savePortfolioData(db);
  res.json({ ok: true, id, skill: item });
});

app.delete('/api/admin/skills/:id', requireAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const db = getPortfolioData();
  const before = db.skills.length;
  db.skills = db.skills.filter((s) => s.id !== id);
  if (db.skills.length === before) {
    res.status(404).json({ error: 'مهارت یافت نشد.' });
    return;
  }
  savePortfolioData(db);
  res.json({ ok: true });
});

const experienceSchema = z.object({
  id: z.string().max(128).optional().default(''),
  role: z.string().trim().min(1).max(120),
  company: z.string().trim().min(1).max(120),
  period: z.string().trim().min(1).max(80),
  location: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().min(1).max(1200),
  highlights: z.array(z.string().trim().max(300)).max(10).default([]),
  current: z.boolean().default(false),
  sortOrder: z.number().min(0).max(10000).default(1),
});

app.post('/api/admin/experiences', requireAdmin, (req: Request, res: Response) => {
  const parsed = experienceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'اطلاعات سابقه کاری نامعتبر است.' });
    return;
  }
  const id = sanitizeId(parsed.data.id || `${parsed.data.company}-${parsed.data.role}`, 'exp');
  const item: StoredExperience = {
    id,
    role: parsed.data.role,
    company: parsed.data.company,
    period: parsed.data.period,
    location: parsed.data.location,
    description: parsed.data.description,
    highlights: parsed.data.highlights.filter(Boolean).slice(0, 10),
    current: parsed.data.current,
    sortOrder: Math.round(parsed.data.sortOrder),
  };
  const db = getPortfolioData();
  const idx = db.experiences.findIndex((e) => e.id === id);
  if (idx >= 0) {
    db.experiences[idx] = item;
  } else {
    db.experiences.push(item);
  }
  savePortfolioData(db);
  res.json({ ok: true, id, experience: item });
});

app.delete('/api/admin/experiences/:id', requireAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const db = getPortfolioData();
  const before = db.experiences.length;
  db.experiences = db.experiences.filter((e) => e.id !== id);
  if (db.experiences.length === before) {
    res.status(404).json({ error: 'سابقه کاری یافت نشد.' });
    return;
  }
  savePortfolioData(db);
  res.json({ ok: true });
});

app.get('/api/admin/messages', requireAdmin, (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, messages: getMessagesData() });
});

const messageStatusSchema = z.object({
  status: z.enum(['unread', 'read', 'archived']),
});

app.patch('/api/admin/messages/:id', requireAdmin, (req: Request, res: Response) => {
  const parsed = messageStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'وضعیت پیام نامعتبر است.' });
    return;
  }
  const id = String(req.params.id || '');
  const messages = getMessagesData();
  const target = messages.find((m) => m.id === id);
  if (!target) {
    res.status(404).json({ error: 'پیام یافت نشد.' });
    return;
  }
  target.status = parsed.data.status;
  saveMessagesData(messages);
  res.json({ ok: true });
});

app.delete('/api/admin/messages/:id', requireAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const messages = getMessagesData();
  const next = messages.filter((m) => m.id !== id);
  if (next.length === messages.length) {
    res.status(404).json({ error: 'پیام یافت نشد.' });
    return;
  }
  saveMessagesData(next);
  res.json({ ok: true });
});

app.post('/api/admin/seed', requireAdmin, (_req: Request, res: Response) => {
  const seed = createSeedPortfolio();
  savePortfolioData(seed);
  res.json({ ok: true });
});

// Iran local clock endpoint
app.get('/api/time', (_req: Request, res: Response) => {
  const now = new Date();
  const timeStr = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const dateStr = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);

  res.json({
    iso: now.toISOString(),
    timezone: 'Asia/Tehran',
    time: timeStr,
    date: dateStr,
  });
});

// Optional live GitHub stats proxy (gracefully fails on restricted networks without breaking the site)
interface GitHubCacheEntry {
  timestamp: number;
  payload: Record<string, unknown>;
}
const githubCache = new Map<string, GitHubCacheEntry>();
const GITHUB_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_GITHUB_CACHE_ENTRIES = 50;

function setGitHubCache(key: string, payload: Record<string, unknown>) {
  const now = Date.now();
  for (const [k, entry] of githubCache.entries()) {
    if (now - entry.timestamp >= GITHUB_CACHE_TTL_MS) {
      githubCache.delete(k);
    }
  }
  if (githubCache.size >= MAX_GITHUB_CACHE_ENTRIES) {
    const oldestKey = githubCache.keys().next().value;
    if (oldestKey) githubCache.delete(oldestKey);
  }
  githubCache.set(key, { timestamp: now, payload });
}

app.get('/api/github-stats', githubLimiter, async (req: Request, res: Response) => {
  const rawUsername = typeof req.query.username === 'string' ? req.query.username.trim() : '';
  const usernameSchema = z
    .string()
    .min(1)
    .max(39)
    .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/);

  const parsed = usernameSchema.safeParse(rawUsername);
  if (!parsed.success || parsed.data.includes('--')) {
    res.status(400).json({ error: 'نام کاربری گیت‌هاب نامعتبر است.' });
    return;
  }

  const username = parsed.data.toLowerCase();
  const cached = githubCache.get(username);
  if (cached && Date.now() - cached.timestamp < GITHUB_CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
    res.json({ ...cached.payload, cached: true });
    return;
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'HRN-Portfolio-Backend',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const userUrl = `https://api.github.com/users/${encodeURIComponent(username)}`;
    const reposUrl = `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`;

    const [userResp, reposResp] = await Promise.all([
      fetch(userUrl, { headers, signal: AbortSignal.timeout(7000) }),
      fetch(reposUrl, { headers, signal: AbortSignal.timeout(7000) }),
    ]);

    if (userResp.status === 404) {
      res.status(404).json({ error: 'کاربر گیت‌هاب پیدا نشد.' });
      return;
    }

    if (!userResp.ok) {
      res.status(502).json({ error: 'دریافت اطلاعات از گیت‌هاب با خطا مواجه شد.' });
      return;
    }

    const userJson = (await userResp.json()) as {
      login: string;
      name: string | null;
      avatar_url: string;
      html_url: string;
      bio: string | null;
      public_repos: number;
      followers: number;
      following: number;
      created_at: string;
    };

    let totalStars = 0;
    let totalForks = 0;
    const langCounts = new Map<string, number>();
    let topRepos: Array<{
      name: string;
      description: string | null;
      html_url: string;
      stargazers_count: number;
      forks_count: number;
      language: string | null;
      updated_at: string;
    }> = [];

    if (reposResp.ok) {
      const repos = (await reposResp.json()) as Array<{
        name: string;
        description: string | null;
        html_url: string;
        stargazers_count: number;
        forks_count: number;
        language: string | null;
        updated_at: string;
        fork: boolean;
      }>;
      const nonForks = repos.filter((r) => !r.fork);
      for (const repo of nonForks) {
        totalStars += repo.stargazers_count || 0;
        totalForks += repo.forks_count || 0;
        if (repo.language) {
          langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
        }
      }
      topRepos = [...nonForks]
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 6)
        .map((r) => ({
          name: r.name,
          description: r.description,
          html_url: safeAllowedHttpsUrl(r.html_url, ['github.com']),
          stargazers_count: Math.max(0, Number(r.stargazers_count) || 0),
          forks_count: Math.max(0, Number(r.forks_count) || 0),
          language: r.language ? String(r.language).slice(0, 40) : null,
          updated_at: String(r.updated_at || ''),
        }));
    }

    const languages = [...langCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name: name.slice(0, 40), count }));

    const payload = {
      login: String(userJson.login || username),
      name: String(userJson.name || userJson.login || username).slice(0, 120),
      avatarUrl: safeAllowedHttpsUrl(userJson.avatar_url, ['avatars.githubusercontent.com']),
      profileUrl: safeAllowedHttpsUrl(userJson.html_url, ['github.com']),
      bio: userJson.bio ? String(userJson.bio).slice(0, 300) : null,
      publicRepos: Math.max(0, Number(userJson.public_repos) || 0),
      followers: Math.max(0, Number(userJson.followers) || 0),
      following: Math.max(0, Number(userJson.following) || 0),
      totalStars,
      totalForks,
      languages,
      topRepos,
      createdAt: String(userJson.created_at || ''),
      fetchedAt: new Date().toISOString(),
    };

    setGitHubCache(username, payload);
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
    res.json({ ...payload, cached: false });
  } catch {
    res.status(502).json({
      error: 'اتصال سرور به گیت‌هاب برقرار نشد (سایر بخش‌های سایت بدون نیاز به سرویس خارجی فعال هستند).',
    });
  }
});

// Printable resume download (zero external Google Fonts links)
const resumePayloadSchema = z.object({
  profile: z.object({
    displayName: z.string().max(120),
    handle: z.string().max(60),
    role: z.string().max(120),
    shortBio: z.string().max(1200),
    email: z.string().max(160),
    location: z.string().max(120).optional(),
    githubUsername: z.string().max(60).optional(),
    linkedinUrl: z.string().max(300).optional(),
  }),
  skills: z
    .array(
      z.object({
        name: z.string().max(80),
        category: z.string().max(40),
        proficiency: z.number().min(1).max(100),
      })
    )
    .max(60),
  experiences: z
    .array(
      z.object({
        role: z.string().max(120),
        company: z.string().max(120),
        period: z.string().max(80),
        description: z.string().max(1200),
        highlights: z.array(z.string().max(300)).max(10),
      })
    )
    .max(20),
  projects: z
    .array(
      z.object({
        title: z.string().max(120),
        summary: z.string().max(300),
        year: z.string().max(12),
        techStack: z.array(z.string().max(50)).max(12),
        liveUrl: z.string().max(400).optional(),
      })
    )
    .max(20),
});

app.post('/api/resume/download', strictLimiter, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const parsed = resumePayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'اطلاعات رزومه نامعتبر است.' });
    return;
  }

  const { profile, skills, experiences, projects } = parsed.data;
  const safeHandle = profile.handle.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'hrn';

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none';" />
<title>رزومه - ${escapeHtml(profile.displayName)}</title>
<style>
  body { font-family: Vazirmatn, Tahoma, system-ui, -apple-system, sans-serif; color: #18181b; background: #ffffff; max-width: 820px; margin: 0 auto; padding: 40px 28px; line-height: 1.75; }
  header { border-bottom: 2px solid #18181b; padding-bottom: 18px; margin-bottom: 28px; }
  h1 { margin: 0; font-size: 28px; }
  .role { color: #6d28d9; font-weight: 600; margin-top: 4px; }
  .meta { color: #52525b; font-size: 13px; margin-top: 10px; }
  h2 { font-size: 16px; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; margin-top: 28px; margin-bottom: 14px; color: #09090b; }
  .item { margin-bottom: 16px; }
  .item-title { font-weight: 700; font-size: 15px; }
  .item-sub { color: #52525b; font-size: 13px; }
  ul { margin: 6px 0 0; padding-right: 18px; }
  .skills { font-size: 13px; color: #27272a; }
  @media print { body { padding: 16px; } }
</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(profile.displayName)}</h1>
    <div class="role">${escapeHtml(profile.role)}</div>
    <div class="meta">
      ${escapeHtml(profile.email)}
      ${profile.location ? ` · ${escapeHtml(profile.location)}` : ''}
      ${profile.githubUsername ? ` · github.com/${escapeHtml(profile.githubUsername)}` : ''}
    </div>
  </header>
  <section>
    <h2>درباره من</h2>
    <p>${escapeHtml(profile.shortBio)}</p>
  </section>
  <section>
    <h2>سوابق کاری</h2>
    ${experiences
      .map(
        (exp) => `<div class="item">
      <div class="item-title">${escapeHtml(exp.role)} — ${escapeHtml(exp.company)}</div>
      <div class="item-sub">${escapeHtml(exp.period)}</div>
      <p>${escapeHtml(exp.description)}</p>
      ${exp.highlights.length ? `<ul>${exp.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>` : ''}
    </div>`
      )
      .join('')}
  </section>
  <section>
    <h2>پروژه‌های منتخب</h2>
    ${projects
      .map(
        (p) => `<div class="item">
      <div class="item-title">${escapeHtml(p.title)} (${escapeHtml(p.year)})</div>
      <div class="item-sub">${escapeHtml(p.techStack.join(' · '))}</div>
      <p>${escapeHtml(p.summary)}${safeExternalUrlHtml(p.liveUrl || '') ? ` — <a href="${safeExternalUrlHtml(p.liveUrl || '')}" target="_blank" rel="noopener noreferrer">مشاهده</a>` : ''}</p>
    </div>`
      )
      .join('')}
  </section>
  <section>
    <h2>مهارت‌ها و ابزارها</h2>
    <p class="skills">${escapeHtml(skills.map((s) => s.name).join(' · '))}</p>
  </section>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="resume-${safeHandle}.html"`);
  res.send(html);
});

// AI Sales & Portfolio Assistant proxy (server-side GEMINI_API_KEY only)
app.get('/api/chat/status', handleChatStatus);
app.post('/api/chat', chatLimiter, chatBurstLimiter, (req: Request, res: Response) => {
  void handleChatStream(req, res);
});

// Unknown API route JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'مسیر API یافت نشد.' });
});

// Safe Express error handler
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'بدنه JSON ارسالی نامعتبر است.' });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'حجم داده‌ی ارسالی بیش از حد مجاز است.' });
    return;
  }
  res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
    error: 'خطای داخلی سرور رخ داد.',
  });
});

export default app;
