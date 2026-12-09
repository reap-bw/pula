import { useState, useEffect } from 'react';
import {
  TrendingUp, Calendar, Wallet, Users, Shield, CheckCircle2, ArrowRight,
  Star, Quote, Handshake, Target, Sparkles, MessageCircle, Gift, Clock
} from 'lucide-react';
import { useRouter } from '@/contexts/RouterContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase, Package, Booking, SavingsPlan } from '@/lib/supabase';
import { BookingForm } from '@/components/BookingForm';

export function HomePage() {
  const { navigate } = useRouter();
  const { user, profile } = useAuth();
  const [packages, setPackages] = useState<Package[]>([]);
  const [bookingPackage, setBookingPackage] = useState<Package | null>(null);
  const [userBookings, setUserBookings] = useState<Booking[]>([]);
  const [userPlans, setUserPlans] = useState<SavingsPlan[]>([]);

  useEffect(() => {
    supabase.from('packages').select('*').order('sort_order').then(({ data }) => {
      if (data) setPackages(data as Package[]);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from('bookings').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('savings_plans').select('*, packages(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]).then(([bks, plns]) => {
      if (bks.data) setUserBookings(bks.data as Booking[]);
      if (plns.data) setUserPlans(plns.data as SavingsPlan[]);
    });
  }, [user]);

  const activePackageIds = new Set(userPlans.filter(p => p.status === 'active').map(p => p.package_id));
  const pendingPackageIds = new Set(userBookings.filter(b => b.status === 'pending').map(b => b.package_id));

  return (
    <div className="bg-white">
      {/* ─── HERO ─── */}
      <section
        className="relative min-h-screen flex items-center"
        style={{ backgroundColor: '#0d1b2e' }}
      >
        {/* Subtle gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0d1b2e] via-[#0d1b2e] to-[#162540]" />

        <div className="relative w-full max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            {/* Left: copy + CTAs */}
            <div>
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-full border border-white/25 text-white/80 text-xs sm:text-sm font-medium mb-6 sm:mb-8 w-fit">
                <div className="w-5 h-5 rounded-full border border-white/40 flex items-center justify-center flex-shrink-0">
                  <div className="w-2 h-2 rounded-full bg-amber-400" />
                </div>
                A Botswana daily savings challenge
              </div>

              {/* Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.1] mb-5 sm:mb-6">
                <span className="text-white">Save a little daily.</span>
                <br />
                <span className="text-amber-400">Watch it grow.</span>
              </h1>

              {/* Description */}
              <p className="text-white/75 text-base sm:text-lg lg:text-xl leading-relaxed mb-8 sm:mb-10 max-w-lg">
                ReapBW turns the old discipline of saving every day into a 30-day challenge.
                Pick a package, pay your deposit, and commit to saving a fixed amount daily.
                Track your streak, see your balance climb, and withdraw whenever you need it.
              </p>

              {/* CTA buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mb-8 sm:mb-10">
                <button
                  onClick={() => navigate(user ? { name: profile?.role === 'admin' ? 'admin' : 'dashboard' } : { name: 'register' })}
                  className="px-8 py-4 bg-amber-500 hover:bg-amber-400 text-white font-bold rounded-2xl transition-all shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2 text-base"
                >
                  {user ? (profile?.role === 'admin' ? 'Go to Admin Panel' : 'Go to Dashboard') : 'Start saving free'} <ArrowRight size={20} />
                </button>
                <button
                  onClick={() => {
                    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-8 py-4 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold rounded-2xl transition-all text-base"
                >
                  How it works
                </button>
              </div>

              {/* Feature chips */}
              <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/70">
                {[
                  '30-day daily challenge',
                  'Withdraw from P450',
                  'Retake or switch plans',
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full border border-amber-400/60 flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 size={12} className="text-amber-400" />
                    </div>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: example plan card */}
            <div className="lg:pl-4">
              <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 max-w-md mx-auto lg:mx-0 w-full">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest mb-1">Example Plan</p>
                    <h3 className="text-2xl font-bold text-gray-900">P15 Daily Saver</h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">Active</span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
                  <div className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-xs text-gray-400 mb-1">Deposit</p>
                    <p className="text-xl font-bold text-gray-900">P300</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-xs text-gray-400 mb-1">Daily save</p>
                    <p className="text-xl font-bold text-gray-900">P15</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-3 text-center">
                    <p className="text-xs text-gray-400 mb-1">30-day total</p>
                    <p className="text-xl font-bold text-amber-500">P450</p>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                    <span>Day 12 of 30</span>
                    <span className="font-semibold text-blue-600">40%</span>
                  </div>
                  <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full" style={{ width: '40%' }} />
                  </div>
                </div>
                <div className="mt-6 pt-6 border-t border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <TrendingUp size={18} className="text-amber-500" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">P4 saved today</p>
                      <p className="text-xs text-gray-500">18 days left to reach P450</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section id="how-it-works" className="py-14 sm:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-3">How it works</h2>
            <p className="text-gray-500 text-sm sm:text-base">Four steps to start building your savings</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[
              { icon: Users, step: '01', title: 'Register', desc: 'Create a free account with your name, phone number, and email.' },
              { icon: Target, step: '02', title: 'Pick a plan', desc: 'Choose from 5 daily savings plans that fit your budget.' },
              { icon: Calendar, step: '03', title: 'Save daily', desc: 'Mark your daily save once per day. Build your 30-day streak.' },
              { icon: Wallet, step: '04', title: 'Withdraw', desc: 'Withdraw from P450 after referring at least one friend.' },
            ].map((s) => (
              <div key={s.step} className="bg-[#0d1b2e] rounded-2xl p-6 text-white">
                <p className="text-amber-400 font-bold text-xs mb-4 tracking-widest">{s.step}</p>
                <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center mb-4">
                  <s.icon size={22} className="text-amber-400" />
                </div>
                <h3 className="font-bold text-lg mb-2">{s.title}</h3>
                <p className="text-sm text-white/60 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PACKAGES ─── */}
      <section className="py-14 sm:py-20 bg-gray-50">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Choose your savings plan</h2>
            <p className="text-gray-500 text-sm sm:text-base">Five plans, 30 days each. Pick the one that fits your daily budget.</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {packages.map((pkg, i) => (
              <div
                key={pkg.id}
                className={`relative rounded-2xl p-6 border-2 transition-all hover:shadow-xl bg-white ${
                  i === 2 ? 'border-amber-400 shadow-lg' : 'border-gray-100 hover:border-amber-200'
                }`}
              >
                {i === 2 && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 bg-amber-500 text-white text-xs font-bold rounded-full shadow">
                    MOST POPULAR
                  </div>
                )}
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900">{pkg.name}</h3>
                  {i === 2 && <Star size={18} className="text-amber-400 fill-amber-400" />}
                </div>
                <p className="text-4xl font-extrabold text-gray-900 mb-5">
                  P{pkg.daily_amount}<span className="text-base font-normal text-gray-400">/day</span>
                </p>
                <ul className="space-y-2.5 mb-6 text-sm">
                  <li className="flex items-center gap-2 text-gray-600">
                    <CheckCircle2 size={15} className="text-amber-500 flex-shrink-0" />
                    Seed deposit: <span className="font-semibold text-gray-900 ml-1">P{pkg.deposit}</span>
                  </li>
                  <li className="flex items-center gap-2 text-gray-600">
                    <CheckCircle2 size={15} className="text-amber-500 flex-shrink-0" />
                    Duration: <span className="font-semibold text-gray-900 ml-1">{pkg.duration_days} days</span>
                  </li>
                  <li className="flex items-center gap-2 text-gray-600">
                    <CheckCircle2 size={15} className="text-amber-500 flex-shrink-0" />
                    Referral bonus: <span className="font-semibold text-gray-900 ml-1">P{pkg.referral_bonus}</span>
                  </li>
                  <li className="flex items-center gap-2 text-gray-800 font-semibold border-t border-gray-100 pt-2 mt-2">
                    <TrendingUp size={15} className="text-amber-500 flex-shrink-0" />
                    30-day total: <span className="text-amber-600 ml-1">P{pkg.total_savings.toLocaleString()}</span>
                  </li>
                </ul>
                {user ? (
                  activePackageIds.has(pkg.id) ? (
                    <div className="w-full py-3 rounded-xl bg-blue-50 text-blue-700 font-bold text-sm text-center flex items-center justify-center gap-2">
                      <CheckCircle2 size={16} /> Already Active
                    </div>
                  ) : pendingPackageIds.has(pkg.id) ? (
                    <div className="w-full py-3 rounded-xl bg-amber-50 text-amber-700 font-bold text-sm text-center flex items-center justify-center gap-2">
                      <Clock size={16} /> Awaiting Approval
                    </div>
                  ) : (
                    <button
                      onClick={() => setBookingPackage(pkg)}
                      className={`w-full py-3 rounded-xl font-bold text-sm transition-all ${
                        i === 2
                          ? 'bg-amber-500 text-white hover:bg-amber-600 shadow-lg shadow-amber-500/20'
                          : 'bg-[#0d1b2e] text-white hover:bg-[#162540]'
                      }`}
                    >
                      Book This Plan
                    </button>
                  )
                ) : (
                  <button
                    onClick={() => navigate({ name: 'register' })}
                    className={`w-full py-3 rounded-xl font-bold text-sm transition-all ${
                      i === 2
                        ? 'bg-amber-500 text-white hover:bg-amber-600 shadow-lg shadow-amber-500/20'
                        : 'bg-[#0d1b2e] text-white hover:bg-[#162540]'
                    }`}
                  >
                    Register to Start
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Built for daily savers</h2>
            <p className="text-gray-500 text-sm sm:text-base">Everything you need to build a real savings habit</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {[
              { icon: Calendar, title: 'Fixed daily commitment', desc: 'A set amount every day for 30 days - small enough to keep, big enough to matter.' },
              { icon: Target, title: 'Five plans to choose', desc: 'From P15 to P42 daily. Start small or go big - switch plans after completing one.' },
              { icon: Wallet, title: 'Seed deposit via Orange Money', desc: 'Pay your deposit via Orange Money and confirm with admin. The app tracks everything after.' },
              { icon: Shield, title: 'Transparent tracker', desc: 'See your balance grow every day. Mark each save and watch your streak build.' },
              { icon: TrendingUp, title: 'Withdraw from P450', desc: 'Refer at least one friend and reach P450 saved to unlock your withdrawal.' },
              { icon: Gift, title: 'Referral rewards', desc: 'Earn P7-P15 when a friend you referred buys their first plan. One bonus per person you refer.' },
            ].map((f) => (
              <div key={f.title} className="p-6 rounded-2xl border border-gray-100 hover:border-amber-200 hover:shadow-md transition-all">
                <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center mb-4">
                  <f.icon size={20} className="text-amber-500" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SUCCESS STORIES ─── */}
      <section className="py-14 sm:py-20" style={{ backgroundColor: '#0d1b2e' }}>
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-3">Success stories</h2>
            <p className="text-white/50 text-sm sm:text-base">Real outcomes from daily savers in Botswana</p>
          </div>
          <div className="grid md:grid-cols-3 gap-4 sm:gap-6">
            {[
              { name: 'Lorato K.', role: 'Teacher, Gaborone', amount: 'P840', story: 'I saved P28 every day for 30 days. By the end I had P840 plus my deposit. It paid for my daughter\'s school fees without borrowing.' },
              { name: 'Thabo M.', role: 'Taxi owner, Francistown', amount: 'P1,260', story: 'The P42 plan was perfect. P1,260 in 30 days from just saving what I\'d spend on lunch. I\'m taking it again this month.' },
              { name: 'Bontle P.', role: 'Shop owner, Maun', amount: 'P1,020', story: 'The daily habit made saving easy. P34 a day and I got P1,020. Now I refer friends and we save together.' },
            ].map((s) => (
              <div key={s.name} className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-colors">
                <Quote size={28} className="text-amber-400/40 mb-4" />
                <p className="text-sm text-white/70 leading-relaxed mb-6">"{s.story}"</p>
                <div className="flex items-center justify-between border-t border-white/10 pt-4">
                  <div>
                    <p className="font-bold text-white text-sm">{s.name}</p>
                    <p className="text-xs text-white/40">{s.role}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-white/40">Saved</p>
                    <p className="font-bold text-amber-400">{s.amount}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TEAM REMARKS ─── */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10 sm:mb-14">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 text-amber-600 text-sm font-medium mb-4">
              <Handshake size={16} /> From the ReapBW Team
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-3">Our mission</h2>
            <p className="text-gray-500 max-w-2xl mx-auto">Why we built ReapBW for Botswana</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { name: 'Marcus J. Reynolds', role: 'Founder', remark: 'Saving does not need to be painful. A small amount every day becomes something real in 30 days. I saw this work in communities across Africa and wanted to share it with all of Botswana.' },
              { name: 'Kabelo Nkosi', role: 'Operations Lead', remark: 'We keep everything transparent. You see your balance, your streak, and your progress every single day. No surprises, no hidden fees, just saving.' },
              { name: 'Amantle Baikgaki', role: 'Community Manager', remark: 'Metshelo have helped Botswana for centuries. We took that spirit digital so you can save from your phone every day, with the same community trust.' },
            ].map((t) => (
              <div key={t.name} className="text-center">
                <div className="w-16 h-16 mx-auto rounded-full bg-[#0d1b2e] flex items-center justify-center text-amber-400 text-xl font-bold mb-4 shadow-lg">
                  {t.name.charAt(0)}
                </div>
                <p className="text-sm text-gray-600 leading-relaxed mb-4 italic">"{t.remark}"</p>
                <p className="font-bold text-gray-900 text-sm">{t.name}</p>
                <p className="text-xs text-gray-400">{t.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="py-12 sm:py-16 bg-amber-500">
        <div className="max-w-4xl mx-auto px-5 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 sm:mb-4">Ready to start saving?</h2>
          <p className="text-amber-50 mb-6 sm:mb-8 text-base sm:text-lg">Join 1,400+ Batswana building their savings one day at a time.</p>
          <button
            onClick={() => navigate(user ? { name: 'dashboard' } : { name: 'register' })}
            className="px-8 py-4 bg-[#0d1b2e] text-white font-bold rounded-2xl hover:bg-[#162540] transition-all shadow-xl flex items-center justify-center gap-2 mx-auto"
          >
            {user ? 'Go to Dashboard' : 'Create Free Account'} <ArrowRight size={20} />
          </button>
          <div className="mt-8 flex items-center justify-center gap-6 flex-wrap">
            <a href="https://wa.me/447529288793" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-medium">
              <MessageCircle size={18} /> Message us on WhatsApp
            </a>
            <span className="text-white/30">|</span>
            <button onClick={() => navigate({ name: 'contact' })} className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-medium">
              <MessageCircle size={18} /> Customer Care
            </button>
          </div>
        </div>
      </section>

      {bookingPackage && user && (
        <BookingForm pkg={bookingPackage} onClose={() => setBookingPackage(null)} />
      )}
    </div>
  );
}
