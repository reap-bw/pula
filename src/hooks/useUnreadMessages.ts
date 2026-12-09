import { useEffect, useState } from 'react';
import { supabase, Message, Profile } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

export function useUnreadMessages() {
  const { user, profile } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || !profile) {
      setUnreadCount(0);
      return;
    }

    const adminId = profile.role === 'admin' ? null : user.id;

    async function loadCount() {
      if (!user) return;
      let query = supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('read', false);

      if (profile?.role === 'admin') {
        query = query.eq('receiver_id', user.id);
      } else {
        query = query.eq('receiver_id', user.id);
      }

      const { count } = await query;
      setUnreadCount(count ?? 0);
    }

    loadCount();

    const channel = supabase
      .channel('unread-messages')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => loadCount()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile]);

  return unreadCount;
}
