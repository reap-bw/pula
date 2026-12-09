import { useState, useEffect } from 'react';
import { Mail, Lock, User as UserIcon, Phone, Eye, EyeOff, ArrowRight, Loader2, Gift } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from '@/contexts/RouterContext';
import { Logo } from '@/components/Logo';
import { BackButton } from '@/components/BackButton';

export function RegisterPage() {
  const { signUp } = useAuth();
  const { navigate } = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    const refMatch = hash.match(/[?&]ref=([A-Za-z0-9]+)/);
    if (refMatch) setReferralCode(refMatch[1].toUpperCase());
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (!phone.trim()) { setError('Please enter your Orange Money phone number.'); return; }

    setLoading(true);
    const { error, needsConfirmation } = await signUp({ email, password, full_name: fullName, phone, referred_by: referralCode || undefined });
    setLoading(false);

    if (error) {
      if (error.message.toLowerCase().includes('already')) setError('An account with this email already exists. Please login instead.');
      else setError(error.message || 'Could not create your account. Please try again.');
    } else if (needsConfirmation) {
      setConfirmEmail(true);
    } else {
      navigate({ name: 'dashboard' });
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ backgroundColor: '#0d1b2e' }}>
      <div className="w-full max-w-lg">
        <BackButton label="Back to Home" dark />
        <div className="flex justify-center mb-6">
          <Logo size={48} />
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-center text-gray-900 mb-2">Create your account</h1>
          <p className="text-center text-sm text-gray-500 mb-6">Start saving daily with ReapBW today</p>

          {confirmEmail && (
            <div className="mb-4 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              <p className="font-semibold mb-1">Check your email</p>
              <p>We sent a confirmation link to <span className="font-semibold">{email}</span>. Open it to activate your account, then log in.</p>
              <button type="button" onClick={() => navigate({ name: 'login' })} className="mt-3 font-semibold text-emerald-700 underline">Go to login</button>
            </div>
          )}
          {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

          <form onSubmit={handleSubmit} className={`space-y-4 ${confirmEmail ? 'hidden' : ''}`}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
              <div className="relative">
                <UserIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none transition-all text-sm"
                  placeholder="John Smith" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone <span className="text-amber-600 font-normal">(Orange Money)</span></label>
              <div className="relative">
                <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none transition-all text-sm"
                  placeholder="7X XXX XXXX" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none transition-all text-sm"
                  placeholder="you@example.com" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type={showPassword ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none transition-all text-sm"
                    placeholder="Min 6 chars" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type={showPassword ? 'text' : 'password'} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none transition-all text-sm"
                    placeholder="Repeat password" />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Gift size={14} className="text-amber-500" /> Referral Code <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input type="text" value={referralCode} onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                className={`w-full px-4 py-3 rounded-lg border outline-none transition-all text-sm uppercase tracking-wider ${
                  referralCode
                    ? 'border-blue-400 bg-blue-50 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                    : 'border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200'
                }`}
                placeholder="Enter your referrer's code" />
              <p className="text-xs text-gray-400 mt-1">{referralCode ? 'Referral code applied! You were referred by a friend.' : 'Enter the referral code of the person who referred you.'}</p>
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-3 bg-amber-500 text-white font-bold rounded-lg hover:bg-amber-400 transition-all shadow-lg shadow-amber-500/20 disabled:opacity-60 flex items-center justify-center gap-2">
              {loading ? <Loader2 size={18} className="animate-spin" /> : <>Create Account <ArrowRight size={18} /></>}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{' '}
            <button onClick={() => navigate({ name: 'login' })} className="text-amber-600 hover:text-amber-700 font-bold">Login</button>
          </p>
        </div>
      </div>
    </div>
  );
}
