'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { FileText, Plus } from 'lucide-react';
import { formatDateId } from '@/lib/format';
import type { Tryout, TryoutWithMeta } from '@/types/examify';
import { useDashboard } from './DashboardContext';

const AddTryoutModal = dynamic(
  () => import('./AddTryoutModal').then((mod) => mod.AddTryoutModal),
  { ssr: false }
);

const TryoutDetailModal = dynamic(
  () => import('./TryoutDetailModal').then((mod) => mod.TryoutDetailModal),
  { ssr: false }
);

interface MyTryoutClientProps {
  initialTryouts: TryoutWithMeta[];
}

export function MyTryoutClient({ initialTryouts }: MyTryoutClientProps) {
  const router = useRouter();
  const { credits, setCredits, refreshCredits, openTopUpModal, showToast } =
    useDashboard();

  const [tryouts, setTryouts] = useState<TryoutWithMeta[]>(initialTryouts);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTryoutId, setSelectedTryoutId] = useState<string | null>(null);

  useEffect(() => {
    setTryouts(initialTryouts);
  }, [initialTryouts]);

  const selectedTryout =
    tryouts.find((t) => t.id === selectedTryoutId) ?? null;

  const handleOpenAddModal = () => {
    if (credits < 1) {
      showToast('Kuota kamu habis. Silakan beli kuota terlebih dahulu.', 'error');
      openTopUpModal();
      return;
    }
    setIsAddModalOpen(true);
  };

  const handleTryoutCreated = (
    tryout: Tryout,
    remainingCredits: number | null
  ) => {
    const { questions, ...rest } = tryout;
    const hydrated: TryoutWithMeta = {
      ...rest,
      questionCount: Array.isArray(questions) ? questions.length : 0,
      sharedCount: 0,
      attempts: [],
    };
    setTryouts((prev) => [hydrated, ...prev]);

    if (typeof remainingCredits === 'number') {
      setCredits(remainingCredits);
    } else {
      void refreshCredits();
    }

    showToast(`Tryout "${tryout.title}" berhasil dibuat! (-1 Kuota)`, 'success');
    router.refresh();
  };

  const handleRenamed = (tryoutId: string, newTitle: string) => {
    setTryouts((prev) =>
      prev.map((t) => (t.id === tryoutId ? { ...t, title: newTitle } : t))
    );
    router.refresh();
  };

  const handleExpandedShare = (
    tryoutId: string,
    newMaxSharedUsers: number,
    remainingCredits: number
  ) => {
    setTryouts((prev) =>
      prev.map((t) =>
        t.id === tryoutId ? { ...t, max_shared_users: newMaxSharedUsers } : t
      )
    );
    setCredits(remainingCredits);
    router.refresh();
  };

  const handleDeleted = (tryoutId: string) => {
    setTryouts((prev) => prev.filter((t) => t.id !== tryoutId));
    setSelectedTryoutId(null);
    router.refresh();
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-4 mb-7">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">My Tryout</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola paket tryout buatanmu, bagikan kode, dan pantau riwayat nilai.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Tryout</span>
        </button>
      </div>

      {tryouts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-12 sm:p-14 text-center max-w-md mx-auto mt-10">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <FileText className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700">
            Belum ada tryout
          </p>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Klik tombol + Add Tryout di kanan atas untuk mengunggah soal pertamamu.
          </p>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Tryout Sekarang</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {tryouts.map((item) => {
            const latestScore = item.attempts[0]?.score_percentage;
            const questionCount = item.questionCount;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedTryoutId(item.id)}
                className="text-left bg-white rounded-2xl border border-slate-200/70 shadow-sm hover:shadow-md hover:border-blue-200 p-5 transition flex flex-col justify-between min-h-[156px] group cursor-pointer"
              >
                <h2 className="text-base font-semibold text-slate-900 group-hover:text-[#1D63FF] transition line-clamp-2 leading-snug">
                  {item.title}
                </h2>

                <div className="mt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                      {questionCount} Soal
                    </span>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                      Share {item.sharedCount}/{item.max_shared_users}
                    </span>
                    {latestScore !== undefined && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                        Skor: {latestScore}%
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">
                    {formatDateId(item.created_at)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {isAddModalOpen && (
        <AddTryoutModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onCreated={handleTryoutCreated}
        />
      )}

      {selectedTryout && (
        <TryoutDetailModal
          tryout={selectedTryout}
          onClose={() => setSelectedTryoutId(null)}
          onRenamed={handleRenamed}
          onExpandedShare={handleExpandedShare}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
