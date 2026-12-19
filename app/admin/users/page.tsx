import { redirect } from 'next/navigation';
import { AdminService } from '@/lib/services/AdminService';
import { getAdminSessionToken } from '@/lib/auth/session';
import { connectToMongo } from '@/lib/utils/mongodb';
import { MessageLog } from '@/lib/models/MessageLogModel';
import { Card, CardContent } from '@/app/components/ui/card';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/app/components/ui/table';
import { formatE164, getCountryNameFromPhone } from '@/lib/utils/phone';
import UsersTableClient from './users-table-client';

function formatTime(d: Date) {
  return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
}
function formatDate(d: Date) {
  return `${d.getDate().toString().padStart(2,'0')}.${(d.getMonth()+1).toString().padStart(2,'0')}.${d.getFullYear()}`;
}

export default async function AdminUsersPage() {
  const token = getAdminSessionToken();
  const admin = await AdminService.getBySessionToken(token);
  if (!admin) redirect('/admin/login');

  await connectToMongo();
  const agg = await MessageLog.aggregate([
    { $group: { _id: '$userId', first: { $min: '$timestamp' }, last: { $max: '$timestamp' } } },
    { $sort: { last: -1 } },
    { $limit: 1000 },
  ]);

  const rows = (agg as any[]).map((r) => {
    const id = String(r._id);
    const number = formatE164(id);
    const country = getCountryNameFromPhone(number);
    const first = new Date(r.first);
    const last = new Date(r.last);
    return { id, number, country, first, last };
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Users</h2>
        <span className="text-sm text-gray-500">Total: {rows.length}</span>
      </div>

      <UsersTableClient rows={rows} />
    </div>
  );
}
