import { NextRequest, NextResponse } from 'next/server';
import { AdminService } from '@/lib/services/AdminService';
import { getAdminSessionToken, clearAdminSessionToken } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  try {
    const token = getAdminSessionToken();
    await AdminService.logout(token);
    clearAdminSessionToken();
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Logout failed' }, { status: 500 });
  }
}
