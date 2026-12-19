import { redirect } from 'next/navigation';
import { AdminService } from '@/lib/services/AdminService';
import { getAdminSessionToken } from '@/lib/auth/session';
import { connectToMongo } from '@/lib/utils/mongodb';
import { User, Expense } from '@/lib/models/ExpenseModel';
import { MessageLog } from '@/lib/models/MessageLogModel';
import { Card, CardContent } from '@/app/components/ui/card';
import { Label } from '@/app/components/ui/label';
import { Input } from '@/app/components/ui/input';
import { Button } from '@/app/components/ui/button';
import BarChart from '@/app/components/BarChart';

export default async function AdminDashboardPage() {
  await AdminService.ensureDefaultAdmin();
  const token = getAdminSessionToken();
  const admin = await AdminService.getBySessionToken(token);
  if (!admin) redirect('/admin/login');

  await connectToMongo();
  const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
  const [users, received, replied, expenses, inSeries, outSeries] = await Promise.all([
    User.countDocuments(),
    MessageLog.countDocuments({ direction: 'in' }),
    MessageLog.countDocuments({ direction: 'out', status: 'sent' }),
    Expense.countDocuments(),
    MessageLog.aggregate([
      { $match: { timestamp: { $gte: since }, direction: 'in' } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    MessageLog.aggregate([
      { $match: { timestamp: { $gte: since }, direction: 'out', status: 'sent' } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const makeSeries = (docs: any[]) => Object.fromEntries(docs.map((d: any) => [d._id, d.count]));
  const inMap = makeSeries(inSeries as any[]);
  const outMap = makeSeries(outSeries as any[]);
  const labels: string[] = [];
  const inData: number[] = [];
  const outData: number[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    labels.push(`${d.getDate().toString().padStart(2, '0')}.${(d.getMonth()+1).toString().padStart(2, '0')}`);
    inData.push(inMap[key] || 0);
    outData.push(outMap[key] || 0);
  }

  async function updateAccount(formData: FormData) {
    'use server';
    const email = String(formData.get('email') || '');
    const password = String(formData.get('password') || '');
    const resp = await fetch('/api/admin/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email || undefined, password: password || undefined })
    });
    if (!resp.ok) {
      // Best-effort; on failure, just ignore here.
    }
  }

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Users</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">{users}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Messages Received</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">{received}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Messages Replied</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">{replied}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Expenses</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">{expenses}</div>
          </CardContent>
        </Card>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardContent className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Messages (last 30 days)</h2>
              <div className="space-y-4">
                <BarChart title="Received" data={inData} labels={labels} />
                <BarChart title="Replied" data={outData} labels={labels} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="max-w-xl">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Admin Account</h2>
            <form action={updateAccount} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" defaultValue={admin.email} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">New Password (leave empty to keep)</Label>
              <Input id="password" name="password" type="password" placeholder="••••••••" />
            </div>
            <Button type="submit">Save</Button>
          </form>
        </CardContent>
        </Card>
      </section>
    </div>
  );
}
