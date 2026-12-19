import { redirect } from 'next/navigation';
import { AdminService } from '@/lib/services/AdminService';
import { getAdminSessionToken } from '@/lib/auth/session';
import { connectToMongo } from '@/lib/utils/mongodb';
import { MessageLog } from '@/lib/models/MessageLogModel';
import { Badge } from '@/app/components/ui/badge';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/app/components/ui/table';
import MessagesFilterClient from './messages-filter-client';

export default async function AdminMessagesPage() {
  const token = getAdminSessionToken();
  const admin = await AdminService.getBySessionToken(token);
  if (!admin) redirect('/admin/login');

  await connectToMongo();
  const items = await MessageLog.find().sort({ timestamp: -1 }).limit(100).lean();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Recent Messages</h2>
        <span className="text-sm text-gray-500">Showing latest {items.length}</span>
      </div>
      <MessagesFilterClient items={items as any[]} />
    </div>
  );
}
