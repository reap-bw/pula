import { useState, useEffect, useCallback } from 'react';
import {
  Clock, CheckCircle2, XCircle, Users, Target, TrendingUp, Search, Loader2,
  Shield, Mail, Phone, Calendar, Gift, Wallet, ArrowRight, X, ArrowDownCircle, ArrowUpCircle, Target as TargetIcon,
  MessageSquare, Banknote, Activity
} from 'lucide-react';
import { supabase, Booking, SavingsPlan, Profile, Package, ReferralBonus, DailySave, Withdrawal, Deposit } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { BackButton } from '@/components/BackButton';
import { AdminMessaging } from '@/components/AdminMessaging';

export function AdminPage() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState<'pending' | 'deposits' | 'withdrawals' | 'bookings' | 'users' | 'plans' | 'messages'>('pending');
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [plans, setPlans] = useState<SavingsPlan[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [bonuses, setBonuses] = useState<ReferralBonus[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [withdrawalUsers, setWithdrawalUsers] = useState<Record<string, Profile>>({});
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [userTransactions, setUserTransactions] = useState<
    { type: 'deposit' | 'daily_save' | 'withdrawal' | 'referral_bonus' | 'booking'; date: string; amount: number; status: string; description: string }[]
  >([]);
  const [txLoading, setTxLoading] = useState(false);

  const loadData = useCallback(async () => {
    const [bks, plns, usrs, pkgs, bns, wdrs, dps] = await Promise.all([
      supabase.from('bookings').select('*, packages(*), profiles(*)').order('created_at', { ascending: false }),
      supabase.from('savings_plans').select('*, packages(*), profiles(*)').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('packages').select('*').order('sort_order'),
      supabase.from('referral_bonuses').select('*, referrer:profiles!referral_bonuses_referrer_id_fkey(*), referred:profiles!referral_bonuses_referred_id_fkey(*)'),
      supabase.from('withdrawals').select('*, profiles(*)').order('created_at', { ascending: false }),
      supabase.from('deposits').select('*').order('created_at', { ascending: false }),
    ]);
    if (dps.data) setDeposits(dps.data as Deposit[]);
    if (bks.data) setBookings(bks.data as Booking[]);
    if (plns.data) setPlans(plns.data as SavingsPlan[]);
    if (usrs.data) setUsers((usrs.data as Profile[]).filter(u => u.role !== 'admin'));
    if (pkgs.data) setPackages(pkgs.data as Package[]);
    if (bns.data) setBonuses(bns.data as ReferralBonus[]);
    if (wdrs.data) {
      const wList = wdrs.data as Withdrawal[];
      setWithdrawals(wList);
      const userMap: Record<string, Profile> = {};
      for (const w of wList) {
        const prof = (w as any).profiles as Profile | undefined;
        if (prof) userMap[w.user_id] = prof;
      }
      setWithdrawalUsers(userMap);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (profile?.role !== 'admin') return;
    loadData();
    loadUnreadMessages();
    const channel = supabase
      .channel('admin-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_plans' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawals' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deposits' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => loadUnreadMessages())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile, loadData]);

  async function loadUnreadMessages() {
    if (!user) return;
    const { count } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', user.id)
      .eq('read', false);
    setUnreadMessages(count ?? 0);
  }

  // Approving creates the savings plan and pays the referral bonus on the server, in one safe step.
  async function approveBooking(booking: Booking) {
    setActionLoading(booking.id);
    setActionError('');
    const { error } = await supabase.rpc('approve_booking', { p_booking_id: booking.id });
    if (error) setActionError(error.message);
    setActionLoading(null);
    loadData();
  }

  async function rejectBooking(booking: Booking) {
    setActionLoading(booking.id);
    setActionError('');
    const { error } = await supabase.rpc('reject_booking', { p_booking_id: booking.id });
    if (error) setActionError(error.message);
    setActionLoading(null);
    loadData();
  }

  async function reviewDeposit(d: Deposit, status: 'approved' | 'rejected') {
    setActionLoading(d.id);
    setActionError('');
    const { error } = await supabase.from('deposits').update({ status }).eq('id', d.id);
    if (error) setActionError(error.message);
    setActionLoading(null);
    loadData();
  }

  async function viewUserDetails(user: Profile) {
    setSelectedUser(user);
    setTxLoading(true);
    setUserTransactions([]);

    const [bks, plns, dly, wdr, bns] = await Promise.all([
      supabase.from('bookings').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('savings_plans').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('daily_saves').select('*').eq('user_id', user.id).order('saved_at', { ascending: false }),
      supabase.from('withdrawals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('referral_bonuses').select('*, booking:bookings(*)').or(`referrer_id.eq.${user.id},referred_id.eq.${user.id}`).order('created_at', { ascending: false }),
    ]);

    const txs: { type: 'deposit' | 'daily_save' | 'withdrawal' | 'referral_bonus' | 'booking'; date: string; amount: number; status: string; description: string }[] = [];

    if (bks.data) {
      for (const b of bks.data as Booking[]) {
        txs.push({
          type: 'booking',
          date: b.created_at,
          amount: b.packages?.deposit ?? 0,
          status: b.status,
          description: `Booking: ${b.packages?.name} (deposit P${b.packages?.deposit})`,
        });
      }
    }

    if (dly.data) {
      for (const d of dly.data as DailySave[]) {
        txs.push({
          type: 'daily_save',
          date: d.saved_at,
          amount: Number(d.amount),
          status: 'completed',
          description: `Daily save - Day ${d.day_number}`,
        });
      }
    }

    if (wdr.data) {
      for (const w of wdr.data as Withdrawal[]) {
        txs.push({
          type: 'withdrawal',
          date: w.created_at,
          amount: Number(w.amount),
          status: w.status,
          description: `Withdrawal request`,
        });
      }
    }

    if (bns.data) {
      for (const b of bns.data as ReferralBonus[]) {
        const isReferrer = b.referrer_id === user.id;
        txs.push({
          type: 'referral_bonus',
          date: b.created_at,
          amount: Number(b.amount),
          status: b.status,
          description: isReferrer ? `Referral bonus earned` : `Referral bonus (as referred user)`,
        });
      }
    }

    txs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    setUserTransactions(txs);
    setTxLoading(false);
  }

  async function approveWithdrawal(w: Withdrawal) {
    setActionLoading(w.id);
    setActionError('');
    const { error } = await supabase.from('withdrawals').update({ status: 'approved' }).eq('id', w.id);
    if (error) setActionError(error.message);
    setActionLoading(null);
    loadData();
  }

  async function rejectWithdrawal(w: Withdrawal) {
    setActionLoading(w.id);
    setActionError('');
    const { error } = await supabase.from('withdrawals').update({ status: 'rejected' }).eq('id', w.id);
    if (error) setActionError(error.message);
    setActionLoading(null);
    loadData();
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <Shield size={48} className="text-gray-300 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900 mb-2">Admin access required</h1>
          <p className="text-gray-500">You need an admin account to view this page.</p>
        </div>
      </div>
    );
  }

  const pendingBookings = bookings.filter(b => b.status === 'pending');
  const filteredUsers = users.filter(u =>
    u.full_name.toLowerCase().includes(search.toLowerCase()) ||
    u.phone.includes(search) ||
    (u.email || '').toLowerCase().includes(search.toLowerCase()) ||
    (u.referral_code || '').toLowerCase().includes(search.toLowerCase())
  );

  const tabs = [
    { key: 'pending' as const, label: 'Pending', count: pendingBookings.length, icon: Clock },
    { key: 'deposits' as const, label: 'Deposits', count: deposits.filter(d => d.status === 'pending').length, icon: ArrowDownCircle },
    { key: 'withdrawals' as const, label: 'Withdrawals', count: withdrawals.filter(w => w.status === 'pending').length, icon: Banknote },
    { key: 'messages' as const, label: 'Messages', count: unreadMessages, icon: MessageSquare },
    { key: 'users' as const, label: 'Users', count: users.length, icon: Users },
    { key: 'plans' as const, label: 'Savings Plans', count: plans.length, icon: TrendingUp },
    { key: 'bookings' as const, label: 'All Bookings', count: bookings.length, icon: Target },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-4 sm:py-6">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <BackButton label="Back to Home" />
        {/* Admin header bar */}
        <div className="flex items-center gap-3 mb-5 sm:mb-6 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-slate-900 flex items-center justify-center flex-shrink-0">
            <Shield size={20} className="text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">Admin Control Panel</h1>
            <p className="text-[11px] sm:text-xs text-slate-500">Monitor users, bookings, deposits, plans, messages, and withdrawals</p>
          </div>
          {unreadMessages > 0 && (
            <button onClick={() => setTab('messages')} className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 transition-colors border border-red-200">
              <MessageSquare size={14} /> {unreadMessages} unread
            </button>
          )}
        </div>

        {/* Stats — compact clinical cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-5">
          <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
              <Users size={17} className="text-slate-700" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-slate-900 leading-none">{users.length}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1">Registered users</p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
              <Clock size={17} className="text-amber-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-lg sm:text-xl font-bold text-slate-900 leading-none">{pendingBookings.length}</p>
                {pendingBookings.length > 0 && <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-bold leading-none">NEW</span>}
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1">Pending bookings</p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
              <Activity size={17} className="text-emerald-600" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-slate-900 leading-none">{plans.filter(p => p.status === 'active').length}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1">Active plans</p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 size={17} className="text-slate-700" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-slate-900 leading-none">{plans.filter(p => p.status === 'completed').length}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1">Completed plans</p>
            </div>
          </div>
        </div>

        {/* Tabs — clean pill style */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-5 bg-white rounded-xl border border-slate-200 p-1.5 shadow-sm">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                tab === t.key ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <t.icon size={14} /> {t.label}
              {t.key === 'messages' && t.count > 0
                ? <span className="bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[15px] h-[15px] flex items-center justify-center px-0.5">{t.count}</span>
                : t.count > 0 && <span className="opacity-60">({t.count})</span>
              }
            </button>
          ))}
        </div>

        {actionError && (
          <div className="mb-4 flex items-start justify-between gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            <span>{actionError}</span>
            <button onClick={() => setActionError('')} aria-label="Dismiss" className="text-red-400 hover:text-red-600"><X size={16} /></button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 size={28} className="animate-spin text-blue-500" /></div>
        ) : (
          <>
            {/* Pending tab */}
            {tab === 'pending' && (
              <div className="space-y-4">
                {pendingBookings.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
                    <CheckCircle2 size={40} className="text-blue-300 mx-auto mb-3" />
                    <p className="text-gray-500">No pending bookings. All caught up!</p>
                  </div>
                ) : (
                  pendingBookings.map((b) => (
                    <div key={b.id} className="bg-white rounded-xl p-4 sm:p-5 border-l-4 border-l-amber-500 border-y border-r border-slate-200 shadow-sm">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-3 flex-wrap">
                            <h3 className="font-bold text-slate-900 text-sm sm:text-base">{b.packages?.name}</h3>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold tracking-wide">PENDING</span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Name</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{b.full_name}</p></div>
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Phone</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{b.phone}</p></div>
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Email</p><p className="font-medium text-slate-900 text-xs sm:text-sm truncate">{b.email}</p></div>
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Payment</p><p className="font-medium text-slate-900 text-xs sm:text-sm capitalize">{b.payment_mode.replace('_', ' ')}</p></div>
                          </div>
                          <div className="grid grid-cols-3 gap-2.5 mt-2.5 pt-2.5 border-t border-slate-100">
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Deposit</p><p className="font-bold text-slate-900">P{b.packages?.deposit}</p></div>
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Daily</p><p className="font-bold text-slate-900">P{b.packages?.daily_amount}</p></div>
                            <div><p className="text-[10px] text-slate-400 uppercase font-medium">Total</p><p className="font-bold text-emerald-600">P{b.packages?.total_savings.toLocaleString()}</p></div>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-2">Applied {new Date(b.created_at).toLocaleString()}</p>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button onClick={() => approveBooking(b)} disabled={actionLoading === b.id}
                            className="px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5 transition-colors shadow-sm">
                            {actionLoading === b.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={16} />} Approve
                          </button>
                          <button onClick={() => rejectBooking(b)} disabled={actionLoading === b.id}
                            className="px-4 py-2.5 bg-white text-red-600 border border-red-200 rounded-lg text-sm font-semibold hover:bg-red-50 disabled:opacity-50 flex items-center gap-1.5 transition-colors">
                            <XCircle size={16} /> Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Deposits tab */}
            {tab === 'deposits' && (
              <div className="space-y-4">
                {deposits.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
                    <ArrowDownCircle size={40} className="text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">No deposits recorded yet.</p>
                  </div>
                ) : (
                  deposits.map((d) => {
                    const dUser = users.find(u => u.id === d.user_id);
                    return (
                      <div key={d.id} className={`bg-white rounded-xl p-4 sm:p-5 border-l-4 shadow-sm ${d.status === 'pending' ? 'border-l-amber-500 border-y border-r border-slate-200' : 'border-l-slate-300 border-y border-r border-slate-200'}`}>
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                              <h3 className="font-bold text-slate-900 text-base">P{Number(d.amount).toLocaleString()}</h3>
                              {d.status === 'pending' && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold tracking-wide">PENDING</span>}
                              {d.status === 'approved' && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold tracking-wide">APPROVED</span>}
                              {d.status === 'rejected' && <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold tracking-wide">REJECTED</span>}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">User</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{dUser?.full_name ?? 'Unknown'}</p></div>
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">Phone</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{dUser?.phone ?? 'N/A'}</p></div>
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">Orange Money ref</p><p className="font-medium text-slate-900 text-xs sm:text-sm break-all">{d.reference ?? 'N/A'}</p></div>
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">Submitted</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{new Date(d.created_at).toLocaleString()}</p></div>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-2">Check the reference against your Orange Money messages before approving.</p>
                          </div>
                          {d.status === 'pending' && (
                            <div className="flex gap-2 flex-shrink-0">
                              <button onClick={() => reviewDeposit(d, 'approved')} disabled={actionLoading === d.id}
                                className="px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5 transition-colors shadow-sm">
                                {actionLoading === d.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={16} />} Approve
                              </button>
                              <button onClick={() => reviewDeposit(d, 'rejected')} disabled={actionLoading === d.id}
                                className="px-4 py-2.5 bg-white text-red-600 border border-red-200 rounded-lg text-sm font-semibold hover:bg-red-50 disabled:opacity-50 flex items-center gap-1.5 transition-colors">
                                <XCircle size={16} /> Reject
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Withdrawals tab */}
            {tab === 'withdrawals' && (
              <div className="space-y-4">
                {withdrawals.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
                    <Wallet size={40} className="text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">No withdrawal requests yet.</p>
                  </div>
                ) : (
                  withdrawals.map((w) => {
                    const wUser = withdrawalUsers[w.user_id];
                    return (
                      <div key={w.id} className={`bg-white rounded-xl p-4 sm:p-5 border-l-4 shadow-sm ${w.status === 'pending' ? 'border-l-amber-500 border-y border-r border-slate-200' : 'border-l-slate-300 border-y border-r border-slate-200'}`}>
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                              <h3 className="font-bold text-slate-900 text-base">P{Number(w.amount).toLocaleString()}</h3>
                              {w.status === 'pending' && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold tracking-wide">PENDING</span>}
                              {w.status === 'approved' && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold tracking-wide">APPROVED</span>}
                              {w.status === 'rejected' && <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold tracking-wide">REJECTED</span>}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">User</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{wUser?.full_name ?? 'Unknown'}</p></div>
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">Phone</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{wUser?.phone ?? 'N/A'}</p></div>
                              <div><p className="text-[10px] text-slate-400 uppercase font-medium">Requested</p><p className="font-medium text-slate-900 text-xs sm:text-sm">{new Date(w.created_at).toLocaleDateString()}</p></div>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-2">Funds to be sent via Orange Money to {wUser?.phone ?? 'user\'s number'}</p>
                          </div>
                          {w.status === 'pending' && (
                            <div className="flex gap-2 flex-shrink-0">
                              <button onClick={() => approveWithdrawal(w)} disabled={actionLoading === w.id}
                                className="px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5 transition-colors shadow-sm">
                                {actionLoading === w.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={16} />} Approve
                              </button>
                              <button onClick={() => rejectWithdrawal(w)} disabled={actionLoading === w.id}
                                className="px-4 py-2.5 bg-white text-red-600 border border-red-200 rounded-lg text-sm font-semibold hover:bg-red-50 disabled:opacity-50 flex items-center gap-1.5 transition-colors">
                                <XCircle size={16} /> Reject
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Messages */}
            {tab === 'messages' && (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Customer Care Messages</h2>
                    <p className="text-sm text-gray-500">Reply to users and start new conversations</p>
                  </div>
                </div>
                <AdminMessaging />
              </div>
            )}

            {/* All bookings */}
            {tab === 'bookings' && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-[10px] text-slate-400 uppercase tracking-wide">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold">User</th>
                        <th className="px-4 py-3 text-left font-semibold">Package</th>
                        <th className="px-4 py-3 text-left font-semibold">Deposit</th>
                        <th className="px-4 py-3 text-left font-semibold">Status</th>
                        <th className="px-4 py-3 text-left font-semibold">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3"><p className="font-medium text-slate-900 text-sm">{b.full_name}</p><p className="text-xs text-slate-500">{b.phone}</p></td>
                          <td className="px-4 py-3 text-slate-700">{b.packages?.name}</td>
                          <td className="px-4 py-3 font-medium text-slate-900">P{b.packages?.deposit}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                              b.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                              b.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                              'bg-red-100 text-red-700'
                            }`}>{b.status.toUpperCase()}</span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">{new Date(b.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Users */}
            {tab === 'users' && (
              <div>
                <div className="mb-4 relative max-w-md">
                  <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, phone, or referral code..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none" />
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {filteredUsers.map((u) => {
                    const userBookings = bookings.filter(b => b.user_id === u.id);
                    const userPlans = plans.filter(p => p.user_id === u.id);
                    return (
                      <div key={u.id} className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-400 to-sky-500 flex items-center justify-center text-white font-bold flex-shrink-0">
                            {u.full_name.charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-gray-900 truncate">{u.full_name}</p>
                            <p className="text-xs text-gray-500">Code: {u.referral_code}</p>
                          </div>
                        </div>
                        <div className="space-y-1.5 text-sm">
                          <p className="flex items-center gap-2 text-gray-600"><Phone size={14} className="text-gray-400 flex-shrink-0" /> <span className="truncate">{u.phone}</span></p>
                          <p className="flex items-center gap-2 text-gray-600"><Mail size={14} className="text-gray-400 flex-shrink-0" /> <span className="truncate">{u.email || 'N/A'}</span></p>
                          {u.referred_by && <p className="flex items-center gap-2 text-gray-600"><Gift size={14} className="text-gray-400 flex-shrink-0" /> <span className="truncate">Referred by: {u.referred_by}</span></p>}
                          <p className="flex items-center gap-2 text-gray-600"><Calendar size={14} className="text-gray-400 flex-shrink-0" /> Joined {new Date(u.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="flex gap-3 mt-3 pt-3 border-t border-gray-100 text-xs">
                          <span className="text-gray-600">{userBookings.length} bookings</span>
                          <span className="text-gray-600">{userPlans.filter(p => p.status === 'active').length} active</span>
                          <span className="text-gray-600">{userPlans.filter(p => p.status === 'completed').length} completed</span>
                        </div>
                        <button onClick={() => viewUserDetails(u)}
                          className="w-full mt-3 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5">
                          <Wallet size={14} /> View Details & Transaction History
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Plans */}
            {tab === 'plans' && (
              <div className="space-y-4">
                {plans.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
                    <Target size={40} className="text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">No savings plans yet. Approve a booking to create one.</p>
                  </div>
                ) : (
                  plans.map((p) => (
                    <div key={p.id} className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-bold text-gray-900">{p.packages?.name}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            p.status === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-sky-100 text-sky-700'
                          }`}>{p.status.toUpperCase()}</span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">User: <span className="font-medium">{p.profiles?.full_name}</span></p>
                        <div className="grid grid-cols-4 gap-2 sm:gap-3 text-sm">
                          <div><p className="text-xs text-gray-500">Day</p><p className="font-bold">{p.current_day}/{p.packages?.duration_days}</p></div>
                          <div><p className="text-xs text-gray-500">Saved</p><p className="font-bold text-blue-600">P{Number(p.total_saved).toLocaleString()}</p></div>
                          <div><p className="text-xs text-gray-500">Daily</p><p className="font-bold">P{p.packages?.daily_amount}</p></div>
                          <div><p className="text-xs text-gray-500">Target</p><p className="font-bold">P{p.packages?.total_savings.toLocaleString()}</p></div>
                        </div>
                      </div>
                      <div className="w-full md:w-40">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-gray-500">Progress</span>
                          <span className="font-bold text-blue-600">{Math.round((p.current_day / (p.packages?.duration_days || 30)) * 100)}%</span>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-blue-500 to-sky-500 rounded-full" style={{ width: `${(p.current_day / (p.packages?.duration_days || 30)) * 100}%` }}></div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* User detail modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setSelectedUser(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-blue-50 to-sky-50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                  {selectedUser.full_name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-gray-900 truncate">{selectedUser.full_name}</p>
                  <p className="text-xs text-gray-500 truncate">{selectedUser.email || 'No email'}</p>
                </div>
              </div>
              <button onClick={() => setSelectedUser(null)} className="w-9 h-9 rounded-lg hover:bg-white/60 flex items-center justify-center text-gray-500 flex-shrink-0">
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
              {/* User info grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Phone</p>
                  <p className="text-sm font-medium text-gray-900">{selectedUser.phone}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Email</p>
                  <p className="text-sm font-medium text-gray-900 truncate">{selectedUser.email || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Referral Code</p>
                  <p className="text-sm font-medium text-gray-900">{selectedUser.referral_code}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Referred By</p>
                  <p className="text-sm font-medium text-gray-900">{selectedUser.referred_by || 'None'}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Joined</p>
                  <p className="text-sm font-medium text-gray-900">{new Date(selectedUser.created_at).toLocaleDateString()}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Role</p>
                  <p className="text-sm font-medium text-gray-900 capitalize">{selectedUser.role}</p>
                </div>
              </div>

              {/* Transaction history */}
              <div>
                <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <Wallet size={16} className="text-blue-600" /> Transaction History
                </h3>
                {txLoading ? (
                  <div className="flex items-center justify-center py-8"><Loader2 size={20} className="animate-spin text-blue-500" /></div>
                ) : userTransactions.length === 0 ? (
                  <div className="text-center py-8 bg-gray-50 rounded-xl">
                    <p className="text-sm text-gray-500">No transactions yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {userTransactions.map((tx, i) => {
                      const isInflow = tx.type === 'withdrawal';
                      const Icon = tx.type === 'withdrawal' ? ArrowDownCircle : tx.type === 'daily_save' ? ArrowUpCircle : tx.type === 'referral_bonus' ? Gift : tx.type === 'booking' ? TargetIcon : Wallet;
                      const iconBg = tx.type === 'withdrawal' ? 'bg-orange-100 text-orange-600' : tx.type === 'daily_save' ? 'bg-blue-100 text-blue-600' : tx.type === 'referral_bonus' ? 'bg-amber-100 text-amber-600' : tx.type === 'booking' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600';
                      const amountColor = isInflow ? 'text-orange-600' : 'text-blue-600';
                      const statusBg = tx.status === 'approved' || tx.status === 'completed' || tx.status === 'paid' ? 'bg-blue-100 text-blue-700' : tx.status === 'pending' ? 'bg-amber-100 text-amber-700' : tx.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600';
                      return (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
                            <Icon size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900">{tx.description}</p>
                            <p className="text-xs text-gray-400">{new Date(tx.date).toLocaleString()}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className={`text-sm font-bold ${amountColor}`}>
                              {isInflow ? '-' : '+'}P{tx.amount.toLocaleString()}
                            </p>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${statusBg}`}>{tx.status.toUpperCase()}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
