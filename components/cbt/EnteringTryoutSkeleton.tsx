'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

interface EnteringTryoutSkeletonProps {
  mode: 'practice' | 'exam';
  title?: string;
}

export function EnteringTryoutSkeleton({
  mode,
  title,
}: EnteringTryoutSkeletonProps) {
  const isExam = mode === 'exam';

  return (
    <div
      className="fixed inset-0 z-50 min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col overflow-y-auto"
      role="status"
      aria-live="polite"
      aria-label={isExam ? 'Memuat Mode Ujian' : 'Memuat Mode Latihan'}
    >
      {/* Top thin loading bar for immediate visual feedback */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-blue-100 z-50 overflow-hidden">
        <div className="h-full w-2/3 bg-[#1D63FF] rounded-r-full animate-pulse" />
      </div>

      {/* CBT Header Skeleton */}
      <header className="bg-white border-b border-slate-200/70 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-100 animate-pulse shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            {title ? (
              <span className="text-sm font-semibold text-slate-900 truncate">
                {title}
              </span>
            ) : (
              <div className="h-4 w-44 rounded-md bg-slate-200/80 animate-pulse" />
            )}
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                isExam
                  ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                  : 'bg-blue-50 text-[#1D63FF] border border-blue-200/70'
              }`}
            >
              {isExam ? 'Mode Ujian' : 'Mode Latihan'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/80 border border-blue-200/70 text-xs font-medium text-[#1D63FF]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{isExam ? 'Menyiapkan Ujian...' : 'Menyiapkan Latihan...'}</span>
          </div>
        </div>
      </header>

      {/* Main CBT Content Skeleton */}
      <main className="max-w-5xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-pulse">
        {/* Left Question Panel Skeleton */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="h-6 w-24 rounded-lg bg-blue-100/80" />
              <div className="h-6 w-28 rounded-lg bg-slate-100" />
            </div>
            <div className="h-6 w-24 rounded-lg bg-slate-100" />
          </div>

          <div className="space-y-2.5">
            <div className="h-4 w-full rounded bg-slate-200/70" />
            <div className="h-4 w-5/6 rounded bg-slate-200/70" />
            <div className="h-4 w-2/3 rounded bg-slate-200/60" />
          </div>

          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 w-full rounded-xl bg-slate-50 border border-slate-200/60 flex items-center gap-3 px-3.5"
              >
                <div className="w-6 h-6 rounded-lg bg-slate-200/80 shrink-0" />
                <div className="h-3.5 w-2/3 rounded bg-slate-200/60" />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="h-9 w-28 rounded-xl bg-slate-100" />
            <div className="h-9 w-28 rounded-xl bg-slate-100" />
          </div>
        </div>

        {/* Right Navigator Sidebar Skeleton */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-28 rounded bg-slate-200/70" />
            <div className="h-3.5 w-16 rounded bg-slate-100" />
          </div>
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 15 }).map((_, idx) => (
              <div key={idx} className="h-9 rounded-xl bg-slate-100" />
            ))}
          </div>
          <div className="pt-3.5 border-t border-slate-100 flex items-center gap-3">
            <div className="h-3 w-16 rounded bg-slate-100" />
            <div className="h-3 w-16 rounded bg-slate-100" />
            <div className="h-3 w-14 rounded bg-slate-100" />
          </div>
        </aside>
      </main>
    </div>
  );
}
