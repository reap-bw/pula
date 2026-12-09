import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/** False when the two VITE_SUPABASE_* values were not provided at build time. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Placeholder values keep the app from crashing; App.tsx shows a setup notice instead.
export const supabase = createClient(
  supabaseUrl || 'https://not-configured.invalid',
  supabaseAnonKey || 'not-configured',
);

/** The address this app is served from, e.g. https://name.github.io/reapbw/ (always ends with "/"). */
export function siteUrl(): string {
  const { origin, pathname } = window.location;
  return origin + (pathname.endsWith('/') ? pathname : pathname.replace(/[^/]*$/, ''));
}

/** Link a member shares with friends. Opens the register page with the code filled in. */
export function referralLink(code: string | undefined | null): string {
  return `${siteUrl()}#/register?ref=${code ?? ''}`;
}

export type Profile = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  avatar_url: string | null;
  referral_code: string;
  referred_by: string | null;
  role: 'user' | 'admin';
  created_at: string;
};

export type Package = {
  id: string;
  name: string;
  deposit: number;
  daily_amount: number;
  duration_days: number;
  total_savings: number;
  referral_bonus: number;
  sort_order: number;
};

export type Booking = {
  id: string;
  user_id: string;
  package_id: string;
  status: 'pending' | 'approved' | 'rejected';
  full_name: string;
  phone: string;
  email: string;
  payment_mode: string;
  created_at: string;
  packages?: Package;
  profiles?: Profile;
};

export type SavingsPlan = {
  id: string;
  user_id: string;
  package_id: string;
  booking_id: string;
  start_date: string;
  current_day: number;
  total_saved: number;
  status: 'active' | 'completed';
  created_at: string;
  packages?: Package;
  profiles?: Profile;
};

export type DailySave = {
  id: string;
  savings_plan_id: string;
  user_id: string;
  day_number: number;
  amount: number;
  saved_at: string;
};

export type Message = {
  id: string;
  sender_id: string;
  receiver_id: string | null;
  content: string;
  read: boolean;
  created_at: string;
  sender?: Profile;
  receiver?: Profile;
};

export type ReferralBonus = {
  id: string;
  referrer_id: string;
  referred_id: string;
  booking_id: string;
  amount: number;
  status: 'pending' | 'paid';
  created_at: string;
  referred?: { full_name: string };
};

export type Deposit = {
  id: string;
  user_id: string;
  amount: number;
  reference: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
};

export type Withdrawal = {
  id: string;
  user_id: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
};

/** A person the logged-in member referred. Only safe fields: no phone or email. */
export type ReferredUser = {
  id: string;
  full_name: string;
  created_at: string;
  has_plan: boolean;
};

/** People I referred (server function, so private details stay private). */
export async function fetchMyReferrals(): Promise<ReferredUser[]> {
  const { data, error } = await supabase.rpc('my_referrals');
  if (error) {
    console.error('Could not load referrals:', error.message);
    return [];
  }
  return (data ?? []) as ReferredUser[];
}

/** The customer-care (admin) account members can chat with. Name and photo only. */
export async function fetchSupportContact(): Promise<Profile | null> {
  const { data, error } = await supabase.rpc('support_contact');
  if (error) {
    console.error('Could not load support contact:', error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { id: string; full_name: string | null; avatar_url: string | null }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name || 'ReapBW Customer Care',
    phone: '',
    email: null,
    avatar_url: row.avatar_url ?? null,
    referral_code: '',
    referred_by: null,
    role: 'admin',
    created_at: '',
  };
}

/** Today's date in Botswana (YYYY-MM-DD). Daily saves are counted by this calendar day. */
export function botswanaToday(date: Date = new Date()): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'Africa/Gaborone' });
}
