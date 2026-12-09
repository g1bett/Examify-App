# AI Coding Agent Instructions: Examify (Vibecoding PRD)

## 1. Role & Objective
You are an expert Full-Stack Software Engineer building **Examify**, an AI-powered Tryout/CBT (Computer-Based Test) web application for a hackathon. Your goal is to build a clean, responsive, and production-ready MVP implementing every flow, database schema, AI integration, share-capacity system, attempt history, and payment webhook specified below.

> **Reference Note:** Use `DESIGN.md` strictly as the visual/UX reference. Do NOT copy its client-side prototype logic; implement all AI, share-lookup, and payment operations in Next.js server-side Route Handlers following `SKILL.md`.

---

## 2. Tech Stack
- **Frontend & Backend Framework:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide React (icons), Shadcn/UI (components).
- **Database & Auth:** Supabase (PostgreSQL, Supabase Auth, `@supabase/ssr`).
- **AI Multimodal & Grading Engine:** Google Gemini API (`@google/genai` SDK using `gemini-2.5-flash` with Structured Outputs / `responseSchema`).
- **Math & Science Rendering:** `katex` (pure library, NO `react-katex`) via a custom `<LatexText />` component.
- **Payment Gateway:** Midtrans Snap API (Sandbox/Production) + Webhook notification handler.

---

## 3. Database Schema, RPC Functions & Security (Supabase PostgreSQL)

Create a SQL migration script with the following tables, triggers, RPC functions, and Row Level Security (RLS) policies:

### Table 1: `profiles`
- `id` (uuid, Primary Key, references `auth.users(id)` on delete cascade)
- `email` (text, not null)
- `full_name` (text)
- `credits` (integer, not null, default: `2`, check `credits >= 0`) — *Every newly registered user automatically receives 2 free credits.*
- `created_at` (timestamptz, default: `now()`)

**Trigger Requirement:**
Create a PostgreSQL function and trigger `on_auth_user_created` on `auth.users` (`AFTER INSERT`) that automatically inserts a row into `public.profiles` with `credits = 2`.

### Table 2: `tryouts`
- `id` (uuid, Primary Key, default: `gen_random_uuid()`)
- `user_id` (uuid, references `public.profiles(id)` on delete cascade, not null)
- `title` (text, not null)
- `share_code` (varchar(6), unique, not null) — *Auto-generated unique 6-character uppercase alphanumeric string (e.g., `A7X9K2`).*
- `max_shared_users` (integer, not null, default: `10`) — *Maximum unique non-owner users allowed to access this tryout via `share_code`. Increases by +10 per 1 credit spent.*
- `questions` (jsonb, not null) — *Stores the normalized structured array of questions.*
- `created_at` (timestamptz, default: `now()`)

### Table 3: `tryout_shares`
- `id` (uuid, Primary Key, default: `gen_random_uuid()`)
- `tryout_id` (uuid, references `public.tryouts(id)` on delete cascade, not null)
- `user_id` (uuid, references `public.profiles(id)` on delete cascade, not null)
- `created_at` (timestamptz, default: `now()`)
- **Constraint:** `UNIQUE(tryout_id, user_id)` — *Ensures each non-owner user consumes at most 1 share slot per tryout.*

### Table 4: `attempts`
- `id` (uuid, Primary Key, default: `gen_random_uuid()`)
- `tryout_id` (uuid, references `public.tryouts(id)` on delete cascade, not null)
- `user_id` (uuid, references `public.profiles(id)` on delete cascade, not null)
- `score_percentage` (integer, not null)
- `correct_count` (integer, not null)
- `total_questions` (integer, not null)
- `created_at` (timestamptz, default: `now()`)

### Table 5: `transactions`
- `id` (uuid, Primary Key, default: `gen_random_uuid()`)
- `order_id` (text, unique, not null)
- `user_id` (uuid, references `public.profiles(id)` on delete cascade, not null)
- `quota_amount` (integer, not null)
- `gross_amount` (integer, not null)
- `status` (text, not null, default: `'pending'`) — *Values: `'pending'`, `'paid'`, `'failed'`.*
- `created_at` (timestamptz, default: `now()`)

### Atomic PostgreSQL RPC Functions (Mandatory)
1. `decrement_credits(p_user_id uuid, p_amount integer default 1) returns boolean`:
   Atomically runs `UPDATE public.profiles SET credits = credits - p_amount WHERE id = p_user_id AND credits >= p_amount`. Returns `true` if a row was updated, `false` otherwise.
2. `increment_credits(p_user_id uuid, p_amount integer) returns void`:
   Atomically runs `UPDATE public.profiles SET credits = credits + p_amount WHERE id = p_user_id`.
3. `expand_tryout_share_capacity(p_user_id uuid, p_tryout_id uuid) returns integer`:
   In a single transaction: verifies `tryouts.user_id = p_user_id`, decrements `profiles.credits` by `1` (raising exception if `< 1`), increments `tryouts.max_shared_users` by `10`, and returns the new `max_shared_users` value.

### RLS Policies
- `profiles`: Users can `SELECT` their own profile. Credit mutations happen strictly via server-side `service_role` / RPC.
- `tryouts`: Owners can CRUD their own tryouts (`auth.uid() = user_id`). **Do NOT allow open `SELECT` for `share_code` via RLS** — shared tryouts are fetched exclusively via `POST /api/tryout/shared` or allowed only if the user already has a matching row in `tryout_shares` (`EXISTS (SELECT 1 FROM tryout_shares ts WHERE ts.tryout_id = tryouts.id AND ts.user_id = auth.uid())`).
- `tryout_shares`: Users can `SELECT` rows where `user_id = auth.uid()`, and tryout owners can `SELECT` counts for their own tryouts. Inserts are handled via server-side `service_role`.
- `attempts`: Users can `SELECT` their own attempts (`auth.uid() = user_id`). Inserts are handled via server-side `/api/tryout/grade`.
- `transactions`: Users can `SELECT` their own transactions (`auth.uid() = user_id`). Inserts/updates handled via server-side API routes.

---

## 4. Data Contracts (TypeScript Interfaces)

### Stored Normalized Schema (`tryouts.questions`)
```typescript
export type QuestionType = 'single_choice' | 'multiple_choice' | 'short_answer';

export interface Question {
  number: number;
  type: QuestionType;
  question_text: string; // Use LaTeX $...$ for inline math and $$...$$ for block math
  options?: {
    A: string;
    B: string;
    C: string;
    D: string;
    E?: string;
  } | null; // Populated for 'single_choice' and 'multiple_choice'; null for 'short_answer'
  file_answer: string | string[] | null; // Extracted ONLY if the uploaded file/text explicitly contains an answer key. Otherwise null.
  ai_answer: string | string[]; // ALWAYS generated by AI. String for 'single_choice' or 'short_answer'; string[] for 'multiple_choice'.
  ai_explanation: string; // ALWAYS generated by AI. Clear step-by-step explanation in Bahasa Indonesia.
}

export interface TryoutPayload {
  suggested_title: string;
  questions: Question[];
}
```

### Gemini `responseSchema` Raw Shape (Before Server Normalization)
To avoid union-type errors in Gemini Structured Outputs, request these separate nullable fields per question item and normalize them on the server into `Question`:
- `file_answer_single` (`Type.STRING`, nullable)
- `file_answer_multiple` (`Type.ARRAY` of `Type.STRING`, nullable)
- `ai_answer_single` (`Type.STRING`, nullable)
- `ai_answer_multiple` (`Type.ARRAY` of `Type.STRING`, nullable)

---

## 5. Step-by-Step Application Flow & UI Specifications

### Step 1: Authentication (`/login`, `/register`, `/`)
- Root (`/`) redirects authenticated users to `/dashboard/home`, or shows a clean hero screen leading to `/login` and `/register`.
- Implement email/password authentication via Supabase Auth (`@supabase/ssr`).
- Upon registration, the database trigger grants `2` free credits automatically.

### Step 2: Dashboard Layout (`/dashboard/*`)
- Persistent left Sidebar (responsive drawer on mobile) containing:
  - Brand Header: **Examify**
  - Navigation Items:
    1. `Home` (`/dashboard/home`)
    2. `My Tryout` (`/dashboard/my-tryout`)
    3. `Shared Tryout` (`/dashboard/shared`)
  - Bottom Sidebar Section:
    - Live **Sisa Kuota (Credits)** amber badge.
    - **"Beli Kuota"** button opening the Quota Purchase Modal.
    - User info & **Logout** button.

### Step 3: Home Page (`/dashboard/home`)
- Clean onboarding and 4-step tutorial guide explaining how Examify works (Prepare File/Text -> AI Generate -> Practice/Exam Mode -> Share 6-Digit Code).

### Step 4: My Tryout Page (`/dashboard/my-tryout`)
- Header displaying `"My Tryout"` and a prominent **`+ Add Tryout`** button.
- **Empty State:** If `tryouts.length === 0`, show centered card: `"Belum ada tryout"`.
- **Tryout Grid:** Clean 3-column card grid showing Title, Question Count, Share Usage (`X/10 dibagikan`), Latest Score badge (if attempted), and Creation Date.
- **Add Tryout Modal:**
  1. Check `profile.credits`. If `credits < 1`, alert user and open `"Beli Kuota"` modal.
  2. Accept either/both:
     - **File Dropzone:** Images (`image/jpeg`, `image/png`, `image/webp`) and PDFs (`application/pdf`), max size **4 MB** (validate on client & server).
     - **Raw Text Textarea:** Direct paste of exam questions (with a quick sample-fill helper button).
  3. Multi-step loading animation while calling `POST /api/tryout/generate`.
- **Tryout Detail / Action Modal (On clicking any Tryout Card):**
  1. **Rename:** Inline input + Save button updating `tryouts.title`.
  2. **Share & Capacity Control:**
     - Displays 6-digit `share_code` with 1-click `"Salin Kode"`.
     - Displays current share usage: `Dibagikan: {sharedCount} / {max_shared_users} orang`.
     - Button **`+10 Kapasitas (1 Kuota)`** calling `POST /api/tryout/expand-share` (if credits < 1, opens Top Up modal).
  3. **Mode Latihan:** Navigates to `/tryout/[id]/practice`.
  4. **Mode Ujian:** Duration input in minutes (default: `15` or `30`, min: `1`), navigates to `/tryout/[id]/exam?duration=[minutes]`.
  5. **Riwayat Nilai:** Compact list of the user's past `attempts` on this tryout (percentage score, correct count, date).

### Step 5: Shared Tryout Page (`/dashboard/shared`)
- Input box for 6-digit Share Code (auto-uppercase, max 6 chars) + `"Cari"` button.
- Calls `POST /api/tryout/shared` with `{ shareCode }`.
- Error states:
  - Code not found -> `"Kode tryout tidak ditemukan."`
  - Capacity full -> `"Kuota akses untuk tryout ini sudah penuh (maksimal X orang). Minta pemilik tryout menambah kapasitas share."`
- Success state: Displays Tryout Preview Card with **Mode Latihan** and **Mode Ujian** (with duration input).

### Step 6: CBT Engine (`/tryout/[id]/practice` & `/tryout/[id]/exam`)
- **Top Header:** Tryout Title, Mode Badge, Live Countdown Timer (`Mode Ujian` only; auto-submits at `00:00`), and Finish button.
- **Main Left Panel:**
  - Question number, Type Badge (`Pilihan Ganda`, `Pilih Lebih dari 1`, `Isian Singkat`), and `"Ragu-ragu"` flag toggle.
  - Question text rendered with `<LatexText />`.
  - Dynamic answer inputs (`single_choice`, `multiple_choice`, `short_answer`).
  - Prev / Next navigation.
- **Right Sidebar:** Numbered grid (`1` to `N`) color-coded by status (Unanswered, Answered, Ragu-ragu, Current).
- **Mandatory `<AnswerComparisonBox />`:**
  - Displays `Jawaban File Soal` (fallback: `"Tidak tersedia di file soal"`), `Jawaban AI`, and `Pembahasan AI` (all rendered with `<LatexText />`).
  - Shown on toggle (`"Lihat Solusi"`) in **Mode Latihan**, and shown for all questions in the Result Review screen of **Mode Ujian**.

---

## 6. Backend API Specifications

### 1. `POST /api/tryout/generate`
- **Auth:** Verify Supabase session and check `profiles.credits >= 1`.
- **Input:** `FormData` containing optional `file` (Image or PDF, max 4 MB) and/or optional `rawText` (string). Reject with `400` if both are empty or if `file.size > 4 * 1024 * 1024`.
- **AI Processing (`gemini-2.5-flash` via `@google/genai`):**
  - Build `parts` from `file` (base64 `inlineData`) and/or `rawText`.
  - System Prompt rules:
    - Extract all questions accurately; format math/science in LaTeX (`$...$` / `$$...$$`).
    - Classify into `single_choice`, `multiple_choice`, or `short_answer`.
    - Populate `file_answer_*` ONLY if an answer key explicitly exists in the input; otherwise `null`.
    - Always populate `ai_answer_*` and `ai_explanation` (in Bahasa Indonesia).
    - If a question refers to an unreadable diagram/image/graph in the original file, append `"[Catatan: Soal ini merujuk pada gambar/grafik di dokumen asli]"` to `question_text`.
  - Normalize `*_single` / `*_multiple` into clean `Question[]`.
- **Database Transaction:**
  - Call `decrement_credits(user.id, 1)` RPC first (or atomically); if `false`, return `402 Payment Required`.
  - Generate unique 6-character alphanumeric `share_code`.
  - Insert into `tryouts` (`max_shared_users = 10`). If insert fails, refund credit via `increment_credits`.
- **Response:** Return created `tryout` object.

### 2. `POST /api/tryout/shared`
- **Auth:** Verify Supabase session.
- **Input:** `{ shareCode: string }`
- **Action (via Supabase Admin client):**
  - Find tryout matching `share_code = shareCode.trim().toUpperCase()`. If not found, return `404`.
  - If `tryout.user_id !== user.id`:
    - Check if `(tryout.id, user.id)` already exists in `tryout_shares`.
    - If NOT exists: count total rows in `tryout_shares` for `tryout.id`.
      - If `count >= tryout.max_shared_users`, return `403` with `{ error: 'Kuota akses tryout ini sudah penuh...', maxSharedUsers: tryout.max_shared_users }`.
      - Otherwise, insert `(tryout.id, user.id)` into `tryout_shares`.
- **Response:** Return `{ id, title, share_code, questionCount, created_at }` (or full tryout metadata).

### 3. `POST /api/tryout/expand-share`
- **Auth:** Verify Supabase session.
- **Input:** `{ tryoutId: string }`
- **Action (via Supabase Admin client):**
  - Call `expand_tryout_share_capacity(user.id, tryoutId)` RPC.
  - If insufficient credits, return `402`. If not owner, return `403`.
- **Response:** `{ maxSharedUsers: number, remainingCredits: number }`.

### 4. `POST /api/tryout/grade`
- **Auth:** Verify Supabase session.
- **Input:** `{ tryoutId: string, userAnswers: Record<number, string | string[]> }`
- **Grading Logic:**
  - Fetch `tryout.questions` from Supabase (verify user is owner or exists in `tryout_shares`).
  - `single_choice`: Case-insensitive exact match.
  - `multiple_choice`: Sorted array exact equality.
  - `short_answer`: Batch all items into a single `gemini-2.5-flash` call returning `Array<{ number: number, isCorrect: boolean }>` (tolerating equivalent math/semantic answers). Empty answers are `false`.
- **Save Attempt:** Insert `{ tryout_id, user_id, score_percentage, correct_count, total_questions }` into `attempts`.
- **Response:** `{ scorePercentage, correctCount, totalQuestions, attemptId, gradedDetails }`.

### 5. `POST /api/payment/create`
- **Auth:** Verify Supabase session.
- **Input:** `{ packageType: '1_quota' | '10_quota' | '20_quota' }`
- **Pricing Mapping (Server-side only):**
  - `'1_quota'`: `{ quota: 1, amount: 4000 }`
  - `'10_quota'`: `{ quota: 10, amount: 25000 }`
  - `'20_quota'`: `{ quota: 20, amount: 40000 }`
- **Action:**
  - Generate unique `order_id` (e.g., `EXAMIFY-${userId.slice(0,6)}-${Date.now()}`).
  - Insert `pending` row into `transactions`.
  - Call Midtrans Snap API (`https://app.sandbox.midtrans.com/snap/v1/transactions`) using `MIDTRANS_SERVER_KEY`.
- **Response:** `{ token: snapToken, orderId }`.

### 6. `POST /api/payment/webhook`
- **Action:**
  - Verify SHA-512 signature (`order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY`).
  - If `transaction_status === 'settlement' || transaction_status === 'capture'`:
    - Check `transactions` where `order_id` matches and `status === 'pending'` (idempotency check).
    - Update `transactions.status = 'paid'`.
    - Call `increment_credits(transaction.user_id, transaction.quota_amount)` RPC.
- **Response:** `200 OK`.

---

## 7. Environment Variables (`.env.local.example`)
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

GEMINI_API_KEY=your_google_ai_studio_api_key

NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=your_midtrans_sandbox_client_key
MIDTRANS_SERVER_KEY=your_midtrans_sandbox_server_key
NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION=false
```

---

## 8. Recommended Execution Order for AI Agent
1. **Project Setup:** Initialize Next.js + TypeScript + Tailwind + Shadcn/UI, install `@supabase/ssr`, `@supabase/supabase-js`, `@google/genai`, `katex`, `@types/katex`, `lucide-react`, and create `.env.local.example`.
2. **Database Setup:** Output the complete Supabase SQL migration (`profiles`, `tryouts`, `tryout_shares`, `attempts`, `transactions`, auto-2-credits trigger, atomic RPC functions, and RLS policies).
3. **Auth & Dashboard Shell:** Implement Login/Register pages, Supabase middleware protection, `<LatexText />` component, and Dashboard Layout with Sidebar, Credit badge, and Top-Up Modal.
4. **AI & Share APIs:** Implement `/api/tryout/generate` (file + rawText), `/api/tryout/shared` (10-user limit enforcement), `/api/tryout/expand-share` (+10 capacity per 1 credit), and `/api/tryout/grade` (AI short-answer grading + save `attempts`).
5. **Core Pages:** Build `Home`, `My Tryout` (upload/paste modal, rename, share capacity control, attempt history), and `Shared Tryout`.
6. **CBT Engine:** Build `Mode Latihan` and `Mode Ujian` with `<LatexText />`, 3 question input types, navigator grid, timer, and `<AnswerComparisonBox />`.
7. **Payment Integration:** Implement `/api/payment/create` (4k / 25k / 40k), Midtrans Snap client integration, and `/api/payment/webhook`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
