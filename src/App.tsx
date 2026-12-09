import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { RouterProvider, useRouter } from '@/contexts/RouterContext';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { AboutPage } from '@/pages/AboutPage';
import { FeaturesPage } from '@/pages/FeaturesPage';
import { ContactPage } from '@/pages/ContactPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { MessagesPage } from '@/pages/MessagesPage';
import { AdminPage } from '@/pages/AdminPage';
import { WithdrawPage } from '@/pages/WithdrawPage';
import { DepositPage } from '@/pages/DepositPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { InstallBanner } from '@/components/InstallApp';
import { SetupNotice } from '@/components/SetupNotice';
import { isSupabaseConfigured } from '@/lib/supabase';
import { HomePreloader, PagePreloader } from '@/components/Preloader';
import { Loader2 } from 'lucide-react';

function AppContent() {
  const { route, navigate } = useRouter();
  const { user, profile, loading } = useAuth();
  const [homePreloaderDone, setHomePreloaderDone] = useState(() => {
    try { return sessionStorage.getItem('reapbw_home_preloader_done') === '1'; } catch { return false; }
  });
  const [pagePreloaderDone, setPagePreloaderDone] = useState(true);
  const [prevRoute, setPrevRoute] = useState(route.name);

  // Show home preloader only once per browser session, on first load when on home
  const isInitialHome = route.name === 'home' && !homePreloaderDone;

  // Show page preloader when route changes (except home on first load)
  const routeChanged = route.name !== prevRoute;
  const showPagePreloader = !isInitialHome && routeChanged && !pagePreloaderDone;

  useEffect(() => {
    if (route.name !== prevRoute) {
      if (route.name === 'home') {
        // Don't reset home preloader — it should only show once per session
        setPagePreloaderDone(true);
      } else {
        setPagePreloaderDone(false);
        setHomePreloaderDone(true);
      }
      setPrevRoute(route.name);
    }
  }, [route, prevRoute]);

  const dismissHomePreloader = () => {
    setHomePreloaderDone(true);
    try { sessionStorage.setItem('reapbw_home_preloader_done', '1'); } catch { /* ignore */ }
  };

  // Protect routes that require auth
  useEffect(() => {
    if (loading) return;
    const protectedRoutes = ['dashboard', 'profile', 'messages', 'admin', 'withdraw', 'deposit'];
    if (!user && protectedRoutes.includes(route.name)) {
      navigate({ name: 'login' });
    }
    if (user && profile && (route.name === 'login' || route.name === 'register')) {
      navigate({ name: profile.role === 'admin' ? 'admin' : 'dashboard' });
    }
    if (route.name === 'admin' && profile && profile.role !== 'admin') {
      navigate({ name: 'dashboard' });
    }
    if (profile?.role === 'admin' && ['dashboard', 'profile', 'messages', 'withdraw'].includes(route.name)) {
      navigate({ name: 'admin' });
    }
  }, [route, user, profile, loading, navigate]);

  const isAdmin = profile?.role === 'admin';
  const adminBlocked = isAdmin && ['dashboard', 'profile', 'messages', 'withdraw'].includes(route.name);
  if (adminBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={32} className="animate-spin text-amber-500" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={32} className="animate-spin text-amber-500" />
      </div>
    );
  }

  if (isInitialHome) {
    return <HomePreloader onDone={dismissHomePreloader} />;
  }

  if (showPagePreloader) {
    return <PagePreloader onDone={() => setPagePreloaderDone(true)} />;
  }

  let page;
  switch (route.name) {
    case 'home': page = <HomePage />; break;
    case 'login': page = <LoginPage />; break;
    case 'register': page = <RegisterPage />; break;
    case 'about': page = <AboutPage />; break;
    case 'features': page = <FeaturesPage />; break;
    case 'contact': page = <ContactPage />; break;
    case 'dashboard': page = <DashboardPage />; break;
    case 'profile': page = <ProfilePage />; break;
    case 'messages': page = <MessagesPage />; break;
    case 'admin': page = <AdminPage />; break;
    case 'withdraw': page = <WithdrawPage />; break;
    case 'deposit': page = <DepositPage />; break;
    case 'reset-password': page = <ResetPasswordPage />; break;
    default: page = <HomePage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-1">{page}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupNotice />;
  return (
    <AuthProvider>
      <RouterProvider>
        <AppContent />
        <InstallBanner />
      </RouterProvider>
    </AuthProvider>
  );
}
