import { useState } from 'react';
import { Loader2, CheckCircle2, X, MessageCircle, Lock } from 'lucide-react';
import { supabase, Package } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

const ADMIN_WA_URL = 'https://wa.me/447529288793';

export function BookingForm({ pkg, onClose }: { pkg: Package; onClose: () => void }) {
  const { user, profile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!user) { setError('You must be signed in to book a plan.'); return; }
    if (!confirmed) { setError('Please confirm the booking by ticking the box.'); return; }

    setLoading(true);

    const [existingActive, existingPending] = await Promise.all([
      supabase.from('savings_plans').select('id').eq('user_id', user.id).eq('package_id', pkg.id).eq('status', 'active').maybeSingle(),
      supabase.from('bookings').select('id').eq('user_id', user.id).eq('package_id', pkg.id).eq('status', 'pending').maybeSingle(),
    ]);

    if (existingActive.data || existingPending.data) {
      setLoading(false);
      setError('You already have this plan active or awaiting approval. You cannot book the same plan twice.');
      return;
    }

    const { error: insertError } = await supabase.from('bookings').insert({
      user_id: user.id,
      package_id: pkg.id,
      status: 'pending',
      full_name: profile?.full_name ?? '',
      phone: profile?.phone ?? '',
      email: user?.email ?? '',
      payment_mode: 'orange_money',
    });
    setLoading(false);

    if (insertError) {
      setError('Could not submit your booking. Please try again.');
      return;
    }
    setSuccess(true);
    setTimeout(() => {
      window.open(ADMIN_WA_URL, '_blank');
    }, 600);
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 py-6" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-900 text-lg">Book {pkg.name}</h3>
            <p className="text-xs text-gray-500">Deposit P{pkg.deposit} - Save P{pkg.daily_amount}/day for 30 days</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1"><X size={20} /></button>
        </div>

        {success ? (
          <div className="p-6 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-blue-100 flex items-center justify-center mb-4">
              <CheckCircle2 size={32} className="text-blue-600" />
            </div>
            <h4 className="font-bold text-gray-900 text-lg mb-2">Booking submitted!</h4>
            <p className="text-sm text-gray-600 mb-4">
              Your application is now <span className="font-semibold text-amber-600">pending</span>. A new tab has opened
              to our admin's WhatsApp - please chat with admin to confirm your deposit of <span className="font-semibold">P{pkg.deposit}</span> via Orange Money.
            </p>
            <a href={ADMIN_WA_URL} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#25D366] text-white rounded-lg text-sm font-semibold hover:bg-[#1da851]">
              <MessageCircle size={16} /> Open WhatsApp Chat
            </a>
            <button onClick={onClose} className="block w-full mt-3 py-2 text-sm text-gray-500 hover:text-gray-700">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
              <div className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-700 flex items-center gap-2">
                <Lock size={14} className="text-gray-400 flex-shrink-0" />
                <span>{fullName || 'Not set'}</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone</label>
              <div className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-700 flex items-center gap-2">
                <Lock size={14} className="text-gray-400 flex-shrink-0" />
                <span>{phone || 'Not set'}</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-700 flex items-center gap-2">
                <Lock size={14} className="text-gray-400 flex-shrink-0" />
                <span className="truncate">{email || 'Not set'}</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Payment Mode</label>
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-600">
                <Lock size={14} className="text-blue-500" /> Orange Money <span className="text-xs text-gray-400 ml-auto">Only accepted option</span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-blue-600 focus:ring-blue-500" />
              <span className="text-xs text-gray-600 leading-relaxed">
                I confirm I want to book the {pkg.name}. I understand I need to pay a deposit of P{pkg.deposit} via Orange Money
                and chat with admin on WhatsApp to confirm.
              </span>
            </label>

            <button type="submit" disabled={loading || !confirmed}
              className="w-full py-3 bg-gradient-to-r from-blue-500 to-sky-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-sky-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? <Loader2 size={18} className="animate-spin" /> : <>Confirm and chat with admin</>}
            </button>
            <p className="text-xs text-gray-400 text-center">A WhatsApp tab will open after submitting.</p>
          </form>
        )}
      </div>
    </div>
  );
}
