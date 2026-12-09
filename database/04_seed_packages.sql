/*
  ReapBW - 04_seed_packages.sql
  The 5 savings packages. Safe to run more than once (updates by name,
  never duplicates). total_savings is calculated automatically
  (daily_amount x duration_days).
*/

INSERT INTO public.packages (name, deposit, daily_amount, duration_days, referral_bonus, sort_order)
VALUES
  ('P15 Daily Saver',  300, 15, 30,  7, 1),
  ('P21 Daily Saver',  450, 21, 30,  8, 2),
  ('P28 Daily Saver',  650, 28, 30,  9, 3),
  ('P34 Daily Saver',  800, 34, 30, 11, 4),
  ('P42 Daily Saver', 1000, 42, 30, 15, 5)
ON CONFLICT (name) DO UPDATE SET
  deposit        = EXCLUDED.deposit,
  daily_amount   = EXCLUDED.daily_amount,
  duration_days  = EXCLUDED.duration_days,
  referral_bonus = EXCLUDED.referral_bonus,
  sort_order     = EXCLUDED.sort_order;
