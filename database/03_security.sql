/*
  ReapBW - 03_security.sql
  Permissions + Row Level Security. Run AFTER 02_functions.sql.

  Two layers:
  1. GRANTS  - which columns each role may touch at all
  2. POLICIES - which rows they may touch

  Key security rules:
  - Users can no longer change their own role (no more self-made admins)
  - Users can no longer approve bookings, edit balances, or insert fake
    savings, plans or referral bonuses. Those go through the functions in 02.
  - Admin can manage deposits like every other table
  - Referrers and normal users cannot read other people's phone/email
*/

-- Start from zero: remove the broad default permissions Supabase gives new tables
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: read own (admin reads all). Users may only edit name, phone, photo.
-- Rows are created by the signup trigger, role/email/referral_code are
-- not editable from the website.
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_url) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT
  TO authenticated USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE
  TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- ---------------------------------------------------------------------------
-- packages: everyone can read (shows on the public website), only admin edits
-- ---------------------------------------------------------------------------
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.packages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.packages TO authenticated;

DROP POLICY IF EXISTS "packages_select" ON public.packages;
CREATE POLICY "packages_select" ON public.packages FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "packages_admin_insert" ON public.packages;
CREATE POLICY "packages_admin_insert" ON public.packages FOR INSERT
  TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "packages_admin_update" ON public.packages;
CREATE POLICY "packages_admin_update" ON public.packages FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "packages_admin_delete" ON public.packages;
CREATE POLICY "packages_admin_delete" ON public.packages FOR DELETE
  TO authenticated USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- bookings: user creates a PENDING request; only admin changes the status
-- (admin should use approve_booking / reject_booking)
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.bookings TO authenticated;
-- status is allowed here because the policy below forces it to 'pending'
GRANT INSERT (user_id, package_id, status, full_name, phone, email, payment_mode)
  ON public.bookings TO authenticated;
GRANT UPDATE (status) ON public.bookings TO authenticated;
GRANT DELETE ON public.bookings TO authenticated;

DROP POLICY IF EXISTS "bookings_select" ON public.bookings;
CREATE POLICY "bookings_select" ON public.bookings FOR SELECT
  TO authenticated USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "bookings_insert_own" ON public.bookings;
CREATE POLICY "bookings_insert_own" ON public.bookings FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "bookings_admin_update" ON public.bookings;
CREATE POLICY "bookings_admin_update" ON public.bookings FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- a user may cancel their own booking only while it is still pending
DROP POLICY IF EXISTS "bookings_delete_own_pending" ON public.bookings;
CREATE POLICY "bookings_delete_own_pending" ON public.bookings FOR DELETE
  TO authenticated USING (user_id = auth.uid() AND status = 'pending');

-- ---------------------------------------------------------------------------
-- savings_plans: read only. Created by approve_booking, updated by record_daily_save
-- ---------------------------------------------------------------------------
ALTER TABLE public.savings_plans ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.savings_plans TO authenticated;

DROP POLICY IF EXISTS "plans_select" ON public.savings_plans;
CREATE POLICY "plans_select" ON public.savings_plans FOR SELECT
  TO authenticated USING (user_id = auth.uid() OR public.is_admin());

-- ---------------------------------------------------------------------------
-- daily_saves: read only. Created by record_daily_save
-- ---------------------------------------------------------------------------
ALTER TABLE public.daily_saves ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.daily_saves TO authenticated;

DROP POLICY IF EXISTS "daily_saves_select" ON public.daily_saves;
CREATE POLICY "daily_saves_select" ON public.daily_saves FOR SELECT
  TO authenticated USING (user_id = auth.uid() OR public.is_admin());

-- ---------------------------------------------------------------------------
-- messages: users talk only to support (receiver NULL or an admin).
-- Admin can write to anyone. Only the "read" flag can be changed afterwards.
-- ---------------------------------------------------------------------------
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.messages TO authenticated;
GRANT INSERT (sender_id, receiver_id, content, read) ON public.messages TO authenticated;
GRANT UPDATE (read) ON public.messages TO authenticated;
GRANT DELETE ON public.messages TO authenticated;

DROP POLICY IF EXISTS "messages_select" ON public.messages;
CREATE POLICY "messages_select" ON public.messages FOR SELECT
  TO authenticated USING (
    sender_id = auth.uid() OR receiver_id = auth.uid() OR public.is_admin()
  );

DROP POLICY IF EXISTS "messages_insert" ON public.messages;
CREATE POLICY "messages_insert" ON public.messages FOR INSERT
  TO authenticated WITH CHECK (
    sender_id = auth.uid()
    AND (public.is_admin() OR receiver_id IS NULL OR public.is_admin_user(receiver_id))
  );

DROP POLICY IF EXISTS "messages_mark_read" ON public.messages;
CREATE POLICY "messages_mark_read" ON public.messages FOR UPDATE
  TO authenticated
  USING (receiver_id = auth.uid() OR public.is_admin())
  WITH CHECK (receiver_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "messages_admin_delete" ON public.messages;
CREATE POLICY "messages_admin_delete" ON public.messages FOR DELETE
  TO authenticated USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- referral_bonuses: referrer can read their own. Admin marks them paid.
-- Rows are created by approve_booking.
-- ---------------------------------------------------------------------------
ALTER TABLE public.referral_bonuses ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.referral_bonuses TO authenticated;
GRANT UPDATE (status) ON public.referral_bonuses TO authenticated;

DROP POLICY IF EXISTS "bonuses_select" ON public.referral_bonuses;
CREATE POLICY "bonuses_select" ON public.referral_bonuses FOR SELECT
  TO authenticated USING (referrer_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "bonuses_admin_update" ON public.referral_bonuses;
CREATE POLICY "bonuses_admin_update" ON public.referral_bonuses FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- deposits: user reports a payment (pending), admin approves/rejects
-- ---------------------------------------------------------------------------
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.deposits TO authenticated;
GRANT INSERT (user_id, amount, reference, status) ON public.deposits TO authenticated;   -- policy forces 'pending'
GRANT UPDATE (status) ON public.deposits TO authenticated;

DROP POLICY IF EXISTS "deposits_select" ON public.deposits;
CREATE POLICY "deposits_select" ON public.deposits FOR SELECT
  TO authenticated USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "deposits_insert_own" ON public.deposits;
CREATE POLICY "deposits_insert_own" ON public.deposits FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "deposits_admin_update" ON public.deposits;
CREATE POLICY "deposits_admin_update" ON public.deposits FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- withdrawals: user requests (limited to their balance by a trigger),
-- admin approves/rejects. Users cannot edit or delete requests.
-- ---------------------------------------------------------------------------
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.withdrawals TO authenticated;
GRANT INSERT (user_id, amount, status) ON public.withdrawals TO authenticated;   -- policy forces 'pending'
GRANT UPDATE (status) ON public.withdrawals TO authenticated;

DROP POLICY IF EXISTS "withdrawals_select" ON public.withdrawals;
CREATE POLICY "withdrawals_select" ON public.withdrawals FOR SELECT
  TO authenticated USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "withdrawals_insert_own" ON public.withdrawals;
CREATE POLICY "withdrawals_insert_own" ON public.withdrawals FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "withdrawals_admin_update" ON public.withdrawals;
CREATE POLICY "withdrawals_admin_update" ON public.withdrawals FOR UPDATE
  TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
