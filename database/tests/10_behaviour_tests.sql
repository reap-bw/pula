\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
CREATE SCHEMA t;
GRANT USAGE ON SCHEMA t TO anon, authenticated;
CREATE TABLE t.results(label text, ok boolean, detail text);
GRANT ALL ON t.results TO anon, authenticated;
-- run sql, compare outcome. expect: 'ok' | 'fail' | 'rows=N'
CREATE FUNCTION t.chk(q text, label text, expect text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint; res boolean; d text;
BEGIN
  BEGIN
    EXECUTE q; GET DIAGNOSTICS n = ROW_COUNT;
    IF expect = 'ok' THEN res := true; d := 'ok';
    ELSIF expect = 'fail' THEN res := false; d := 'succeeded but should have failed (rows='||n||')';
    ELSE res := (expect = 'rows='||n); d := 'rows='||n; END IF;
  EXCEPTION WHEN OTHERS THEN
    IF expect = 'fail' THEN res := true; d := SQLERRM; ELSE res := false; d := SQLERRM; END IF;
  END;
  INSERT INTO t.results VALUES (label, res, d);
END $$;
GRANT EXECUTE ON FUNCTION t.chk(text,text,text) TO anon, authenticated;
CREATE FUNCTION t.me(u uuid) RETURNS void LANGUAGE sql AS $$ select set_config('request.jwt.claim.sub', u::text, false) $$;

-- ---- signups via trigger
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('a0000000-0000-0000-0000-000000000000','admin@x.com','{"full_name":"Admin"}'),
 ('a1000000-0000-0000-0000-000000000000','alice@x.com','{"full_name":"Alice","phone":"71111111"}');
SELECT referral_code AS acode FROM profiles WHERE email='alice@x.com' \gset
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('b0000000-0000-0000-0000-000000000000','bob@x.com',jsonb_build_object('full_name','Bob','phone','72222222','referred_by',lower(:'acode'))),
 ('c0000000-0000-0000-0000-000000000000','carol@x.com','{"full_name":"Carol","role":"admin","referred_by":"ZZZ999"}');
SELECT referral_code AS bcode FROM profiles WHERE email='bob@x.com' \gset
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('d0000000-0000-0000-0000-000000000000','dave@x.com',jsonb_build_object('full_name','Dave','referred_by',:'bcode')),
 ('e0000000-0000-0000-0000-000000000000','eve@x.com','{"full_name":"Eve"}');
UPDATE profiles SET role='admin' WHERE email='admin@x.com';
INSERT INTO t.results SELECT 'signup: profile auto-created for 6 users', count(*)=6, count(*)::text FROM profiles;
INSERT INTO t.results SELECT 'signup: bob linked to alice (case-insensitive code)', referred_by=:'acode', coalesce(referred_by,'null') FROM profiles WHERE email='bob@x.com';
INSERT INTO t.results SELECT 'signup: unknown code ignored, role metadata ignored', referred_by IS NULL AND role='user', role FROM profiles WHERE email='carol@x.com';
INSERT INTO t.results SELECT 'package totals: 450 / 630 / 840 / 1020 / 1260', array_agg(total_savings::int ORDER BY sort_order)=ARRAY[450,630,840,1020,1260], array_agg(total_savings::int ORDER BY sort_order)::text FROM packages;

-- ---- profile-join safety (the website embeds profiles(*) and named FKs)
INSERT INTO t.results SELECT 'no ambiguous profile joins (1 FK each: bookings, deposits, withdrawals, savings_plans, daily_saves)',
  bool_and(n=1), string_agg(t||'='||n,' ') FROM (
   SELECT conrelid::regclass::text t, count(*) n FROM pg_constraint
   WHERE contype='f' AND confrelid='public.profiles'::regclass AND conrelid::regclass::text IN ('bookings','deposits','withdrawals','savings_plans','daily_saves') GROUP BY 1) x;
INSERT INTO t.results SELECT 'named FKs the website uses exist', count(*)=4, string_agg(conname,',') FROM pg_constraint
  WHERE conname IN ('referral_bonuses_referrer_id_fkey','referral_bonuses_referred_id_fkey','messages_sender_id_fkey','messages_receiver_id_fkey');

-- ---- BOB attacks
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$UPDATE profiles SET role='admin' WHERE id=auth.uid()$$,'ATTACK bob makes himself admin','fail');
SELECT t.chk($$UPDATE profiles SET referral_code='HACK' WHERE id=auth.uid()$$,'ATTACK bob edits referral_code','fail');
SELECT t.chk($$UPDATE profiles SET referred_by=NULL WHERE id=auth.uid()$$,'ATTACK bob edits referred_by','fail');
SELECT t.chk($$UPDATE profiles SET full_name='Bobby', phone='73333333' WHERE id=auth.uid()$$,'bob edits own name/phone','rows=1');
SELECT t.chk($$INSERT INTO profiles(id,referral_code) VALUES (gen_random_uuid(),'X')$$,'ATTACK bob inserts profile','fail');
SELECT t.chk($$INSERT INTO bookings(package_id,status) SELECT id,'approved' FROM packages LIMIT 1$$,'ATTACK bob inserts pre-approved booking','fail');
SELECT t.chk($$INSERT INTO bookings(user_id,package_id) SELECT 'a1000000-0000-0000-0000-000000000000',id FROM packages LIMIT 1$$,'ATTACK bob books as alice','fail');
SELECT t.chk($$INSERT INTO bookings(user_id,package_id,status,full_name,phone,email,payment_mode) SELECT auth.uid(),id,'pending','Bob','72222222','bob@x.com','orange_money' FROM packages WHERE name='P15 Daily Saver'$$,'bob creates booking with the websites exact payload','ok');
SELECT t.chk($$UPDATE bookings SET status='approved'$$,'ATTACK bob self-approves booking','rows=0');
SELECT t.chk($$SELECT approve_booking(id) FROM bookings$$,'ATTACK bob calls approve_booking','fail');
SELECT t.chk($$INSERT INTO savings_plans(user_id,package_id,booking_id) SELECT user_id,package_id,id FROM bookings$$,'ATTACK bob inserts savings plan','fail');
SELECT t.chk($$INSERT INTO daily_saves(savings_plan_id,user_id,day_number,amount) VALUES (gen_random_uuid(),auth.uid(),1,5000)$$,'ATTACK bob inserts daily save','fail');
SELECT t.chk($$INSERT INTO referral_bonuses(referrer_id,referred_id,booking_id,amount) SELECT auth.uid(),auth.uid(),id,999 FROM bookings$$,'ATTACK bob inserts referral bonus','fail');
SELECT t.chk($$INSERT INTO withdrawals(amount) VALUES (1000)$$,'ATTACK bob withdraws with zero balance','fail');
SELECT t.chk($$INSERT INTO deposits(amount,reference,status) VALUES (300,'OM-1','approved')$$,'ATTACK bob inserts pre-approved deposit','fail');
SELECT t.chk($$INSERT INTO deposits(user_id,amount,reference,status) VALUES (auth.uid(),300,'OM-1','pending')$$,'bob creates deposit with the websites exact payload','ok');
SELECT t.chk($$INSERT INTO deposits(amount,reference) VALUES (300,' om-1 ')$$,'duplicate Orange Money reference rejected','fail');
SELECT t.chk($$UPDATE deposits SET status='approved'$$,'ATTACK bob self-approves deposit','rows=0');
SELECT t.chk($$DELETE FROM bookings WHERE status='approved'$$,'bob cannot delete approved','rows=0');
SELECT t.chk($$UPDATE packages SET daily_amount=1$$,'ATTACK bob edits packages','rows=0');
INSERT INTO t.results SELECT 'bob sees exactly 1 profile', count(*)=1, count(*)::text FROM profiles;
RESET ROLE;

-- ---- ADMIN approves
SELECT t.me('a0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$SELECT approve_booking(id) FROM bookings WHERE user_id='b0000000-0000-0000-0000-000000000000'$$,'admin approves bob booking','ok');
SELECT t.chk($$SELECT approve_booking(id) FROM bookings WHERE user_id='b0000000-0000-0000-0000-000000000000'$$,'admin cannot approve twice','fail');
RESET ROLE;
INSERT INTO t.results SELECT 'plan created for bob, day 0, starts today (Botswana)', count(*)=1 AND max(current_day)=0 AND max(start_date)=(now() AT TIME ZONE 'Africa/Gaborone')::date, count(*)::text FROM savings_plans WHERE user_id='b0000000-0000-0000-0000-000000000000';
INSERT INTO t.results SELECT 'referral bonus P7 paid at once to alice', count(*)=1 AND max(amount)=7 AND max(status)='paid', coalesce(max(status),'none') FROM referral_bonuses WHERE referrer_id='a1000000-0000-0000-0000-000000000000';

-- ---- BOB saves 30 days (calendar days: shift plan start and past saves back one day per loop)
SELECT id AS plan FROM savings_plans WHERE user_id='b0000000-0000-0000-0000-000000000000' \gset
SELECT t.me('c0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'plan'),'ATTACK carol saves into bobs plan','fail');
RESET ROLE;
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'plan'),'bob saves day 1','ok');
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'plan'),'bob cannot save twice in one day','fail');
RESET ROLE;
DO $$
DECLARE i int; p uuid; BEGIN
  SELECT id INTO p FROM savings_plans WHERE user_id='b0000000-0000-0000-0000-000000000000';
  FOR i IN 2..30 LOOP
    UPDATE daily_saves SET saved_at = saved_at - interval '1 day';
    UPDATE savings_plans SET start_date = start_date - 1 WHERE id = p;
    PERFORM set_config('request.jwt.claim.sub','b0000000-0000-0000-0000-000000000000',false);
    SET LOCAL ROLE authenticated;
    PERFORM record_daily_save(p);
    RESET ROLE;
  END LOOP;
END $$;
INSERT INTO t.results SELECT 'after 30 days: day 30, saved 450, completed', current_day=30 AND total_saved=450 AND status='completed', current_day||'/'||total_saved||'/'||status FROM savings_plans WHERE id=:'plan';
INSERT INTO t.results SELECT '30 daily_saves rows, sum 450, days 1..30', count(*)=30 AND sum(amount)=450 AND min(day_number)=1 AND max(day_number)=30, count(*)||'/'||sum(amount) FROM daily_saves;
UPDATE daily_saves SET saved_at = saved_at - interval '1 day';
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'plan'),'31st save rejected (plan completed)','fail');
RESET ROLE;

-- ---- DAVE (referred by bob): skipped days, cap at day 30
SELECT t.me('d0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
INSERT INTO bookings(package_id,full_name) SELECT id,'Dave' FROM packages WHERE name='P21 Daily Saver';
RESET ROLE;
SELECT t.me('a0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT approve_booking(id) FROM bookings WHERE user_id='d0000000-0000-0000-0000-000000000000';
RESET ROLE;
INSERT INTO t.results SELECT 'bonus for bob (P8) after dave booking approved', count(*)=1 AND max(amount)=8 AND max(status)='paid', coalesce(max(amount)::text,'none') FROM referral_bonuses WHERE referrer_id='b0000000-0000-0000-0000-000000000000';
SELECT id AS dplan FROM savings_plans WHERE user_id='d0000000-0000-0000-0000-000000000000' \gset
SELECT t.me('d0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'dplan'),'dave saves day 1','ok');
RESET ROLE;
UPDATE daily_saves SET saved_at = saved_at - interval '4 days' WHERE savings_plan_id=:'dplan';
UPDATE savings_plans SET start_date = start_date - 4 WHERE id=:'dplan';                      -- now calendar day 5
SELECT t.me('d0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'dplan'),'dave saves on calendar day 5 (days 2-4 skipped)','ok');
RESET ROLE;
INSERT INTO t.results SELECT 'skipped days: day_number 5, only 2 saves, total 42', current_day=5 AND total_saved=42 AND status='active', current_day||'/'||total_saved FROM savings_plans WHERE id=:'dplan';
UPDATE daily_saves SET saved_at = saved_at - interval '1 day' WHERE savings_plan_id=:'dplan';
UPDATE savings_plans SET start_date = start_date - 40 WHERE id=:'dplan';                     -- calendar day 45
SELECT t.me('d0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk(format($$SELECT record_daily_save(%L)$$,:'dplan'),'late return: save capped to last day','ok');
RESET ROLE;
INSERT INTO t.results SELECT 'late return: day 30, total 63, completed', current_day=30 AND total_saved=63 AND status='completed', current_day||'/'||total_saved||'/'||status FROM savings_plans WHERE id=:'dplan';

-- ---- WITHDRAWAL RULES
-- eve has money but no referral: must be refused for the referral rule
INSERT INTO bookings(user_id,package_id,status) SELECT 'e0000000-0000-0000-0000-000000000000', id, 'approved' FROM packages WHERE name='P15 Daily Saver';
INSERT INTO savings_plans(user_id,package_id,booking_id,total_saved,status) SELECT 'e0000000-0000-0000-0000-000000000000', package_id, id, 500, 'completed' FROM bookings WHERE user_id='e0000000-0000-0000-0000-000000000000';
SELECT t.me('e0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$INSERT INTO withdrawals(amount) VALUES (450)$$,'eve (500, no referral) refused: needs 1 referral','fail');
RESET ROLE;
-- alice: balance 7, has 1 referral
SELECT t.me('a1000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$INSERT INTO withdrawals(amount) VALUES (7)$$,'alice refused: below P450 minimum','fail');
INSERT INTO t.results SELECT 'alice balance = 7', my_balance()=7, my_balance()::text;
RESET ROLE;
-- bob: saved 450 + bonus 8 = 458, has referral (dave)
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
INSERT INTO t.results SELECT 'bob balance = 458 (450 saved + 8 bonus)', my_balance()=458, my_balance()::text;
SELECT t.chk($$INSERT INTO withdrawals(amount) VALUES (449)$$,'bob refused: below minimum 450','fail');
SELECT t.chk($$INSERT INTO withdrawals(amount) VALUES (459)$$,'bob refused: above balance','fail');
SELECT t.chk($$INSERT INTO withdrawals(user_id,amount,status) VALUES (auth.uid(),450,'pending')$$,'bob withdraws 450 (websites exact payload)','ok');
SELECT t.chk($$INSERT INTO withdrawals(amount) VALUES (450)$$,'second request refused (one pending at a time / balance)','fail');
SELECT t.chk($$UPDATE withdrawals SET status='approved'$$,'ATTACK bob approves own withdrawal','rows=0');
SELECT t.chk($$DELETE FROM withdrawals$$,'bob cannot delete withdrawals','fail');
RESET ROLE;

-- ---- ALICE / referral privacy
SELECT t.me('a1000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
INSERT INTO t.results SELECT 'alice my_referrals returns bob (has plan), no phone/email', count(*)=1 AND bool_and(has_plan), string_agg(full_name,',') FROM my_referrals();
SELECT t.chk($$SELECT phone FROM my_referrals()$$,'my_referrals exposes no phone column','fail');
INSERT INTO t.results SELECT 'alice cannot read bobs profile directly', count(*)=0, count(*)::text FROM profiles WHERE id='b0000000-0000-0000-0000-000000000000';
SELECT t.chk($$UPDATE referral_bonuses SET status='pending'$$,'ATTACK alice edits own bonus','rows=0');
INSERT INTO t.results SELECT 'support_contact returns the admin', count(*)=1 AND bool_and(full_name='Admin'), count(*)::text FROM support_contact();
RESET ROLE;

-- ---- ADMIN reviews
SELECT t.me('a0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$UPDATE deposits SET status='approved'$$,'admin approves deposit','rows=1');
SELECT t.chk($$UPDATE deposits SET status='rejected'$$,'approved deposit cannot be flipped','fail');
SELECT t.chk($$UPDATE withdrawals SET status='approved'$$,'admin approves withdrawal','rows=1');
SELECT t.chk($$SELECT * FROM profiles$$,'admin reads all profiles','ok');
RESET ROLE;
INSERT INTO t.results SELECT 'review trail stamped on deposit', reviewed_by='a0000000-0000-0000-0000-000000000000' AND reviewed_at IS NOT NULL, '' FROM deposits;
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
INSERT INTO t.results SELECT 'bob balance = 8 after approved withdrawal', my_balance()=8, my_balance()::text;
RESET ROLE;

-- ---- MESSAGES
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$INSERT INTO messages(receiver_id,content) VALUES ('c0000000-0000-0000-0000-000000000000','hi carol')$$,'ATTACK bob messages another user','fail');
SELECT t.chk($$INSERT INTO messages(sender_id,receiver_id,content) VALUES ('a1000000-0000-0000-0000-000000000000',NULL,'spoof')$$,'ATTACK bob spoofs sender','fail');
SELECT t.chk($$INSERT INTO messages(receiver_id,content) VALUES (NULL,'hello support')$$,'bob messages support (null)','ok');
SELECT t.chk($$INSERT INTO deposits(user_id,amount,reference,status) VALUES (auth.uid(),300,'OM-2','rejected')$$,'ATTACK bob creates deposit with status rejected','fail');
SELECT t.chk($$INSERT INTO withdrawals(user_id,amount,status) VALUES (auth.uid(),450,'approved')$$,'ATTACK bob creates approved withdrawal','fail');
SELECT t.chk($$INSERT INTO messages(sender_id,receiver_id,content,read) VALUES (auth.uid(),'a0000000-0000-0000-0000-000000000000','x',true)$$,'bob message with read flag ok (harmless)','ok');
SELECT t.chk($$INSERT INTO messages(sender_id,receiver_id,content) VALUES (auth.uid(),'a0000000-0000-0000-0000-000000000000','hello admin')$$,'bob messages admin id (how the website does it)','ok');
SELECT t.chk($$INSERT INTO messages(content) VALUES ('   ')$$,'blank message rejected','fail');
RESET ROLE;
SELECT t.me('a0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$INSERT INTO messages(sender_id,receiver_id,content,read) VALUES (auth.uid(),'b0000000-0000-0000-0000-000000000000','welcome bob',false)$$,'admin replies to bob (websites exact payload incl. read)','ok');
INSERT INTO t.results SELECT 'admin sees all 4 messages', count(*)=4, count(*)::text FROM messages;
RESET ROLE;
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT t.chk($$UPDATE messages SET read=true WHERE receiver_id=auth.uid()$$,'bob marks received message read','rows=1');
SELECT t.chk($$UPDATE messages SET content='edited'$$,'ATTACK bob edits message text','fail');
SELECT t.chk($$DELETE FROM messages$$,'bob cannot delete messages','rows=0');
INSERT INTO t.results SELECT 'bob sees 4 messages (his 3 + reply)', count(*)=4, count(*)::text FROM messages;
RESET ROLE;
SELECT t.me('c0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
INSERT INTO t.results SELECT 'carol sees none of bobs messages/plans/saves/deposits/withdrawals/bookings', (SELECT count(*) FROM messages)+(SELECT count(*) FROM savings_plans)+(SELECT count(*) FROM daily_saves)+(SELECT count(*) FROM deposits)+(SELECT count(*) FROM withdrawals)+(SELECT count(*) FROM bookings)=0, '';
SELECT t.chk($$UPDATE profiles SET role='admin' WHERE id=auth.uid()$$,'ATTACK carol makes herself admin','fail');
RESET ROLE;

-- ---- ANON
SET ROLE anon;
SELECT t.chk($$SELECT * FROM packages$$,'anon reads packages','ok');
SELECT t.chk($$SELECT * FROM profiles$$,'ATTACK anon reads profiles','fail');
SELECT t.chk($$SELECT * FROM bookings$$,'ATTACK anon reads bookings','fail');
SELECT t.chk($$SELECT approve_booking(gen_random_uuid())$$,'ATTACK anon calls approve_booking','fail');
SELECT t.chk($$SELECT is_admin()$$,'anon cannot call is_admin','fail');
RESET ROLE;

-- ---- second booking by bob must NOT pay alice a second bonus
SELECT t.me('b0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
INSERT INTO bookings(package_id) SELECT id FROM packages WHERE name='P42 Daily Saver';
RESET ROLE;
SELECT t.me('a0000000-0000-0000-0000-000000000000'); SET ROLE authenticated;
SELECT approve_booking(id) FROM bookings WHERE status='pending' AND user_id='b0000000-0000-0000-0000-000000000000';
RESET ROLE;
INSERT INTO t.results SELECT 'no second bonus for same referred user (alice has 1)', count(*)=1, count(*)::text FROM referral_bonuses WHERE referrer_id='a1000000-0000-0000-0000-000000000000';

\echo ===== RESULTS =====
SELECT CASE WHEN ok THEN 'PASS  ' ELSE 'FAIL  ' END || label || CASE WHEN ok THEN '' ELSE '   -> '||detail END FROM t.results;
SELECT 'TOTAL pass=' || count(*) FILTER (WHERE ok) || ' fail=' || count(*) FILTER (WHERE NOT ok) FROM t.results;
