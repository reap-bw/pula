import { Logo } from './Logo';
import { Shield, TrendingUp, Users, Mail, Phone, ArrowRight, MapPin, MessageCircle } from 'lucide-react';
import { useRouter, Route } from '@/contexts/RouterContext';
import { useAuth } from '@/contexts/AuthContext';
import { InstallLink } from '@/components/InstallApp';

export function Footer() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const go = (r: Route) => navigate(r);

  return (
    <footer style={{ backgroundColor: '#0d1b2e' }} className="text-white/70">
      {/* Main footer content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand + description */}
          <div className="lg:col-span-4">
            <div className="mb-4">
              <Logo size={36} dark />
            </div>
            <p className="text-sm text-white/50 max-w-sm leading-relaxed mb-5">
              ReapBW is Botswana's daily savings platform. Save a little every day,
              build your savings over 30 days, and withdraw once you reach your goal.
              Together, we grow.
            </p>
            <div className="flex items-center gap-3">
              <a href="https://wa.me/447529288793" target="_blank" rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/8 hover:bg-amber-500 transition-all flex items-center justify-center group">
                <MessageCircle size={18} className="text-white/70 group-hover:text-white" />
              </a>
              <button onClick={() => go({ name: 'contact' })}
                className="w-10 h-10 rounded-xl bg-white/8 hover:bg-amber-500 transition-all flex items-center justify-center group">
                <MessageCircle size={18} className="text-white/70 group-hover:text-white" />
              </button>
              <a href="mailto:support.ticketbridge@gmail.com"
                className="w-10 h-10 rounded-xl bg-white/8 hover:bg-amber-500 transition-all flex items-center justify-center group">
                <Mail size={18} className="text-white/70 group-hover:text-white" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h4 className="text-white font-semibold text-sm mb-4">Quick Links</h4>
            <ul className="space-y-3 text-sm">
              <li><button onClick={() => go({ name: 'features' })} className="hover:text-amber-400 transition-colors flex items-center gap-1.5 group"><ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-amber-400" /> Features</button></li>
              <li><button onClick={() => go({ name: 'about' })} className="hover:text-amber-400 transition-colors flex items-center gap-1.5 group"><ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-amber-400" /> About Us</button></li>
              <li><button onClick={() => go({ name: 'contact' })} className="hover:text-amber-400 transition-colors flex items-center gap-1.5 group"><ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-amber-400" /> Contact Us</button></li>
            </ul>
          </div>

          {/* My Savings */}
          <div className="lg:col-span-2">
            <h4 className="text-white font-semibold text-sm mb-4">My Savings</h4>
            <ul className="space-y-3 text-sm">
              <li><button onClick={() => go(user ? { name: 'dashboard' } : { name: 'login' })} className="hover:text-amber-400 transition-colors flex items-center gap-1.5 group"><ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-amber-400" /> Dashboard</button></li>
              <li><button onClick={() => go(user ? { name: 'dashboard' } : { name: 'register' })} className="hover:text-amber-400 transition-colors flex items-center gap-1.5 group"><ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-amber-400" /> Start Saving</button></li>
              <li><button onClick={() => go({ name: 'contact' })} className="hover:text-amber-400 transition-colors flex items-center gap-1.5 group"><ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity text-amber-400" /> Customer Care</button></li>
            </ul>
          </div>

          {/* Contact info */}
          <div className="lg:col-span-4">
            <h4 className="text-white font-semibold text-sm mb-4">Get in Touch</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <Phone size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />
                <span className="select-none">+267 71 *** 763</span>
              </li>
              <li className="flex items-start gap-3">
                <Mail size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />
                <a href="mailto:support.ticketbridge@gmail.com" className="hover:text-amber-400 transition-colors">support.ticketbridge@gmail.com</a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />
                <span>Gaborone, Botswana</span>
              </li>
            </ul>
            <div className="mt-5 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/8 text-xs text-white/60">
              <MessageCircle size={14} className="text-amber-400" />
              Available Mon-Fri, 8AM - 5PM
            </div>
          </div>
        </div>

        {/* Trust badges row */}
        <div className="grid grid-cols-3 gap-4 mt-10 pt-8 border-t border-white/10">
          {[
            { icon: Shield, label: 'Secure & Transparent' },
            { icon: TrendingUp, label: 'Daily Growth' },
            { icon: Users, label: 'Community Driven' },
          ].map((badge) => (
            <div key={badge.label} className="flex items-center justify-center gap-2 text-xs sm:text-sm text-white/40">
              <badge.icon size={16} className="text-amber-400/70" />
              <span className="hidden sm:inline">{badge.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-xs text-white/40">
            &copy; {new Date().getFullYear()} ReapBW. A Botswana savings community.
          </p>
          <div className="flex items-center gap-4">
            <InstallLink className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors" />
            <p className="text-xs text-white/30">
              Built with care in Botswana. For Batswana, by Batswana.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
