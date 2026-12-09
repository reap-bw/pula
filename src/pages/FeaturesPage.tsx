import { Calendar, Target, Wallet, Shield, TrendingUp, Sparkles, Gift, MessageCircle, CheckCircle2 } from 'lucide-react';
import { BackButton } from '@/components/BackButton';

export function FeaturesPage() {
  const features = [
    { icon: Calendar, title: 'Fixed daily commitment', desc: 'A set amount every day for 30 days. Small enough to keep up, big enough to make a difference. Mark each day as saved and build your streak.' },
    { icon: Target, title: 'Five plans to choose from', desc: 'From P15 to P42 daily. Start small or go big. Switch plans anytime after completing one. You cannot retake an active plan, but you can take a different one.' },
    { icon: Wallet, title: 'Seed deposit via Orange Money', desc: 'Each plan starts with a one-time deposit (P300 to P1,000). Pay via Orange Money and confirm with admin on WhatsApp. The app tracks everything after that.' },
    { icon: Shield, title: 'Transparent daily tracker', desc: 'See your balance grow every single day. Your streak, your progress, your total - all visible in real time on your dashboard.' },
    { icon: TrendingUp, title: 'Withdraw from P450', desc: 'Once your balance reaches P450 and you have referred at least one friend, you can request a withdrawal. No hidden fees, no surprises.' },
    { icon: Gift, title: 'Referral rewards', desc: 'Refer a friend and earn a bonus when they buy their first plan. Bonuses range from P7 to P15 depending on the plan they take. One bonus per referred person.' },
    { icon: Sparkles, title: 'Retake or switch plans', desc: 'Finished a 30-day plan? Retake the same package or book a different one. Build a new streak every month and keep your savings growing.' },
    { icon: MessageCircle, title: 'Real-time customer care', desc: 'Chat with ReapBW customer care right from your dashboard. Real-time replies, with a red badge when you have a new message.' },
  ];

  return (
    <div className="bg-white">
      <section className="py-12 sm:py-16" style={{ backgroundColor: '#0d1b2e' }}>
        <div className="max-w-4xl mx-auto px-4">
          <div className="pt-4">
            <BackButton label="Back to Home" dark />
          </div>
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-amber-400 text-xs sm:text-sm font-medium mb-5 sm:mb-6">
              <Sparkles size={16} /> ReapBW Features
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mb-4">Everything built around daily saving</h1>
            <p className="text-base sm:text-lg text-white/60 px-2">A complete platform designed to help you build a consistent savings habit - one day at a time.</p>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
            {features.map((f) => (
              <div key={f.title} className="flex gap-4 p-6 rounded-2xl border border-gray-100 hover:border-amber-200 hover:shadow-md transition-all">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center">
                  <f.icon size={22} className="text-amber-500" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 mb-2">{f.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 sm:mt-12 rounded-2xl p-6 sm:p-8" style={{ backgroundColor: '#0d1b2e' }}>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 text-center">The five plans at a glance</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {[
                { deposit: 300, daily: 15, total: 750 },
                { deposit: 450, daily: 21, total: 1080 },
                { deposit: 650, daily: 28, total: 1490 },
                { deposit: 800, daily: 34, total: 1820 },
                { deposit: 1000, daily: 42, total: 2260 },
              ].map((p, i) => (
                <div key={i} className="bg-white/10 backdrop-blur rounded-xl p-4 text-center">
                  <p className="text-white font-bold text-lg">P{p.daily}/day</p>
                  <p className="text-white/40 text-xs mt-1">Deposit P{p.deposit}</p>
                  <p className="text-white/40 text-xs">30 days</p>
                  <div className="mt-2 pt-2 border-t border-white/10">
                    <p className="text-amber-400 font-bold">P{p.total.toLocaleString()}</p>
                    <p className="text-white/30 text-[10px]">total</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 sm:mt-12 grid sm:grid-cols-3 gap-4">
            {[
              'One daily save per day - missed days cannot be recovered',
              'Refer a friend to unlock withdrawals from P450',
              'Admin approves every booking before your plan starts',
            ].map((note) => (
              <div key={note} className="flex items-start gap-2 text-sm text-gray-600">
                <CheckCircle2 size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
