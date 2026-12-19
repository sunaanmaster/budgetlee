import { redirect } from 'next/navigation';
import { AdminService } from '@/lib/services/AdminService';
import { getAdminSessionToken } from '@/lib/auth/session';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Label } from '@/app/components/ui/label';
import { Input } from '@/app/components/ui/input';
import { Button } from '@/app/components/ui/button';

export default async function AdminLoginPage() {
  await AdminService.ensureDefaultAdmin();
  const token = getAdminSessionToken();
  const admin = await AdminService.getBySessionToken(token);
  if (admin) redirect('/admin');

  return (
    <div className="min-h-screen  bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Admin Login</CardTitle>
            <CardDescription>Access your admin dashboard</CardDescription>
          </CardHeader>
          <CardContent>
            <form action="/api/admin/login" method="post" className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" required />
              </div>
              <Button type="submit" className="w-full">Login</Button>
            </form>
          </CardContent>
        </Card>
        <p className="text-center text-xs text-gray-500 mt-4">Use credentials from your .env (ADMIN_EMAIL / ADMIN_PASSWORD) unless you updated them.</p>
      </div>
    </div>
  );
}
