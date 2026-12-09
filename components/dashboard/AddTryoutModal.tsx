'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { Tryout } from '@/types/examify';
import { useDashboard } from './DashboardContext';

interface AddTryoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (tryout: Tryout, remainingCredits: number | null) => void;
}

const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const LOADING_STEPS = [
  'Membaca dokumen & gambar soal...',
  'Mengidentifikasi tipe soal (PG, Kompleks, Isian)...',
  'Menyusun kunci jawaban & pembahasan AI...',
  'Menyimpan paket tryout ke akunmu...',
];

const SAMPLE_RAW_EXAM_TEXT = `1. Jika 2x + 5 = 17, maka nilai x adalah...
A. 4
B. 5
C. 6
D. 7
E. 8
Kunci: C

2. Pilih pernyataan yang benar mengenai sifat cahaya! (Jawaban lebih dari satu)
A. Cahaya dapat dipantulkan
B. Cahaya membutuhkan medium untuk merambat
C. Cahaya dapat dibiaskan
D. Cahaya merupakan gelombang elektromagnetik

3. Ibu kota negara Jepang adalah...`;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AddTryoutModal({
  isOpen,
  onClose,
  onCreated,
}: AddTryoutModalProps) {
  const { credits, openTopUpModal, showToast } = useDashboard();

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [rawQuestionText, setRawQuestionText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearLoadingTimers = () => {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current = [];
  };

  useEffect(() => {
    if (!isOpen) {
      clearLoadingTimers();
      setUploadedFile(null);
      setRawQuestionText('');
      setErrorMessage(null);
      setIsDragging(false);
      setIsGenerating(false);
      setLoadingStepIndex(0);
    }
    return () => clearLoadingTimers();
  }, [isOpen]);

  if (!isOpen) return null;

  const validateAndSelectFile = (file: File | null) => {
    setErrorMessage(null);
    if (!file) {
      setUploadedFile(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMessage(
        'Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.'
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage('Ukuran file maksimal 4 MB.');
      return;
    }
    setUploadedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    validateAndSelectFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedText = rawQuestionText.trim();
    if (!uploadedFile && !trimmedText) {
      setErrorMessage('Unggah file soal atau tempel teks soal terlebih dahulu.');
      return;
    }

    if (uploadedFile && uploadedFile.size > MAX_FILE_SIZE) {
      setErrorMessage('Ukuran file maksimal 4 MB.');
      return;
    }

    if (credits < 1) {
      showToast('Kuota kamu habis. Silakan beli kuota terlebih dahulu.', 'error');
      onClose();
      openTopUpModal();
      return;
    }

    setIsGenerating(true);
    setLoadingStepIndex(0);
    clearLoadingTimers();

    timersRef.current = [
      setTimeout(() => setLoadingStepIndex(1), 1500),
      setTimeout(() => setLoadingStepIndex(2), 3500),
      setTimeout(() => setLoadingStepIndex(3), 6500),
    ];

    try {
      const formData = new FormData();
      if (uploadedFile) formData.append('file', uploadedFile);
      if (trimmedText) formData.append('rawText', trimmedText);

      const res = await fetch('/api/tryout/generate', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => null);

      if (res.status === 402) {
        showToast(
          data?.error || 'Kuota kamu habis. Silakan beli kuota terlebih dahulu.',
          'error'
        );
        onClose();
        openTopUpModal();
        return;
      }

      if (!res.ok || !data?.tryout) {
        const msg =
          data?.error || 'Gagal memproses soal dengan AI. Silakan coba lagi.';
        setErrorMessage(msg);
        showToast(msg, 'error');
        return;
      }

      onCreated(
        data.tryout as Tryout,
        typeof data.remainingCredits === 'number' ? data.remainingCredits : null
      );
      onClose();
    } catch {
      const msg = 'Terjadi kesalahan jaringan. Periksa koneksimu dan coba lagi.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      clearLoadingTimers();
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => {
        if (!isGenerating) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Buat Tryout Baru dengan AI
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menggunakan 1 kuota (Sisa kuota kamu: {credits})
            </p>
          </div>
          {!isGenerating && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              aria-label="Tutup modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {isGenerating ? (
          <div className="py-10 text-center space-y-4">
            <Loader2 className="w-9 h-9 text-[#2563EB] animate-spin mx-auto" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-800">
                {LOADING_STEPS[loadingStepIndex]}
              </div>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                AI sedang memetakan soal ke dalam template CBT Examify. Mohon tunggu sebentar...
              </p>
            </div>
            <div className="flex items-center justify-center gap-1.5 pt-2">
              {LOADING_STEPS.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx <= loadingStepIndex
                      ? 'w-6 bg-[#2563EB]'
                      : 'w-2 bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200/80 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Unggah Foto Kertas Soal atau PDF (Maks. 4 MB)
              </label>

              {uploadedFile ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/40 px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 truncate">
                        {uploadedFile.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatBytes(uploadedFile.size)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-white rounded-lg transition shrink-0"
                    title="Hapus file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-5 cursor-pointer transition ${
                    isDragging
                      ? 'border-[#2563EB] bg-blue-50/50'
                      : 'border-slate-200 hover:border-[#2563EB] bg-[#F8FAFC]/60'
                  }`}
                >
                  <Upload className="w-5 h-5 text-[#2563EB] mb-1.5" />
                  <span className="text-xs font-medium text-slate-700 text-center">
                    Pilih atau seret file gambar (JPG/PNG/WEBP) atau PDF
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5">
                    Maksimal 4 MB
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) =>
                      validateAndSelectFile(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="raw-question-text"
                  className="text-xs font-medium text-slate-700"
                >
                  Atau Tempel Teks Soal Langsung
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setRawQuestionText(SAMPLE_RAW_EXAM_TEXT);
                  }}
                  className="text-[11px] font-medium text-[#2563EB] hover:underline"
                >
                  Isi Contoh Soal Campuran
                </button>
              </div>
              <textarea
                id="raw-question-text"
                rows={5}
                placeholder="Tempel teks soal di sini jika tidak mengunggah file..."
                value={rawQuestionText}
                onChange={(e) => {
                  setErrorMessage(null);
                  setRawQuestionText(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100 resize-y"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Proses dengan AI</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
