import { type NextRequest } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all application routes except for:
     * - api (Route Handlers verify auth themselves; webhook uses signature auth)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico & metadata files
     * - public static assets (images, fonts, pdf.worker.min.mjs, stylesheets)
     */
    '/((?!api/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mjs|js|css|map|woff|woff2|ttf)$).*)',
  ],
};
