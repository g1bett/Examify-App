import { NextResponse, type NextRequest } from 'next/server';
import type { Part } from '@google/genai';
import type { Tryout, TryoutPayload } from '@/types/examify';
import { createAdminClient } from '@/utils/supabase/admin';
import { getAuthenticatedUser, jsonError } from '@/lib/server/http';
import { ensureUserProfile } from '@/lib/server/profile';
import { GEMINI_MODEL, getGeminiClient } from '@/lib/server/gemini';
import { generateShareCode } from '@/lib/server/share-code';
import {
  TRYOUT_RESPONSE_SCHEMA,
  TRYOUT_SYSTEM_PROMPT,
  normalizeTryoutPayload,
} from '@/lib/server/tryout-ai';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4 MB
const MAX_RAW_TEXT_LENGTH = 60_000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_SHARE_CODE_ATTEMPTS = 5;

async function extractTryoutWithGemini(
  file: File | null,
  rawText: string
): Promise<TryoutPayload> {
  const parts: Part[] = [];

  if (file) {
    const base64Data = Buffer.from(await file.arrayBuffer()).toString('base64');
    parts.push({ inlineData: { data: base64Data, mimeType: file.type } });
  }

  if (rawText) {
    parts.push({ text: `Teks soal dari pengguna:\n\n${rawText}` });
  }

  parts.push({
    text: 'Ekstrak semua soal di atas sesuai aturan dan kembalikan JSON sesuai skema.',
  });

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: TRYOUT_SYSTEM_PROMPT,
      responseMimeType: 'application/json',
      responseSchema: TRYOUT_RESPONSE_SCHEMA,
      temperature: 0.2,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Gemini returned invalid JSON.');
  }

  return normalizeTryoutPayload(parsed);
}

export async function POST(request: NextRequest) {
  // 1. Auth
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  // 2. Parse & validate input (file and/or rawText)
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError('Format request tidak valid. Gunakan multipart/form-data.', 400);
  }

  const fileEntry = formData.get('file');
  const file = fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;
  const rawTextEntry = formData.get('rawText');
  const rawText = typeof rawTextEntry === 'string' ? rawTextEntry.trim() : '';

  if (!file && !rawText) {
    return jsonError('Unggah file soal atau tempel teks soal terlebih dahulu.', 400);
  }
  if (file && file.size > MAX_FILE_SIZE) {
    return jsonError('Ukuran file maksimal 4 MB.', 400);
  }
  if (file && !ALLOWED_MIME_TYPES.has(file.type)) {
    return jsonError('Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.', 400);
  }
  if (rawText.length > MAX_RAW_TEXT_LENGTH) {
    return jsonError(
      `Teks soal terlalu panjang (maksimal ${MAX_RAW_TEXT_LENGTH.toLocaleString('id-ID')} karakter).`,
      400
    );
  }

  const admin = createAdminClient();

  // 3. Ensure profile exists & pre-check credits (auto-provisions if trigger missed)
  const { profile, error: profileError } = await ensureUserProfile(admin, user);

  if (profileError || !profile) {
    return jsonError(profileError || 'Profil pengguna tidak ditemukan.', 500);
  }
  if (profile.credits < 1) {
    return jsonError('Kuota tidak cukup. Silakan beli kuota terlebih dahulu.', 402);
  }

  // 4. Atomically deduct 1 credit BEFORE the AI call (race-safe).
  const { data: deducted, error: deductError } = await admin.rpc(
    'decrement_credits',
    { p_user_id: user.id, p_amount: 1 }
  );

  if (deductError) {
    console.error('[generate] decrement_credits failed:', deductError);
    return jsonError('Gagal memproses kuota. Silakan coba lagi.', 500);
  }
  if (deducted !== true) {
    return jsonError('Kuota tidak cukup. Silakan beli kuota terlebih dahulu.', 402);
  }

  let refunded = false;
  const refundCredit = async () => {
    if (refunded) return;
    refunded = true;
    const { error } = await admin.rpc('increment_credits', {
      p_user_id: user.id,
      p_amount: 1,
    });
    if (error) console.error('[generate] CRITICAL refund failed:', user.id, error);
  };

  // 5. AI extraction + normalization
  let payload: TryoutPayload;
  try {
    payload = await extractTryoutWithGemini(file, rawText);
  } catch (error) {
    console.error('[generate] Gemini extraction failed:', error);
    await refundCredit();
    return jsonError(
      'AI gagal memproses soal. Kuota Anda telah dikembalikan, silakan coba lagi.',
      502
    );
  }

  if (payload.questions.length === 0) {
    await refundCredit();
    return jsonError(
      'Tidak ada soal yang berhasil dikenali dari input. Kuota Anda telah dikembalikan.',
      422
    );
  }

  // 6. Insert tryout with a unique share_code (retry on unique collision)
  let tryout: Tryout | null = null;
  for (let attempt = 0; attempt < MAX_SHARE_CODE_ATTEMPTS && !tryout; attempt++) {
    const { data, error } = await admin
      .from('tryouts')
      .insert({
        user_id: user.id,
        title: payload.suggested_title,
        share_code: generateShareCode(),
        max_shared_users: 10,
        questions: payload.questions,
      })
      .select('*')
      .single<Tryout>();

    if (!error && data) {
      tryout = data;
      break;
    }
    if (error?.code === '23505') continue; // share_code collision -> retry

    console.error('[generate] insert tryout failed:', error);
    break;
  }

  if (!tryout) {
    await refundCredit();
    return jsonError(
      'Gagal menyimpan tryout. Kuota Anda telah dikembalikan, silakan coba lagi.',
      500
    );
  }

  const { data: updatedProfile } = await admin
    .from('profiles')
    .select('credits')
    .eq('id', user.id)
    .single<{ credits: number }>();

  return NextResponse.json(
    { tryout, remainingCredits: updatedProfile?.credits ?? null },
    { status: 201 }
  );
}
