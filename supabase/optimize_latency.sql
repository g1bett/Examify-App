-- ============================================================================
-- JadiKuis Latency & Query Optimization Migration (Safe / Idempotent)
-- Jalankan script ini di Supabase SQL Editor untuk mengaktifkan optimasi penuh.
-- ============================================================================

-- 1. Stored generated column `question_count` agar daftar tryout tidak perlu
--    membaca & mentransfer kolom JSONB `questions` yang berukuran besar (TOAST).
alter table public.tryouts
  add column if not exists question_count integer generated always as (
    case
      when jsonb_typeof(questions) = 'array' then jsonb_array_length(questions)
      else 0
    end
  ) stored;

-- 2. Composite B-Tree indexes sesuai pola WHERE + ORDER BY aplikasi
--    (terutama memperbaiki attempts yang sebelumnya belum punya leading index user_id).
create index if not exists idx_tryouts_user_created
  on public.tryouts(user_id, created_at desc);

create index if not exists idx_attempts_user_created
  on public.attempts(user_id, created_at desc);

create index if not exists idx_tryout_shares_user_created
  on public.tryout_shares(user_id, created_at desc);

-- 3. Optimasi RLS InitPlan: bungkus `(select auth.uid())` agar PostgreSQL
--    mengevaluasi JWT claim cukup 1x per query, bukan berulang di setiap baris.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "tryouts_select_owner_or_shared" on public.tryouts;
create policy "tryouts_select_owner_or_shared"
  on public.tryouts
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1
      from public.tryout_shares ts
      where ts.tryout_id = tryouts.id
        and ts.user_id = (select auth.uid())
    )
  );

drop policy if exists "tryouts_insert_own" on public.tryouts;
create policy "tryouts_insert_own"
  on public.tryouts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "tryouts_update_own" on public.tryouts;
create policy "tryouts_update_own"
  on public.tryouts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "tryouts_delete_own" on public.tryouts;
create policy "tryouts_delete_own"
  on public.tryouts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tryout_shares_select_self_or_owner" on public.tryout_shares;
create policy "tryout_shares_select_self_or_owner"
  on public.tryout_shares
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or public.is_tryout_owner(tryout_id, (select auth.uid()))
  );

drop policy if exists "attempts_select_own" on public.attempts;
create policy "attempts_select_own"
  on public.attempts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
