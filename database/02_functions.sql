/*
  ReapBW - 02_functions.sql
  Triggers and server-side functions. Run AFTER 01_schema.sql.

  Money-changing actions (approving a booking, recording a daily save, paying
  referral bonuses) happen here, on the server, so a user cannot fake them
  from the browser.
*/

-- ---------------------------------------------------------------------------
-- Admin helpers (SECURITY DEFINER so they can read profiles without
-- triggering the row-level-security recursion problem)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user(p_user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user AND role = 'admin');
$$;

-- ---------------------------------------------------------------------------
-- Referral code generator (RBW + 6 characters, guaranteed unique)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gen_referral_code()
RETURNS text
LANGUAGE plpgsql VOLATILE
SET search_path = public
AS $$
DECLARE
  code text;
BEGIN
  LOOP
    code := 'RBW' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = code);
  END LOOP;
  RETURN code;
END;
$$;

-- ---------------------------------------------------------------------------
-- Create the profile automatically when someone signs up.
-- The website sends full_name, phone and referred_by as sign-up metadata.
-- The role is NEVER read from metadata, everyone starts as 'user'.
-- An unknown referral code is simply ignored (signup still works).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ref text := upper(btrim(coalesce(NEW.raw_user_meta_data->>'referred_by', '')));
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, email, referral_code, referred_by)
  VALUES (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'full_name', ''),
    coalesce(NEW.raw_user_meta_data->>'phone', ''),
    NEW.email,
    public.gen_referral_code(),
    (SELECT referral_code FROM public.profiles WHERE referral_code = NULLIF(ref, ''))
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- keep profiles.email in step if the user changes their login email
CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles SET email = NEW.email WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_email_changed ON auth.users;
CREATE TRIGGER on_auth_user_email_changed
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email)
  EXECUTE FUNCTION public.sync_profile_email();

-- ---------------------------------------------------------------------------
-- Review trail: stamps who reviewed a booking/deposit/withdrawal and when,
-- and stops an already-reviewed request from being flipped again.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status <> 'pending' THEN
      RAISE EXCEPTION 'This request was already reviewed (%) and cannot be changed', OLD.status;
    END IF;
    NEW.reviewed_at := now();
    NEW.reviewed_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_review_bookings ON public.bookings;
CREATE TRIGGER stamp_review_bookings BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.stamp_review();

DROP TRIGGER IF EXISTS stamp_review_deposits ON public.deposits;
CREATE TRIGGER stamp_review_deposits BEFORE UPDATE ON public.deposits
  FOR EACH ROW EXECUTE FUNCTION public.stamp_review();

DROP TRIGGER IF EXISTS stamp_review_withdrawals ON public.withdrawals;
CREATE TRIGGER stamp_review_withdrawals BEFORE UPDATE ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.stamp_review();

-- ---------------------------------------------------------------------------
-- Balance a user can withdraw:
--   total saved across their plans + referral bonuses marked 'paid'
--   - withdrawals that are pending or approved
-- (The seed deposit is not counted, same rule as the website.)
-- To allow withdrawals only from COMPLETED plans, add
--   AND status = 'completed'
-- to the savings_plans line below.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.balance_of(p_user uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    coalesce((SELECT sum(total_saved) FROM public.savings_plans WHERE user_id = p_user), 0)
  + coalesce((SELECT sum(amount) FROM public.referral_bonuses WHERE referrer_id = p_user AND status = 'paid'), 0)
  - coalesce((SELECT sum(amount) FROM public.withdrawals WHERE user_id = p_user AND status IN ('pending', 'approved')), 0);
$$;

-- what the logged-in user sees as their own balance
CREATE OR REPLACE FUNCTION public.my_balance()
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.balance_of(auth.uid());
$$;

-- Withdrawal rules, enforced on the server (same rules the website shows):
--   * minimum P450 (change c_min below AND MIN_WITHDRAWAL in the website code)
--   * only one pending request at a time
--   * the user must have referred at least 1 friend
--   * never more than the available balance
CREATE OR REPLACE FUNCTION public.check_withdrawal()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_min constant numeric := 450;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text));   -- stops double-click races

  IF NEW.amount < c_min THEN
    RAISE EXCEPTION 'Minimum withdrawal is P%', c_min;
  END IF;
  IF EXISTS (SELECT 1 FROM public.withdrawals WHERE user_id = NEW.user_id AND status = 'pending') THEN
    RAISE EXCEPTION 'You already have a withdrawal request pending approval';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles me
    JOIN public.profiles friend ON friend.referred_by = me.referral_code
    WHERE me.id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'You need to refer at least 1 friend to withdraw';
  END IF;
  IF NEW.amount > public.balance_of(NEW.user_id) THEN
    RAISE EXCEPTION 'Withdrawal amount is more than your available balance';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_withdrawal_trg ON public.withdrawals;
CREATE TRIGGER check_withdrawal_trg BEFORE INSERT ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.check_withdrawal();

-- ---------------------------------------------------------------------------
-- ADMIN: approve a booking -> creates the savings plan (+ referral bonus)
-- Call from the website: supabase.rpc('approve_booking', { p_booking_id })
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_booking(p_booking_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  b        public.bookings%ROWTYPE;
  pk       public.packages%ROWTYPE;
  v_plan   uuid;
  v_ref    uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an admin can approve bookings';
  END IF;

  SELECT * INTO b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF b.status <> 'pending' THEN RAISE EXCEPTION 'Booking is already %', b.status; END IF;

  SELECT * INTO pk FROM public.packages WHERE id = b.package_id;

  UPDATE public.bookings SET status = 'approved' WHERE id = b.id;

  INSERT INTO public.savings_plans (user_id, package_id, booking_id)
  VALUES (b.user_id, b.package_id, b.id)
  RETURNING id INTO v_plan;

  -- Referral bonus: only for the referred person's FIRST approved booking
  SELECT r.id INTO v_ref
  FROM public.profiles me
  JOIN public.profiles r ON r.referral_code = me.referred_by
  WHERE me.id = b.user_id AND r.id <> me.id;

  -- (paid straight away into the referrer's balance, same as the website did)
  IF v_ref IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.referral_bonuses WHERE referred_id = b.user_id) THEN
    INSERT INTO public.referral_bonuses (referrer_id, referred_id, booking_id, amount, status)
    VALUES (v_ref, b.user_id, b.id, pk.referral_bonus, 'paid');
  END IF;

  RETURN v_plan;
END;
$$;

-- ADMIN: reject a booking
CREATE OR REPLACE FUNCTION public.reject_booking(p_booking_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an admin can reject bookings';
  END IF;
  UPDATE public.bookings SET status = 'rejected'
  WHERE id = p_booking_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Pending booking not found'; END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- USER: record today's save on one of their active plans.
-- Same rule as the website: the day number is the calendar day since the plan
-- started (Botswana time), so a missed day is simply a day without a save.
-- The amount always comes from the package, only one save per calendar day,
-- and the plan completes on the last day (day 30), also if the user comes back
-- later than that. Call: supabase.rpc('record_daily_save', { p_plan_id })
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_daily_save(p_plan_id uuid)
RETURNS public.daily_saves
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pl     public.savings_plans%ROWTYPE;
  pk     public.packages%ROWTYPE;
  v_day  int;
  v_row  public.daily_saves;
  v_today date := (now() AT TIME ZONE 'Africa/Gaborone')::date;
BEGIN
  SELECT * INTO pl FROM public.savings_plans WHERE id = p_plan_id FOR UPDATE;
  IF NOT FOUND OR pl.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Savings plan not found';
  END IF;
  IF pl.status <> 'active' THEN
    RAISE EXCEPTION 'This savings plan is already completed';
  END IF;
  IF v_today < pl.start_date THEN
    RAISE EXCEPTION 'This plan has not started yet';
  END IF;

  SELECT * INTO pk FROM public.packages WHERE id = pl.package_id;

  IF EXISTS (
    SELECT 1 FROM public.daily_saves
    WHERE savings_plan_id = pl.id
      AND (saved_at AT TIME ZONE 'Africa/Gaborone')::date = v_today
  ) THEN
    RAISE EXCEPTION 'You have already saved today';
  END IF;

  v_day := LEAST((v_today - pl.start_date) + 1, pk.duration_days);

  INSERT INTO public.daily_saves (savings_plan_id, user_id, day_number, amount)
  VALUES (pl.id, pl.user_id, v_day, pk.daily_amount)
  RETURNING * INTO v_row;

  UPDATE public.savings_plans
  SET current_day = v_day,
      total_saved = total_saved + pk.daily_amount,
      status = CASE WHEN v_day >= pk.duration_days THEN 'completed' ELSE 'active' END
  WHERE id = pl.id;

  RETURN v_row;
END;
$$;

-- ---------------------------------------------------------------------------
-- USER: the people I referred (name + join date + whether they have a plan).
-- Phone and email are NOT returned, so referrers cannot read private details.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.my_referrals()
RETURNS TABLE (id uuid, full_name text, created_at timestamptz, has_plan boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.created_at,
         EXISTS (SELECT 1 FROM public.savings_plans sp WHERE sp.user_id = p.id)
  FROM public.profiles p
  JOIN public.profiles me ON me.id = auth.uid() AND p.referred_by = me.referral_code
  ORDER BY p.created_at DESC;
$$;

-- ---------------------------------------------------------------------------
-- USER: the support/admin contact to chat with (id, name, photo only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.support_contact()
RETURNS TABLE (id uuid, full_name text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.avatar_url
  FROM public.profiles p
  WHERE p.role = 'admin'
  ORDER BY p.created_at
  LIMIT 1;
$$;

-- ---------------------------------------------------------------------------
-- Who may call what. Functions are public by default in Postgres, so lock
-- everything down and open only what the website needs.
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION
  public.is_admin(), public.is_admin_user(uuid), public.gen_referral_code(),
  public.handle_new_user(), public.sync_profile_email(), public.stamp_review(),
  public.balance_of(uuid), public.check_withdrawal(),
  public.my_balance(), public.approve_booking(uuid), public.reject_booking(uuid),
  public.record_daily_save(uuid), public.my_referrals(), public.support_contact()
FROM PUBLIC, anon, authenticated;

-- used inside row-level-security policies, so logged-in users need to run them
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_user(uuid) TO authenticated;

-- website-callable (rpc)
GRANT EXECUTE ON FUNCTION
  public.my_balance(), public.approve_booking(uuid), public.reject_booking(uuid),
  public.record_daily_save(uuid), public.my_referrals(), public.support_contact()
TO authenticated;
