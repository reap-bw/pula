import { useState, useEffect, useRef } from 'react';
import { Menu, X, LayoutDashboard, User, MessageSquare, LogOut, Shield, Wallet, Plus, Home, ArrowUpToLine } from 'lucide-react';
import { useRouter, Route } from '@/contexts/RouterContext';
import { useAuth } from '@/contexts/AuthContext';
import { useUnreadMessages } from '@/hooks/useUnreadMessages';
import { supabase } from '@/lib/supabase';
import { fetchBalance } from '@/lib/balance';

function LogoMark({ isDark }: { isDark: boolean }) {
  const textColor = isDark ? 'text-white' : 'text-gray-900';
  const subtitleColor = isDark ? 'text-white/50' : 'text-gray-500';
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-10 h-10 rounded-full bg-[#1a4fa0] flex items-center justify-center shadow-lg flex-shrink-0">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="9" cy="7" r="4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`font-bold text-xl tracking-tight ${textColor}`}>
          Reap<span className="text-amber-400">BW</span>
        </span>
        <span className={`text-[10px] font-medium tracking-wide ${subtitleColor}`}>Daily Savings</span>
      </div>
    </div>
  );
}

function UserAvatar({ profile, size = 'md' }: { profile: { full_name: string; avatar_url: string | null } | null; size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'w-9 h-9 text-xs' : 'w-10 h-10 text-sm';
  return (
    <div className={`${dim} rounded-full bg-amber-500 flex items-center justify-center text-white font-bold overflow-hidden flex-shrink-0`}>
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
      ) : (
        profile?.full_name?.charAt(0).toUpperCase() ?? 'U'
      )}
    </div>
  );
}

export function Header() {
  const { route, navigate } = useRouter();
  const { user, profile, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const unreadCount = useUnreadMessages();
  const menuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !userMenuOpen) return;
    fetchBalance(user.id).then(({ totalBalance }) => setBalance(totalBalance));
  }, [user, userMenuOpen]);

  const isDark = route.name === 'home';
  const bg = isDark ? 'bg-[#0d1b2e]/95 backdrop-blur-md border-b border-white/5' : 'bg-white border-b border-gray-100 shadow-sm';
  const textColor = isDark ? 'text-white/80' : 'text-gray-600';
  const textActive = isDark ? 'text-white bg-white/10' : 'text-amber-700 bg-amber-50';
  const textHover = isDark ? 'hover:text-white hover:bg-white/10' : 'hover:text-amber-700 hover:bg-gray-50';
  const iconBtnClass = isDark ? 'text-white/80 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:text-amber-600 hover:bg-gray-50';
  const loginColor = isDark ? 'text-white/80 hover:text-white' : 'text-gray-600 hover:text-amber-700';

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const go = (r: Route) => {
    navigate(r);
    setMenuOpen(false);
    setUserMenuOpen(false);
  };

  const publicMenuItems: { label: string; route: Route }[] = [
    { label: 'Contact Us', route: { name: 'contact' } },
    { label: 'Features', route: { name: 'features' } },
    { label: 'About Us', route: { name: 'about' } },
  ];

  const isActive = (name: string) => route.name === name;

  // Shared dropdown menu rendered for both desktop + mobile
  const userDropdown = userMenuOpen && user && (
    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50">
      <div className="px-4 py-3 bg-gradient-to-br from-[#0d1b2e] to-[#1a2f4a]">
        <div className="flex items-center gap-2.5 mb-2">
          <UserAvatar profile={profile} size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{profile?.full_name}</p>
            <p className="text-xs text-white/50 truncate">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-2 border-t border-white/10">
          <Wallet size={14} className="text-amber-400" />
          <span className="text-xs text-white/60">Balance</span>
          <span className="text-sm font-bold text-amber-400 ml-auto">P{(balance ?? 0).toLocaleString()}</span>
        </div>
      </div>
      <div className="py-1">
        <button onClick={() => go({ name: 'home' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
          <Home size={16} className="text-gray-400" /> Home
        </button>
        {profile?.role === 'admin' ? (
          <>
            <button onClick={() => go({ name: 'admin' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <Shield size={16} className="text-gray-400" /> Admin Panel
            </button>
            <button onClick={() => go({ name: 'messages' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <MessageSquare size={16} className="text-gray-400" /> Messages
              {unreadCount > 0 && <span className="ml-auto bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">{unreadCount}</span>}
            </button>
          </>
        ) : (
          <>
            <button onClick={() => go({ name: 'profile' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <User size={16} className="text-gray-400" /> My Profile
            </button>
            <button onClick={() => go({ name: 'dashboard' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <LayoutDashboard size={16} className="text-gray-400" /> Dashboard
            </button>
            <button onClick={() => go({ name: 'deposit' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <ArrowUpToLine size={16} className="text-green-500" /> Deposit
            </button>
            <button onClick={() => go({ name: 'messages' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <MessageSquare size={16} className="text-gray-400" /> Messages
              {unreadCount > 0 && <span className="ml-auto bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">{unreadCount}</span>}
            </button>
            <button onClick={() => go({ name: 'dashboard' })} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
              <Plus size={16} className="text-gray-400" /> Book a Plan
            </button>
          </>
        )}
      </div>
      <div className="border-t border-gray-100">
        <button onClick={() => { signOut(); go({ name: 'home' }); }}
          className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2.5 font-medium">
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <header ref={menuRef} className={`sticky top-0 z-50 ${bg}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <button onClick={() => go({ name: user ? (profile?.role === 'admin' ? 'admin' : 'dashboard') : 'home' })} className="flex-shrink-0">
            <LogoMark isDark={isDark} />
          </button>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {!user && publicMenuItems.map((item) => (
              <button
                key={item.label}
                onClick={() => go(item.route)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive(item.route.name) ? textActive : `${textColor} ${textHover}`
                }`}
              >
                {item.label}
              </button>
            ))}
            {user && (
              <>
                {profile?.role === 'admin' ? (
                  <>
                    <button onClick={() => go({ name: 'admin' })}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${isActive('admin') ? textActive : `${textColor} ${textHover}`}`}>
                      <Shield size={16} /> Admin Panel
                    </button>
                    <button onClick={() => go({ name: 'messages' })}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 relative ${isActive('messages') ? textActive : `${textColor} ${textHover}`}`}>
                      <MessageSquare size={16} /> Messages
                        {unreadCount > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => go({ name: 'dashboard' })}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${isActive('dashboard') ? textActive : `${textColor} ${textHover}`}`}>
                      <LayoutDashboard size={16} /> Dashboard
                    </button>
                    <button onClick={() => go({ name: 'messages' })}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 relative ${isActive('messages') ? textActive : `${textColor} ${textHover}`}`}>
                        <MessageSquare size={16} /> Messages
                        {unreadCount > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                    </button>
                  </>
                )}
              </>
            )}
          </nav>

          {/* Desktop right actions */}
          <div className="hidden md:flex items-center gap-2">
            {!user ? (
              <>
                <button onClick={() => go({ name: 'login' })} className={`px-4 py-2 text-sm font-medium transition-colors ${loginColor}`}>
                  Login
                </button>
                <button onClick={() => go({ name: 'register' })}
                  className="px-5 py-2 text-sm font-bold text-white bg-amber-500 hover:bg-amber-400 rounded-xl transition-all shadow-md shadow-amber-500/20">
                  Register
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <button onClick={() => go({ name: profile?.role === 'admin' ? 'admin' : 'dashboard' })}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${iconBtnClass}`}
                  title={profile?.role === 'admin' ? 'Admin Panel' : 'Dashboard'}>
                  {profile?.role === 'admin' ? <Shield size={20} /> : <LayoutDashboard size={20} />}
                </button>
                {/* Desktop profile dropdown */}
                <div className="relative" ref={userMenuRef}>
                  <button onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="rounded-full hover:ring-2 hover:ring-amber-400 hover:ring-offset-1 transition-all"
                    title="Profile">
                    <UserAvatar profile={profile} />
                  </button>
                  {userDropdown}
                </div>
              </div>
            )}
          </div>

          {/* Mobile right */}
          <div className="md:hidden flex items-center gap-1.5">
            {!user ? (
              <>
                <button onClick={() => go({ name: 'login' })}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${isDark ? 'text-white/80 hover:text-white' : 'text-gray-600 hover:text-amber-700'}`}>
                  Login
                </button>
                <button onClick={() => go({ name: 'register' })}
                  className="px-4 py-1.5 text-sm font-bold text-white bg-amber-500 hover:bg-amber-400 rounded-lg transition-all">
                  Register
                </button>
              </>
            ) : (
              <>
                <button onClick={() => go({ name: 'messages' })}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors relative ${iconBtnClass}`}
                  title="Messages">
                  <MessageSquare size={18} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-0.5">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
                {/* Mobile profile dropdown — same as desktop */}
                <div className="relative" ref={userMenuRef}>
                  <button onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="rounded-full hover:ring-2 hover:ring-amber-400 hover:ring-offset-1 transition-all"
                    title="Profile">
                    <UserAvatar profile={profile} size="sm" />
                  </button>
                  {userDropdown}
                </div>
              </>
            )}
            <button onClick={() => setMenuOpen(!menuOpen)}
              className={`p-2 rounded-lg transition-colors ${iconBtnClass}`}>
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile slide-down menu (public links + sign out) */}
      {menuOpen && (
        <div className={`md:hidden py-3 px-4 space-y-1 ${isDark ? 'bg-[#0d1b2e] border-t border-white/10' : 'bg-white border-t border-gray-100 shadow-lg'}`}>
          {!user && publicMenuItems.map((item) => (
            <button key={item.label} onClick={() => go(item.route)}
              className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive(item.route.name)
                  ? isDark ? 'text-white bg-white/10' : 'text-amber-700 bg-amber-50'
                  : isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'
              }`}>
              {item.label}
            </button>
          ))}
          {user && (
            <>
              {profile?.role === 'admin' ? (
                <>
                  <button onClick={() => go({ name: 'admin' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <Shield size={16} /> Admin Panel
                  </button>
                  <button onClick={() => go({ name: 'messages' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 justify-between ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <span className="flex items-center gap-2"><MessageSquare size={16} /> Messages</span>
                    {unreadCount > 0 && <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">{unreadCount}</span>}
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => go({ name: 'dashboard' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <LayoutDashboard size={16} /> Dashboard
                  </button>
                  <button onClick={() => go({ name: 'deposit' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <ArrowUpToLine size={16} className="text-green-500" /> Deposit
                  </button>
                  <button onClick={() => go({ name: 'messages' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 justify-between ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <span className="flex items-center gap-2"><MessageSquare size={16} /> Messages</span>
                    {unreadCount > 0 && <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">{unreadCount}</span>}
                  </button>
                  <button onClick={() => go({ name: 'profile' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <User size={16} /> Profile
                  </button>
                </>
              )}
            </>
          )}
          <div className={`pt-2 mt-2 border-t space-y-1 ${isDark ? 'border-white/10' : 'border-gray-100'}`}>
            {!user ? (
              <>
                <button onClick={() => go({ name: 'login' })} className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium ${isDark ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-50'}`}>
                  Login
                </button>
                <button onClick={() => go({ name: 'register' })} className="w-full text-center px-4 py-2.5 text-sm font-bold text-white bg-amber-500 rounded-lg">
                  Register
                </button>
              </>
            ) : (
              <button onClick={() => { signOut(); go({ name: 'home' }); }}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-red-500 hover:bg-red-50 flex items-center gap-2">
                <LogOut size={16} /> Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
