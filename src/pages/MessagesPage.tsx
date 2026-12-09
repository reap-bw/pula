import { useState, useEffect, useRef } from 'react';
import { Send, MessageCircle, Loader2, Headphones, Search, Plus, X, ArrowRight, ArrowLeft } from 'lucide-react';
import { supabase, Message, Profile , fetchSupportContact } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { BackButton } from '@/components/BackButton';

export function MessagesPage() {
  const { user, profile } = useAuth();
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

  const isAdmin = profile?.role === 'admin';
  const [adminProfile, setAdminProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!user || isAdmin) return;
    // Find the admin so a user can start a conversation even with no prior messages
    fetchSupportContact().then((adm) => {
      if (adm) {
        setAdminProfile(adm);
        setSelectedUser(adm);
      }
    });
  }, [user, isAdmin]);

  useEffect(() => {
    loadConversations();
    const channel = supabase
      .channel('messages-page-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        loadConversations();
        if (selectedUser) {
          const involvesCurrentUser = payload.new && (payload.new.sender_id === user?.id || payload.new.receiver_id === user?.id);
          if (involvesCurrentUser) {
            loadMessages(selectedUser.id);
          }
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
        // Only reload conversations for unread count updates, not messages
        loadConversations();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isAdmin]);

  async function loadConversations() {
    if (!user) return;
    // Get all messages involving this user
    const { data } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(*), receiver:profiles!messages_receiver_id_fkey(*)')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: true });

    if (!data) { setLoading(false); return; }

    const allMessages = data as unknown as Message[];

    if (isAdmin) {
      // Group by the other user (non-admin side)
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
    } else {
      // User - single conversation with admin
      const adminMsgs = allMessages.filter(m => 
        (m.sender_id === user.id && m.receiver_id !== user.id) || m.receiver_id === user.id
      );
      if (adminMsgs.length > 0) {
        // The admin profile comes from the support_contact() server function (members cannot read it directly)
        const foundAdmin = adminProfile;
        if (foundAdmin) {
          setConversations([{
            user: foundAdmin,
            lastMessage: adminMsgs[adminMsgs.length - 1],
            unread: adminMsgs.filter(m => m.receiver_id === user.id && !m.read).length,
          }]);
          if (!selectedUser) setSelectedUser(foundAdmin);
        }
      } else if (adminProfile) {
        // No messages yet, but show the admin entry so user can start chatting
        setConversations([{
          user: adminProfile,
          lastMessage: { id: '', sender_id: '', receiver_id: '', content: 'Say hello to start chatting', read: true, created_at: new Date().toISOString() } as Message,
          unread: 0,
        }]);
      }
    }
    setLoading(false);
  }

  async function loadMessages(otherUserId: string) {
    if (!user) return;
    const { data } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(*), receiver:profiles!messages_receiver_id_fkey(*)')
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`)
      .order('created_at', { ascending: true });
    if (data) {
      setMessages(data as unknown as Message[]);
      // Mark as read
      const unread = data.filter((m: any) => m.receiver_id === user.id && !m.read);
      for (const m of unread) {
        await supabase.from('messages').update({ read: true }).eq('id', m.id);
      }
    }
  }

  const prevMsgCount = useRef(0);

  useEffect(() => {
    if (selectedUser) {
      prevMsgCount.current = 0;
      loadMessages(selectedUser.id);
    }
  }, [selectedUser]);

  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
    prevMsgCount.current = messages.length;
  }, [messages]);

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
    // If this user isn't in conversations yet, add them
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

  return (
    <div className="min-h-[80vh] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-6xl mx-auto px-4">
        <BackButton label="Back to Home" />
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">Messages</h1>
        <p className="text-xs sm:text-sm text-gray-500 mb-4 sm:mb-6">{isAdmin ? 'Reply to users as ReapBW Customer Care' : 'Chat with ReapBW Customer Care'}</p>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex" style={{ height: '75vh' }}>
          {/* Sidebar - conversations list */}
          <div className={`${selectedUser ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-72 border-r border-gray-100`}>
            {isAdmin && (
              <div className="p-3 border-b border-gray-100 space-y-2">
                <button onClick={() => setShowNewChat(true)}
                  className="w-full px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5">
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
            )}
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center h-full"><Loader2 size={20} className="animate-spin text-blue-500" /></div>
              ) : filteredConversations.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <MessageCircle size={32} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">No conversations yet</p>
                </div>
              ) : (
                filteredConversations.map((conv) => (
                  <button
                    key={conv.user.id}
                    onClick={() => setSelectedUser(conv.user)}
                    className={`w-full text-left p-3 border-b border-gray-50 hover:bg-gray-50 transition-colors ${selectedUser?.id === conv.user.id ? 'bg-blue-50' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-sky-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                        {conv.user.full_name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-gray-900 truncate">{isAdmin ? conv.user.full_name : 'ReapBW Customer Care'}</p>
                          {conv.unread > 0 && <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">{conv.unread}</span>}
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
                <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-3 bg-gradient-to-r from-blue-50 to-sky-50">
                  <button onClick={() => setSelectedUser(null)} className="md:hidden text-gray-500 hover:text-gray-700 p-1 -ml-1" title="Back">
                    <ArrowLeft size={20} />
                  </button>
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center text-white">
                    <Headphones size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm">{isAdmin ? selectedUser.full_name : 'ReapBW Customer Care'}</p>
                    <p className="text-xs text-blue-600 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Online</p>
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
                    placeholder="Type your message..."
                    className="flex-1 px-4 py-2.5 rounded-full border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm"
                  />
                  <button type="submit" disabled={!input.trim() || sending}
                    className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-sky-600 text-white flex items-center justify-center hover:from-blue-600 hover:to-sky-700 transition-all disabled:opacity-40 flex-shrink-0">
                    {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-center p-8">
                <div>
                  <MessageCircle size={48} className="text-gray-200 mx-auto mb-3" />
                  <p className="text-gray-500">Select a conversation to start chatting</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New chat modal for admin */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowNewChat(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-gray-900">Start New Conversation</h3>
              <button onClick={() => setShowNewChat(false)} className="text-gray-400 hover:text-gray-600 p-1"><X size={20} /></button>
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
