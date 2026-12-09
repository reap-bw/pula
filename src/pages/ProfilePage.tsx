import { useState, useEffect, useRef } from 'react';
import { User as UserIcon, Phone, Mail, Gift, Calendar, Save, Loader2, CheckCircle2, Wallet, TrendingUp, Users, Camera, X, Banknote, ArrowDownToLine, Clock, XCircle, Shield, Copy, Link2, Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase, SavingsPlan, ReferralBonus, Withdrawal, ReferredUser, fetchMyReferrals, referralLink } from '@/lib/supabase';
import { computeBalance } from '@/lib/balance';
import { BackButton } from '@/components/BackButton';
import { useRouter } from '@/contexts/RouterContext';

const MIN_WITHDRAWAL = 450;

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const { navigate } = useRouter();
  const isAdmin = profile?.role === 'admin';
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [plans, setPlans] = useState<SavingsPlan[]>([]);
  const [bonuses, setBonuses] = useState<ReferralBonus[]>([]);
  const [referredUsers, setReferredUsers] = useState<ReferredUser[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setPhone(profile.phone);
    }
  }, [profile]);

  useEffect(() => {
    if (!user || !profile) return;
    Promise.all([
      supabase.from('savings_plans').select('*, packages(*)').eq('user_id', user.id),
      supabase.from('referral_bonuses').select('*').eq('referrer_id', user.id),
      supabase.from('withdrawals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]).then(([plns, bns, wds]) => {
      if (plns.data) setPlans(plns.data as SavingsPlan[]);
      if (bns.data) setBonuses(bns.data as ReferralBonus[]);
      if (wds.data) setWithdrawals(wds.data as Withdrawal[]);
    });

    fetchMyReferrals().then(setReferredUsers);
  }, [user, profile]);

  const { totalSaved: dailySavedTotal, totalBonus: referralTotal, pendingBonusTotal, withdrawnTotal, totalBalance } = computeBalance(plans, bonuses, withdrawals);
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending');
  const canWithdraw = totalBalance >= MIN_WITHDRAWAL && referredUsers.length >= 1 && pendingWithdrawals.length === 0;

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) { alert('Please choose an image under 2MB.'); return; }

    setUploadingPhoto(true);
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${user.id}/avatar.${ext}`;

    if (profile?.avatar_url) {
      const oldExt = profile.avatar_url.split('.').pop()?.toLowerCase();
      if (oldExt && oldExt !== ext) {
        await supabase.storage.from('avatars').remove([`${user.id}/avatar.${oldExt}`]);
      }
    }

    const { error: upErr } = await supabase.storage.from('avatars')
      .upload(path, file, { upsert: true });

    if (upErr) {
      setUploadingPhoto(false);
      alert('Could not upload your photo. Please try again.');
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
    const url = `${publicUrl}?t=${Date.now()}`;
    await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
    await refreshProfile();
    setUploadingPhoto(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    await supabase.from('profiles').update({ full_name: fullName, phone }).eq('id', user.id);
    await refreshProfile();
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!user || !profile) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-6 sm:py-8">
      <div className="max-w-2xl mx-auto px-4">
        <BackButton label="Back to Home" />
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">My Profile</h1>
        <p className="text-sm sm:text-base text-gray-600 mb-6 sm:mb-8">Manage your account details</p>

        {isAdmin && (
          <div className="rounded-2xl p-5 sm:p-6 mb-5 sm:mb-6 bg-blue-50 border border-blue-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                <Shield size={20} className="text-blue-600" />
              </div>
              <div>
                <p className="font-bold text-blue-900 text-sm">Admin Account</p>
                <p className="text-xs text-blue-700">Balances, withdrawals, and savings plans are for members only. You manage everything from the Admin Panel.</p>
              </div>
            </div>
          </div>
        )}

        {/* Total balance banner */}
        {!isAdmin && (
        <div className="rounded-2xl p-5 sm:p-6 mb-5 sm:mb-6" style={{ backgroundColor: '#0d1b2e' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-white/50 text-xs font-medium uppercase tracking-wide mb-1 flex items-center gap-1.5">
                <Wallet size={13} /> Total Balance
              </p>
              <p className="text-4xl font-bold text-white">P{totalBalance.toLocaleString()}</p>
              <p className="text-xs text-white/40 mt-1">
                {pendingWithdrawals.length > 0
                  ? `${pendingWithdrawals.length} withdrawal request(s) pending`
                  : `P${dailySavedTotal.toLocaleString()} saved + P${referralTotal.toLocaleString()} bonuses`}
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1.5">
              <div className="flex items-center gap-2 text-sm">
                <TrendingUp size={14} className="text-amber-400" />
                <span className="text-white/50">Daily saves:</span>
                <span className="text-white font-semibold">P{dailySavedTotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Gift size={14} className="text-amber-400" />
                <span className="text-white/50">Referrals:</span>
                <span className="text-white font-semibold">P{referralTotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Users size={14} className="text-amber-400" />
                <span className="text-white/50">Referred:</span>
                <span className="text-white font-semibold">{referredUsers.length} friend(s)</span>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Account details */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-sm mb-5 sm:mb-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="relative group">
              <div className="w-20 h-20 rounded-full bg-amber-500 flex items-center justify-center text-white text-3xl font-bold overflow-hidden">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                ) : (
                  profile.full_name.charAt(0).toUpperCase()
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white border-2 border-amber-500 flex items-center justify-center text-amber-600 hover:bg-amber-50 transition-colors disabled:opacity-50"
              >
                {uploadingPhoto ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{profile.full_name}</h2>
              <p className="text-sm text-gray-500 capitalize">{profile.role} member</p>
              <p className="text-xs text-gray-400 mt-0.5">Click the camera icon to change your photo</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
              <div className="relative">
                <UserIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone (Orange Money)</label>
              <div className="relative">
                <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="email" value={user.email ?? ''} disabled
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-gray-500 text-sm" />
              </div>
            </div>
            <button type="submit" disabled={saving}
              className="px-6 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-bold hover:bg-amber-400 disabled:opacity-60 flex items-center gap-2">
              {saving ? <Loader2 size={16} className="animate-spin" /> : saved ? <><CheckCircle2 size={16} /> Saved!</> : <><Save size={16} /> Save Changes</>}
            </button>
          </form>
        </div>

        {/* Withdraw section */}
        {!isAdmin && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-sm mb-5 sm:mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Banknote size={20} className="text-blue-600" />
            <h3 className="font-bold text-gray-900">Withdrawals</h3>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 p-4 bg-gray-50 rounded-xl">
            <div>
              <p className="text-xs text-gray-500">Available to withdraw</p>
              <p className="text-2xl font-bold text-gray-900">P{totalBalance.toLocaleString()}</p>
              <p className="text-xs text-gray-400 mt-0.5">Minimum withdrawal: P{MIN_WITHDRAWAL}</p>
            </div>
            <button
              onClick={() => navigate({ name: 'withdraw' })}
              className="px-5 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold transition-all hover:bg-blue-700 shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
            >
              <ArrowDownToLine size={18} /> Withdraw
            </button>
          </div>

          {!canWithdraw && (
            <div className="text-xs text-gray-500 bg-amber-50 rounded-lg p-3 mb-4">
              To withdraw you need: balance of P{MIN_WITHDRAWAL}+ and at least 1 referred friend.
              {pendingWithdrawals.length > 0 && ' You already have a pending withdrawal request.'}
            </div>
          )}

          {withdrawals.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Withdrawal History</p>
              {withdrawals.map((w) => (
                <div key={w.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">P{Number(w.amount).toLocaleString()}</p>
                    <p className="text-xs text-gray-500">{new Date(w.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                  {w.status === 'pending' && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center gap-1">
                      <Clock size={11} /> Pending
                    </span>
                  )}
                  {w.status === 'approved' && (
                    <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1">
                      <CheckCircle2 size={11} /> Approved
                    </span>
                  )}
                  {w.status === 'rejected' && (
                    <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1">
                      <XCircle size={11} /> Rejected
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">No withdrawal requests yet.</p>
          )}
        </div>
        )}

        {/* Referral information */}
        {!isAdmin && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-sm">
          <h3 className="font-bold text-gray-900 mb-4">Referral Information</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Gift size={20} className="text-amber-600" />
                <div>
                  <p className="text-xs text-gray-500">Your referral code</p>
                  <p className="font-bold text-gray-900 tracking-wider">{profile.referral_code}</p>
                </div>
              </div>
            </div>

            {/* Copyable referral link */}
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Link2 size={16} className="text-blue-600" />
                <p className="text-xs text-gray-600 font-medium">Your referral link - share with friends</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={referralLink(profile.referral_code)}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-blue-200 rounded-lg text-gray-700 outline-none truncate"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(referralLink(profile.referral_code));
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2000);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 flex-shrink-0 ${
                    linkCopied ? 'bg-blue-600 text-white' : 'bg-white border border-blue-300 text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  {linkCopied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                </button>
              </div>
              <p className="text-[11px] text-gray-400 mt-2">When a friend joins through this link and their plan is approved, you earn a referral bonus automatically.</p>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <UserIcon size={20} className="text-gray-500" />
                <div>
                  <p className="text-xs text-gray-500">Referred by</p>
                  <p className="font-medium text-gray-900">{profile.referred_by || 'No one (signed up directly)'}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Calendar size={20} className="text-gray-500" />
                <div>
                  <p className="text-xs text-gray-500">Member since</p>
                  <p className="font-medium text-gray-900">{new Date(profile.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

    </div>
  );
}

