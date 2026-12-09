import { useState, useEffect, useCallback } from 'react';
import {
  Wallet, ArrowUpToLine, Loader2, Banknote, Shield, CheckCircle2, Clock,
  XCircle, ArrowLeft, AlertCircle, Info, MessageCircle,
} from 'lucide-react';
import { supabase, Deposit } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from '@/contexts/RouterContext';
import { BackButton } from '@/components/BackButton';

const ADMIN_WA_URL = 'https://wa.me/447529288793';

export function DepositPage() {
  const { user, profile } = useAuth();
  const { navigate } = useRouter();
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('deposits')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (data) setDeposits(data as Deposit[]);
  }, [user]);

  useEffect(() => {
    loadData();
    const channel = supabase
      .channel('deposit-page-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deposits' }, () => loadData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadData]);

  const pendingDeposits = deposits.filter(d => d.status === 'pending');
  const approvedTotal = deposits.filter(d => d.status === 'approved').reduce((s, d) => s + Number(d.amount), 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const amt = Number(amount);
    if (!user) { setError('You must be signed in to make a deposit.'); return; }
    if (!amt || amt <= 0) { setError('Enter a valid amount.'); return; }
    if (!reference.trim()) { setError('Enter the Orange Money transaction reference from your payment SMS or confirmation.'); return; }

    setLoading(true);
    const { error: insErr } = await supabase.from('deposits').insert({
      user_id: user.id,
      amount: amt,
      reference: reference.trim(),
      status: 'pending',
    });
    setLoading(false);

    if (insErr) {
      setError(insErr.code === '23505'
        ? 'This Orange Money reference was already submitted. Please check the reference from your payment SMS.'
        : 'Could not submit your deposit. Please try again.');
      return;
    }
    setSuccess(true);
    setAmount('');
    setReference('');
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
            <p className="text-gray-500 mb-6">Deposits are for members only. Please use the Admin Panel.</p>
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
            <ArrowUpToLine className="text-green-600" /> Make a Deposit
          </h1>
          <p className="text-gray-600">Pay via Orange Money and record your deposit for admin confirmation.</p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="rounded-2xl p-5 border border-gray-100 shadow-sm" style={{ backgroundColor: '#0d1b2e' }}>
            <div className="flex items-center gap-2 mb-2">
              <Wallet size={18} className="text-amber-400" />
              <p className="text-white/50 text-xs font-medium uppercase tracking-wide">Total Approved</p>
            </div>
            <p className="text-3xl font-bold text-white">P{approvedTotal.toLocaleString()}</p>
            <p className="text-xs text-white/40 mt-1">Confirmed by admin</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={18} className="text-amber-600" />
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Pending</p>
            </div>
            <p className="text-3xl font-bold text-gray-900">{pendingDeposits.length}</p>
            <p className="text-xs text-gray-500 mt-1">Awaiting admin confirmation</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Banknote size={18} className="text-blue-600" />
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Payment Method</p>
            </div>
            <p className="text-3xl font-bold text-gray-900">Orange Money</p>
            <p className="text-xs text-gray-500 mt-1">Only accepted option</p>
          </div>
        </div>

        {/* Deposit form OR success state */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 mb-8">
          {success ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto rounded-full bg-blue-100 flex items-center justify-center mb-4">
                <CheckCircle2 size={32} className="text-blue-600" />
              </div>
              <h4 className="font-bold text-gray-900 text-lg mb-2">Deposit submitted!</h4>
              <p className="text-sm text-gray-600">Admin will verify your Orange Money payment and confirm your deposit shortly.</p>
            </div>
          ) : (
            <>
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Banknote size={18} className="text-green-600" /> Record a Deposit
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
                    <AlertCircle size={16} /> {error}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount deposited (P)</label>
                  <input type="number" min={1} required value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm" />
                  <p className="text-xs text-gray-400 mt-1.5">Enter the full amount you paid via Orange Money.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Orange Money transaction reference</label>
                  <input type="text" required value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g. OM12345678"
                    className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm" />
                  <p className="text-xs text-gray-400 mt-1.5">Copy the reference from your Orange Money confirmation SMS so admin can verify it.</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600 space-y-1.5">
                  <p className="flex items-center gap-2"><Banknote size={14} className="text-gray-400" /> Pay via Orange Money to the admin number</p>
                  <p className="flex items-center gap-2"><Clock size={14} className="text-gray-400" /> Admin reviews and approves deposits</p>
                  <p className="flex items-center gap-2"><Info size={14} className="text-gray-400" /> You will be notified via messages</p>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 bg-green-600 text-white rounded-xl text-sm font-bold hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-green-500/20 transition-all">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <><ArrowUpToLine size={18} /> Submit Deposit</>}
                </button>
                <a href={ADMIN_WA_URL} target="_blank" rel="noopener noreferrer"
                  className="w-full py-3 bg-[#25D366] text-white rounded-xl text-sm font-bold hover:bg-[#1da851] flex items-center justify-center gap-2 transition-colors">
                  <MessageCircle size={18} /> Chat with Admin on WhatsApp
                </a>
              </form>
            </>
          )}
        </div>

        {/* Deposit history */}
        {deposits.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <ArrowUpToLine size={16} className="text-green-600" /> Deposit History
              </h3>
            </div>
            <div className="divide-y divide-gray-50">
              {deposits.map((d) => (
                <div key={d.id} className="flex items-center gap-3 px-5 py-4">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    d.status === 'approved' ? 'bg-blue-100' : d.status === 'pending' ? 'bg-amber-100' : 'bg-red-100'
                  }`}>
                    {d.status === 'approved' ? <CheckCircle2 size={16} className="text-blue-600" />
                      : d.status === 'pending' ? <Clock size={16} className="text-amber-600" />
                      : <XCircle size={16} className="text-red-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">P{Number(d.amount).toLocaleString()}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(d.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {d.reference ? ` - Ref: ${d.reference}` : ''}
                    </p>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    d.status === 'approved' ? 'bg-blue-100 text-blue-700'
                      : d.status === 'pending' ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                  }`}>{d.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {deposits.length === 0 && !success && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <ArrowUpToLine size={40} className="text-gray-300 mx-auto mb-3" />
            <h3 className="font-bold text-gray-900 mb-1">No deposits yet</h3>
            <p className="text-sm text-gray-500">When you pay via Orange Money and submit a deposit, it will appear here for tracking.</p>
            <button onClick={() => navigate({ name: 'dashboard' })}
              className="mt-4 px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 inline-flex items-center gap-2">
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
