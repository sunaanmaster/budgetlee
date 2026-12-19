import { redirect } from 'next/navigation';
import { AdminService } from '@/lib/services/AdminService';
import { getAdminSessionToken } from '@/lib/auth/session';
import { connectToMongo } from '@/lib/utils/mongodb';
import { MessageLog } from '@/lib/models/MessageLogModel';
import { Card, CardContent } from '@/app/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/app/components/ui/table';
import MessagesTableClient from './messages-table-client';

export default async function AdminUserDetailPage({ params }: { params: { userId: string } }) {
  const token = getAdminSessionToken();
  const admin = await AdminService.getBySessionToken(token);
  if (!admin) redirect('/admin/login');

  await connectToMongo();
  const userId = decodeURIComponent(params.userId);
  const items = await MessageLog.find({ userId }).sort({ timestamp: -1 }).limit(500).lean();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Messages for {userId}</h2>
        <a href="/admin/users" className="text-sm text-gray-600 hover:text-gray-900">Back to users</a>
      </div>
      <MessagesTableClient items={items as any[]} />
    </div>
  );
}