import { useState, useEffect, useCallback } from 'react';
import {
  Wallet, Users, Gift, ArrowDownToLine, Loader2, Banknote, Shield,
  CheckCircle2, Clock, XCircle, TrendingUp, ArrowLeft, AlertCircle, Info,
} from 'lucide-react';
import { supabase, SavingsPlan, ReferralBonus, ReferredUser, Withdrawal, fetchMyReferrals } from '@/lib/supabase';
import { computeBalance } from '@/lib/balance';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from '@/contexts/RouterContext';
import { BackButton } from '@/components/BackButton';

const MIN_WITHDRAWAL = 450;

export function WithdrawPage() {
  const { user, profile } = useAuth();
  const { navigate } = useRouter();
  const [plans, setPlans] = useState<SavingsPlan[]>([]);
  const [bonuses, setBonuses] = useState<ReferralBonus[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [referredUsers, setReferredUsers] = useState<ReferredUser[]>([]);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [plns, bns, wds] = await Promise.all([
      supabase.from('savings_plans').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('referral_bonuses').select('*').eq('referrer_id', user.id).order('created_at', { ascending: false }),
      supabase.from('withdrawals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]);
    if (plns.data) setPlans(plns.data as SavingsPlan[]);
    if (bns.data) setBonuses(bns.data as ReferralBonus[]);
    if (wds.data) setWithdrawals(wds.data as Withdrawal[]);

    setReferredUsers(await fetchMyReferrals());
  }, [user]);

  useEffect(() => {
    loadData();
    const channel = supabase
      .channel('withdraw-page-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_plans' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawals' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'referral_bonuses' }, () => loadData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadData]);

  const { totalSaved, totalBonus, withdrawnTotal, totalBalance } = computeBalance(plans, bonuses, withdrawals);
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending');

  const hasMinBalance = totalBalance >= MIN_WITHDRAWAL;
  const hasReferral = referredUsers.length >= 1;
  const hasPending = pendingWithdrawals.length > 0;
  const canWithdraw = hasMinBalance && hasReferral && !hasPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const amt = Number(amount);
    if (!amt || amt <= 0) { setError('Enter a valid amount.'); return; }
    if (amt > totalBalance) { setError(`You can withdraw up to P${totalBalance.toLocaleString()}.`); return; }
    if (amt < MIN_WITHDRAWAL) { setError(`Minimum withdrawal is P${MIN_WITHDRAWAL}.`); return; }
    if (!hasReferral) { setError('You need to refer at least 1 friend to withdraw.'); return; }
    if (hasPending) { setError('You already have a withdrawal request pending approval.'); return; }

    setLoading(true);
    const { error: insErr } = await supabase.from('withdrawals').insert({
      user_id: user!.id,
      amount: amt,
      status: 'pending',
    });
    setLoading(false);

    if (insErr) { setError(insErr.message || 'Could not submit your withdrawal request. Please try again.'); return; }
    setSuccess(true);
    setAmount('');
    setTimeout(() => {
      setSuccess(false);
      loadData();
    }, 2500);
  }

  if (profile?.role === 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <BackButton label="Back to Home" />
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 sm:p-12 text-center mt-4">
            <div className="w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center mx-auto mb-4">
              <Shield size={32} className="text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Admin Account</h1>
            <p className="text-gray-500 mb-6">Withdrawals are for members only. Please use the Admin Panel.</p>
            <button onClick={() => navigate({ name: 'admin' })}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors inline-flex items-center gap-2">
              <Shield size={16} /> Go to Admin Panel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <BackButton label="Back to Dashboard" />

        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-1 flex items-center gap-3">
            <ArrowDownToLine className="text-amber-500" /> Withdraw Funds
          </h1>
          <p className="text-gray-600">Check your balance and request a withdrawal.</p>
        </div>

        {/* Balance + stats summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="rounded-2xl p-5 border border-gray-100 shadow-sm" style={{ backgroundColor: '#0d1b2e' }}>
            <div className="flex items-center gap-2 mb-2">
              <Wallet size={18} className="text-amber-400" />
              <p className="text-white/50 text-xs font-medium uppercase tracking-wide">Available Balance</p>
            </div>
            <p className="text-3xl font-bold text-white">P{totalBalance.toLocaleString()}</p>
            <p className="text-xs text-white/40 mt-1">Saves + bonuses - withdrawn</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Users size={18} className="text-blue-600" />
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Referrals</p>
            </div>
            <p className="text-3xl font-bold text-gray-900">{referredUsers.length}</p>
            <p className="text-xs text-gray-500 mt-1">{hasReferral ? 'Requirement met' : 'Need at least 1'}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Gift size={18} className="text-amber-500" />
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Bonuses Earned</p>
            </div>
            <p className="text-3xl font-bold text-gray-900">P{totalBonus.toLocaleString()}</p>
            <p className="text-xs text-gray-500 mt-1">Paid referral bonuses</p>
          </div>
        </div>

        {/* Requirements checklist */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 mb-6">
          <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <AlertCircle size={18} className="text-amber-500" /> Withdrawal Requirements
          </h3>
          <div className="space-y-3">
            <RequirementRow
              met={hasMinBalance}
              label={`Minimum balance of P${MIN_WITHDRAWAL}`}
              value={`Your balance: P${totalBalance.toLocaleString()}`}
            />
            <RequirementRow
              met={hasReferral}
              label="At least 1 referred friend"
              value={`You have: ${referredUsers.length} referral${referredUsers.length === 1 ? '' : 's'}`}
            />
            <RequirementRow
              met={!hasPending}
              label="No pending withdrawal request"
              value={hasPending ? `${pendingWithdrawals.length} request(s) pending` : 'All clear'}
            />
          </div>
        </div>

        {/* Withdrawal form OR locked state */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 mb-8">
          {success ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto rounded-full bg-blue-100 flex items-center justify-center mb-4">
                <CheckCircle2 size={32} className="text-blue-600" />
              </div>
              <h4 className="font-bold text-gray-900 text-lg mb-2">Withdrawal requested!</h4>
              <p className="text-sm text-gray-600">Your request has been submitted. Admin will review it and send funds via Orange Money to your registered number.</p>
            </div>
          ) : canWithdraw ? (
            <>
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Banknote size={18} className="text-blue-600" /> Request Withdrawal
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
                    <AlertCircle size={16} /> {error}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount to withdraw (P)</label>
                  <input type="number" min={MIN_WITHDRAWAL} max={totalBalance} required value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm" />
                  <p className="text-xs text-gray-400 mt-1.5">Minimum P{MIN_WITHDRAWAL} - Maximum P{totalBalance.toLocaleString()}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600 space-y-1.5">
                  <p className="flex items-center gap-2"><Banknote size={14} className="text-gray-400" /> Funds sent via Orange Money to {profile?.phone ?? 'your registered number'}</p>
                  <p className="flex items-center gap-2"><Clock size={14} className="text-gray-400" /> Admin reviews and approves withdrawals</p>
                  <p className="flex items-center gap-2"><Info size={14} className="text-gray-400" /> You will be notified via messages</p>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 bg-amber-500 text-white rounded-xl text-sm font-bold hover:bg-amber-400 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <><ArrowDownToLine size={18} /> Submit Withdrawal Request</>}
                </button>
              </form>
            </>
          ) : (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 flex items-center justify-center mb-4">
                <Clock size={32} className="text-amber-600" />
              </div>
              <h4 className="font-bold text-gray-900 text-lg mb-2">Withdrawal not available yet</h4>
              <p className="text-sm text-gray-600 max-w-md mx-auto mb-4">
                {!hasMinBalance && `You need at least P${MIN_WITHDRAWAL} balance (you have P${totalBalance.toLocaleString()}). `}
                {!hasReferral && 'You need to refer at least 1 friend. '}
                {hasPending && 'You already have a withdrawal request pending approval. '}
                Please check the requirements above.
              </p>
              <button onClick={() => navigate({ name: 'dashboard' })}
                className="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 inline-flex items-center gap-2">
                <ArrowLeft size={16} /> Back to Dashboard
              </button>
            </div>
          )}
        </div>

        {/* Withdrawal history */}
        {withdrawals.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <TrendingUp size={16} className="text-blue-600" /> Withdrawal History
              </h3>
            </div>
            <div className="divide-y divide-gray-50">
              {withdrawals.map((w) => (
                <div key={w.id} className="flex items-center gap-3 px-5 py-4">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    w.status === 'approved' ? 'bg-blue-100' : w.status === 'pending' ? 'bg-amber-100' : 'bg-red-100'
                  }`}>
                    {w.status === 'approved' ? <CheckCircle2 size={16} className="text-blue-600" />
                      : w.status === 'pending' ? <Clock size={16} className="text-amber-600" />
                      : <XCircle size={16} className="text-red-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">P{Number(w.amount).toLocaleString()}</p>
                    <p className="text-xs text-gray-400">{new Date(w.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    w.status === 'approved' ? 'bg-blue-100 text-blue-700'
                      : w.status === 'pending' ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                  }`}>{w.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RequirementRow({ met, label, value }: { met: boolean; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
        met ? 'bg-blue-100' : 'bg-gray-100'
      }`}>
        {met ? <CheckCircle2 size={14} className="text-blue-600" /> : <Clock size={14} className="text-gray-400" />}
      </div>
      <div className="flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
        <p className={`text-sm font-medium ${met ? 'text-gray-900' : 'text-gray-500'}`}>{label}</p>
        <p className={`text-xs ${met ? 'text-blue-600' : 'text-gray-400'}`}>{value}</p>
      </div>
    </div>
  );
}
