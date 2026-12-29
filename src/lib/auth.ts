export interface AdminUser {
  email: string;
}

export interface AdminSessionResponse {
  authenticated: boolean;
  user: AdminUser | null;
  adminEmail: string;
  setupRequired: boolean;
  managedByEnv: boolean;
}

async function parseJsonSafe<T>(resp: Response): Promise<T & { error?: string }> {
  try {
    return (await resp.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

export async function fetchAdminSession(): Promise<AdminSessionResponse> {
  const resp = await fetch('/api/auth/session', {
    cache: 'no-store',
    credentials: 'include',
  });
  const data = await parseJsonSafe<AdminSessionResponse>(resp);
  if (!resp.ok) {
    throw new Error(data.error || 'بررسی وضعیت ورود ناموفق بود.');
  }
  return {
    authenticated: Boolean(data.authenticated),
    user: data.user || null,
    adminEmail: data.adminEmail || '',
    setupRequired: Boolean(data.setupRequired),
    managedByEnv: Boolean(data.managedByEnv),
  };
}

export async function setupAdminPassword(password: string): Promise<AdminUser> {
  const resp = await fetch('/api/auth/setup', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonSafe<{ ok?: boolean; user?: AdminUser }>(resp);
  if (!resp.ok || !data.user) {
    throw new Error(data.error || 'تعریف رمز عبور مدیریت ناموفق بود.');
  }
  return data.user;
}

export async function loginAdmin(email: string, password: string): Promise<AdminUser> {
  const resp = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await parseJsonSafe<{ ok?: boolean; user?: AdminUser }>(resp);
  if (!resp.ok || !data.user) {
    throw new Error(data.error || 'ایمیل یا رمز عبور اشتباه است.');
  }
  return data.user;
}

export async function logoutAdmin(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const resp = await fetch('/api/auth/change-password', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const data = await parseJsonSafe<{ ok?: boolean }>(resp);
  if (!resp.ok) {
    throw new Error(data.error || 'تغییر رمز عبور ناموفق بود.');
  }
}
