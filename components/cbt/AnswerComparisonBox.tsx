'use client';

import React from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type { Question, UserAnswer } from '@/types/examify';
import { LatexText } from '@/components/LatexText';

export function formatAnswerDisplay(
  answer: UserAnswer | null | undefined
): string | null {
  if (!answer) return null;
  if (Array.isArray(answer)) {
    const cleaned = answer.map((v) => v.trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned.join(', ') : null;
  }
  if (typeof answer === 'object') {
    const entries = Object.entries(answer)
      .map(([k, v]) => [k, v.trim()] as const)
      .filter(([, v]) => v.length > 0);
    return entries.length > 0
      ? entries.map(([k, v]) => `${k}) ${v}`).join(' · ')
      : null;
  }
  const trimmed = answer.trim();
  return trimmed.length > 0 ? trimmed : null;
}

interface AnswerComparisonBoxProps {
  question: Question;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function AnswerComparisonBox({
  question,
  isLoading = false,
  error = null,
  onRetry,
}: AnswerComparisonBoxProps) {
  const hasSubQuestions =
    Array.isArray(question.sub_questions) && question.sub_questions.length > 0;

  if (hasSubQuestions && question.sub_questions) {
    return (
      <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-4 text-sm space-y-3">
        {isLoading ? (
          <div className="flex items-center gap-2 text-xs text-[#1D63FF] py-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              AI sedang mengerjakan &amp; menyusun pembahasan setiap subsoal...
            </span>
          </div>
        ) : error ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-600 py-1">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50 font-medium transition cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Coba Lagi</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {question.sub_questions.map((sub) => {
              const fileAns = formatAnswerDisplay(sub.file_answer);
              const aiAns = formatAnswerDisplay(sub.ai_answer);

              return (
                <div
                  key={sub.label}
                  className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-bold uppercase bg-blue-50 text-[#1D63FF] px-2 py-0.5 rounded-md shrink-0">
                      Bagian {sub.label}
                    </span>
                    <div className="text-xs text-slate-600 leading-relaxed">
                      <LatexText text={sub.prompt} />
                    </div>
                  </div>

                  {fileAns && (
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 text-xs">
                      <span className="font-semibold text-slate-700 min-w-[136px] shrink-0">
                        Jawaban File Soal :
                      </span>
                      <span className="font-semibold text-slate-900 bg-slate-50 px-2 py-0.5 rounded border border-slate-200/80 inline-block w-fit">
                        <LatexText text={fileAns} />
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 text-xs">
                    <span className="font-semibold text-emerald-700 min-w-[136px] shrink-0">
                      Jawaban AI :
                    </span>
                    <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/80 inline-block w-fit">
                      {aiAns ? <LatexText text={aiAns} /> : '-'}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs">
                    <span className="font-semibold text-slate-700 block mb-1">
                      Pembahasan AI ({sub.label}) :
                    </span>
                    <div className="text-slate-600 leading-relaxed whitespace-pre-line">
                      <LatexText
                        text={sub.ai_explanation || 'Pembahasan tidak tersedia.'}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const fileAnswerFormatted = formatAnswerDisplay(question.file_answer);
  const aiAnswerFormatted = formatAnswerDisplay(question.ai_answer);

  return (
    <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-4 text-sm space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1">
        <span className="font-semibold text-slate-700 min-w-[148px] shrink-0">
          Jawaban File Soal :
        </span>
        {fileAnswerFormatted ? (
          <span className="font-semibold text-slate-900 bg-white px-2.5 py-0.5 rounded-md border border-slate-200/80 inline-block w-fit">
            <LatexText text={fileAnswerFormatted} />
          </span>
        ) : (
          <span className="text-slate-400 italic">
            Tidak tersedia di file soal
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="pt-2.5 border-t border-slate-200/70 flex items-center gap-2 text-xs text-[#1D63FF] py-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>AI sedang mengerjakan &amp; menyusun pembahasan soal ini...</span>
        </div>
      ) : error ? (
        <div className="pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-red-600 py-1">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50 font-medium transition cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Coba Lagi</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-1">
            <span className="font-semibold text-emerald-700 min-w-[148px] shrink-0">
              Jawaban AI :
            </span>
            <span className="font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200/80 inline-block w-fit">
              {aiAnswerFormatted ? (
                <LatexText text={aiAnswerFormatted} />
              ) : (
                '-'
              )}
            </span>
          </div>

          <div className="pt-2.5 border-t border-slate-200/70">
            <span className="font-semibold text-slate-700 block mb-1">
              Pembahasan AI :
            </span>
            <div className="text-slate-600 leading-relaxed whitespace-pre-line">
              <LatexText
                text={question.ai_explanation || 'Pembahasan tidak tersedia.'}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
