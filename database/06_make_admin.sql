/*
  ReapBW - 06_make_admin.sql
  Run this ONCE, after you have signed up on your website with your own email.
  Replace the email below, then run it in the Supabase SQL Editor.

  The website can never do this by itself (that is the point): roles can only
  be changed from the SQL Editor or with the service role key.
*/

UPDATE public.profiles
SET role = 'admin'
WHERE email = 'your-admin-email@example.com';

-- check it worked (should show role = admin)
SELECT id, full_name, email, role FROM public.profiles WHERE role = 'admin';
