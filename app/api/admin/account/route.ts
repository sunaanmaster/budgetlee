import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionToken } from '@/lib/auth/session';
import { AdminService } from '@/lib/services/AdminService';
import { connectToMongo } from '@/lib/utils/mongodb';
import { Admin } from '@/lib/models/AdminModel';

export async function GET(req: NextRequest) {
  try {
    const token = getAdminSessionToken();
    const admin = await AdminService.getBySessionToken(token);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ email: admin.email });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Account error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const token = getAdminSessionToken();
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json();
    const newEmail = body?.email ? String(body.email) : undefined;
    const newPassword = body?.password ? String(body.password) : undefined;
    if (!newEmail && !newPassword) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }
    const result = await AdminService.updateCredentials({ currentToken: token, newEmail, newPassword });
    return NextResponse.json({ ok: true, email: result.email });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Update error' }, { status: 500 });
  }
}
