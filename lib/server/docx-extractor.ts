import mammoth from 'mammoth';
import type { SupabaseClient } from '@supabase/supabase-js';
import { uploadQuestionImage } from '@/lib/server/storage';

const ALLOWED_DOCX_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number(code);
      return Number.isFinite(num) ? String.fromCharCode(num) : '';
    });
}

function htmlToStructuredText(html: string): string {
  return decodeHtmlEntities(
    html
      // Preserve image placeholder markers emitted by our convertImage handler
      .replace(/<img[^>]*data-examify-url="([^"]+)"[^>]*\/?>/gi, '\n[IMAGE_URL: $1]\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|tr|li|blockquote)>/gi, '\n')
      .replace(/<\/(td|th)>/gi, ' | ')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts text from a `.docx` file while uploading embedded Word images
 * (`word/media/*`) to Supabase Storage and injecting `[IMAGE_URL: https://...]`
 * placeholders inline so Gemini can bind them to `image_url` / `option_images`.
 */
export async function extractDocxWithImages(
  admin: SupabaseClient,
  userId: string,
  buffer: Buffer
): Promise<{ text: string; uploadedImageCount: number }> {
  let uploadedImageCount = 0;
  const folderPrefix = `docx/${userId}`;

  const result = await mammoth.convertToHtml(
    { buffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const contentType = (image.contentType || 'image/png').toLowerCase();
        if (!ALLOWED_DOCX_IMAGE_MIMES.has(contentType)) {
          return { src: '' };
        }
        try {
          const imgBuffer = await image.readAsBuffer();
          if (!imgBuffer || imgBuffer.length === 0) {
            return { src: '' };
          }
          const normalizedMime =
            contentType === 'image/jpg' ? 'image/jpeg' : contentType;
          const publicUrl = await uploadQuestionImage(
            admin,
            imgBuffer,
            normalizedMime,
            folderPrefix
          );
          uploadedImageCount += 1;
          return {
            src: publicUrl,
            'data-examify-url': publicUrl,
          };
        } catch (err) {
          console.warn('[docx] Failed to upload embedded image:', err);
          return { src: '' };
        }
      }),
    }
  );

  const text = htmlToStructuredText(result.value);
  return { text, uploadedImageCount };
}
