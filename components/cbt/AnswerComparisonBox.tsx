'use client';

import React from 'react';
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
  const trimmed = answer.trim();
  return trimmed.length > 0 ? trimmed : null;
}

interface AnswerComparisonBoxProps {
  question: Question;
}

export function AnswerComparisonBox({ question }: AnswerComparisonBoxProps) {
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
          <LatexText text={question.ai_explanation} />
        </div>
      </div>
    </div>
  );
}
