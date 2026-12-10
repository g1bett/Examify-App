import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  getAuthenticatedUser,
  isRecord,
  jsonError,
  readJsonBody,
} from '@/lib/server/http';
import { ensureUserProfile } from '@/lib/server/profile';
import { createSignedTryoutUploadUrl } from '@/lib/server/storage';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function resolveExtension(fileName: string, mimeType: string): string | null {
  const lowerMime = mimeType.toLowerCase().trim();
  const lowerName = fileName.toLowerCase().trim();

  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) return 'pdf';
  if (lowerMime === DOCX_MIME || lowerName.endsWith('.docx')) return 'docx';
  if (lowerMime === 'image/jpeg' || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) {
    return 'jpg';
  }
  if (lowerMime === 'image/png' || lowerName.endsWith('.png')) return 'png';
  if (lowerMime === 'image/webp' || lowerName.endsWith('.webp')) return 'webp';
  return null;
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body)) {
    return jsonError('Body request tidak valid.', 400);
  }

  const fileName = typeof body.fileName === 'string' ? body.fileName : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
  const fileSize = typeof body.fileSize === 'number' ? body.fileSize : 0;

  if (!fileName || fileSize <= 0) {
    return jsonError('Metadata file tidak valid.', 400);
  }
  if (fileSize > MAX_FILE_SIZE) {
    return jsonError('Ukuran file maksimal 25 MB.', 400);
  }

  const ext = resolveExtension(fileName, mimeType);
  if (!ext) {
    return jsonError(
      'Format file tidak didukung. Gunakan JPG, PNG, WEBP, PDF, atau DOCX.',
      400
    );
  }

  const admin = createAdminClient();
  const { profile, error: profileError } = await ensureUserProfile(admin, user);
  if (profileError || !profile) {
    return jsonError(profileError || 'Profil pengguna tidak ditemukan.', 500);
  }
  if (profile.credits < 1) {
    return jsonError('Kuota tidak cukup. Silakan beli kuota terlebih dahulu.', 402);
  }

  try {
    const signed = await createSignedTryoutUploadUrl(admin, user.id, ext);
    return NextResponse.json(signed);
  } catch (err) {
    console.error('[upload-url] Failed to create signed upload URL:', err);
    return jsonError('Gagal menyiapkan unggahan file. Silakan coba lagi.', 500);
  }
}
