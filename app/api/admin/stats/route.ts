import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionToken } from '@/lib/auth/session';
import { AdminService } from '@/lib/services/AdminService';
import { connectToMongo } from '@/lib/utils/mongodb';
import { User, Expense, Conversation } from '@/lib/models/ExpenseModel';
import { MessageLog } from '@/lib/models/MessageLogModel';

export async function GET(req: NextRequest) {
  try {
    await AdminService.ensureDefaultAdmin();
    const token = getAdminSessionToken();
    const admin = await AdminService.getBySessionToken(token);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await connectToMongo();

    const [users, messagesIn, messagesOutSent, expenses] = await Promise.all([
      User.countDocuments(),
      MessageLog.countDocuments({ direction: 'in' }),
      MessageLog.countDocuments({ direction: 'out', status: 'sent' }),
      Expense.countDocuments(),
    ]);

    return NextResponse.json({
      users,
      messages: {
        received: messagesIn,
        replied: messagesOutSent,
      },
      expenses,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Stats error' }, { status: 500 });
  }
}
