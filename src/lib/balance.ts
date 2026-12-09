import { supabase, SavingsPlan, ReferralBonus, Withdrawal } from './supabase';

export type BalanceBreakdown = {
  totalSaved: number;
  totalBonus: number;
  withdrawnTotal: number;
  pendingBonusTotal: number;
  totalBalance: number;
};

/**
 * Shared balance calculation used across Header, Dashboard, Profile, and Withdraw pages.
 * Formula: total saved (all plans) + paid referral bonuses - approved withdrawals.
 */
export async function fetchBalance(userId: string): Promise<BalanceBreakdown> {
  const [plns, bns, wds] = await Promise.all([
    supabase.from('savings_plans').select('total_saved, status').eq('user_id', userId),
    supabase.from('referral_bonuses').select('amount, status').eq('referrer_id', userId),
    supabase.from('withdrawals').select('amount, status').eq('user_id', userId),
  ]);

  const plans = (plns.data ?? []) as Pick<SavingsPlan, 'total_saved' | 'status'>[];
  const bonuses = (bns.data ?? []) as Pick<ReferralBonus, 'amount' | 'status'>[];
  const withdrawals = (wds.data ?? []) as Pick<Withdrawal, 'amount' | 'status'>[];

  return computeBalance(plans, bonuses, withdrawals);
}

export function computeBalance(
  plans: { total_saved: number }[],
  bonuses: { amount: number; status: string }[],
  withdrawals: { amount: number; status: string }[],
): BalanceBreakdown {
  const totalSaved = plans.reduce((s, p) => s + Number(p.total_saved), 0);
  const totalBonus = bonuses.filter(b => b.status === 'paid').reduce((s, b) => s + Number(b.amount), 0);
  const pendingBonusTotal = bonuses.filter(b => b.status === 'pending').reduce((s, b) => s + Number(b.amount), 0);
  const withdrawnTotal = withdrawals.filter(w => w.status === 'approved').reduce((s, w) => s + Number(w.amount), 0);
  const totalBalance = totalSaved + totalBonus - withdrawnTotal;

  return { totalSaved, totalBonus, withdrawnTotal, pendingBonusTotal, totalBalance };
}
