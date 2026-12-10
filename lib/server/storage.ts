import type { SupabaseClient } from '@supabase/supabase-js';

export const QUESTION_IMAGES_BUCKET = 'question-images';
export const TRYOUT_UPLOADS_BUCKET = 'tryout-uploads';
export const AVATARS_BUCKET = 'avatars';

let bucketEnsured = false;
let uploadsBucketEnsured = false;
let avatarsBucketEnsured = false;

/**
 * Ensures the public `question-images` bucket exists in Supabase Storage.
 * Safe to call repeatedly; caches success in-process.
 */
export async function ensureQuestionImagesBucket(
  admin: SupabaseClient
): Promise<void> {
  if (bucketEnsured) return;

  const { data: existing, error: getError } = await admin.storage.getBucket(
    QUESTION_IMAGES_BUCKET
  );
  if (existing && !getError) {
    bucketEnsured = true;
    return;
  }

  const { error: createError } = await admin.storage.createBucket(
    QUESTION_IMAGES_BUCKET,
    {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024, // 5 MB per cropped/embedded image
      allowedMimeTypes: [
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/gif',
      ],
    }
  );

  // Ignore "already exists" race condition
  if (
    createError &&
    !/already exists|duplicate/i.test(createError.message || '')
  ) {
    throw new Error(
      `Failed to initialize Supabase Storage bucket "${QUESTION_IMAGES_BUCKET}": ${createError.message}`
    );
  }

  bucketEnsured = true;
}

function extensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  return 'png';
}

/**
 * Uploads an image buffer to Supabase Storage `question-images` and returns its public URL.
 */
export async function uploadQuestionImage(
  admin: SupabaseClient,
  buffer: Buffer,
  contentType: string,
  pathPrefix: string
): Promise<string> {
  await ensureQuestionImagesBucket(admin);

  const ext = extensionForMime(contentType);
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const storagePath = `${pathPrefix}/${uniqueName}`;

  const { error: uploadError } = await admin.storage
    .from(QUESTION_IMAGES_BUCKET)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
      cacheControl: '31536000',
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data } = admin.storage
    .from(QUESTION_IMAGES_BUCKET)
    .getPublicUrl(storagePath);

  return data.publicUrl;
}

/**
 * Ensures the private `tryout-uploads` bucket exists for direct browser-to-Supabase
 * large file uploads (bypasses Vercel/serverless 4.5 MB request body limits).
 */
export async function ensureTryoutUploadsBucket(
  admin: SupabaseClient
): Promise<void> {
  if (uploadsBucketEnsured) return;

  const { data: existing, error: getError } = await admin.storage.getBucket(
    TRYOUT_UPLOADS_BUCKET
  );
  if (existing && !getError) {
    uploadsBucketEnsured = true;
    return;
  }

  const { error: createError } = await admin.storage.createBucket(
    TRYOUT_UPLOADS_BUCKET,
    {
      public: false,
      fileSizeLimit: 25 * 1024 * 1024, // 25 MB
    }
  );

  if (
    createError &&
    !/already exists|duplicate/i.test(createError.message || '')
  ) {
    throw new Error(
      `Failed to initialize Supabase Storage bucket "${TRYOUT_UPLOADS_BUCKET}": ${createError.message}`
    );
  }

  uploadsBucketEnsured = true;
}

export async function createSignedTryoutUploadUrl(
  admin: SupabaseClient,
  userId: string,
  safeExt: string
): Promise<{ path: string; signedUrl: string; token: string }> {
  await ensureTryoutUploadsBucket(admin);

  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${safeExt}`;
  const path = `${userId}/${uniqueName}`;

  const { data, error } = await admin.storage
    .from(TRYOUT_UPLOADS_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) {
    throw new Error(
      `Failed to create signed upload URL: ${error?.message || 'unknown error'}`
    );
  }

  return {
    path: data.path,
    signedUrl: data.signedUrl,
    token: data.token,
  };
}

export async function downloadTryoutUpload(
  admin: SupabaseClient,
  storagePath: string
): Promise<Buffer> {
  const { data, error } = await admin.storage
    .from(TRYOUT_UPLOADS_BUCKET)
    .download(storagePath);

  if (error || !data) {
    throw new Error(
      `Failed to download uploaded file: ${error?.message || 'not found'}`
    );
  }

  return Buffer.from(await data.arrayBuffer());
}

export async function deleteTryoutUpload(
  admin: SupabaseClient,
  storagePath: string
): Promise<void> {
  const { error } = await admin.storage
    .from(TRYOUT_UPLOADS_BUCKET)
    .remove([storagePath]);
  if (error) {
    console.warn('[storage] Failed to cleanup temp upload:', storagePath, error.message);
  }
}

/**
 * Ensures the public `avatars` bucket exists in Supabase Storage.
 */
export async function ensureAvatarsBucket(
  admin: SupabaseClient
): Promise<void> {
  if (avatarsBucketEnsured) return;

  const { data: existing, error: getError } = await admin.storage.getBucket(
    AVATARS_BUCKET
  );
  if (existing && !getError) {
    avatarsBucketEnsured = true;
    return;
  }

  const { error: createError } = await admin.storage.createBucket(
    AVATARS_BUCKET,
    {
      public: true,
      fileSizeLimit: 2 * 1024 * 1024, // 2 MB per avatar
      allowedMimeTypes: [
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/gif',
      ],
    }
  );

  if (
    createError &&
    !/already exists|duplicate/i.test(createError.message || '')
  ) {
    throw new Error(
      `Failed to initialize Supabase Storage bucket "${AVATARS_BUCKET}": ${createError.message}`
    );
  }

  avatarsBucketEnsured = true;
}

/**
 * Uploads a user avatar to the public `avatars` bucket and returns its public URL.
 */
export async function uploadUserAvatar(
  admin: SupabaseClient,
  userId: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  await ensureAvatarsBucket(admin);

  const ext = extensionForMime(contentType);
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storagePath = `${userId}/${uniqueName}`;

  const { error: uploadError } = await admin.storage
    .from(AVATARS_BUCKET)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
      cacheControl: '31536000',
    });

  if (uploadError) {
    throw new Error(`Avatar upload failed: ${uploadError.message}`);
  }

  const { data } = admin.storage
    .from(AVATARS_BUCKET)
    .getPublicUrl(storagePath);

  return data.publicUrl;
}

/**
 * Best-effort cleanup of an old avatar stored in the `avatars` bucket.
 */
export async function deleteUserAvatarByUrl(
  admin: SupabaseClient,
  avatarUrl: string | null | undefined
): Promise<void> {
  if (!avatarUrl) return;
  const marker = `/storage/v1/object/public/${AVATARS_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return;

  const storagePath = decodeURIComponent(avatarUrl.slice(idx + marker.length).split('?')[0]);
  if (!storagePath) return;

  const { error } = await admin.storage
    .from(AVATARS_BUCKET)
    .remove([storagePath]);

  if (error) {
    console.warn('[storage] Failed to remove old avatar:', storagePath, error.message);
  }
}
