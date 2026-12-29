import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  Archive,
  Check,
  Database,
  ImagePlus,
  KeyRound,
  Loader2,
  LogOut,
  MailOpen,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PROJECT_CATEGORIES } from '../lib/defaultContent';
import {
  changeAdminPassword,
  loginAdmin,
  logoutAdmin,
  setupAdminPassword,
  type AdminUser,
} from '../lib/auth';
import {
  deleteExperience,
  deleteMessage,
  deleteProject,
  deleteSkill,
  deleteUploadedProjectImage,
  fetchAdminMessages,
  isValidEmailAddress,
  sanitizeExternalUrl,
  sanitizeId,
  sanitizeUrl,
  saveExperience,
  saveProfile,
  saveProject,
  saveSkill,
  seedDatabaseWithDefaults,
  updateMessageStatus,
  uploadProjectImage,
} from '../lib/portfolioService';
import type {
  ExperienceItem,
  MessageItem,
  MessageStatus,
  ProfileData,
  ProjectItem,
  SkillCategory,
  SkillItem,
} from '../types/portfolio';

type AdminTab = 'profile' | 'projects' | 'skills' | 'experience' | 'messages';
type MessageFilter = 'all' | MessageStatus;

const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  frontend: 'فرانت‌اند',
  backend: 'بک‌اند',
  database: 'پایگاه‌داده',
  devops: 'DevOps و سرور',
  tools: 'ابزارها',
};

const MESSAGE_STATUS_LABELS: Record<MessageStatus, string> = {
  unread: 'خوانده‌نشده',
  read: 'خوانده‌شده',
  archived: 'بایگانی',
};

const DEFAULT_TECH_STACK = 'React, TypeScript, Express';

interface AdminPanelProps {
  user: AdminUser | null;
  authReady: boolean;
  adminEmail: string;
  setupRequired: boolean;
  managedByEnv: boolean;
  onAuthChanged: () => void;
  seeded: boolean;
  profile: ProfileData;
  projects: ProjectItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  onRefresh: () => Promise<void>;
}

function formatPersianDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function createEmptyProjectForm(nextOrder: number) {
  return {
    id: '',
    title: '',
    slug: '',
    category: 'فول‌استک',
    year: '۱۴۰۵',
    summary: '',
    description: '',
    tech: DEFAULT_TECH_STACK,
    imageUrl: '',
    liveUrl: '',
    repoUrl: '',
    featured: true,
    sortOrder: nextOrder,
  };
}

function createEmptySkillForm(nextOrder: number) {
  return {
    id: '',
    name: '',
    category: 'frontend' as SkillCategory,
    proficiency: 85,
    note: '',
    sortOrder: nextOrder,
  };
}

function createEmptyExperienceForm(nextOrder: number) {
  return {
    id: '',
    role: '',
    company: '',
    period: '',
    location: '',
    description: '',
    highlights: '',
    current: false,
    sortOrder: nextOrder,
  };
}

export function AdminPanel({
  user,
  authReady,
  adminEmail,
  setupRequired,
  managedByEnv,
  onAuthChanged,
  seeded,
  profile,
  projects,
  skills,
  experiences,
  onRefresh,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('profile');
  const [authBusy, setAuthBusy] = useState(false);
  const [loginEmail, setLoginEmail] = useState(adminEmail);
  const [loginPassword, setLoginPassword] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Shared inline delete confirmation & per-item busy state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Editable Profile form
  const [pForm, setPForm] = useState<ProfileData>(profile);
  const [aboutText, setAboutText] = useState(profile.aboutParagraphs.join('\n\n'));
  const [savingProfile, setSavingProfile] = useState(false);
  const profileDirtyRef = useRef(false);

  // Messages inbox
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const [messageFilter, setMessageFilter] = useState<MessageFilter>('all');

  // Projects state
  const [projForm, setProjForm] = useState(() => createEmptyProjectForm(projects.length + 1));
  const [savingProject, setSavingProject] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadedImageKb, setUploadedImageKb] = useState<number | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const projectFormRef = useRef<HTMLFormElement | null>(null);
  const previousImageUrlRef = useRef<string>('');
  const pendingUploadedUrlsRef = useRef<Set<string>>(new Set());

  // Skills state
  const [skillForm, setSkillForm] = useState(() => createEmptySkillForm(skills.length + 1));
  const [savingSkill, setSavingSkill] = useState(false);
  const skillFormRef = useRef<HTMLFormElement | null>(null);

  // Experience state
  const [expForm, setExpForm] = useState(() => createEmptyExperienceForm(experiences.length + 1));
  const [savingExperience, setSavingExperience] = useState(false);
  const expFormRef = useRef<HTMLFormElement | null>(null);

  const isAdmin = Boolean(user);

  useEffect(() => {
    if (adminEmail) {
      setLoginEmail(adminEmail);
    }
  }, [adminEmail]);

  useEffect(() => {
    if (profileDirtyRef.current) return;
    setPForm(profile);
    setAboutText(profile.aboutParagraphs.join('\n\n'));
  }, [profile]);

  useEffect(() => {
    setPreviewBroken(false);
  }, [projForm.imageUrl]);

  useEffect(() => {
    setConfirmDeleteId(null);
  }, [tab]);

  // Keep default sortOrder synced when creating a new item (never overwrite while editing)
  useEffect(() => {
    setProjForm((prev) =>
      prev.id ? prev : { ...prev, sortOrder: Math.max(1, projects.length + 1) }
    );
  }, [projects.length]);

  useEffect(() => {
    setSkillForm((prev) =>
      prev.id ? prev : { ...prev, sortOrder: Math.max(1, skills.length + 1) }
    );
  }, [skills.length]);

  useEffect(() => {
    setExpForm((prev) =>
      prev.id ? prev : { ...prev, sortOrder: Math.max(1, experiences.length + 1) }
    );
  }, [experiences.length]);

  const formatFirestoreActionError = (err: unknown, fallback: string): string => {
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return fallback;
  };

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 6500);
  };

  const loadMessages = async (showToastOnError = true) => {
    setLoadingMessages(true);
    try {
      const list = await fetchAdminMessages();
      setMessages(list);
      setMessagesLoaded(true);
    } catch (err) {
      if (showToastOnError) {
        notify('err', formatFirestoreActionError(err, 'دریافت پیام‌ها از دیتابیس ناموفق بود.'));
      }
    } finally {
      setLoadingMessages(false);
    }
  };

  // Load messages once after admin auth so unread badge is accurate immediately
  useEffect(() => {
    if (!isAdmin) {
      setMessages([]);
      setMessagesLoaded(false);
      return;
    }
    if (!messagesLoaded) {
      void loadMessages(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  // Refetch when entering messages tab if not already loading
  useEffect(() => {
    if (!isAdmin || tab !== 'messages') return;
    if (!messagesLoaded) {
      void loadMessages(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, isAdmin]);

  const unreadCount = useMemo(
    () => messages.filter((m) => m.status === 'unread').length,
    [messages]
  );

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q))
    );
  }, [projects, projectSearch]);

  const filteredMessages = useMemo(() => {
    if (messageFilter === 'all') return messages;
    return messages.filter((m) => m.status === messageFilter);
  }, [messages, messageFilter]);

  const cleanupPendingUploads = async (keepUrl?: string) => {
    const urls = Array.from(pendingUploadedUrlsRef.current);
    pendingUploadedUrlsRef.current.clear();
    await Promise.all(
      urls.filter((u) => u && u !== keepUrl).map((u) => deleteUploadedProjectImage(u))
    );
  };

  const updatePForm = (patch: Partial<ProfileData>) => {
    profileDirtyRef.current = true;
    setPForm((prev) => ({ ...prev, ...patch }));
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (setupPassword.length < 8) {
      notify('err', 'رمز عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      notify('err', 'رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setAuthBusy(true);
    setFeedback(null);
    try {
      await setupAdminPassword(setupPassword);
      setSetupPassword('');
      setSetupConfirm('');
      onAuthChanged();
      notify('ok', 'رمز عبور مدیریت با موفقیت ثبت شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'تعریف رمز عبور ناموفق بود.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setFeedback(null);
    try {
      await loginAdmin(loginEmail, loginPassword);
      setLoginPassword('');
      onAuthChanged();
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'ورود ناموفق بود.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    onAuthChanged();
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify('err', 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      notify('err', 'رمز عبور جدید و تکرار آن یکسان نیستند.');
      return;
    }
    setChangingPassword(true);
    try {
      await changeAdminPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirm('');
      notify('ok', 'رمز عبور پنل مدیریت با موفقیت تغییر کرد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'تغییر رمز عبور ناموفق بود.'));
    } finally {
      setChangingPassword(false);
    }
  };

  const authInputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40';

  if (!authReady) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        در حال بررسی نشست کاربری...
      </div>
    );
  }

  if (!user && setupRequired) {
    return (
      <section className="animate-page-in py-14 max-w-md mx-auto space-y-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/15 text-violet-500 mx-auto inline-flex items-center justify-center">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
            تنظیم رمز عبور پنل مدیریت
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            برای اولین ورود، یک رمز عبور قوی برای ایمیل{' '}
            <span className="font-latin font-medium text-zinc-900 dark:text-white">{adminEmail}</span>{' '}
            انتخاب کنید. این مرحله فقط یک بار نمایش داده می‌شود.
          </p>
        </div>

        <form
          onSubmit={handleSetupSubmit}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4"
        >
          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            رمز عبور جدید (حداقل ۸ کاراکتر)
            <input
              type="password"
              dir="ltr"
              autoComplete="new-password"
              required
              minLength={8}
              className={`${authInputClass} font-latin`}
              value={setupPassword}
              onChange={(e) => setSetupPassword(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            تکرار رمز عبور جدید
            <input
              type="password"
              dir="ltr"
              autoComplete="new-password"
              required
              minLength={8}
              className={`${authInputClass} font-latin`}
              value={setupConfirm}
              onChange={(e) => setSetupConfirm(e.target.value)}
            />
          </label>
          <button
            type="submit"
            disabled={authBusy}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60 transition-colors w-full"
          >
            {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            ذخیره رمز و ورود به پنل
          </button>
        </form>

        {feedback && (
          <p
            role="status"
            className={`text-xs text-center ${
              feedback.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>
    );
  }

  if (!user) {
    return (
      <section className="animate-page-in py-14 max-w-md mx-auto space-y-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/15 text-violet-500 mx-auto inline-flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">ورود به پنل مدیریت</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            برای ویرایش زنده محتوای سایت و مشاهده پیام‌ها، ایمیل و رمز عبور مدیریت را وارد کنید.
          </p>
        </div>

        <form
          onSubmit={handleLoginSubmit}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4"
        >
          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            ایمیل مدیریت
            <input
              type="email"
              dir="ltr"
              autoComplete="username"
              required
              className={`${authInputClass} font-latin`}
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            رمز عبور
            <input
              type="password"
              dir="ltr"
              autoComplete="current-password"
              required
              className={`${authInputClass} font-latin`}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
          </label>
          <button
            type="submit"
            disabled={authBusy}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 disabled:opacity-60 transition-colors w-full"
          >
            {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {authBusy ? 'در حال بررسی...' : 'ورود به پنل مدیریت'}
          </button>
        </form>

        {feedback && (
          <p
            role="status"
            className={`text-xs text-center ${
              feedback.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>
    );
  }

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDatabaseWithDefaults();
      await onRefresh();
      notify('ok', 'داده‌های اولیه با موفقیت روی سرور ذخیره شدند.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی داده‌های اولیه.'));
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = pForm.email.trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) {
      notify('err', 'ایمیل تماس واردشده معتبر نیست.');
      return;
    }
    if (pForm.linkedinUrl?.trim() && !sanitizeExternalUrl(pForm.linkedinUrl)) {
      notify('err', 'لینک LinkedIn معتبر نیست (مثال: linkedin.com/in/username).');
      return;
    }
    if (pForm.telegramUrl?.trim() && !sanitizeExternalUrl(pForm.telegramUrl)) {
      notify('err', 'لینک Telegram معتبر نیست (مثال: t.me/username).');
      return;
    }
    if (pForm.resumeUrl?.trim() && !sanitizeExternalUrl(pForm.resumeUrl)) {
      notify('err', 'لینک فایل رزومه معتبر نیست.');
      return;
    }

    setSavingProfile(true);
    try {
      const paragraphs = aboutText
        .split(/\n{2,}/)
        .map((s) => s.trim())
        .filter(Boolean);
      const nextProfile: ProfileData = {
        ...pForm,
        email: cleanEmail,
        linkedinUrl: pForm.linkedinUrl?.trim() ? sanitizeExternalUrl(pForm.linkedinUrl) : '',
        telegramUrl: pForm.telegramUrl?.trim() ? sanitizeExternalUrl(pForm.telegramUrl) : '',
        resumeUrl: pForm.resumeUrl?.trim() ? sanitizeExternalUrl(pForm.resumeUrl) : '',
        aboutParagraphs: paragraphs.length ? paragraphs : [pForm.shortBio],
      };
      await saveProfile(nextProfile);
      profileDirtyRef.current = false;
      setPForm(nextProfile);
      setAboutText(nextProfile.aboutParagraphs.join('\n\n'));
      await onRefresh();
      notify('ok', 'اطلاعات پروفایل و بخش درباره من ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'ذخیره‌ی پروفایل ناموفق بود.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleImageUploadFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const { url, approxKb } = await uploadProjectImage(file);
      // If user previously uploaded a temporary unsaved image in this session, remove it now
      const prevUrl = projForm.imageUrl;
      if (prevUrl && pendingUploadedUrlsRef.current.has(prevUrl)) {
        pendingUploadedUrlsRef.current.delete(prevUrl);
        void deleteUploadedProjectImage(prevUrl);
      }
      pendingUploadedUrlsRef.current.add(url);
      setProjForm((prev) => ({ ...prev, imageUrl: url }));
      setUploadedImageKb(approxKb);
      setPreviewBroken(false);
      notify('ok', `تصویر پروژه با موفقیت آپلود و فشرده شد (${approxKb} کیلوبایت).`);
    } catch (err) {
      const message =
        err instanceof Error && !err.message.startsWith('{')
          ? formatFirestoreActionError(err, err.message)
          : formatFirestoreActionError(err, 'آپلود تصویر پروژه ناموفق بود.');
      notify('err', message);
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImageDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploadingImage) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleImageUploadFile(file);
    }
  };

  const handleRemoveProjectImage = () => {
    const currentUrl = projForm.imageUrl;
    if (currentUrl && pendingUploadedUrlsRef.current.has(currentUrl)) {
      pendingUploadedUrlsRef.current.delete(currentUrl);
      void deleteUploadedProjectImage(currentUrl);
    }
    setProjForm((prev) => ({ ...prev, imageUrl: '' }));
    setUploadedImageKb(null);
    setPreviewBroken(false);
  };

  const handleCancelProjectEdit = () => {
    void cleanupPendingUploads();
    previousImageUrlRef.current = '';
    setUploadedImageKb(null);
    setPreviewBroken(false);
    setProjForm(createEmptyProjectForm(projects.length + 1));
  };

  const handleEditProject = (p: ProjectItem) => {
    void cleanupPendingUploads();
    previousImageUrlRef.current = p.imageUrl || '';
    setUploadedImageKb(null);
    setPreviewBroken(false);
    setConfirmDeleteId(null);
    setProjForm({
      id: p.id,
      title: p.title,
      slug: p.slug,
      category: p.category,
      year: p.year,
      summary: p.summary,
      description: p.description,
      tech: p.techStack.join(', '),
      imageUrl: p.imageUrl || '',
      liveUrl: p.liveUrl || '',
      repoUrl: p.repoUrl || '',
      featured: p.featured,
      sortOrder: p.sortOrder,
    });
    projectFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (uploadingImage) return;

    const trimmedTitle = projForm.title.trim();
    const trimmedSummary = projForm.summary.trim();
    if (!trimmedTitle || !trimmedSummary) {
      notify('err', 'عنوان و خلاصه پروژه الزامی هستند.');
      return;
    }

    if (projForm.imageUrl.trim() && !sanitizeUrl(projForm.imageUrl)) {
      notify('err', 'آدرس تصویر پروژه معتبر نیست (از https:// یا آپلود مستقیم استفاده کنید).');
      return;
    }
    if (projForm.liveUrl.trim() && !sanitizeExternalUrl(projForm.liveUrl)) {
      notify('err', 'لینک دمو/زنده پروژه معتبر نیست.');
      return;
    }
    if (projForm.repoUrl.trim() && !sanitizeExternalUrl(projForm.repoUrl)) {
      notify('err', 'لینک مخزن GitHub پروژه معتبر نیست.');
      return;
    }

    const generatedSlug = sanitizeId(projForm.slug.trim() || projForm.id, 'proj');
    const finalId = projForm.id ? sanitizeId(projForm.id, 'proj') : generatedSlug;
    const finalImageUrl = projForm.imageUrl.trim() ? sanitizeUrl(projForm.imageUrl) : '';
    const previousImageUrl = previousImageUrlRef.current;

    setSavingProject(true);
    try {
      await saveProject(
        {
          id: finalId,
          title: trimmedTitle,
          slug: generatedSlug,
          summary: trimmedSummary,
          description: projForm.description.trim() || trimmedSummary,
          category: projForm.category,
          year: projForm.year.trim() || '۱۴۰۵',
          techStack: projForm.tech
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          imageUrl: finalImageUrl,
          liveUrl: projForm.liveUrl.trim(),
          repoUrl: projForm.repoUrl.trim(),
          featured: projForm.featured,
          sortOrder: Number(projForm.sortOrder) || 1,
        },
        projects
      );

      // Clean up any replaced or unused temporary uploaded images
      await cleanupPendingUploads(finalImageUrl);
      if (previousImageUrl && previousImageUrl !== finalImageUrl) {
        void deleteUploadedProjectImage(previousImageUrl);
      }

      previousImageUrlRef.current = '';
      setUploadedImageKb(null);
      setPreviewBroken(false);
      setProjForm(createEmptyProjectForm(projects.length + (projForm.id ? 1 : 2)));
      await onRefresh();
      notify('ok', projForm.id ? 'تغییرات پروژه ذخیره شد.' : 'پروژه جدید با موفقیت اضافه شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'ذخیره‌ی پروژه با خطا مواجه شد.'));
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (p: ProjectItem) => {
    setBusyId(p.id);
    try {
      await deleteProject(p.id, projects, p.imageUrl);
      setConfirmDeleteId(null);
      if (projForm.id === p.id) {
        previousImageUrlRef.current = '';
        setUploadedImageKb(null);
        setProjForm(createEmptyProjectForm(Math.max(1, projects.length)));
      }
      await onRefresh();
      notify('ok', 'پروژه و تصویر آپلودشده‌ی آن حذف شدند.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'حذف پروژه ناموفق بود.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleEditSkill = (s: SkillItem) => {
    setConfirmDeleteId(null);
    setSkillForm({
      id: s.id,
      name: s.name,
      category: s.category,
      proficiency: s.proficiency,
      note: s.note || '',
      sortOrder: s.sortOrder,
    });
    skillFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveSkill = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = skillForm.name.trim();
    if (!trimmedName) {
      notify('err', 'نام مهارت الزامی است.');
      return;
    }
    setSavingSkill(true);
    try {
      await saveSkill(
        {
          id: skillForm.id || sanitizeId(trimmedName, 'sk'),
          name: trimmedName,
          category: skillForm.category,
          proficiency: Math.max(1, Math.min(100, Number(skillForm.proficiency) || 80)),
          note: skillForm.note.trim(),
          sortOrder: Number(skillForm.sortOrder) || 1,
        },
        skills
      );
      const wasEditing = Boolean(skillForm.id);
      setSkillForm(createEmptySkillForm(skills.length + (wasEditing ? 1 : 2)));
      await onRefresh();
      notify('ok', wasEditing ? 'مهارت به‌روزرسانی شد.' : 'مهارت جدید ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی مهارت.'));
    } finally {
      setSavingSkill(false);
    }
  };

  const handleDeleteSkill = async (id: string) => {
    setBusyId(id);
    try {
      await deleteSkill(id, skills);
      setConfirmDeleteId(null);
      if (skillForm.id === id) {
        setSkillForm(createEmptySkillForm(Math.max(1, skills.length)));
      }
      await onRefresh();
      notify('ok', 'مهارت حذف شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در حذف مهارت.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleEditExperience = (item: ExperienceItem) => {
    setConfirmDeleteId(null);
    setExpForm({
      id: item.id,
      role: item.role,
      company: item.company,
      period: item.period,
      location: item.location || '',
      description: item.description,
      highlights: (item.highlights || []).join('\n'),
      current: Boolean(item.current),
      sortOrder: item.sortOrder,
    });
    expFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveExperience = async (e: FormEvent) => {
    e.preventDefault();
    if (!expForm.role.trim() || !expForm.company.trim() || !expForm.period.trim()) {
      notify('err', 'سمت، نام شرکت و بازه زمانی الزامی هستند.');
      return;
    }
    setSavingExperience(true);
    try {
      await saveExperience(
        {
          id: expForm.id || `exp-${Date.now().toString(36)}`,
          role: expForm.role.trim(),
          company: expForm.company.trim(),
          period: expForm.period.trim(),
          location: expForm.location.trim(),
          description: expForm.description.trim(),
          highlights: expForm.highlights
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          current: expForm.current,
          sortOrder: Number(expForm.sortOrder) || 1,
        },
        experiences
      );
      const wasEditing = Boolean(expForm.id);
      setExpForm(createEmptyExperienceForm(experiences.length + (wasEditing ? 1 : 2)));
      await onRefresh();
      notify('ok', wasEditing ? 'سابقه کاری به‌روزرسانی شد.' : 'سابقه کاری جدید ذخیره شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در ذخیره‌ی سابقه کاری.'));
    } finally {
      setSavingExperience(false);
    }
  };

  const handleDeleteExperience = async (id: string) => {
    setBusyId(id);
    try {
      await deleteExperience(id, experiences);
      setConfirmDeleteId(null);
      if (expForm.id === id) {
        setExpForm(createEmptyExperienceForm(Math.max(1, experiences.length)));
      }
      await onRefresh();
      notify('ok', 'سابقه کاری حذف شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'خطا در حذف سابقه کاری.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateMessageStatus = async (id: string, status: MessageStatus) => {
    setBusyId(id);
    try {
      await updateMessageStatus(id, status);
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      notify('ok', `وضعیت پیام به «${MESSAGE_STATUS_LABELS[status]}» تغییر کرد.`);
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'به‌روزرسانی وضعیت پیام ناموفق بود.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setBusyId(id);
    try {
      await deleteMessage(id);
      setConfirmDeleteId(null);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      notify('ok', 'پیام حذف شد.');
    } catch (err) {
      notify('err', formatFirestoreActionError(err, 'حذف پیام ناموفق بود.'));
    } finally {
      setBusyId(null);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40';

  const tabs: Array<{ id: AdminTab; label: string; count?: number; highlight?: boolean }> = [
    { id: 'profile', label: 'پروفایل و درباره من' },
    { id: 'projects', label: 'پروژه‌ها', count: projects.length },
    { id: 'skills', label: 'مهارت‌ها', count: skills.length },
    { id: 'experience', label: 'تجربیات', count: experiences.length },
    {
      id: 'messages',
      label: 'صندوق پیام‌ها',
      count: unreadCount > 0 ? unreadCount : messagesLoaded ? messages.length : undefined,
      highlight: unreadCount > 0,
    },
  ];

  const renderDeleteControls = (id: string, onConfirm: () => Promise<void>, label = 'حذف') => {
    const isBusy = busyId === id;
    if (confirmDeleteId === id) {
      return (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onConfirm()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-60"
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            تأیید حذف
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setConfirmDeleteId(null)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
          >
            انصراف
          </button>
        </div>
      );
    }
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => setConfirmDeleteId(id)}
        className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg disabled:opacity-50"
        aria-label={label}
        title={label}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    );
  };

  return (
    <section className="animate-page-in py-6 md:py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-violet-600 dark:text-violet-400">
            مدیریت مستقل روی سرور سایت
          </p>
          <h1 className="text-3xl font-extrabold text-zinc-900 dark:text-white mt-1">
            پنل مدیریت محتوا
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!seeded && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60 transition-colors"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Database className="w-3.5 h-3.5" />
              )}
              بارگذاری داده‌های اولیه در دیتابیس
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 p-3 rounded-xl text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span className="leading-relaxed">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            aria-label="بستن پیام"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tab bar */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-zinc-200/60 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-fit">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={`inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-[11px] font-mono-num rounded-md ${
                  item.highlight
                    ? 'bg-violet-600 text-white'
                    : 'bg-zinc-200/80 dark:bg-zinc-700/80 text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              نام نمایشی
              <input
                className={inputClass}
                value={pForm.displayName}
                onChange={(e) => updatePForm({ displayName: e.target.value })}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              شناسه برند (انگلیسی)
              <input
                className={`${inputClass} font-latin`}
                dir="ltr"
                value={pForm.handle}
                onChange={(e) => updatePForm({ handle: e.target.value })}
                required
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              عنوان تخصصی
              <input
                className={inputClass}
                value={pForm.role}
                onChange={(e) => updatePForm({ role: e.target.value })}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              موقعیت مکانی
              <input
                className={inputClass}
                value={pForm.location || ''}
                onChange={(e) => updatePForm({ location: e.target.value })}
              />
            </label>
          </div>

          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            تیتر اصلی صفحه خانه
            <input
              className={inputClass}
              value={pForm.headline}
              onChange={(e) => updatePForm({ headline: e.target.value })}
              required
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            معرفی کوتاه صفحه خانه
            <textarea
              rows={3}
              className={inputClass}
              value={pForm.shortBio}
              onChange={(e) => updatePForm({ shortBio: e.target.value })}
              required
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            پاراگراف‌های صفحه «درباره من» (با یک خط خالی جدا کنید)
            <textarea
              rows={6}
              className={inputClass}
              value={aboutText}
              onChange={(e) => {
                profileDirtyRef.current = true;
                setAboutText(e.target.value);
              }}
              required
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              ایمیل تماس
              <input
                type="email"
                dir="ltr"
                className={`${inputClass} font-latin`}
                value={pForm.email}
                onChange={(e) => updatePForm({ email: e.target.value })}
                required
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              نام کاربری گیت‌هاب (برای آمار زنده)
              <input
                dir="ltr"
                className={`${inputClass} font-latin`}
                value={pForm.githubUsername || ''}
                onChange={(e) => updatePForm({ githubUsername: e.target.value })}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              لینک LinkedIn
              <input
                dir="ltr"
                className={`${inputClass} font-latin`}
                placeholder="https://linkedin.com/in/..."
                value={pForm.linkedinUrl || ''}
                onChange={(e) => updatePForm({ linkedinUrl: e.target.value })}
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              لینک Telegram
              <input
                dir="ltr"
                className={`${inputClass} font-latin`}
                placeholder="https://t.me/..."
                value={pForm.telegramUrl || ''}
                onChange={(e) => updatePForm({ telegramUrl: e.target.value })}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60 transition-colors"
          >
            {savingProfile ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            ذخیره تغییرات پروفایل
          </button>
        </form>
      )}

      {tab === 'profile' && !managedByEnv && (
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-violet-500" />
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              تغییر رمز عبور پنل مدیریت
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              رمز عبور فعلی
              <input
                type="password"
                dir="ltr"
                autoComplete="current-password"
                required
                className={`${inputClass} font-latin`}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              رمز عبور جدید
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={8}
                className={`${inputClass} font-latin`}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              تکرار رمز جدید
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={8}
                className={`${inputClass} font-latin`}
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={changingPassword}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-60"
          >
            {changingPassword ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <KeyRound className="w-3.5 h-3.5" />
            )}
            به‌روزرسانی رمز عبور
          </button>
        </form>
      )}

      {/* PROJECTS TAB */}
      {tab === 'projects' && (
        <div className="space-y-8">
          <form
            ref={projectFormRef}
            onSubmit={handleSaveProject}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-5 max-w-3xl scroll-mt-24"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {projForm.id ? 'ویرایش پروژه' : 'افزودن پروژه جدید'}
              </h2>
              {projForm.id && (
                <span className="text-[11px] font-latin px-2 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-300">
                  {projForm.id}
                </span>
              )}
            </div>

            {/* Cover Image Upload */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                تصویر کاور پروژه (آپلود مستقیم یا لینک)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleImageUploadFile(e.target.files?.[0])}
              />

              {projForm.imageUrl ? (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                  <div className="relative aspect-[16/9] max-h-60 w-full flex items-center justify-center bg-zinc-950/5 dark:bg-black/30">
                    {!previewBroken && sanitizeUrl(projForm.imageUrl) ? (
                      <img
                        src={sanitizeUrl(projForm.imageUrl)}
                        alt={projForm.title || 'پیش‌نمایش تصویر پروژه'}
                        className="w-full h-full object-cover"
                        onError={() => setPreviewBroken(true)}
                      />
                    ) : (
                      <div className="text-xs text-rose-500 px-4 text-center">
                        بارگذاری پیش‌نمایش این لینک ناموفق بود. لطفاً تصویر دیگری آپلود یا لینک را بررسی کنید.
                      </div>
                    )}
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px] flex items-center justify-center gap-2 text-xs text-white font-medium">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        در حال فشرده‌سازی و آپلود...
                      </div>
                    )}
                  </div>
                  <div className="p-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114]">
                    <div className="text-[11px] text-zinc-500 truncate min-w-0">
                      {uploadedImageKb !== null ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          آپلود و فشرده شد ({uploadedImageKb} KB)
                        </span>
                      ) : projForm.imageUrl.startsWith('/api/project-image/') ? (
                        <span>تصویر آپلودشده روی سرور</span>
                      ) : (
                        <span className="font-latin" dir="ltr">
                          {projForm.imageUrl}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        تغییر تصویر
                      </button>
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={handleRemoveProjectImage}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!uploadingImage) fileInputRef.current?.click();
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !uploadingImage) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                  }}
                  onDrop={handleImageDrop}
                  className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                    dragActive
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-zinc-300 dark:border-zinc-700 hover:border-violet-500/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  {uploadingImage ? (
                    <div className="flex flex-col items-center gap-2 text-xs text-violet-600 dark:text-violet-400">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span>در حال فشرده‌سازی و ذخیره‌ی تصویر...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-violet-600/10 text-violet-500 inline-flex items-center justify-center">
                        <ImagePlus className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        برای آپلود کلیک کنید یا تصویر را اینجا رها کنید
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        فرمت‌های JPG، PNG و WebP (حداکثر ۱۲ مگابایت · فشرده‌سازی خودکار)
                      </p>
                    </div>
                  )}
                </div>
              )}

              <input
                className={`${inputClass} font-latin text-xs`}
                dir="ltr"
                placeholder="یا لینک مستقیم تصویر را وارد کنید (https://...)"
                value={projForm.imageUrl}
                onChange={(e) => {
                  setUploadedImageKb(null);
                  setProjForm({ ...projForm, imageUrl: e.target.value });
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                عنوان پروژه
                <input
                  className={inputClass}
                  placeholder="مثلاً فروشگاه نُوا"
                  required
                  value={projForm.title}
                  onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                اسلاگ انگلیسی (اختیاری)
                <input
                  className={`${inputClass} font-latin`}
                  dir="ltr"
                  placeholder="auto-generated"
                  value={projForm.slug}
                  onChange={(e) => setProjForm({ ...projForm, slug: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                دسته‌بندی
                <select
                  aria-label="دسته‌بندی پروژه"
                  className={inputClass}
                  required
                  value={projForm.category}
                  onChange={(e) => setProjForm({ ...projForm, category: e.target.value })}
                >
                  {PROJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  {!PROJECT_CATEGORIES.includes(
                    projForm.category as (typeof PROJECT_CATEGORIES)[number]
                  ) &&
                    projForm.category && (
                      <option value={projForm.category}>{projForm.category}</option>
                    )}
                </select>
              </label>
            </div>

            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              خلاصه یک‌خطی پروژه
              <input
                className={inputClass}
                placeholder="معرفی کوتاه که در کارت پروژه نمایش داده می‌شود"
                required
                value={projForm.summary}
                onChange={(e) => setProjForm({ ...projForm, summary: e.target.value })}
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              توضیحات کامل پروژه
              <textarea
                rows={3}
                className={inputClass}
                placeholder="جزئیات فنی، چالش‌ها و امکانات پروژه"
                required
                value={projForm.description}
                onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block sm:col-span-2">
                تکنولوژی‌ها (با کاما جدا کنید)
                <input
                  className={`${inputClass} font-latin`}
                  dir="ltr"
                  placeholder="React, Node.js, Firebase"
                  required
                  value={projForm.tech}
                  onChange={(e) => setProjForm({ ...projForm, tech: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                سال اجرا
                <input
                  className={inputClass}
                  placeholder="۱۴۰۵"
                  required
                  value={projForm.year}
                  onChange={(e) => setProjForm({ ...projForm, year: e.target.value })}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                لینک دمو / سایت زنده
                <input
                  className={`${inputClass} font-latin`}
                  dir="ltr"
                  placeholder="https://example.com"
                  value={projForm.liveUrl}
                  onChange={(e) => setProjForm({ ...projForm, liveUrl: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                لینک مخزن GitHub
                <input
                  className={`${inputClass} font-latin`}
                  dir="ltr"
                  placeholder="https://github.com/..."
                  value={projForm.repoUrl}
                  onChange={(e) => setProjForm({ ...projForm, repoUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={projForm.featured}
                  onChange={(e) => setProjForm({ ...projForm, featured: e.target.checked })}
                  className="w-4 h-4 rounded accent-violet-600"
                />
                نمایش به عنوان پروژه منتخب (Featured)
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                ترتیب نمایش:
                <input
                  type="number"
                  min={0}
                  max={10000}
                  className="w-20 px-2.5 py-1.5 text-xs font-mono-num rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                  value={projForm.sortOrder}
                  onChange={(e) =>
                    setProjForm({ ...projForm, sortOrder: Number(e.target.value) })
                  }
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingProject || uploadingImage}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60 transition-colors"
              >
                {savingProject ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : projForm.id ? (
                  <Save className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {projForm.id ? 'به‌روزرسانی پروژه' : 'ذخیره پروژه'}
              </button>
              {projForm.id && (
                <button
                  type="button"
                  disabled={savingProject || uploadingImage}
                  onClick={handleCancelProjectEdit}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  انصراف
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                لیست پروژه‌ها ({projects.length})
              </h3>
              {projects.length > 0 && (
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    className={`${inputClass} pr-9 py-1.5 text-xs`}
                    placeholder="جستجو بر اساس عنوان، دسته یا تکنولوژی..."
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                  />
                </div>
              )}
            </div>

            {filteredProjects.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-10 text-center text-sm text-zinc-500">
                {projects.length === 0
                  ? 'هنوز هیچ پروژه‌ای ثبت نشده است. از فرم بالا اولین پروژه را اضافه کنید.'
                  : 'پروژه‌ای با عبارت جستجوشده پیدا نشد.'}
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-[#111114]">
                {filteredProjects.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0 flex items-center justify-center">
                        {sanitizeUrl(p.imageUrl) ? (
                          <img
                            src={sanitizeUrl(p.imageUrl)}
                            alt={p.title}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-zinc-400" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                            {p.title}
                          </span>
                          {p.featured && (
                            <Star
                              className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0"
                              aria-label="منتخب"
                            />
                          )}
                        </div>
                        <div className="text-xs text-zinc-500 truncate">
                          {p.category} · {p.year} · ترتیب: {p.sortOrder}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {confirmDeleteId !== p.id && (
                        <button
                          type="button"
                          onClick={() => handleEditProject(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">ویرایش</span>
                        </button>
                      )}
                      {renderDeleteControls(p.id, () => handleDeleteProject(p), 'حذف پروژه')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SKILLS TAB */}
      {tab === 'skills' && (
        <div className="space-y-8">
          <form
            ref={skillFormRef}
            onSubmit={handleSaveSkill}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl scroll-mt-24"
          >
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              {skillForm.id ? 'ویرایش مهارت' : 'افزودن مهارت جدید'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                نام مهارت
                <input
                  className={`${inputClass} font-latin`}
                  dir="ltr"
                  placeholder="React / TypeScript"
                  required
                  value={skillForm.name}
                  onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                دسته‌بندی
                <select
                  className={inputClass}
                  value={skillForm.category}
                  onChange={(e) =>
                    setSkillForm({ ...skillForm, category: e.target.value as SkillCategory })
                  }
                >
                  {(Object.keys(SKILL_CATEGORY_LABELS) as SkillCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {SKILL_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="space-y-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 block sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span>میزان تسلط</span>
                  <span className="font-mono-num text-violet-600 dark:text-violet-400 font-semibold">
                    {skillForm.proficiency}%
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  className="w-full accent-violet-600"
                  value={skillForm.proficiency}
                  onChange={(e) =>
                    setSkillForm({ ...skillForm, proficiency: Number(e.target.value) })
                  }
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                ترتیب نمایش
                <input
                  type="number"
                  min={0}
                  max={10000}
                  className={`${inputClass} font-mono-num`}
                  value={skillForm.sortOrder}
                  onChange={(e) =>
                    setSkillForm({ ...skillForm, sortOrder: Number(e.target.value) })
                  }
                />
              </label>
            </div>

            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              توضیح کوتاه (اختیاری)
              <input
                className={inputClass}
                placeholder="مثلاً App Router, Performance"
                value={skillForm.note}
                onChange={(e) => setSkillForm({ ...skillForm, note: e.target.value })}
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingSkill}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60"
              >
                {savingSkill ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : skillForm.id ? (
                  <Save className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {skillForm.id ? 'به‌روزرسانی مهارت' : 'ذخیره مهارت'}
              </button>
              {skillForm.id && (
                <button
                  type="button"
                  disabled={savingSkill}
                  onClick={() => setSkillForm(createEmptySkillForm(skills.length + 1))}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  انصراف
                </button>
              )}
            </div>
          </form>

          {skills.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-10 text-center text-sm text-zinc-500">
              هنوز مهارتی ثبت نشده است.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-[#111114] overflow-hidden">
              {skills.map((s) => (
                <div key={s.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm font-latin text-zinc-900 dark:text-white">
                        {s.name}
                      </span>
                      <span className="text-xs text-zinc-500">
                        {SKILL_CATEGORY_LABELS[s.category] || s.category} ·{' '}
                        <span className="font-mono-num">{s.proficiency}%</span> · ترتیب:{' '}
                        <span className="font-mono-num">{s.sortOrder}</span>
                      </span>
                    </div>
                    {s.note && (
                      <div className="text-xs text-zinc-500 mt-0.5 truncate">{s.note}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {confirmDeleteId !== s.id && (
                      <button
                        type="button"
                        onClick={() => handleEditSkill(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">ویرایش</span>
                      </button>
                    )}
                    {renderDeleteControls(s.id, () => handleDeleteSkill(s.id), 'حذف مهارت')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EXPERIENCE TAB */}
      {tab === 'experience' && (
        <div className="space-y-8">
          <form
            ref={expFormRef}
            onSubmit={handleSaveExperience}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4 max-w-3xl scroll-mt-24"
          >
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              {expForm.id ? 'ویرایش سابقه کاری' : 'افزودن سابقه کاری'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                سمت شغلی
                <input
                  className={inputClass}
                  placeholder="مثلاً توسعه‌دهنده فول‌استک"
                  required
                  value={expForm.role}
                  onChange={(e) => setExpForm({ ...expForm, role: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                نام شرکت / تیم
                <input
                  className={inputClass}
                  placeholder="استودیو نرم‌افزاری..."
                  required
                  value={expForm.company}
                  onChange={(e) => setExpForm({ ...expForm, company: e.target.value })}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                بازه زمانی
                <input
                  className={inputClass}
                  placeholder="مثلاً ۱۴۰۲ تا اکنون"
                  required
                  value={expForm.period}
                  onChange={(e) => setExpForm({ ...expForm, period: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                موقعیت / نوع همکاری
                <input
                  className={inputClass}
                  placeholder="مثلاً تهران / دورکاری"
                  value={expForm.location}
                  onChange={(e) => setExpForm({ ...expForm, location: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
                ترتیب نمایش
                <input
                  type="number"
                  min={0}
                  max={10000}
                  className={`${inputClass} font-mono-num`}
                  value={expForm.sortOrder}
                  onChange={(e) => setExpForm({ ...expForm, sortOrder: Number(e.target.value) })}
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={expForm.current}
                onChange={(e) => setExpForm({ ...expForm, current: e.target.checked })}
                className="w-4 h-4 rounded accent-violet-600"
              />
              هم‌اکنون در این موقعیت مشغول هستم
            </label>

            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              شرح مسئولیت‌ها
              <textarea
                rows={2}
                className={inputClass}
                placeholder="توضیح مختصر درباره نقش و پروژه‌ها"
                required
                value={expForm.description}
                onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
              دستاوردها (هر مورد در یک خط جدا)
              <textarea
                rows={3}
                className={inputClass}
                placeholder="کاهش زمان بارگذاری صفحات اصلی..."
                value={expForm.highlights}
                onChange={(e) => setExpForm({ ...expForm, highlights: e.target.value })}
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingExperience}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-60"
              >
                {savingExperience ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : expForm.id ? (
                  <Save className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {expForm.id ? 'به‌روزرسانی سابقه کاری' : 'ذخیره سابقه کاری'}
              </button>
              {expForm.id && (
                <button
                  type="button"
                  disabled={savingExperience}
                  onClick={() => setExpForm(createEmptyExperienceForm(experiences.length + 1))}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  انصراف
                </button>
              )}
            </div>
          </form>

          {experiences.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-10 text-center text-sm text-zinc-500">
              هنوز سابقه کاری ثبت نشده است.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-[#111114] overflow-hidden">
              {experiences.map((item) => (
                <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-zinc-900 dark:text-white">
                        {item.role} — {item.company}
                      </span>
                      {item.current && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          فعلی
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {item.period}
                      {item.location ? ` · ${item.location}` : ''} · ترتیب:{' '}
                      <span className="font-mono-num">{item.sortOrder}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {confirmDeleteId !== item.id && (
                      <button
                        type="button"
                        onClick={() => handleEditExperience(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">ویرایش</span>
                      </button>
                    )}
                    {renderDeleteControls(
                      item.id,
                      () => handleDeleteExperience(item.id),
                      'حذف سابقه کاری'
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MESSAGES TAB */}
      {tab === 'messages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `همه (${messages.length})`],
                  ['unread', `خوانده‌نشده (${unreadCount})`],
                  ['read', `خوانده‌شده (${messages.filter((m) => m.status === 'read').length})`],
                  ['archived', `بایگانی (${messages.filter((m) => m.status === 'archived').length})`],
                ] as Array<[MessageFilter, string]>
              ).map(([filterId, label]) => (
                <button
                  key={filterId}
                  type="button"
                  onClick={() => setMessageFilter(filterId)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    messageFilter === filterId
                      ? 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={loadingMessages}
              onClick={() => void loadMessages(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingMessages ? 'animate-spin' : ''}`} />
              بروزرسانی پیام‌ها
            </button>
          </div>

          {loadingMessages && (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              در حال دریافت پیام‌ها...
            </div>
          )}

          {!loadingMessages && filteredMessages.length === 0 && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-10 text-center text-sm text-zinc-500">
              {messages.length === 0
                ? 'هنوز پیامی در صندوق تماس ثبت نشده است.'
                : 'پیامی در این فیلتر وجود ندارد.'}
            </div>
          )}

          {!loadingMessages &&
            filteredMessages.map((msg) => {
              const isBusy = busyId === msg.id;
              const dateLabel = formatPersianDate(msg.createdAt);
              return (
                <article
                  key={msg.id}
                  className={`rounded-2xl border p-5 space-y-3 bg-white dark:bg-[#111114] ${
                    msg.status === 'unread'
                      ? 'border-violet-500/40'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                        {msg.subject}
                      </h3>
                      <div className="text-xs text-zinc-500 mt-1 flex flex-wrap items-center gap-2">
                        <span>{msg.senderName}</span>
                        <span>·</span>
                        {isValidEmailAddress(msg.senderEmail) ? (
                          <a
                            href={`mailto:${encodeURIComponent(msg.senderEmail)}`}
                            className="font-latin hover:text-violet-500"
                          >
                            {msg.senderEmail}
                          </a>
                        ) : (
                          <span className="font-latin">{msg.senderEmail}</span>
                        )}
                        <span>·</span>
                        <span
                          className={
                            msg.status === 'unread'
                              ? 'text-violet-600 dark:text-violet-400 font-medium'
                              : ''
                          }
                        >
                          {MESSAGE_STATUS_LABELS[msg.status]}
                        </span>
                        {dateLabel && (
                          <>
                            <span>·</span>
                            <span>{dateLabel}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {confirmDeleteId !== msg.id && msg.status !== 'read' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUpdateMessageStatus(msg.id, 'read')}
                          title="علامت خوانده‌شده"
                          className="p-2 rounded-lg text-zinc-500 hover:text-emerald-500 hover:bg-emerald-500/10 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : msg.status === 'unread' ? (
                            <MailOpen className="w-4 h-4" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      {confirmDeleteId !== msg.id && msg.status !== 'archived' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUpdateMessageStatus(msg.id, 'archived')}
                          title="بایگانی"
                          className="p-2 rounded-lg text-zinc-500 hover:text-amber-500 hover:bg-amber-500/10 disabled:opacity-50"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                      {renderDeleteControls(
                        msg.id,
                        () => handleDeleteMessage(msg.id),
                        'حذف پیام'
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {msg.body}
                  </p>
                </article>
              );
            })}
        </div>
      )}
    </section>
  );
}
