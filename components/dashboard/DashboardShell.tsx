'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  FileText,
  Users,
  Sparkles,
  LogOut,
  Menu,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import type { Profile } from '@/types/examify';
import { DashboardProvider, type ToastType } from './DashboardContext';
import { TopUpModal } from './TopUpModal';

interface DashboardShellProps {
  initialProfile: Profile;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/dashboard/home', label: 'Home', icon: Home },
  { href: '/dashboard/my-tryout', label: 'My Tryout', icon: FileText },
  { href: '/dashboard/shared', label: 'Shared Tryout', icon: Users },
];

export function DashboardShell({
  initialProfile,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [credits, setCredits] = useState<number>(initialProfile.credits);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const refreshCredits = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('credits')
      .eq('id', initialProfile.id)
      .single();

    if (data && typeof data.credits === 'number') {
      setCredits(data.credits);
    }
  }, [initialProfile.id]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const displayName =
    initialProfile.full_name?.trim() ||
    initialProfile.email.split('@')[0] ||
    'Pengguna';

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="p-5">
        <div className="flex items-center justify-between px-2 mb-7">
          <Link
            href="/dashboard/home"
            className="flex items-center gap-2"
            onClick={() => setIsMobileOpen(false)}
          >
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Examify
            </span>
            <Sparkles className="w-4 h-4 text-[#2563EB]" />
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            aria-label="Tutup navigasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileOpen(false)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition ${
                  isActive
                    ? 'bg-blue-50/90 text-[#2563EB] font-semibold'
                    : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 space-y-3 border-t border-slate-100">
        <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC]/80 p-3.5">
          <div className="text-xs font-medium text-slate-500 mb-2">
            Sisa Kuota
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F59E0B] text-white">
              {credits} Kuota
            </span>
            <button
              type="button"
              onClick={() => {
                setIsMobileOpen(false);
                setIsTopUpOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-200/70 hover:bg-slate-200 text-slate-700 transition"
            >
              Beli Kuota
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-2 pt-1">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">
              {displayName}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {initialProfile.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition shrink-0 disabled:opacity-50"
            title="Keluar"
            aria-label="Keluar"
          >
            {isLoggingOut ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <DashboardProvider
      value={{
        profile: initialProfile,
        credits,
        setCredits,
        refreshCredits,
        openTopUpModal: () => setIsTopUpOpen(true),
        showToast,
      }}
    >
      <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col md:flex-row">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200/70 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link href="/dashboard/home" className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-slate-900">
                Examify
              </span>
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setIsTopUpOpen(true)}
            className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F59E0B] text-white"
          >
            {credits} Kuota
          </button>
        </header>

        {/* Mobile Drawer Overlay */}
        {isMobileOpen && (
          <div
            className="md:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setIsMobileOpen(false)}
          >
            <aside
              className="w-64 max-w-[80vw] h-full bg-white border-r border-slate-200/70 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Desktop Persistent Sidebar */}
        <aside className="hidden md:flex md:flex-col w-60 bg-white border-r border-slate-200/70 shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-5 sm:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>

        {/* Quota Top-Up Modal */}
        <TopUpModal
          isOpen={isTopUpOpen}
          onClose={() => setIsTopUpOpen(false)}
          onPaymentSuccess={refreshCredits}
        />

        {/* Global Dashboard Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5"
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </DashboardProvider>
  );
}
