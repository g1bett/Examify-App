'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BookOpen,
  Clock,
  Loader2,
  Play,
  Search,
} from 'lucide-react';
import { formatDateId } from '@/lib/format';
import type { SharedTryoutPreview } from '@/types/examify';
import { EnteringTryoutSkeleton } from '@/components/cbt/EnteringTryoutSkeleton';

interface RecentlyAccessedTryout {
  id: string;
  title: string;
  share_code: string;
  questionCount: number;
  accessedAt: string;
}

interface SharedTryoutClientProps {
  recentShared: RecentlyAccessedTryout[];
}

export function SharedTryoutClient({ recentShared }: SharedTryoutClientProps) {
  const router = useRouter();

  const [shareCodeInput, setShareCodeInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<SharedTryoutPreview | null>(
    null
  );
  const [durationInput, setDurationInput] = useState(15);
  const [enteringMode, setEnteringMode] = useState<'practice' | 'exam' | null>(
    null
  );

  const runSearch = async (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 6) {
      setSearchError('Masukkan tepat 6 karakter kode unik tryout.');
      setSearchResult(null);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/tryout/shared', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shareCode: cleaned }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setSearchResult(null);
        setSearchError(
          data?.error || 'Kode tryout tidak ditemukan. Periksa kembali kode 6 digit.'
        );
        return;
      }

      const preview = data as SharedTryoutPreview;
      setSearchResult(preview);
      setSearchError(null);
      router.prefetch(`/tryout/${preview.id}/practice`);
      if (
        !preview.isOwner &&
        !recentShared.some((item) => item.id === preview.id)
      ) {
        router.refresh();
      }
    } catch {
      setSearchResult(null);
      setSearchError('Terjadi kesalahan jaringan. Periksa koneksimu dan coba lagi.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(shareCodeInput);
  };

  const safeDuration = Math.max(
    1,
    Math.min(240, Number.isFinite(durationInput) ? Math.round(durationInput) : 15)
  );

  const handleStartPractice = () => {
    if (!searchResult || enteringMode) return;
    setEnteringMode('practice');
    router.push(`/tryout/${searchResult.id}/practice`);
  };

  const handleStartExam = () => {
    if (!searchResult || enteringMode) return;
    setEnteringMode('exam');
    router.push(`/tryout/${searchResult.id}/exam?duration=${safeDuration}`);
  };

  if (enteringMode) {
    return (
      <EnteringTryoutSkeleton
        mode={enteringMode}
        title={searchResult?.title}
      />
    );
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 mb-1">
          Shared Tryout
        </h1>
        <p className="text-xs text-slate-500">
          Masukkan kode unik 6 digit yang dibagikan temanmu untuk mengerjakan paket soal mereka.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6">
        <form onSubmit={handleSubmit} className="flex gap-2.5">
          <input
            type="text"
            maxLength={6}
            placeholder="Contoh: UTBK26"
            value={shareCodeInput}
            onChange={(e) => {
              const cleaned = e.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, '')
                .slice(0, 6);
              setShareCodeInput(cleaned);
              if (searchError) setSearchError(null);
            }}
            disabled={isSearching}
            className="flex-1 min-w-0 px-4 py-2.5 text-sm font-mono uppercase tracking-widest rounded-xl border border-slate-200 focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            aria-label="Kode share 6 digit"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition disabled:opacity-60 cursor-pointer shrink-0"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>Cari</span>
          </button>
        </form>

        {searchError && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200/70 text-red-600 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{searchError}</span>
          </div>
        )}

        {searchResult && (
          <div className="mt-5 pt-5 border-t border-slate-100">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-mono font-semibold text-[#1D63FF] bg-blue-50 px-2 py-0.5 rounded">
                  KODE: {searchResult.share_code}
                </span>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{searchResult.questionCount} Soal</span>
                  <span>•</span>
                  <span>
                    Share {searchResult.sharedCount}/{searchResult.max_shared_users}
                  </span>
                </div>
              </div>

              <h3 className="text-base font-semibold text-slate-900 mt-1">
                {searchResult.title}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Dibuat {formatDateId(searchResult.created_at)}
                {searchResult.isOwner ? ' • Milikmu sendiri' : ''}
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleStartPractice}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-xl bg-white border border-slate-200 hover:bg-slate-50 hover:border-[#1D63FF] text-slate-800 transition cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#1D63FF]" />
                  <span>Mode Latihan</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={durationInput}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      setDurationInput(Number.isNaN(parsed) ? 1 : parsed);
                    }}
                    className="w-16 py-2 px-2 text-xs font-semibold text-center rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#1D63FF]"
                    title="Durasi ujian (menit)"
                    aria-label="Durasi ujian dalam menit"
                  />
                  <button
                    type="button"
                    onClick={handleStartExam}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-xl bg-[#1D63FF] hover:bg-blue-700 text-white transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Ujian ({safeDuration}m)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {recentShared.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Pernah Diakses</span>
          </div>
          <div className="space-y-2">
            {recentShared.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShareCodeInput(item.share_code);
                  void runSearch(item.share_code);
                }}
                className="w-full text-left bg-white rounded-xl border border-slate-200/70 hover:border-blue-200 shadow-sm px-4 py-3 flex items-center justify-between gap-3 transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {item.questionCount} Soal • Diakses {formatDateId(item.accessedAt)}
                  </div>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[#1D63FF] bg-blue-50 px-2.5 py-1 rounded-lg shrink-0">
                  {item.share_code}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
