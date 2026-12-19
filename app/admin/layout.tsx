import { ReactNode } from 'react';
import { Button } from '@/app/components/ui/button';
import { getAdminSessionToken } from '@/lib/auth/session';
import { AdminService } from '@/lib/services/AdminService';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const token = getAdminSessionToken();
  const admin = await AdminService.getBySessionToken(token);

  // If not authenticated, render ONLY the children (login page) on a clean light background.
  if (!admin) {
    return (
      <div className="min-h-screen bg-gray-50 text-gray-900 flex items-center justify-center px-4">
        <div className="w-full max-w-lg">{children}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex w-64 flex-col border-r border-gray-200 bg-white text-gray-700">
        <div className="px-4 py-4 border-b border-gray-200">
          <h1 className="text-xl font-semibold text-gray-900">Admin</h1>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-1">
          <a href="/admin" className="block rounded-md px-3 py-2 hover:bg-gray-100">Dashboard</a>
          <a href="/admin/users" className="block rounded-md px-3 py-2 hover:bg-gray-100">Users</a>
          <a href="/admin/messages" className="block rounded-md px-3 py-2 hover:bg-gray-100">Messages</a>
        </nav>
        <form action="/api/admin/logout" method="post" className="px-4 py-4 border-t border-gray-200">
          <Button type="submit" size="sm" className="w-full">Logout</Button>
        </form>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar (mobile) */}
        <header className="md:hidden border-b border-gray-200 bg-white text-gray-900">
          <div className="px-4 py-3 flex items-center gap-4">
            <h1 className="text-base font-semibold">Admin</h1>
            <nav className="flex items-center gap-3 text-sm">
              <a href="/admin" className="hover:text-gray-900 text-gray-600">Dashboard</a>
              <a href="/admin/users" className="hover:text-gray-900 text-gray-600">Users</a>
              <a href="/admin/messages" className="hover:text-gray-900 text-gray-600">Messages</a>
            </nav>
            <form action="/api/admin/logout" method="post" className="ml-auto">
              <Button type="submit" size="sm">Logout</Button>
            </form>
          </div>
        </header>

        <main className="mx-auto max-w-7xl w-full px-4 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
