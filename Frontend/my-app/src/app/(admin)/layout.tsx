'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { ToastProvider } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';

export const dynamic = 'force-dynamic';

/**
 * (admin)/layout.tsx — shared layout for ALL admin routes.
 *
 * Provides the admin chrome (sidebar, header, toast provider) once.
 * The per-route admin/layout.tsx now acts as a passthrough to avoid
 * the AdminLayout being nested inside itself.
 *
 * Includes a client-side role guard:
 * - Not logged in → redirect to /login
 * - Logged in but not admin → redirect to /home
 * - While auth state is loading, render nothing to avoid a flash of admin UI.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!user) {
    router.push('/login');
    return null;
  }

  if (user.role !== 'Admin') {
    router.push('/home');
    return null;
  }

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-[#fcfbf8] text-[#1a1714]">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#1a1714]/10 backdrop-blur-[2px] md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar — fixed on mobile, static on desktop */}
        <div
          className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-200 ease-in-out md:static md:z-auto md:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <AdminSidebar onNavigate={() => setSidebarOpen(false)} />
        </div>

        {/* Main content area */}
        <div className="flex flex-1 flex-col min-w-0">
          <AdminHeader onMenuToggle={() => setSidebarOpen(true)} />
          <main className="flex-1">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
