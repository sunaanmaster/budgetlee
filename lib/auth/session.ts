import { cookies } from 'next/headers';

const SESSION_COOKIE = 'admin_session';

export function getAdminSessionToken(): string | null {
  try {
    const c = cookies();
    const token = c.get(SESSION_COOKIE)?.value || null;
    return token;
  } catch {
    return null;
  }
}

export function setAdminSessionToken(token: string): void {
  const c = cookies();
  c.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export function clearAdminSessionToken(): void {
  const c = cookies();
  c.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}
