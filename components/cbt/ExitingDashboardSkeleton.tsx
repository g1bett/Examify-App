'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

interface ExitingDashboardSkeletonProps {
  isOwner: boolean;
}

export function ExitingDashboardSkeleton({
  isOwner,
}: ExitingDashboardSkeletonProps) {
  const destinationLabel = isOwner ? 'My Tryout' : 'Shared Tryout';
  const activeNavIndex = isOwner ? 1 : 2;

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col md:flex-row relative"
      role="status"
      aria-live="polite"
      aria-label={`Kembali ke ${destinationLabel}`}
    >
      {/* Top thin loading bar for immediate visual feedback */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-blue-100 z-50 overflow-hidden">
        <div className="h-full w-2/3 bg-[#1D63FF] rounded-r-full animate-pulse" />
      </div>

      {/* Mobile Top Bar Skeleton */}
      <header className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200/70 px-4 py-3 flex items-center justify-between animate-pulse">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100" />
          <div className="w-7 h-7 rounded-lg bg-blue-100/80" />
          <div className="h-4 w-24 rounded-md bg-slate-200/80" />
        </div>
        <div className="h-6 w-20 rounded-full bg-amber-200/70" />
      </header>

      {/* Desktop Persistent Sidebar Skeleton */}
      <aside className="hidden md:flex md:flex-col w-60 bg-white border-r border-slate-200/70 shrink-0 sticky top-0 h-screen animate-pulse">
        <div className="flex flex-col justify-between h-full">
          <div className="p-5">
            <div className="flex items-center gap-2.5 px-2 mb-7">
              <div className="w-8 h-8 rounded-xl bg-blue-100/80" />
              <div className="h-5 w-24 rounded-md bg-slate-200/80" />
            </div>

            <div className="space-y-1.5">
              {Array.from({ length: 4 }).map((_, idx) => {
                const isTarget = idx === activeNavIndex;
                return (
                  <div
                    key={idx}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl ${
                      isTarget ? 'bg-blue-50/90' : ''
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded ${
                        isTarget ? 'bg-blue-200' : 'bg-slate-200/80'
                      }`}
                    />
                    <div
                      className={`h-3.5 rounded-md ${
                        isTarget
                          ? 'w-24 bg-blue-200/90'
                          : 'w-20 bg-slate-200/70'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 space-y-3 border-t border-slate-100">
            <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC]/80 p-3.5 space-y-2.5">
              <div className="h-3 w-16 rounded bg-slate-200/70" />
              <div className="flex items-center justify-between gap-2">
                <div className="h-6 w-16 rounded-full bg-amber-200/70" />
                <div className="h-6 w-16 rounded-lg bg-slate-200/70" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-slate-200/80 shrink-0" />
                <div className="space-y-1.5 min-w-0">
                  <div className="h-3 w-24 rounded bg-slate-200/80" />
                  <div className="h-2.5 w-28 rounded bg-slate-100" />
                </div>
              </div>
              <div className="w-7 h-7 rounded-lg bg-slate-100 shrink-0" />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area Skeleton */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-xs text-xs font-medium text-slate-600">
          <Loader2 className="w-3.5 h-3.5 text-[#1D63FF] animate-spin" />
          <span>Kembali ke {destinationLabel}...</span>
        </div>

        {isOwner ? (
          <div className="space-y-6 animate-pulse">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="h-6 w-40 rounded-lg bg-slate-200/80" />
                <div className="h-3.5 w-64 max-w-full rounded-md bg-slate-200/60" />
              </div>
              <div className="h-10 w-32 rounded-xl bg-slate-200/80 shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 min-h-[156px] flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="h-4 w-3/4 rounded-md bg-slate-200/80" />
                    <div className="h-4 w-1/2 rounded-md bg-slate-200/60" />
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <div className="h-5 w-16 rounded-full bg-slate-100" />
                      <div className="h-5 w-20 rounded-full bg-slate-100" />
                    </div>
                    <div className="h-3 w-24 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 animate-pulse">
            <div className="space-y-2">
              <div className="h-6 w-44 rounded-lg bg-slate-200/80" />
              <div className="h-3.5 w-72 max-w-full rounded-md bg-slate-200/60" />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 space-y-4 max-w-xl">
              <div className="h-4 w-48 rounded bg-slate-200/80" />
              <div className="flex gap-3">
                <div className="h-11 flex-1 rounded-xl bg-slate-100" />
                <div className="h-11 w-24 rounded-xl bg-slate-200/80" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="h-4 w-36 rounded bg-slate-200/70" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 min-h-[120px] flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="h-4 w-3/4 rounded bg-slate-200/80" />
                      <div className="h-3 w-1/2 rounded bg-slate-100" />
                    </div>
                    <div className="h-5 w-20 rounded-full bg-slate-100" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
