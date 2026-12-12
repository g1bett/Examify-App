'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  RotateCcw,
  Square,
} from 'lucide-react';
import type {
  GradeResponse,
  Question,
  QuestionType,
  Tryout,
  UserAnswer,
} from '@/types/examify';
import { LatexText, hasEmbeddedTable } from '@/components/LatexText';
import {
  AnswerComparisonBox,
  formatAnswerDisplay,
} from './AnswerComparisonBox';
import { ExitingDashboardSkeleton } from './ExitingDashboardSkeleton';

interface CbtEngineProps {
  tryout: Tryout;
  mode: 'practice' | 'exam';
  durationMinutes?: number;
  isOwner: boolean;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
      2,
      '0'
    )}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}`;
}

interface ExamCountdownTimerProps {
  initialSeconds: number;
  resetKey: number;
  paused: boolean;
  onExpire: () => void;
}

const ExamCountdownTimer = React.memo(function ExamCountdownTimer({
  initialSeconds,
  resetKey,
  paused,
  onExpire,
}: ExamCountdownTimerProps) {
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(initialSeconds);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    setTimeLeftSeconds(initialSeconds);
  }, [initialSeconds, resetKey]);

  useEffect(() => {
    if (paused) return;

    if (timeLeftSeconds <= 0) {
      onExpireRef.current();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [paused, timeLeftSeconds]);

  const isLow = timeLeftSeconds < 60;

  return (
    <div
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono border ${
        isLow
          ? 'bg-red-50 text-red-600 border-red-200 animate-pulse'
          : 'bg-slate-50 text-slate-700 border-slate-200/80'
      }`}
      aria-label="Sisa waktu ujian"
    >
      <Clock
        className={`w-3.5 h-3.5 ${isLow ? 'text-red-600' : 'text-[#1D63FF]'}`}
      />
      <span>{formatTimer(timeLeftSeconds)}</span>
    </div>
  );
});

function getQuestionTypeBadge(type: QuestionType): string {
  if (type === 'single_choice') return 'Pilihan Ganda';
  if (type === 'multiple_choice') return 'Pilih Lebih dari 1';
  return 'Isian Singkat';
}

function isQuestionAnswered(answer: UserAnswer | undefined): boolean {
  if (!answer) return false;
  if (Array.isArray(answer)) return answer.length > 0;
  if (typeof answer === 'object') {
    return Object.values(answer).some((v) => v.trim().length > 0);
  }
  return answer.trim().length > 0;
}

function questionNeedsSolution(q: Question): boolean {
  if (Array.isArray(q.sub_questions) && q.sub_questions.length > 0) {
    return q.sub_questions.some(
      (sub) =>
        !sub.ai_answer ||
        sub.ai_answer.trim().length === 0 ||
        !sub.ai_explanation ||
        sub.ai_explanation.trim().length === 0
    );
  }
  const hasExplanation =
    typeof q.ai_explanation === 'string' &&
    q.ai_explanation.trim().length > 0 &&
    q.ai_explanation.trim() !== 'Pembahasan tidak tersedia.';
  const hasAnswer = Array.isArray(q.ai_answer)
    ? q.ai_answer.some((v) => v.trim().length > 0)
    : typeof q.ai_answer === 'string' && q.ai_answer.trim().length > 0;
  return !hasExplanation || !hasAnswer;
}

export function CbtEngine({
  tryout,
  mode,
  durationMinutes = 15,
  isOwner,
}: CbtEngineProps) {
  const router = useRouter();
  const backHref = isOwner ? '/dashboard/my-tryout' : '/dashboard/shared';

  const [questions, setQuestions] = useState<Question[]>(() =>
    Array.isArray(tryout.questions) ? tryout.questions : []
  );

  const safeDuration = Math.max(
    1,
    Math.min(240, Number.isFinite(durationMinutes) ? Math.round(durationMinutes) : 15)
  );

  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, UserAnswer>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<
    Record<number, boolean>
  >({});
  const [revealedSolutions, setRevealedSolutions] = useState<
    Record<number, boolean>
  >({});
  const [solvingQuestions, setSolvingQuestions] = useState<
    Record<number, boolean>
  >({});
  const [solveErrors, setSolveErrors] = useState<
    Record<number, string | null>
  >({});
  const inFlightSolveRef = useRef<Set<number>>(new Set());

  const fetchSolutionForQuestion = useCallback(
    async (questionNumber: number) => {
      if (inFlightSolveRef.current.has(questionNumber)) return;
      inFlightSolveRef.current.add(questionNumber);
      setSolvingQuestions((prev) => ({ ...prev, [questionNumber]: true }));
      setSolveErrors((prev) => ({ ...prev, [questionNumber]: null }));

      try {
        const res = await fetch('/api/tryout/solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tryoutId: tryout.id,
            questionNumbers: [questionNumber],
          }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data?.questions)) {
          setSolveErrors((prev) => ({
            ...prev,
            [questionNumber]:
              data?.error || 'Gagal memuat pembahasan AI. Silakan coba lagi.',
          }));
          return;
        }

        const updatedMap = new Map<number, Question>(
          (data.questions as Question[]).map((q) => [q.number, q])
        );
        setQuestions((prev) =>
          prev.map((q) => updatedMap.get(q.number) ?? q)
        );
      } catch {
        setSolveErrors((prev) => ({
          ...prev,
          [questionNumber]:
            'Kesalahan jaringan saat memuat pembahasan AI. Silakan coba lagi.',
        }));
      } finally {
        inFlightSolveRef.current.delete(questionNumber);
        setSolvingQuestions((prev) => ({ ...prev, [questionNumber]: false }));
      }
    },
    [tryout.id]
  );

  const [timerResetKey, setTimerResetKey] = useState(0);
  const [showConfirmFinish, setShowConfirmFinish] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [examResult, setExamResult] = useState<GradeResponse | null>(null);

  const hasSubmittedRef = useRef(false);
  const submitExamRef = useRef<() => Promise<void>>(async () => {});

  const handleSubmitExam = useCallback(async () => {
    if (hasSubmittedRef.current || isGrading) return;
    hasSubmittedRef.current = true;
    setShowConfirmFinish(false);
    setGradeError(null);
    setIsGrading(true);

    try {
      const res = await fetch('/api/tryout/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tryoutId: tryout.id,
          userAnswers,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data || typeof data.scorePercentage !== 'number') {
        hasSubmittedRef.current = false;
        setGradeError(
          data?.error || 'Gagal mengevaluasi jawaban. Silakan coba kirim ulang.'
        );
        return;
      }

      const gradeData = data as GradeResponse;
      if (Array.isArray(gradeData.questions) && gradeData.questions.length > 0) {
        setQuestions(gradeData.questions);
      }
      setExamResult(gradeData);
      router.refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      hasSubmittedRef.current = false;
      setGradeError(
        'Terjadi kesalahan jaringan saat mengirim jawaban. Silakan coba kirim ulang.'
      );
    } finally {
      setIsGrading(false);
    }
  }, [isGrading, router, tryout.id, userAnswers]);

  useEffect(() => {
    submitExamRef.current = handleSubmitExam;
  }, [handleSubmitExam]);

  const handleTriggerExpire = useCallback(() => {
    void submitExamRef.current();
  }, []);

  const handleAnswerChange = (question: Question, value: string) => {
    if (question.type === 'multiple_choice') {
      setUserAnswers((prev) => {
        const current = prev[question.number];
        const currentArr = Array.isArray(current) ? current : [];
        const updated = currentArr.includes(value)
          ? currentArr.filter((v) => v !== value)
          : [...currentArr, value].sort();
        return { ...prev, [question.number]: updated };
      });
    } else if (question.type === 'single_choice') {
      setUserAnswers((prev) => {
        if (prev[question.number] === value) {
          const next = { ...prev };
          delete next[question.number];
          return next;
        }
        return { ...prev, [question.number]: value };
      });
    } else {
      setUserAnswers((prev) => ({ ...prev, [question.number]: value }));
    }
  };

  const handleSubAnswerChange = (
    questionNumber: number,
    subLabel: string,
    value: string
  ) => {
    setUserAnswers((prev) => {
      const existing = prev[questionNumber];
      const currentRecord =
        existing && typeof existing === 'object' && !Array.isArray(existing)
          ? existing
          : {};
      return {
        ...prev,
        [questionNumber]: {
          ...currentRecord,
          [subLabel]: value,
        },
      };
    });
  };

  const handleRetakeExam = () => {
    hasSubmittedRef.current = false;
    setExamResult(null);
    setGradeError(null);
    setUserAnswers({});
    setFlaggedQuestions({});
    setCurrentQIndex(0);
    setTimerResetKey((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToDashboard = () => {
    if (isExiting) return;
    setIsExiting(true);
    setShowConfirmFinish(false);
    router.push(backHref);
  };

  if (isExiting) {
    return <ExitingDashboardSkeleton isOwner={isOwner} />;
  }

  const answeredCount = questions.filter((q) =>
    isQuestionAnswered(userAnswers[q.number])
  ).length;
  const flaggedCount = questions.filter((q) => flaggedQuestions[q.number]).length;
  const currentQ = questions[currentQIndex];

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-8 max-w-md w-full text-center space-y-4">
          <h1 className="text-base font-semibold text-slate-900">
            Paket tryout ini belum memiliki soal
          </h1>
          <button
            type="button"
            onClick={handleBackToDashboard}
            className="px-4 py-2 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl transition cursor-pointer"
          >
            Kembali ke Dashboard
          </button>
        </div>
      </div>
    );
  }

  const questionByNumber = new Map<number, Question>(
    questions.map((q) => [q.number, q])
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col">
      {/* Top CBT Header */}
      <header className="bg-white border-b border-slate-200/70 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBackToDashboard}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition shrink-0 cursor-pointer"
            title="Kembali ke Dashboard"
            aria-label="Kembali ke Dashboard"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm font-semibold text-slate-900 truncate">
              {tryout.title}
            </h1>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                mode === 'exam'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                  : 'bg-blue-50 text-[#1D63FF] border border-blue-200/70'
              }`}
            >
              {mode === 'exam' ? 'Mode Ujian' : 'Mode Latihan'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {mode === 'exam' && !examResult && (
            <ExamCountdownTimer
              initialSeconds={safeDuration * 60}
              resetKey={timerResetKey}
              paused={isGrading || isExiting || questions.length === 0}
              onExpire={handleTriggerExpire}
            />
          )}

          {!examResult ? (
            <button
              type="button"
              onClick={() =>
                mode === 'exam'
                  ? setShowConfirmFinish(true)
                  : handleBackToDashboard()
              }
              disabled={isGrading}
              className="px-4 py-1.5 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {isGrading
                ? 'Mengoreksi AI...'
                : mode === 'exam'
                  ? 'Selesai Ujian'
                  : 'Selesai Latihan'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleBackToDashboard}
              className="px-4 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition cursor-pointer"
            >
              {isOwner ? 'Kembali ke My Tryout' : 'Kembali ke Shared Tryout'}
            </button>
          )}
        </div>
      </header>

      {/* Grading Loading State */}
      {isGrading && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <Loader2 className="w-9 h-9 text-[#1D63FF] animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-800">
            AI sedang mengevaluasi jawabanmu...
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Menyimpan skor ke riwayat dan menyiapkan pembahasan lengkap.
          </p>
        </div>
      )}

      {/* Exam Result & Review Screen */}
      {!isGrading && examResult && (
        <main className="max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
                Tersimpan ke Riwayat Nilai
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-2">
                {tryout.title}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Kamu menjawab benar{' '}
                <strong className="text-slate-800">
                  {examResult.correctCount}
                </strong>{' '}
                dari{' '}
                <strong className="text-slate-800">
                  {examResult.totalQuestions}
                </strong>{' '}
                soal.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRetakeExam}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi Ujian</span>
                </button>
                <button
                  type="button"
                  onClick={handleBackToDashboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#1D63FF] hover:bg-blue-700 text-white transition cursor-pointer"
                >
                  <span>Kembali ke Dashboard</span>
                </button>
              </div>
            </div>

            <div className="text-center bg-blue-50/80 border border-blue-100 px-6 py-4 rounded-2xl shrink-0">
              <div className="text-3xl font-bold text-[#1D63FF]">
                {examResult.scorePercentage}%
              </div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                Skor Akhir
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-800">
              Tinjauan Jawaban &amp; Pembahasan
            </h3>

            {examResult.gradedDetails.map((detail) => {
              const question = questionByNumber.get(detail.number);
              if (!question) return null;
              const userAnsDisplay = formatAnswerDisplay(detail.userAnswer);
              const hasSubDetails =
                Array.isArray(detail.subDetails) && detail.subDetails.length > 0;
              const subCorrectCount = hasSubDetails
                ? detail.subDetails!.filter((s) => s.isCorrect).length
                : 0;
              const subTotalCount = hasSubDetails ? detail.subDetails!.length : 0;

              return (
                <div
                  key={question.number}
                  className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-lg">
                        Soal {question.number}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {getQuestionTypeBadge(question.type)}
                      </span>
                    </div>
                    {hasSubDetails ? (
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                          subCorrectCount === subTotalCount
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                            : subCorrectCount > 0
                              ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                              : 'bg-red-50 text-red-600 border border-red-200/70'
                        }`}
                      >
                        {subCorrectCount}/{subTotalCount} Subsoal Benar
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                          detail.isCorrect
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                            : 'bg-red-50 text-red-600 border border-red-200/70'
                        }`}
                      >
                        {detail.isCorrect ? 'Benar' : 'Kurang Tepat'}
                      </span>
                    )}
                  </div>

                  <div className="text-sm text-slate-800 leading-relaxed mb-3 whitespace-pre-line">
                    <LatexText text={question.question_text} />
                  </div>

                  {question.image_url && !hasEmbeddedTable(question.question_text) && (
                    <div className="mb-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={question.image_url}
                        alt={`Ilustrasi Soal ${question.number}`}
                        className="max-h-72 w-auto max-w-full rounded-xl border border-slate-200/80 bg-white p-2 object-contain"
                      />
                    </div>
                  )}

                  {hasSubDetails ? (
                    <div className="space-y-2 mb-3">
                      {detail.subDetails!.map((sub) => (
                        <div
                          key={sub.label}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/60"
                        >
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="font-bold uppercase text-[#1D63FF] shrink-0">
                              {sub.label}.
                            </span>
                            <span className="text-slate-500 shrink-0">
                              Jawabanmu:
                            </span>
                            <span className="font-semibold text-slate-900 break-words">
                              {sub.userAnswer ? (
                                <LatexText text={sub.userAnswer} />
                              ) : (
                                'Tidak dijawab'
                              )}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              sub.isCorrect
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                : 'bg-red-50 text-red-600 border border-red-200/70'
                            }`}
                          >
                            {sub.isCorrect ? 'Benar' : 'Kurang Tepat'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/60 inline-block">
                      <span className="text-slate-500">Jawabanmu: </span>
                      <span className="font-semibold text-slate-900">
                        {userAnsDisplay ? (
                          <LatexText text={userAnsDisplay} />
                        ) : (
                          'Tidak dijawab'
                        )}
                      </span>
                    </div>
                  )}

                  <AnswerComparisonBox question={question} />
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* Active CBT Session */}
      {!isGrading && !examResult && currentQ && (
        <main className="max-w-5xl w-full mx-auto p-4 sm:p-6 flex-1 space-y-4">
          {gradeError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200/80 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{gradeError}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleSubmitExam()}
                className="px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition shrink-0 cursor-pointer"
              >
                Coba Kirim Ulang
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Main Left Question Panel */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold bg-blue-50 text-[#1D63FF] px-3 py-1 rounded-lg">
                    Soal No. {currentQ.number}
                  </span>
                  <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                    {getQuestionTypeBadge(currentQ.type)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setFlaggedQuestions((prev) => ({
                      ...prev,
                      [currentQ.number]: !prev[currentQ.number],
                    }))
                  }
                  className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    flaggedQuestions[currentQ.number]
                      ? 'bg-amber-50 text-amber-700 border-amber-300'
                      : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Ragu-ragu</span>
                </button>
              </div>

              {/* Question Text */}
              <div className="text-sm sm:text-[15px] text-slate-800 leading-relaxed mb-5 whitespace-pre-line">
                <LatexText text={currentQ.question_text} />
              </div>

              {/* Question Diagram / Image (hidden when question already renders a table) */}
              {currentQ.image_url && !hasEmbeddedTable(currentQ.question_text) && (
                <div className="mb-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQ.image_url}
                    alt={`Gambar Soal ${currentQ.number}`}
                    className="max-h-80 w-auto max-w-full rounded-xl border border-slate-200/80 bg-white p-2 object-contain"
                  />
                </div>
              )}

              {/* Type 1: Single Choice */}
              {currentQ.type === 'single_choice' && currentQ.options && (
                <div className="space-y-2.5">
                  {OPTION_KEYS.map((key) => {
                    const label = currentQ.options?.[key];
                    const optionImageUrl = currentQ.option_images?.[key];
                    if (!label && !optionImageUrl) return null;
                    const isSelected = userAnswers[currentQ.number] === key;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleAnswerChange(currentQ, key)}
                        className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 transition cursor-pointer ${
                          isSelected
                            ? 'border-[#1D63FF] bg-blue-50/50 text-slate-900 font-medium'
                            : 'border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/70 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected
                              ? 'bg-[#1D63FF] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {key}
                        </span>
                        <div className="pt-0.5 leading-relaxed space-y-2 min-w-0 flex-1">
                          {label && (
                            <div>
                              <LatexText text={label} />
                            </div>
                          )}
                          {optionImageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={optionImageUrl}
                              alt={`Gambar Pilihan ${key}`}
                              className="max-h-48 w-auto max-w-full rounded-lg border border-slate-200/80 bg-white p-1.5 object-contain"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Type 2: Multiple Choice */}
              {currentQ.type === 'multiple_choice' && currentQ.options && (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-400 mb-2">
                    *Kamu dapat memilih lebih dari satu jawaban yang benar
                  </p>
                  {OPTION_KEYS.map((key) => {
                    const label = currentQ.options?.[key];
                    const optionImageUrl = currentQ.option_images?.[key];
                    if (!label && !optionImageUrl) return null;
                    const rawSelected = userAnswers[currentQ.number];
                    const selectedList = Array.isArray(rawSelected)
                      ? rawSelected
                      : [];
                    const isChecked = selectedList.includes(key);

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleAnswerChange(currentQ, key)}
                        className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 transition cursor-pointer ${
                          isChecked
                            ? 'border-[#1D63FF] bg-blue-50/50 text-slate-900 font-medium'
                            : 'border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/70 text-slate-700'
                        }`}
                      >
                        <div className="pt-0.5 text-[#1D63FF] shrink-0">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <span className="font-semibold text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded shrink-0">
                          {key}
                        </span>
                        <div className="pt-0.5 leading-relaxed space-y-2 min-w-0 flex-1">
                          {label && (
                            <div>
                              <LatexText text={label} />
                            </div>
                          )}
                          {optionImageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={optionImageUrl}
                              alt={`Gambar Pilihan ${key}`}
                              className="max-h-48 w-auto max-w-full rounded-lg border border-slate-200/80 bg-white p-1.5 object-contain"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Type 3: Short Answer (with optional multi-part sub-questions a, b, c...) */}
              {currentQ.type === 'short_answer' &&
                (Array.isArray(currentQ.sub_questions) &&
                currentQ.sub_questions.length > 0 ? (
                  <div className="space-y-4">
                    {currentQ.sub_questions.map((sub) => {
                      const existing = userAnswers[currentQ.number];
                      const subValue =
                        existing &&
                        typeof existing === 'object' &&
                        !Array.isArray(existing)
                          ? existing[sub.label] ?? ''
                          : '';

                      return (
                        <div
                          key={sub.label}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5"
                        >
                          <label
                            htmlFor={`sub-answer-${currentQ.number}-${sub.label}`}
                            className="flex items-start gap-2.5 text-sm text-slate-800 leading-relaxed"
                          >
                            <span className="w-6 h-6 rounded-lg bg-blue-50 text-[#1D63FF] font-bold text-xs flex items-center justify-center shrink-0 uppercase mt-0.5">
                              {sub.label}
                            </span>
                            <span className="whitespace-pre-line">
                              <LatexText text={sub.prompt} />
                            </span>
                          </label>
                          <input
                            id={`sub-answer-${currentQ.number}-${sub.label}`}
                            type="text"
                            placeholder={`Tulis jawaban bagian ${sub.label}...`}
                            value={subValue}
                            onChange={(e) =>
                              handleSubAnswerChange(
                                currentQ.number,
                                sub.label,
                                e.target.value
                              )
                            }
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor={`short-answer-${currentQ.number}`}
                      className="block text-xs font-medium text-slate-500 mb-2"
                    >
                      Ketik jawaban singkatmu di bawah ini:
                    </label>
                    <input
                      id={`short-answer-${currentQ.number}`}
                      type="text"
                      placeholder="Tulis jawaban..."
                      value={
                        typeof userAnswers[currentQ.number] === 'string'
                          ? (userAnswers[currentQ.number] as string)
                          : ''
                      }
                      onChange={(e) => handleAnswerChange(currentQ, e.target.value)}
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                ))}

              {/* Mode Latihan: Toggle Solution */}
              {mode === 'practice' && (
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const nextRevealed = !revealedSolutions[currentQ.number];
                      setRevealedSolutions((prev) => ({
                        ...prev,
                        [currentQ.number]: nextRevealed,
                      }));
                      if (nextRevealed && questionNeedsSolution(currentQ)) {
                        void fetchSolutionForQuestion(currentQ.number);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition cursor-pointer"
                  >
                    {revealedSolutions[currentQ.number] ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Sembunyikan Solusi</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#1D63FF]" />
                        <span>Lihat Solusi</span>
                      </>
                    )}
                  </button>

                  {revealedSolutions[currentQ.number] && (
                    <AnswerComparisonBox
                      question={currentQ}
                      isLoading={Boolean(solvingQuestions[currentQ.number])}
                      error={solveErrors[currentQ.number] ?? null}
                      onRetry={() => void fetchSolutionForQuestion(currentQ.number)}
                    />
                  )}
                </div>
              )}

              {/* Prev / Next Navigation */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>

                {currentQIndex === questions.length - 1 && mode === 'exam' ? (
                  <button
                    type="button"
                    onClick={() => setShowConfirmFinish(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#1D63FF] hover:bg-blue-700 text-white shadow-sm transition cursor-pointer"
                  >
                    <span>Selesai Ujian</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={currentQIndex === questions.length - 1}
                    onClick={() =>
                      setCurrentQIndex((i) =>
                        Math.min(questions.length - 1, i + 1)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>Selanjutnya</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Right Sidebar: Question Navigator */}
            <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 lg:sticky lg:top-20">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Navigasi Soal
                </h3>
                <span className="text-[11px] font-medium text-slate-500">
                  {answeredCount}/{questions.length} terjawab
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const isAnswered = isQuestionAnswered(userAnswers[q.number]);
                  const isFlagged = Boolean(flaggedQuestions[q.number]);
                  const isCurrent = idx === currentQIndex;

                  let btnStyle =
                    'bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100';
                  if (isFlagged) {
                    btnStyle = 'bg-amber-50 text-amber-700 border-amber-300';
                  } else if (isAnswered) {
                    btnStyle = 'bg-[#1D63FF] text-white border-[#1D63FF]';
                  }

                  return (
                    <button
                      key={q.number}
                      type="button"
                      onClick={() => setCurrentQIndex(idx)}
                      className={`h-9 rounded-xl text-xs font-semibold border transition cursor-pointer ${btnStyle} ${
                        isCurrent ? 'ring-2 ring-blue-300 ring-offset-1' : ''
                      }`}
                    >
                      {q.number}
                    </button>
                  );
                })}
              </div>

              {/* Status Legend */}
              <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#1D63FF] inline-block" />
                  <span>Terjawab</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300 inline-block" />
                  <span>Ragu-ragu</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-slate-100 border border-slate-200 inline-block" />
                  <span>Belum</span>
                </div>
              </div>
            </aside>
          </div>
        </main>
      )}

      {/* Exam Finish Confirmation Modal */}
      {showConfirmFinish && mode === 'exam' && !examResult && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setShowConfirmFinish(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-sm p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Kumpulkan Jawaban Ujian?
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Jawabanmu akan langsung dikoreksi dan skor akhir akan disimpan ke riwayat nilai.
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Soal terjawab</span>
                <span className="font-semibold text-slate-800">
                  {answeredCount} / {questions.length}
                </span>
              </div>
              {questions.length - answeredCount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Belum dijawab</span>
                  <span className="font-semibold text-red-600">
                    {questions.length - answeredCount} soal
                  </span>
                </div>
              )}
              {flaggedCount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Ditandai Ragu-ragu</span>
                  <span className="font-semibold text-amber-600">
                    {flaggedCount} soal
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmFinish(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitExam()}
                className="px-4 py-2 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition cursor-pointer"
              >
                Ya, Kumpulkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
