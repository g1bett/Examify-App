---
name: examify-fullstack-architecture
description: Comprehensive technical skill and coding standards for building Examify using Next.js 14+ App Router, Supabase (@supabase/ssr), Google Gemini SDK (@google/genai), KaTeX, and Midtrans Snap webhooks.
---

# Examify Full-Stack Engineering Skill (`SKILL.md`)

Use this skill whenever generating, refactoring, or debugging code for **Examify**. Strictly adhere to the modern SDKs, patterns, and security rules defined below. Do NOT fall back to deprecated libraries or legacy patterns.

> **Important Note on `DESIGN.md`:** `DESIGN.md` is a UI/UX visual prototype and design spec only. Do NOT copy its client-side prototype logic. Always implement AI calls server-side via Route Handlers using `@google/genai` and `gemini-2.5-flash`.

---

## 1. Next.js 14+ App Router & UI Conventions
- **Routing:** Always use the `app/` directory (`App Router`). Never create a `pages/` directory.
- **Server vs. Client Components:**
  - Default to React Server Components (RSC) for layouts, initial data fetching, and static pages (`/dashboard/home`).
  - Add `'use client'` at the top of files ONLY when using React hooks (`useState`, `useEffect`), browser APIs (`window.snap`, `navigator.clipboard`), or interactive CBT exam controls.
- **API Endpoints:** Implement backend endpoints as Route Handlers in `app/api/[...]/route.ts` using `NextRequest` and `NextResponse`.
- **Design System (Ultra-Clean Minimalist):**
  - Background: `#F8FAFC` (`bg-slate-50`), Card surfaces: `#FFFFFF` (`bg-white`) with soft rounded corners (`rounded-2xl`), subtle borders (`border-slate-200/70`), and light shadows (`shadow-sm`).
  - Primary Accent: Energetic Blue `#2563EB` (`bg-blue-600`, `text-blue-600`).
  - Secondary Accent: Warm Amber `#F59E0B` (`bg-amber-500`) strictly for quota/credit badges and "Ragu-ragu" flags.
  - Keep layouts spacious and uncluttered. Avoid promotional banners, noisy notifications, or heavy borders.

---

## 2. Supabase Auth, Database & RLS (`@supabase/ssr`)
- **NEVER** use the deprecated `@supabase/auth-helpers-nextjs`. Always use `@supabase/ssr`.
- **Client Setup:**
  - `utils/supabase/client.ts`: Uses `createBrowserClient` for Client Components.
  - `utils/supabase/server.ts`: Uses `createServerClient` with `cookies()` from `next/headers` for Server Components and Route Handlers.
  - `utils/supabase/admin.ts`: Uses `createClient` from `@supabase/supabase-js` with `SUPABASE_SERVICE_ROLE_KEY` ONLY in trusted server-side API routes (`/api/tryout/generate`, `/api/tryout/shared`, `/api/tryout/expand-share`, `/api/tryout/grade`, `/api/payment/webhook`) to bypass RLS safely.
- **Middleware (`middleware.ts`):** Refresh Supabase auth sessions on every request and protect `/dashboard/*` and `/tryout/*` routes (redirect unauthenticated users to `/login`).
- **Database Security, RLS & Atomicity:**
  - **NEVER** create a broad `SELECT` RLS policy on `tryouts` to support `share_code` lookup (it allows scraping all tryouts). Always resolve `share_code` server-side via `POST /api/tryout/shared` using `admin` client while enforcing the `max_shared_users` limit via `tryout_shares`.
  - Always enforce `credits >= 1` on the server before running AI extraction or expanding share capacity.
  - Always use Postgres RPC functions (`decrement_credits`, `increment_credits`, `expand_tryout_share_capacity`) for atomic updates so concurrent requests never cause race conditions.

---

## 3. Google Gemini API (`@google/genai`) — STRICT MODERN SDK
- **NEVER** use the legacy `@google/generative-ai` package. Always import from `@google/genai`.
- **Initialization:**
  ```typescript
  import { GoogleGenAI, Type } from '@google/genai';
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  ```
- **Model Selection:** Always use `gemini-2.5-flash` for both multimodal document/image/text extraction and fast short-answer grading.
- **Input Handling (File & Text):**
  - Support both uploaded `File` (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`, max 4 MB) and/or `rawText` string in `POST /api/tryout/generate`.
  - Convert uploaded `File` objects into Base64 `inlineData` parts:
    ```typescript
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const filePart = {
      inlineData: {
        data: base64Data,
        mimeType: file.type,
      },
    };
    ```
- **Structured Outputs (`responseSchema`) — NO UNION TYPES:**
  - Always enforce `responseMimeType: 'application/json'` and pass a strict `responseSchema` using `Type.OBJECT`, `Type.ARRAY`, `Type.STRING`, `Type.INTEGER`, and `Type.BOOLEAN`.
  - Because Gemini `responseSchema` does not reliably support union types (`string | string[]`), define separate nullable fields in the schema (`file_answer_single`, `file_answer_multiple`, `ai_answer_single`, `ai_answer_multiple`) and normalize them into `file_answer` and `ai_answer` on the server before saving to PostgreSQL.
  - Ensure the AI distinguishes all 3 question types:
    1. `'single_choice'` (1 correct answer, `options` A–E populated)
    2. `'multiple_choice'` (>1 correct answers, `options` A–E populated, `ai_answer` as `string[]`)
    3. `'short_answer'` (open text/numeric input, `options: null`)
  - Instruct Gemini to extract `file_answer` **ONLY** if an answer key is visibly present in the uploaded file/text; otherwise set it to `null`. Always generate `ai_answer` and `ai_explanation`.
  - Instruct Gemini: if a question references a diagram, chart, or figure that cannot be represented as text, append `"[Catatan: Soal ini merujuk pada gambar/grafik di dokumen asli]"` to `question_text`.

---

## 4. Math & LaTeX Rendering (`katex` ONLY)
- **DO NOT** install or use `react-katex` (known peer dependency conflicts with React 18/19). Use `katex` directly and import `'katex/dist/katex.min.css'` in `app/layout.tsx`.
- Instruct Gemini in the system prompt to wrap inline mathematical/chemical formulas in `$ ... $` and block equations in `$$ ... $$`.
- Create a reusable `<LatexText text={content} />` component that parses `$$ ... $$` and `$ ... $` delimiters safely using `katex.renderToString(..., { throwOnError: false })` so malformed LaTeX never crashes the React tree.

---

## 5. Midtrans Snap & Webhook Security
- **Checkout (`POST /api/payment/create`):**
  - Never trust prices sent from the frontend. Map `packageType` to fixed server-side IDR amounts:
    - `'1_quota'` -> `{ quota: 1, amount: 4000 }`
    - `'10_quota'` -> `{ quota: 10, amount: 25000 }`
    - `'20_quota'` -> `{ quota: 20, amount: 40000 }`
  - Encode Basic Auth header as `Buffer.from(process.env.MIDTRANS_SERVER_KEY + ':').toString('base64')`.
- **Webhook (`POST /api/payment/webhook`):**
  - Always verify the SHA-512 signature before updating the database:
    ```typescript
    import crypto from 'crypto';
    const expectedSignature = crypto
      .createHash('sha512')
      .update(`${order_id}${status_code}${gross_amount}${process.env.MIDTRANS_SERVER_KEY}`)
      .digest('hex');
    if (signature_key !== expectedSignature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 403 });
    }
    ```
  - **Idempotency Check:** Before adding credits, verify the transaction in `transactions` still has `status === 'pending'`. Update `status = 'paid'` and call `increment_credits` RPC only once.

---

## 6. Verification Checklist Before Completing Any Task
1. Are all TypeScript types strictly defined without `any` abuse?
2. Does the UI remain clean, uncluttered, and faithful to the `#F8FAFC` / `#2563EB` / `#F59E0B` palette?
3. Does `<AnswerComparisonBox />` display both `Jawaban File Soal` (with fallback `"Tidak tersedia di file soal"`) and `Jawaban AI` + `Pembahasan AI` using `<LatexText />`?
4. Is the 10-user default share limit enforced server-side via `tryout_shares`, with `+10` capacity expansion costing `1` credit?
5. Are exam results saved to `attempts` and displayed in the tryout detail view?
6. Are secret keys (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `MIDTRANS_SERVER_KEY`) kept strictly in server-side Route Handlers and never prefixed with `NEXT_PUBLIC_`?