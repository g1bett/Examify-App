import { Type, type Schema } from '@google/genai';
import type {
  Question,
  QuestionOptions,
  QuestionType,
  TryoutPayload,
} from '@/types/examify';
import { isRecord } from '@/lib/server/http';

// ============================================================================
// Gemini responseSchema — NO union types.
// `file_answer` / `ai_answer` are split into *_single (STRING) and
// *_multiple (ARRAY<STRING>) nullable fields, then normalized on the server.
// ============================================================================

const nullableString: Schema = { type: Type.STRING, nullable: true };
const nullableStringArray: Schema = {
  type: Type.ARRAY,
  items: { type: Type.STRING },
  nullable: true,
};

export const TRYOUT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    suggested_title: {
      type: Type.STRING,
      description: 'Judul singkat dan deskriptif untuk tryout (Bahasa Indonesia).',
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          number: { type: Type.INTEGER },
          type: {
            type: Type.STRING,
            format: 'enum',
            enum: ['single_choice', 'multiple_choice', 'short_answer'],
          },
          question_text: { type: Type.STRING },
          options: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              A: { type: Type.STRING },
              B: { type: Type.STRING },
              C: { type: Type.STRING },
              D: { type: Type.STRING },
              E: nullableString,
            },
            required: ['A', 'B', 'C', 'D'],
            propertyOrdering: ['A', 'B', 'C', 'D', 'E'],
          },
          file_answer_single: nullableString,
          file_answer_multiple: nullableStringArray,
          ai_answer_single: nullableString,
          ai_answer_multiple: nullableStringArray,
          ai_explanation: { type: Type.STRING },
        },
        required: [
          'number',
          'type',
          'question_text',
          'options',
          'file_answer_single',
          'file_answer_multiple',
          'ai_answer_single',
          'ai_answer_multiple',
          'ai_explanation',
        ],
        propertyOrdering: [
          'number',
          'type',
          'question_text',
          'options',
          'file_answer_single',
          'file_answer_multiple',
          'ai_answer_single',
          'ai_answer_multiple',
          'ai_explanation',
        ],
      },
    },
  },
  required: ['suggested_title', 'questions'],
  propertyOrdering: ['suggested_title', 'questions'],
};

export const DIAGRAM_NOTE =
  '[Catatan: Soal ini merujuk pada gambar/grafik di dokumen asli]';

export const TRYOUT_SYSTEM_PROMPT = `Anda adalah asisten pembuat soal tryout/CBT untuk pelajar Indonesia.
Tugas Anda: ekstrak SEMUA soal dari file dan/atau teks yang diberikan, lalu kembalikan JSON sesuai skema.

Aturan wajib:
1. Ekstrak setiap soal secara akurat dan lengkap, urut sesuai dokumen. Jangan mengarang soal baru.
2. Tulis semua rumus matematika/fisika/kimia dalam LaTeX: gunakan $...$ untuk inline dan $$...$$ untuk blok. Jangan memakai \\( \\) atau \\[ \\].
3. Klasifikasikan "type":
   - "single_choice": pilihan ganda dengan tepat 1 jawaban benar. Isi "options" A-D (E jika ada).
   - "multiple_choice": pilihan ganda dengan lebih dari 1 jawaban benar (mis. "pilih semua yang benar", "jawaban bisa lebih dari satu"). Isi "options" A-D (E jika ada).
   - "short_answer": isian singkat/esai singkat/numerik tanpa pilihan. "options" = null.
4. Untuk "options", tulis HANYA isi pilihan tanpa awalan huruf (contoh: "12 cm", bukan "A. 12 cm"). Jika tidak ada opsi E, isi E dengan null.
5. Kunci jawaban dari file ("file_answer_single"/"file_answer_multiple"):
   - Isi HANYA jika kunci jawaban benar-benar tertulis secara eksplisit di file/teks input. Jika tidak ada, isi keduanya dengan null. Jangan menebak.
   - single_choice: "file_answer_single" = satu huruf (mis. "B"), "file_answer_multiple" = null.
   - multiple_choice: "file_answer_multiple" = array huruf (mis. ["A","C"]), "file_answer_single" = null.
   - short_answer: "file_answer_single" = teks jawaban, "file_answer_multiple" = null.
6. Jawaban AI ("ai_answer_single"/"ai_answer_multiple") WAJIB selalu diisi dengan hasil pengerjaan Anda sendiri:
   - single_choice: "ai_answer_single" = satu huruf, "ai_answer_multiple" = null.
   - multiple_choice: "ai_answer_multiple" = array huruf yang benar, "ai_answer_single" = null.
   - short_answer: "ai_answer_single" = jawaban singkat final (gunakan LaTeX bila perlu), "ai_answer_multiple" = null.
7. "ai_explanation" WAJIB diisi: pembahasan langkah demi langkah yang jelas dalam Bahasa Indonesia, gunakan LaTeX untuk rumus.
8. Jika soal merujuk pada gambar/diagram/grafik/tabel visual yang tidak dapat direpresentasikan sebagai teks, tambahkan di akhir "question_text": "${DIAGRAM_NOTE}".
9. "number" adalah nomor urut soal mulai dari 1.
10. "suggested_title" berupa judul singkat (maks. 80 karakter) yang menggambarkan mata pelajaran/topik soal.`;

// ============================================================================
// Server-side normalization: raw Gemini output -> clean `Question[]`
// ============================================================================

const QUESTION_TYPES: readonly QuestionType[] = [
  'single_choice',
  'multiple_choice',
  'short_answer',
];

function isQuestionType(value: unknown): value is QuestionType {
  return (
    typeof value === 'string' &&
    (QUESTION_TYPES as readonly string[]).includes(value)
  );
}

function asTrimmedString(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(asTrimmedString)
    .filter((item): item is string => item !== null);
}

function normalizeOptions(value: unknown): QuestionOptions | null {
  if (!isRecord(value)) return null;
  const A = asTrimmedString(value.A);
  const B = asTrimmedString(value.B);
  const C = asTrimmedString(value.C);
  const D = asTrimmedString(value.D);
  if (!A || !B || !C || !D) return null;
  const E = asTrimmedString(value.E);
  return E ? { A, B, C, D, E } : { A, B, C, D };
}

const LETTER_LIST_REGEX = /^[A-E](\s*(,|;|\/|&|DAN|AND)?\s*[A-E])*$/;
const LEADING_LETTER_REGEX = /^\(?([A-E])(?:[).:\s]|$)/;

/**
 * Extracts option letters from loosely formatted answers such as
 * "B", "b", "A. 12 cm", "(C)", "A, C", "A dan D". Returns sorted unique letters
 * restricted to the available option keys.
 */
function extractLetters(values: string[], allowed: Set<string>): string[] {
  const letters = new Set<string>();

  for (const value of values) {
    const upper = value.toUpperCase().trim();
    const compact = upper.replace(/[().]/g, '').trim();

    if (LETTER_LIST_REGEX.test(compact)) {
      // Strip connector words first so "DAN"/"AND" don't leak letters A/D.
      const lettersOnly = compact.replace(/DAN|AND/g, ' ');
      for (const match of lettersOnly.match(/[A-E]/g) ?? []) letters.add(match);
      continue;
    }

    const leading = upper.match(LEADING_LETTER_REGEX);
    if (leading) letters.add(leading[1]);
  }

  return [...letters].filter((letter) => allowed.has(letter)).sort();
}

function normalizeQuestion(raw: unknown, index: number): Question | null {
  if (!isRecord(raw)) return null;

  const questionText = asTrimmedString(raw.question_text);
  if (!questionText) return null;

  const options = normalizeOptions(raw.options);
  let type: QuestionType = isQuestionType(raw.type)
    ? raw.type
    : options
      ? 'single_choice'
      : 'short_answer';

  // A choice question without usable options can only be answered as text.
  if (type !== 'short_answer' && !options) type = 'short_answer';

  const fileSingle = asTrimmedString(raw.file_answer_single);
  const fileMultiple = asStringArray(raw.file_answer_multiple);
  const aiSingle = asTrimmedString(raw.ai_answer_single);
  const aiMultiple = asStringArray(raw.ai_answer_multiple);
  const explanation =
    asTrimmedString(raw.ai_explanation) ?? 'Pembahasan tidak tersedia.';

  const number = index + 1; // Re-number sequentially so `number` is a unique key.

  if (type === 'short_answer' || !options) {
    return {
      number,
      type: 'short_answer',
      question_text: questionText,
      options: null,
      file_answer:
        fileSingle ?? (fileMultiple.length > 0 ? fileMultiple.join(', ') : null),
      ai_answer: aiSingle ?? (aiMultiple.length > 0 ? aiMultiple.join(', ') : ''),
      ai_explanation: explanation,
    };
  }

  const allowed = new Set(Object.keys(options));

  if (type === 'single_choice') {
    const aiLetters = extractLetters(aiSingle ? [aiSingle] : aiMultiple, allowed);
    const fileLetters = extractLetters(
      fileSingle ? [fileSingle] : fileMultiple,
      allowed
    );
    return {
      number,
      type,
      question_text: questionText,
      options,
      file_answer: fileLetters[0] ?? null,
      ai_answer: aiLetters[0] ?? '',
      ai_explanation: explanation,
    };
  }

  // multiple_choice
  const aiLetters = extractLetters(
    [...aiMultiple, ...(aiSingle ? [aiSingle] : [])],
    allowed
  );
  const fileLetters = extractLetters(
    [...fileMultiple, ...(fileSingle ? [fileSingle] : [])],
    allowed
  );
  return {
    number,
    type,
    question_text: questionText,
    options,
    file_answer: fileLetters.length > 0 ? fileLetters : null,
    ai_answer: aiLetters,
    ai_explanation: explanation,
  };
}

const MAX_TITLE_LENGTH = 120;

export function normalizeTryoutPayload(raw: unknown): TryoutPayload {
  const record = isRecord(raw) ? raw : {};
  const rawQuestions = Array.isArray(record.questions) ? record.questions : [];

  const questions: Question[] = [];
  for (const rawQuestion of rawQuestions) {
    const normalized = normalizeQuestion(rawQuestion, questions.length);
    if (normalized) questions.push(normalized);
  }

  const title =
    asTrimmedString(record.suggested_title)?.slice(0, MAX_TITLE_LENGTH) ??
    `Tryout ${new Date().toLocaleDateString('id-ID')}`;

  return { suggested_title: title, questions };
}
