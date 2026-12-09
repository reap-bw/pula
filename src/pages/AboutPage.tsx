import { Handshake, Target, Users, Shield, Sparkles, Heart } from 'lucide-react';
import { BackButton } from '@/components/BackButton';

export function AboutPage() {
  return (
    <div className="bg-white">
      <section className="py-12 sm:py-16" style={{ backgroundColor: '#0d1b2e' }}>
        <div className="max-w-4xl mx-auto px-4">
          <div className="pt-4">
            <BackButton label="Back to Home" dark />
          </div>
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-amber-400 text-xs sm:text-sm font-medium mb-5 sm:mb-6">
              <Handshake size={16} /> About ReapBW
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mb-4">Saving together, the Botswana way</h1>
            <p className="text-base sm:text-lg text-white/60 leading-relaxed max-w-3xl mx-auto px-2">
              ReapBW brings the centuries-old Botswana tradition of metshelo - community savings groups -
              to your phone. Save a little every day, build your savings over 30 days, and grow with your community.
            </p>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-6 sm:gap-8 items-center mb-12 sm:mb-16">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Our story</h2>
              <p className="text-gray-600 leading-relaxed mb-3">
                Metshelo (savings groups) have been part of Botswana culture for generations. Members contribute
                real money on a schedule, and the pool rotates to one member each cycle. Everything is transparent
                to all members. It is a real, legal, and genuine way people help each other.
              </p>
              <p className="text-gray-600 leading-relaxed">
                ReapBW took this spirit and made it digital. Instead of waiting for your turn in a rotation,
                you save a fixed amount every day for 30 days and watch your own balance grow. Same trust,
                same community, same discipline - now on your phone.
              </p>
            </div>
            <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: '#0d1b2e' }}>
              <Heart size={40} className="text-amber-400 mx-auto mb-4" />
              <p className="text-lg font-bold text-white mb-2">Built in Botswana, for Botswana</p>
              <p className="text-sm text-white/50">A local solution for local savers, powered by Orange Money.</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 sm:gap-6 mb-12 sm:mb-16">
            {[
              { icon: Target, title: 'Our mission', desc: 'Make daily saving simple, transparent, and rewarding for every Motswana.' },
              { icon: Users, title: 'Our community', desc: 'Over 1,400 active savers building their futures one day at a time.' },
              { icon: Shield, title: 'Our promise', desc: 'Transparent tracking, fair plans, and real human support when you need it.' },
            ].map((item) => (
              <div key={item.title} className="p-6 rounded-2xl border border-gray-100 hover:border-amber-200 hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center mb-4">
                  <item.icon size={22} className="text-amber-500" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-amber-500 rounded-2xl p-6 sm:p-8 text-center">
            <Sparkles size={32} className="text-white mx-auto mb-3" />
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">The daily difference</h2>
            <p className="text-amber-50 max-w-2xl mx-auto leading-relaxed">
              Saving P28 a day for 30 days gives you P840. That is school fees, a business boost, or an emergency
              fund - built from money you would barely notice spending. That is the power of the daily habit.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
