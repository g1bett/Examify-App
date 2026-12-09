import { NextResponse, type NextRequest } from 'next/server';
import { Type, type Schema } from '@google/genai';
import type { GradedDetail, Question, UserAnswer } from '@/types/examify';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  UUID_REGEX,
  getAuthenticatedUser,
  isRecord,
  jsonError,
  readJsonBody,
} from '@/lib/server/http';
import { GEMINI_MODEL, getGeminiClient } from '@/lib/server/gemini';
import { ensureUserProfile } from '@/lib/server/profile';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface ShortAnswerItem {
  number: number;
  question: string;
  referenceAnswers: string[];
  userAnswer: string;
}

const SHORT_ANSWER_SCHEMA: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      number: { type: Type.INTEGER },
      isCorrect: { type: Type.BOOLEAN },
    },
    required: ['number', 'isCorrect'],
    propertyOrdering: ['number', 'isCorrect'],
  },
};

const SHORT_ANSWER_SYSTEM_PROMPT = `Anda adalah penilai jawaban isian singkat yang adil dan konsisten.
Untuk setiap item, tentukan apakah "userAnswer" BENAR dibandingkan "referenceAnswers" (salah satu cukup).
- Anggap benar jika setara secara matematis/semantik: mis. "0.5" = "1/2" = "$\\frac{1}{2}$", "50%" = "0,5", perbedaan satuan yang setara, huruf besar/kecil, spasi, atau sinonim yang tepat.
- Koma desimal (Indonesia) dan titik desimal dianggap sama.
- Anggap salah jika nilai/konsep berbeda, tidak lengkap secara esensial, atau hanya tebakan umum.
Kembalikan array JSON {number, isCorrect} untuk SETIAP item.`;

// ---------------------------------------------------------------------------
// Answer helpers
// ---------------------------------------------------------------------------

function parseUserAnswers(value: unknown): Map<number, UserAnswer> {
  const answers = new Map<number, UserAnswer>();
  if (!isRecord(value)) return answers;

  for (const [key, raw] of Object.entries(value)) {
    const number = Number(key);
    if (!Number.isInteger(number)) continue;
    if (typeof raw === 'string') {
      answers.set(number, raw);
    } else if (Array.isArray(raw)) {
      answers.set(
        number,
        raw.filter((item): item is string => typeof item === 'string')
      );
    }
  }
  return answers;
}

/** File answer key is authoritative when present; otherwise fall back to AI. */
function correctAnswerOf(question: Question): string | string[] {
  const fileAnswer = question.file_answer;
  const hasFileAnswer = Array.isArray(fileAnswer)
    ? fileAnswer.length > 0
    : typeof fileAnswer === 'string' && fileAnswer.trim().length > 0;
  return hasFileAnswer && fileAnswer !== null ? fileAnswer : question.ai_answer;
}

function toLetterSet(value: UserAnswer | null | undefined): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return [...new Set(list.map((item) => item.trim().toUpperCase()).filter(Boolean))].sort();
}

function firstString(value: UserAnswer | null | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? '').trim();
  return (value ?? '').trim();
}

function looseNormalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/\$/g, '')
    .replace(/\\,|\\;|\\!/g, '')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
}

async function gradeShortAnswersWithAI(
  items: ShortAnswerItem[]
): Promise<Map<number, boolean>> {
  const results = new Map<number, boolean>();
  if (items.length === 0) return results;

  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [{ text: JSON.stringify(items) }],
        },
      ],
      config: {
        systemInstruction: SHORT_ANSWER_SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: SHORT_ANSWER_SCHEMA,
        temperature: 0,
      },
    });

    const parsed: unknown = JSON.parse(response.text ?? '[]');
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (
          isRecord(entry) &&
          typeof entry.number === 'number' &&
          typeof entry.isCorrect === 'boolean'
        ) {
          results.set(entry.number, entry.isCorrect);
        }
      }
    }
  } catch (error) {
    console.error('[grade] Gemini short-answer grading failed, using fallback:', error);
  }

  // Fallback for anything the AI did not return: strict normalized comparison.
  for (const item of items) {
    if (!results.has(item.number)) {
      const user = looseNormalize(item.userAnswer);
      results.set(
        item.number,
        item.referenceAnswers.some((ref) => looseNormalize(ref) === user)
      );
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body)) {
    return jsonError('Body request tidak valid.', 400);
  }
  const { tryoutId } = body;
  if (typeof tryoutId !== 'string' || !UUID_REGEX.test(tryoutId)) {
    return jsonError('tryoutId tidak valid.', 400);
  }
  const userAnswers = parseUserAnswers(body.userAnswers);

  const admin = createAdminClient();
  await ensureUserProfile(admin, user);

  // Fetch tryout & verify access (owner or has tryout_shares row)
  const { data: tryout, error: tryoutError } = await admin
    .from('tryouts')
    .select('id, user_id, questions')
    .eq('id', tryoutId)
    .maybeSingle<{ id: string; user_id: string; questions: Question[] }>();

  if (tryoutError) {
    console.error('[grade] fetch tryout failed:', tryoutError);
    return jsonError('Gagal memuat tryout.', 500);
  }
  if (!tryout) {
    return jsonError('Tryout tidak ditemukan.', 404);
  }

  if (tryout.user_id !== user.id) {
    const { data: share } = await admin
      .from('tryout_shares')
      .select('id')
      .eq('tryout_id', tryout.id)
      .eq('user_id', user.id)
      .maybeSingle<{ id: string }>();
    if (!share) {
      return jsonError('Anda tidak memiliki akses ke tryout ini.', 403);
    }
  }

  const questions = Array.isArray(tryout.questions) ? tryout.questions : [];
  const details = new Map<number, GradedDetail>();
  const shortAnswerItems: ShortAnswerItem[] = [];

  for (const question of questions) {
    const userAnswer = userAnswers.get(question.number) ?? null;
    const correctAnswer = correctAnswerOf(question);
    let isCorrect = false;

    if (question.type === 'single_choice') {
      const given = firstString(userAnswer).toUpperCase();
      const expected = firstString(correctAnswer).toUpperCase();
      isCorrect = given.length > 0 && given === expected;
    } else if (question.type === 'multiple_choice') {
      const given = toLetterSet(userAnswer);
      const expected = toLetterSet(correctAnswer);
      isCorrect =
        given.length > 0 &&
        given.length === expected.length &&
        given.every((letter, i) => letter === expected[i]);
    } else {
      const given = firstString(userAnswer);
      if (given.length > 0) {
        const references = [question.file_answer, question.ai_answer]
          .flatMap((ref) => (Array.isArray(ref) ? ref : ref ? [ref] : []))
          .map((ref) => ref.trim())
          .filter(Boolean);
        shortAnswerItems.push({
          number: question.number,
          question: question.question_text,
          referenceAnswers: [...new Set(references)],
          userAnswer: given.slice(0, 2000),
        });
      }
      // Empty short answers stay `false`.
    }

    details.set(question.number, {
      number: question.number,
      type: question.type,
      isCorrect,
      userAnswer,
      correctAnswer,
    });
  }

  // Batch all non-empty short answers into ONE Gemini call
  const shortResults = await gradeShortAnswersWithAI(shortAnswerItems);
  for (const [number, isCorrect] of shortResults) {
    const detail = details.get(number);
    if (detail) detail.isCorrect = isCorrect;
  }

  const gradedDetails = [...details.values()].sort((a, b) => a.number - b.number);
  const totalQuestions = gradedDetails.length;
  const correctCount = gradedDetails.filter((d) => d.isCorrect).length;
  const scorePercentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const { data: attempt, error: attemptError } = await admin
    .from('attempts')
    .insert({
      tryout_id: tryout.id,
      user_id: user.id,
      score_percentage: scorePercentage,
      correct_count: correctCount,
      total_questions: totalQuestions,
    })
    .select('id')
    .single<{ id: string }>();

  if (attemptError || !attempt) {
    console.error('[grade] insert attempt failed:', attemptError);
    return jsonError('Gagal menyimpan hasil ujian.', 500);
  }

  return NextResponse.json({
    scorePercentage,
    correctCount,
    totalQuestions,
    attemptId: attempt.id,
    gradedDetails,
  });
}
