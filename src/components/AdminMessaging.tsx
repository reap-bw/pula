import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, MessageCircle, Loader2, Headphones, Search, Plus, X, ArrowRight, ArrowLeft } from 'lucide-react';
import { supabase, Message, Profile } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

export function AdminMessaging() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<{ user: Profile; lastMessage: Message; unread: number }[]>([]);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [allUsers, setAllUsers] = useState<Profile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(*), receiver:profiles!messages_receiver_id_fkey(*)')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: true });

    if (!data) { setLoading(false); return; }
    const allMessages = data as unknown as Message[];

    const userMap = new Map<string, { user: Profile; lastMessage: Message; unread: number }>();
    for (const msg of allMessages) {
      const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
      if (!otherId) continue;
      const otherProfile = msg.sender_id === user.id ? msg.receiver : msg.sender;
      if (!otherProfile) continue;
      const existing = userMap.get(otherId);
      if (!existing || new Date(msg.created_at) > new Date(existing.lastMessage.created_at)) {
        userMap.set(otherId, {
          user: otherProfile,
          lastMessage: msg,
          unread: allMessages.filter(m => m.sender_id === otherId && m.receiver_id === user.id && !m.read).length,
        });
      }
    }
    setConversations(Array.from(userMap.values()).sort((a, b) => new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime()));
    setLoading(false);
  }, [user]);

  const loadMessages = useCallback(async (otherUserId: string) => {
    if (!user) return;
    const { data } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(*), receiver:profiles!messages_receiver_id_fkey(*)')
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`)
      .order('created_at', { ascending: true });
    if (data) {
      setMessages(data as unknown as Message[]);
      const unread = data.filter((m: any) => m.receiver_id === user.id && !m.read);
      for (const m of unread) {
        await supabase.from('messages').update({ read: true }).eq('id', m.id);
      }
    }
  }, [user]);

  useEffect(() => {
    loadConversations();
    const channel = supabase
      .channel('admin-messages-tab')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        loadConversations();
        if (selectedUser) {
          const row = payload.new as { sender_id?: string; receiver_id?: string } | undefined;
          const involvesCurrentUser = row && (row.sender_id === user?.id || row.receiver_id === user?.id);
          if (involvesCurrentUser) {
            loadMessages(selectedUser.id);
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]); // Stable channel - don't recreate on selectedUser change

  useEffect(() => {
    if (selectedUser) loadMessages(selectedUser.id);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedUser, messages, loadMessages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !user || !selectedUser) return;
    setSending(true);
    const content = input.trim();
    setInput('');
    await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: selectedUser.id,
      content,
      read: false,
    });
    setSending(false);
    loadMessages(selectedUser.id);
    loadConversations();
  }

  async function startNewChat(targetUser: Profile) {
    setSelectedUser(targetUser);
    setShowNewChat(false);
    setUserSearch('');
    if (!conversations.find(c => c.user.id === targetUser.id)) {
      setConversations(prev => [{
        user: targetUser,
        lastMessage: { id: '', sender_id: '', receiver_id: '', content: 'Say hello to start chatting', read: true, created_at: new Date().toISOString() } as Message,
        unread: 0,
      }, ...prev]);
    }
    loadMessages(targetUser.id);
  }

  async function searchAllUsers(query: string) {
    setUserSearch(query);
    if (!query.trim()) { setAllUsers([]); return; }
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', user?.id ?? '')
      .neq('role', 'admin')
      .or(`full_name.ilike.%${query}%,phone.ilike.%${query}%,email.ilike.%${query}%`)
      .limit(10);
    if (data) setAllUsers(data as Profile[]);
  }

  const filteredConversations = conversations.filter(c =>
    c.user.full_name.toLowerCase().includes(search.toLowerCase()) ||
    c.user.phone.includes(search)
  );

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread, 0);

  return (
    <div>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex" style={{ height: '70vh' }}>
        {/* Sidebar - conversations list */}
        <div className={`${selectedUser ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 border-r border-gray-100`}>
          <div className="p-3 border-b border-gray-100 space-y-2">
            <button onClick={() => setShowNewChat(true)}
              className="w-full px-3 py-2.5 bg-gradient-to-r from-blue-500 to-sky-600 text-white rounded-lg text-sm font-semibold hover:from-blue-600 hover:to-sky-700 transition-all flex items-center justify-center gap-1.5 shadow-sm">
              <Plus size={16} /> New Message
            </button>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-200 outline-none"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full"><Loader2 size={20} className="animate-spin text-blue-500" /></div>
            ) : filteredConversations.length === 0 ? (
              <div className="text-center py-12 px-4">
                <MessageCircle size={32} className="text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No conversations yet</p>
                <p className="text-xs text-gray-400 mt-1">Click "New Message" to start chatting</p>
              </div>
            ) : (
              filteredConversations.map((conv) => (
                <button
                  key={conv.user.id}
                  onClick={() => setSelectedUser(conv.user)}
                  className={`w-full text-left p-3 border-b border-gray-50 hover:bg-gray-50 transition-colors ${selectedUser?.id === conv.user.id ? 'bg-blue-50' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative flex-shrink-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-sky-500 flex items-center justify-center text-white text-sm font-bold">
                        {conv.user.full_name.charAt(0)}
                      </div>
                      {conv.unread > 0 && (
                        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">{conv.unread}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900 truncate">{conv.user.full_name}</p>
                        <p className="text-[10px] text-gray-400 flex-shrink-0 ml-1">
                          {new Date(conv.lastMessage.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <p className="text-xs text-gray-500 truncate">{conv.lastMessage.content}</p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat area */}
        <div className={`${selectedUser ? 'flex' : 'hidden md:flex'} flex-col flex-1`}>
          {selectedUser ? (
            <>
              <div className="px-4 sm:px-5 py-3 border-b border-gray-100 flex items-center gap-3 bg-gradient-to-r from-blue-50 to-sky-50">
                <button onClick={() => setSelectedUser(null)} className="md:hidden text-gray-500 hover:text-gray-700 p-1 -ml-1" title="Back">
                  <ArrowLeft size={20} />
                </button>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center text-white font-bold flex-shrink-0">
                  {selectedUser.full_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-900 text-sm truncate">{selectedUser.full_name}</p>
                  <p className="text-xs text-gray-500 truncate">{selectedUser.phone}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
                {messages.length === 0 ? (
                  <div className="text-center py-12">
                    <MessageCircle size={36} className="text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Say hello to start the conversation.</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === user?.id;
                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                          isMine
                            ? 'bg-gradient-to-br from-blue-500 to-sky-600 text-white rounded-br-md'
                            : 'bg-white text-gray-800 border border-gray-100 rounded-bl-md shadow-sm'
                        }`}>
                          <p className="text-sm leading-relaxed">{msg.content}</p>
                          <p className={`text-[10px] mt-1 ${isMine ? 'text-blue-100' : 'text-gray-400'}`}>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={send} className="px-4 py-3 border-t border-gray-100 bg-white flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type your reply..."
                  className="flex-1 px-4 py-2.5 rounded-full border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm"
                />
                <button type="submit" disabled={!input.trim() || sending}
                  className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-sky-600 text-white flex items-center justify-center hover:from-blue-600 hover:to-sky-700 transition-all disabled:opacity-40 flex-shrink-0">
                  {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mb-3">
                <Headphones size={32} className="text-blue-500" />
              </div>
              <p className="text-gray-700 font-medium mb-1">Customer Care Inbox</p>
              <p className="text-sm text-gray-400">{totalUnread > 0 ? `${totalUnread} unread message${totalUnread > 1 ? 's' : ''}` : 'Select a conversation or start a new one'}</p>
            </div>
          )}
        </div>
      </div>

      {/* New chat modal */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowNewChat(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-gray-900">Start New Conversation</h3>
              <button onClick={() => setShowNewChat(false)} className="w-9 h-9 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-4 border-b border-gray-100">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => searchAllUsers(e.target.value)}
                  placeholder="Search by name, phone, or email..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-200 outline-none"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {userSearch.trim() === '' ? (
                <div className="text-center py-12 px-4">
                  <Search size={32} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Type a name, phone, or email to find a user</p>
                </div>
              ) : allUsers.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <p className="text-sm text-gray-500">No users found</p>
                </div>
              ) : (
                allUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => startNewChat(u)}
                    className="w-full text-left p-3 border-b border-gray-50 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-sky-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                        {u.full_name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{u.full_name}</p>
                        <p className="text-xs text-gray-500 truncate">{u.phone}</p>
                      </div>
                      <ArrowRight size={16} className="text-gray-300 flex-shrink-0" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
