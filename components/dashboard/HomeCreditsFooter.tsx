'use client';

import Link from 'next/link';
import { ArrowRight, Users } from 'lucide-react';
import { useDashboard } from './DashboardContext';

export function HomeGreeting() {
  const { profile } = useDashboard();
  const displayName =
    profile.full_name?.trim() || profile.email.split('@')[0] || 'Pelajar';
  const firstName = displayName.split(/\s+/)[0];

  return (
    <div>
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
        Selamat Datang di JadiKuis, {firstName}
      </h1>
      <p className="text-sm text-slate-500 mt-1">
        Ubah foto kertas soal atau file dokumen menjadi simulasi tryout interaktif dengan bantuan AI.
      </p>
    </div>
  );
}

export function HomeCreditsFooter() {
  const { credits, openTopUpModal } = useDashboard();

  return (
    <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="text-xs text-slate-500">
        Kamu memiliki{' '}
        <strong className="text-slate-800">{credits} kuota</strong> siap pakai.
        {credits < 1 && (
          <>
            {' '}
            <button
              type="button"
              onClick={openTopUpModal}
              className="text-[#1D63FF] font-semibold hover:underline"
            >
              Beli kuota
            </button>
          </>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Link
          href="/dashboard/shared"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 rounded-xl transition"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Shared Tryout</span>
        </Link>
        <Link
          href="/dashboard/my-tryout"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition"
        >
          <span>Mulai di My Tryout</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
