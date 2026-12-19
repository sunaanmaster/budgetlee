import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionToken } from '@/lib/auth/session';
import { AdminService } from '@/lib/services/AdminService';
import { connectToMongo } from '@/lib/utils/mongodb';
import { MessageLog } from '@/lib/models/MessageLogModel';

export async function GET(req: NextRequest) {
  try {
    const token = getAdminSessionToken();
    const admin = await AdminService.getBySessionToken(token);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await connectToMongo();
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));

    const [items, total] = await Promise.all([
      MessageLog.find().sort({ timestamp: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      MessageLog.countDocuments(),
    ]);

    return NextResponse.json({ items, page, limit, total });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Messages error' }, { status: 500 });
  }
}
