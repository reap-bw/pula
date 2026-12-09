import { useState } from 'react';
import { Lock, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from '@/contexts/RouterContext';
import { Logo } from '@/components/Logo';

/** Opened from the "reset password" email link. The link signs the member in, then they choose a new password here. */
export function ResetPasswordPage() {
  const { user, profile } = useAuth();
  const { navigate } = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) { setError(updateError.message || 'Could not update your password. Please try again.'); return; }
    setDone(true);
    setTimeout(() => navigate({ name: profile?.role === 'admin' ? 'admin' : 'dashboard' }), 1500);
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ backgroundColor: '#0d1b2e' }}>
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6"><Logo size={48} dark /></div>
        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8">
          {done ? (
            <div className="text-center py-4">
              <CheckCircle2 size={44} className="text-emerald-500 mx-auto mb-3" />
              <h1 className="text-xl font-bold text-gray-900 mb-1">Password updated</h1>
              <p className="text-sm text-gray-500">Taking you to your account…</p>
            </div>
          ) : !user ? (
            <div className="text-center py-2">
              <h1 className="text-xl font-bold text-gray-900 mb-2">Link expired</h1>
              <p className="text-sm text-gray-500 mb-5">This reset link is no longer valid. Request a new one from the login page.</p>
              <button onClick={() => navigate({ name: 'login' })}
                className="px-5 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600">Go to login</button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-center text-gray-900 mb-2">Choose a new password</h1>
              <p className="text-center text-sm text-gray-500 mb-6">Use at least 6 characters.</p>
              {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">New password</label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type={show ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-11 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm" />
                    <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      aria-label={show ? 'Hide password' : 'Show password'}>
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm new password</label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type={show ? 'text' : 'password'} required value={confirm} onChange={(e) => setConfirm(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-sm" />
                  </div>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3 bg-amber-500 text-white rounded-lg font-semibold text-sm hover:bg-amber-600 disabled:opacity-60 flex items-center justify-center gap-2">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : 'Update password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
