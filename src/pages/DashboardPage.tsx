import { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp, Calendar, Wallet, Users, Gift, ArrowRight, CheckCircle2, Clock,
  XCircle, Plus, Flame, Target, MessageCircle, Sparkles, Info,
  ArrowDownToLine, ArrowUpToLine, Loader2, History, Banknote, Copy, Link2, Check, Shield, X
} from 'lucide-react';
import { supabase, Package, Booking, SavingsPlan, DailySave, ReferralBonus, ReferredUser, Withdrawal, fetchMyReferrals, referralLink, botswanaToday } from '@/lib/supabase';
import { computeBalance } from '@/lib/balance';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from '@/contexts/RouterContext';
import { BookingForm } from '@/components/BookingForm';
import { BackButton } from '@/components/BackButton';

const ADMIN_WA_URL = 'https://wa.me/447529288793';
const MIN_WITHDRAWAL = 450;

type Txn = {
  id: string;
  type: 'save' | 'bonus' | 'withdrawal';
  label: string;
  amount: number;
  date: string;
  status?: string;
};

export function DashboardPage() {
  const { user, profile } = useAuth();
  const { navigate } = useRouter();
  const [packages, setPackages] = useState<Package[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [plans, setPlans] = useState<SavingsPlan[]>([]);
  const [dailySaves, setDailySaves] = useState<DailySave[]>([]);
  const [bonuses, setBonuses] = useState<ReferralBonus[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [referredUsers, setReferredUsers] = useState<ReferredUser[]>([]);
  const [bookingPackage, setBookingPackage] = useState<Package | null>(null);
  const [showPackages, setShowPackages] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'awaiting' | 'rejected' | 'completed' | 'history' | 'withdraw' | 'referrals'>('active');
  const [savingToday, setSavingToday] = useState<string | null>(null);

  const [linkCopied, setLinkCopied] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [pkgs, bks, plns, saves, bns, wds] = await Promise.all([
      supabase.from('packages').select('*').order('sort_order'),
      supabase.from('bookings').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('savings_plans').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('daily_saves').select('*').eq('user_id', user.id).order('saved_at', { ascending: false }),
      supabase.from('referral_bonuses').select('*').eq('referrer_id', user.id).order('created_at', { ascending: false }),
      supabase.from('withdrawals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]);
    const referred = await fetchMyReferrals();
    setReferredUsers(referred);
    const names = new Map(referred.map(r => [r.id, r.full_name]));

    if (pkgs.data) setPackages(pkgs.data as Package[]);
    if (bks.data) setBookings(bks.data as Booking[]);
    if (plns.data) setPlans(plns.data as SavingsPlan[]);
    if (saves.data) setDailySaves(saves.data as DailySave[]);
    if (bns.data) setBonuses((bns.data as ReferralBonus[]).map(b => ({ ...b, referred: { full_name: names.get(b.referred_id) ?? 'a friend' } })));
    if (wds.data) setWithdrawals(wds.data as Withdrawal[]);

  }, [user, profile]);

  useEffect(() => {
    loadData();
    const channel = supabase
      .channel('dashboard-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_plans' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_saves' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawals' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'referral_bonuses' }, () => loadData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadData]);

  // Daily saves are counted by the Botswana calendar day (same clock the database uses)
  const today = botswanaToday();

  const isSavedToday = (planId: string) => {
    return dailySaves.some(s => s.savings_plan_id === planId && botswanaToday(new Date(s.saved_at)) === today);
  };

  async function markDailySave(plan: SavingsPlan) {
    if (!user || !plan.packages) return;
    if (isSavedToday(plan.id)) return;
    setSavingToday(plan.id);
    // The server works out the day number and amount, and refuses a second save on the same day
    const { error } = await supabase.rpc('record_daily_save', { p_plan_id: plan.id });
    if (error) alert(error.message || 'Could not record your save. Please try again.');
    setSavingToday(null);
    loadData();
  }

  const activePlans = plans.filter(p => p.status === 'active');
  const completedPlans = plans.filter(p => p.status === 'completed');
  const awaitingBookings = bookings.filter(b => b.status === 'pending');
  const rejectedBookings = bookings.filter(b => b.status === 'rejected');
  const approvedBookings = bookings.filter(b => b.status === 'approved');

  const { totalSaved, totalBonus, withdrawnTotal, totalBalance } = computeBalance(plans, bonuses, withdrawals);
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending');
  const canWithdraw = totalBalance >= MIN_WITHDRAWAL && referredUsers.length >= 1 && pendingWithdrawals.length === 0;

  const activePackageIds = new Set(activePlans.map(p => p.package_id));
  const pendingPackageIds = new Set(awaitingBookings.map(b => b.package_id));

  // Build unified transaction history
  const transactions: Txn[] = [
    ...dailySaves.map((s) => {
      const plan = plans.find(p => p.id === s.savings_plan_id);
      return {
        id: s.id,
        type: 'save' as const,
        label: `Daily save - ${plan?.packages?.name ?? 'Plan'} (Day ${s.day_number})`,
        amount: Number(s.amount),
        date: s.saved_at,
      };
    }),
    ...bonuses.map((b) => ({
      id: b.id,
      type: 'bonus' as const,
      label: `Referral bonus - ${b.referred?.full_name ?? 'a friend'}`,
      amount: Number(b.amount),
      date: b.created_at,
      status: b.status,
    })),
    ...withdrawals.map((w) => ({
      id: w.id,
      type: 'withdrawal' as const,
      label: 'Withdrawal request',
      amount: -Number(w.amount),
      date: w.created_at,
      status: w.status,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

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
            <p className="text-gray-500 mb-6 max-w-md mx-auto">Admins manage users, bookings, and withdrawals from the Admin Panel. Savings plans, balances, and withdrawals are for members only.</p>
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BackButton label="Back to Home" />
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-1">
            Welcome back, {profile?.full_name?.split(' ')[0]}!
          </h1>
          <p className="text-gray-600">Here is your savings overview.</p>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <Wallet size={18} className="text-blue-600" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">P{totalSaved.toLocaleString()}</p>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">Total saved (active)</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                <Target size={18} className="text-amber-600" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">{activePlans.length}</p>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">Active plans</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-sky-100 flex items-center justify-center">
                <Users size={18} className="text-sky-600" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">{referredUsers.length}</p>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">Friends referred</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-sky-100 flex items-center justify-center">
                <Gift size={18} className="text-sky-600" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">P{totalBonus.toLocaleString()}</p>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-1">Referral bonuses</p>
          </div>
        </div>

        {/* Withdrawable balance banner */}
        <div className="rounded-2xl p-5 sm:p-6 mb-6 sm:mb-8" style={{ backgroundColor: '#0d1b2e' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-white/50 text-xs font-medium uppercase tracking-wide mb-1 flex items-center gap-1.5">
                <Banknote size={13} /> Withdrawable Balance
              </p>
              <p className="text-3xl sm:text-4xl font-bold text-white">P{totalBalance.toLocaleString()}</p>
              <p className="text-xs text-white/40 mt-1">
                {pendingWithdrawals.length > 0
                  ? `${pendingWithdrawals.length} withdrawal request(s) pending approval`
                  : `Includes P${totalSaved.toLocaleString()} saved + P${totalBonus.toLocaleString()} bonuses${withdrawnTotal > 0 ? ` - P${withdrawnTotal.toLocaleString()} withdrawn` : ''}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate({ name: 'deposit' })}
                className="px-5 py-3 bg-green-500 hover:bg-green-400 text-white rounded-xl text-sm font-bold transition-all flex items-center gap-2 shadow-lg shadow-green-500/20"
              >
                <ArrowUpToLine size={18} /> Deposit
              </button>
              <button
                onClick={() => navigate({ name: 'withdraw' })}
                className="px-5 py-3 bg-amber-500 hover:bg-amber-400 text-white rounded-xl text-sm font-bold transition-all flex items-center gap-2 shadow-lg shadow-amber-500/20"
              >
                <ArrowDownToLine size={18} /> Withdraw
              </button>
            </div>
          </div>
        </div>

        {/* Recent transactions (4 latest + See All) */}
        {transactions.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm mb-8 overflow-hidden">
            <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2"><History size={16} className="text-blue-600" /> Recent Transactions</h3>
              <button onClick={() => setActiveTab('history')} className="text-xs sm:text-sm text-blue-600 font-semibold hover:text-blue-700 flex items-center gap-1">
                See All <ArrowRight size={14} />
              </button>
            </div>
            <div className="divide-y divide-gray-50">
              {transactions.slice(0, 4).map((t) => (
                <div key={`${t.type}-${t.id}`} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    t.type === 'save' ? 'bg-blue-100' : t.type === 'bonus' ? 'bg-amber-100' : 'bg-orange-100'
                  }`}>
                    {t.type === 'save' && <TrendingUp size={16} className="text-blue-600" />}
                    {t.type === 'bonus' && <Gift size={16} className="text-amber-600" />}
                    {t.type === 'withdrawal' && <ArrowDownToLine size={16} className="text-orange-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{t.label}</p>
                    <p className="text-xs text-gray-400">{new Date(t.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-sm font-bold ${t.amount >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {t.amount >= 0 ? '+' : ''}P{Math.abs(t.amount).toLocaleString()}
                    </p>
                    {t.status && (
                      <span className={`text-[10px] font-medium ${
                        t.status === 'approved' || t.status === 'paid' ? 'text-blue-500' :
                        t.status === 'pending' ? 'text-amber-500' : 'text-red-500'
                      }`}>{t.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-1">
            {([
              { key: 'active', label: 'Active', count: activePlans.length },
              { key: 'awaiting', label: 'Awaiting', count: awaitingBookings.length },
              { key: 'rejected', label: 'Rejected', count: rejectedBookings.length },
              { key: 'completed', label: 'Completed', count: completedPlans.length },
              { key: 'history', label: 'History', count: transactions.length },
              { key: 'withdraw', label: 'Withdrawals', count: withdrawals.length },
              { key: 'referrals', label: 'Referrals', count: referredUsers.length },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.key ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {tab.label} {tab.count > 0 && <span className="opacity-75">({tab.count})</span>}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowPackages(true)}
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-gradient-to-r from-blue-500 to-sky-600 text-white hover:from-blue-600 hover:to-sky-700 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
          >
            <Plus size={16} /> Book a Plan
          </button>
        </div>

        {/* Tab content */}
        {activeTab === 'active' && (
          <div className="space-y-6">
            {activePlans.length === 0 ? (
              <EmptyState icon={Target} title="No active plans" desc="Book a package to start saving daily." action={() => setShowPackages(true)} actionLabel="Browse Plans" />
            ) : (
              activePlans.map((plan) => {
                const pkg = plan.packages;
                if (!pkg) return null;
                const saved = isSavedToday(plan.id);
                const progress = (plan.current_day / pkg.duration_days) * 100;
                const savedDayNums = new Set(
                  dailySaves.filter(s => s.savings_plan_id === plan.id).map(s => s.day_number)
                );
                // Compute elapsed calendar days since start, not based on saves
                const startDate = new Date(plan.start_date);
                const todayDate = new Date(today);
                const elapsedDays = Math.floor((todayDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                const todayDayNum = Math.min(elapsedDays, pkg.duration_days);
                return (
                  <div key={plan.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    {/* Card header */}
                    <div className="px-5 py-4 border-b border-gray-100">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <h3 className="text-lg font-bold text-gray-900">{pkg.name}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1">
                          <CheckCircle2 size={11} /> Active
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        Started {new Date(plan.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>

                    {/* Stats row */}
                    <div className="grid grid-cols-3 divide-x divide-gray-100 border-b border-gray-100">
                      <div className="p-3 sm:p-4">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Balance</p>
                        <p className="text-lg sm:text-2xl font-bold text-gray-900">P{Number(plan.total_saved).toLocaleString()}</p>
                        <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">of P{pkg.total_savings.toLocaleString()}</p>
                      </div>
                      <div className="p-3 sm:p-4">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Days</p>
                        <p className="text-lg sm:text-2xl font-bold text-gray-900">
                          {plan.current_day}<span className="text-sm font-normal text-gray-400">/{pkg.duration_days}</span>
                        </p>
                        <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-blue-400 to-sky-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                      <div className="p-3 sm:p-4">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Today</p>
                        <p className="text-sm sm:text-lg font-bold text-gray-900">Day {Math.min(todayDayNum, pkg.duration_days)}</p>
                        {saved ? (
                          <span className="text-xs text-green-600 font-bold flex items-center gap-1 mt-1.5">
                            <CheckCircle2 size={14} /> Saved!
                          </span>
                        ) : (
                          <button onClick={() => markDailySave(plan)} disabled={savingToday === plan.id}
                            className="mt-2 w-full py-2.5 sm:py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-md shadow-green-500/30 animate-pulse">
                            {savingToday === plan.id ? <Loader2 size={14} className="animate-spin" /> : <><CheckCircle2 size={16} /> Mark Today's Save</>}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 30-day tracker grid */}
                    <div className="p-4 sm:p-5">
                      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">30-Day Tracker</p>
                        <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-gray-500">
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-green-500 inline-block" /> Saved</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-red-400 inline-block" /> Missed</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded border-2 border-amber-400 bg-amber-50 inline-block" /> Today</span>
                        </div>
                      </div>
                      <div className="grid gap-0.5 sm:gap-1" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}>
                        {Array.from({ length: pkg.duration_days }, (_, i) => {
                          const day = i + 1;
                          const isSavedDay = savedDayNums.has(day);
                          const isToday = day === todayDayNum && !saved;
                          const isFuture = day > todayDayNum;
                          const isMissed = day < todayDayNum && !isSavedDay;
                          return (
                            <div key={day} className={`aspect-square rounded sm:rounded-md flex items-center justify-center text-[8px] sm:text-[10px] font-bold transition-all select-none ${
                              isSavedDay ? 'bg-green-500 text-white' :
                              isToday ? 'border-2 border-amber-400 text-amber-600 bg-amber-50 animate-pulse' :
                              isMissed ? 'bg-red-400 text-white' :
                              isFuture ? 'bg-gray-100 text-gray-300' :
                              'bg-gray-100 text-gray-300'
                            }`}>
                              {day}
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-gray-400 mt-2 leading-relaxed">
                        Green = saved. Red = missed. Any day that passes without a save is permanently missed.
                      </p>
                    </div>
                  </div>
                );
              })
            )}

            {/* All available packages overview */}
            {packages.length > 0 && (
              <div className="mt-2">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-gray-900 text-lg">All Savings Plans</h3>
                  <button onClick={() => setShowPackages(true)} className="text-sm text-blue-600 font-semibold hover:text-blue-700 flex items-center gap-1">
                    Browse More Plans <ArrowRight size={14} />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {packages.map((pkg, i) => (
                    <div key={pkg.id} className={`bg-white rounded-2xl p-5 border-2 shadow-sm ${i === 2 ? 'border-blue-400' : 'border-gray-100'}`}>
                      {i === 2 && <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wide mb-1">Most Popular</p>}
                      <h4 className="font-bold text-gray-900 mb-1">{pkg.name}</h4>
                      <p className="text-2xl font-bold text-gray-900 mb-3">P{pkg.daily_amount}<span className="text-sm font-normal text-gray-500">/day</span></p>
                      <ul className="text-xs space-y-1 mb-4 text-gray-600">
                        <li>Deposit: P{pkg.deposit}</li>
                        <li>30-day total: P{pkg.total_savings.toLocaleString()}</li>
                        <li>Referral bonus: P{pkg.referral_bonus}</li>
                      </ul>
                      {activePackageIds.has(pkg.id) ? (
                        <div className="w-full py-2.5 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold text-center flex items-center justify-center gap-1.5">
                          <CheckCircle2 size={14} /> Already Active
                        </div>
                      ) : pendingPackageIds.has(pkg.id) ? (
                        <div className="w-full py-2.5 rounded-lg bg-amber-50 text-amber-700 text-sm font-semibold text-center flex items-center justify-center gap-1.5">
                          <Clock size={14} /> Awaiting Approval
                        </div>
                      ) : (
                        <button onClick={() => setBookingPackage(pkg)}
                          className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors">
                          Book This Plan
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'awaiting' && (
          <div className="space-y-4">
            {awaitingBookings.length === 0 ? (
              <EmptyState icon={Clock} title="No bookings awaiting approval" desc="When you book a plan, it will appear here while waiting for admin approval." />
            ) : (
              awaitingBookings.map((booking) => (
                <div key={booking.id} className="bg-white rounded-2xl p-6 border border-amber-200 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900">{booking.packages?.name}</h3>
                      <p className="text-xs text-gray-500">Booked on {new Date(booking.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center gap-1">
                      <Clock size={12} /> AWAITING APPROVAL
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 mb-4 text-sm">
                    <div><p className="text-xs text-gray-500">Deposit</p><p className="font-bold text-gray-900">P{booking.packages?.deposit}</p></div>
                    <div><p className="text-xs text-gray-500">Daily</p><p className="font-bold text-gray-900">P{booking.packages?.daily_amount}</p></div>
                    <div><p className="text-xs text-gray-500">Total</p><p className="font-bold text-blue-600">P{booking.packages?.total_savings.toLocaleString()}</p></div>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">Your booking is awaiting admin approval. Once approved, your plan becomes active and you can start saving daily.</p>
                  <a href={ADMIN_WA_URL} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#25D366] text-white rounded-lg text-sm font-medium hover:bg-[#1da851]">
                    <MessageCircle size={16} /> Chat with Admin
                  </a>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'rejected' && (
          <div className="space-y-4">
            {rejectedBookings.length === 0 ? (
              <EmptyState icon={XCircle} title="No rejected bookings" desc="Rejected bookings will appear here." />
            ) : (
              rejectedBookings.map((booking) => (
                <div key={booking.id} className="bg-white rounded-2xl p-6 border border-red-200 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900">{booking.packages?.name}</h3>
                      <p className="text-xs text-gray-500">Booked on {new Date(booking.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1">
                      <XCircle size={12} /> REJECTED
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">Your booking was rejected. Please chat with admin to understand why, or try a different plan.</p>
                  <button onClick={() => setBookingPackage(booking.packages ?? null)} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200">
                    Try Again
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'completed' && (
          <div className="space-y-4">
            {completedPlans.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="No completed plans yet" desc="Complete a 30-day plan to see it here. Then retake or switch to a new one!" />
            ) : (
              completedPlans.map((plan) => (
                <div key={plan.id} className="bg-white rounded-2xl p-6 border border-blue-200 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900">{plan.packages?.name}</h3>
                      <p className="text-xs text-gray-500">Completed - started {new Date(plan.start_date).toLocaleDateString()}</p>
                    </div>
                    <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1">
                      <CheckCircle2 size={12} /> COMPLETED
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="bg-gray-50 rounded-lg p-3"><p className="text-[10px] text-gray-500 uppercase">Saved</p><p className="text-lg font-bold text-blue-700">P{Number(plan.total_saved).toLocaleString()}</p></div>
                    <div className="bg-gray-50 rounded-lg p-3"><p className="text-[10px] text-gray-500 uppercase">Days</p><p className="text-lg font-bold text-gray-900">{plan.current_day}</p></div>
                    <div className="bg-gray-50 rounded-lg p-3"><p className="text-[10px] text-gray-500 uppercase">Daily</p><p className="text-lg font-bold text-gray-900">P{plan.packages?.daily_amount}</p></div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setBookingPackage(plan.packages ?? null)} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                      <Sparkles size={16} /> Retake This Plan
                    </button>
                    <button onClick={() => setShowPackages(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200">
                      Switch Plan <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            {transactions.length === 0 ? (
              <EmptyState icon={History} title="No transactions yet" desc="Your daily saves, referral bonuses, and withdrawals will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Description</th>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {transactions.map((t) => (
                      <tr key={`${t.type}-${t.id}`} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">{t.label}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                            t.type === 'save' ? 'bg-blue-100 text-blue-700' :
                            t.type === 'bonus' ? 'bg-violet-100 text-violet-700' :
                            'bg-amber-100 text-amber-700'
                          }`}>
                            {t.type === 'save' && <TrendingUp size={12} />}
                            {t.type === 'bonus' && <Gift size={12} />}
                            {t.type === 'withdrawal' && <ArrowDownToLine size={12} />}
                            {t.type === 'save' ? 'Daily Save' : t.type === 'bonus' ? 'Bonus' : 'Withdrawal'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">{new Date(t.date).toLocaleDateString()}</td>
                        <td className={`px-4 py-3 text-right font-bold ${t.amount >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                          {t.amount >= 0 ? '+' : ''}P{Math.abs(t.amount).toLocaleString()}
                          {t.status && (
                            <span className={`block text-[10px] font-medium mt-0.5 ${
                              t.status === 'approved' || t.status === 'paid' ? 'text-blue-500' :
                              t.status === 'pending' ? 'text-amber-500' : 'text-red-500'
                            }`}>{t.status}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'withdraw' && (
          <div className="space-y-4">
            {/* Withdrawal requirements note */}
            <div className={`rounded-2xl p-5 border ${canWithdraw ? 'bg-blue-50 border-blue-200' : 'bg-amber-50 border-amber-200'}`}>
              <div className="flex items-start gap-3">
                <Info size={20} className={canWithdraw ? 'text-blue-600' : 'text-amber-600'} />
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    {canWithdraw ? 'You can withdraw your savings!' : 'Withdrawal requirements'}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    {canWithdraw
                      ? `You have P${totalBalance.toLocaleString()} available. Minimum withdrawal is P${MIN_WITHDRAWAL}. You also need at least 1 referral (you have ${referredUsers.length}).`
                      : `Save at least P${MIN_WITHDRAWAL} (you have P${totalBalance.toLocaleString()}) AND refer at least 1 friend (you have ${referredUsers.length}).`}
                  </p>
                  {canWithdraw && (
                    <button onClick={() => navigate({ name: 'withdraw' })}
                      className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                      <ArrowDownToLine size={16} /> Go to Withdrawal Page
                    </button>
                  )}
                </div>
              </div>
            </div>

            {withdrawals.length === 0 ? (
              <EmptyState icon={Banknote} title="No withdrawals yet" desc="When you request a withdrawal, it will appear here for tracking." />
            ) : (
              withdrawals.map((w) => (
                <div key={w.id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      w.status === 'approved' ? 'bg-blue-100' :
                      w.status === 'pending' ? 'bg-amber-100' : 'bg-red-100'
                    }`}>
                      <Banknote size={22} className={
                        w.status === 'approved' ? 'text-blue-600' :
                        w.status === 'pending' ? 'text-amber-600' : 'text-red-600'
                      } />
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">P{Number(w.amount).toLocaleString()}</p>
                      <p className="text-xs text-gray-500">Requested {new Date(w.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                    w.status === 'approved' ? 'bg-blue-100 text-blue-700' :
                    w.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {w.status === 'approved' && <CheckCircle2 size={12} />}
                    {w.status === 'pending' && <Clock size={12} />}
                    {w.status === 'rejected' && <XCircle size={12} />}
                    {w.status.toUpperCase()}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'referrals' && (
          <div className="space-y-4">
            <div className="bg-gradient-to-r from-blue-600 to-sky-600 rounded-2xl p-6 text-white">
              <div className="flex items-center gap-2 mb-2">
                <Gift size={20} />
                <h3 className="font-bold text-lg">Your Referral Code</h3>
              </div>
              <p className="text-3xl font-bold tracking-wider mb-2">{profile?.referral_code}</p>
              <p className="text-sm text-blue-50 mb-4">Share this code or your referral link. You get a bonus when your friend buys their first plan (P7-P15 depending on the plan). One bonus per person - refer more friends to earn more!</p>
              <div className="flex items-center gap-2 bg-white/15 rounded-lg p-2">
                <input
                  readOnly
                  value={referralLink(profile?.referral_code)}
                  className="flex-1 bg-transparent text-white text-xs outline-none truncate placeholder:text-white/60"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(referralLink(profile?.referral_code));
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2000);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1.5 flex-shrink-0 ${
                    linkCopied ? 'bg-white text-blue-700' : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  {linkCopied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy Link</>}
                </button>
              </div>
            </div>

            {referredUsers.length === 0 ? (
              <EmptyState icon={Users} title="No referrals yet" desc="Share your referral code with friends. When they register and buy a plan, you earn a bonus!" />
            ) : (
              <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                <h3 className="font-bold text-gray-900 mb-4">People you referred</h3>
                <div className="space-y-3">
                  {referredUsers.map((u) => (
                    <div key={u.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-sky-500 flex items-center justify-center text-white text-sm font-bold">
                          {u.full_name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{u.full_name}</p>
                          <p className="text-xs text-gray-500">{u.has_plan ? 'Has a savings plan' : 'No plan yet'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">Joined</p>
                        <p className="text-xs font-medium text-gray-700">{new Date(u.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {bonuses.length > 0 && (
              <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                <h3 className="font-bold text-gray-900 mb-4">Referral Bonuses Earned</h3>
                <div className="space-y-3">
                  {bonuses.map((b) => (
                    <div key={b.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center text-sky-600">
                          <Gift size={16} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{b.referred?.full_name}</p>
                          <p className="text-xs text-gray-500">{new Date(b.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-blue-600">+P{b.amount}</p>
                        <p className="text-xs text-gray-500 capitalize">{b.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Book a plan modal */}
      {showPackages && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 py-6" onClick={() => setShowPackages(false)}>
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-bold text-gray-900 text-lg">Choose a Plan</h3>
              <button onClick={() => setShowPackages(false)} className="w-9 h-9 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-5 grid sm:grid-cols-2 gap-4">
              {packages.length === 0 ? (
                <div className="col-span-full flex flex-col items-center justify-center py-12 text-gray-400">
                  <Loader2 size={28} className="animate-spin mb-2" />
                  <p className="text-sm">Loading plans...</p>
                </div>
              ) : packages.map((pkg, i) => {
                const isActive = activePackageIds.has(pkg.id);
                return (
                  <div key={pkg.id} className={`rounded-xl p-5 border-2 ${i === 2 ? 'border-blue-500' : 'border-gray-100'}`}>
                    <h4 className="font-bold text-gray-900 mb-1">{pkg.name}</h4>
                    <p className="text-2xl font-bold text-gray-900 mb-3">P{pkg.daily_amount}<span className="text-sm font-normal text-gray-500">/day</span></p>
                    <ul className="text-sm space-y-1 mb-4 text-gray-600">
                      <li>Deposit: P{pkg.deposit}</li>
                      <li>30 days total: P{pkg.total_savings.toLocaleString()}</li>
                      <li>Referral bonus: P{pkg.referral_bonus}</li>
                    </ul>
                    {activePackageIds.has(pkg.id) ? (
                      <div className="w-full py-2.5 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold text-center flex items-center justify-center gap-1.5">
                        <CheckCircle2 size={14} /> Already Active
                      </div>
                    ) : pendingPackageIds.has(pkg.id) ? (
                      <div className="w-full py-2.5 rounded-lg bg-amber-50 text-amber-700 text-sm font-semibold text-center flex items-center justify-center gap-1.5">
                        <Clock size={14} /> Awaiting Approval
                      </div>
                    ) : (
                      <button onClick={() => { setBookingPackage(pkg); setShowPackages(false); }}
                        className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
                        Book This Plan
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {bookingPackage && user && (
        <BookingForm pkg={bookingPackage} onClose={() => setBookingPackage(null)} />
      )}

    </div>
  );
}


function EmptyState({ icon: Icon, title, desc, action, actionLabel }: { icon: any; title: string; desc: string; action?: () => void; actionLabel?: string }) {
  return (
    <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
      <Icon size={40} className="text-gray-300 mx-auto mb-3" />
      <h3 className="font-bold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 mb-4">{desc}</p>
      {action && actionLabel && (
        <button onClick={action} className="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
