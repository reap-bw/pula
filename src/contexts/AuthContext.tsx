import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, Profile, siteUrl } from '@/lib/supabase';

type AuthContextType = {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null; profile: Profile | null }>;
  signUp: (data: SignUpData) => Promise<{ error: Error | null; needsConfirmation?: boolean }>;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
};

type SignUpData = {
  email: string;
  password: string;
  full_name: string;
  phone: string;
  referred_by?: string;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(userId: string) {
    // The profile row is created by a database trigger at sign-up, so retry briefly if it is not there yet.
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (data) { setProfile(data as Profile); return; }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        (async () => {
          await loadProfile(session.user.id);
          setLoading(false);
        })();
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') window.location.hash = '#/reset-password';
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setLoading(true);
        setTimeout(() => {
          loadProfile(session.user.id).then(() => setLoading(false));
        }, 0);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function signIn(email: string, password: string): Promise<{ error: Error | null; profile: Profile | null }> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error as Error | null, profile: null };
    const { data: { user } } = await supabase.auth.getUser();
    let loadedProfile: Profile | null = null;
    if (user) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      loadedProfile = (data as Profile) ?? null;
      if (loadedProfile) setProfile(loadedProfile);
      setUser(user);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setLoading(false);
    }
    return { error: null, profile: loadedProfile };
  }

  async function signUp({ email, password, full_name, phone, referred_by }: SignUpData) {
    // The database creates the profile and the referral code from this metadata (see database/02_functions.sql).
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name, phone, referred_by: referred_by ? referred_by.trim().toUpperCase() : '' },
        emailRedirectTo: siteUrl(),
      },
    });
    if (error) return { error: error as Error };
    // Supabase hides "already registered" as a user with no identities when email confirmation is on
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return { error: new Error('User already registered') };
    }
    // With "Confirm email" turned on there is no session until the member clicks the email link
    return { error: null, needsConfirmation: !data.session };
  }

  function signOut() {
    supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    setUser(null);
    setSession(null);
    setProfile(null);
  }

  async function refreshProfile() {
    if (user) await loadProfile(user.id);
  }

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signIn, signUp, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
