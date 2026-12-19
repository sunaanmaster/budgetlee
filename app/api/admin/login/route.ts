import { NextRequest, NextResponse } from 'next/server';
import { AdminService } from '@/lib/services/AdminService';
import { setAdminSessionToken } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  try {
    await AdminService.ensureDefaultAdmin();

    const contentType = request.headers.get('content-type') || '';
    let email = '';
    let password = '';

    if (contentType.includes('application/json')) {
      const body = await request.json();
      email = (body?.email || '').toString();
      password = (body?.password || '').toString();
    } else {
      // Support regular form posts (application/x-www-form-urlencoded or multipart)
      const form = await request.formData();
      email = (form.get('email') || '').toString();
      password = (form.get('password') || '').toString();
    }

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    const token = await AdminService.login(email, password);
    if (!token) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    setAdminSessionToken(token);

    // If it's a browser form post, redirect to dashboard. Otherwise return JSON.
    const accept = request.headers.get('accept') || '';
    if (!contentType.includes('application/json') || accept.includes('text/html')) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Login failed' }, { status: 500 });
  }
}
