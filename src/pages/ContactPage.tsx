import { useState, useEffect, useRef } from 'react';
import { Send, MessageCircle, Loader2, Headphones, Mail, Phone } from 'lucide-react';
import { supabase, Message, Profile , fetchSupportContact } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from '@/contexts/RouterContext';
import { BackButton } from '@/components/BackButton';

const ADMIN_WA_URL = 'https://wa.me/447529288793';

export function ContactPage() {
  const { user, profile } = useAuth();
  const { navigate } = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [adminProfile, setAdminProfile] = useState<Profile | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    // Find admin profile
    fetchSupportContact().then((adm) => { if (adm) setAdminProfile(adm); });

    loadMessages();

    const channel = supabase
      .channel('contact-messages')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => loadMessages()
      )
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        () => loadMessages()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  async function loadMessages() {
    if (!user) return;
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: true });
    if (data) {
      setMessages(data as unknown as Message[]);
      // Mark messages received as read
      const unread = data.filter((m: any) => m.receiver_id === user.id && !m.read);
      for (const m of unread) {
        await supabase.from('messages').update({ read: true }).eq('id', m.id);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !user || !adminProfile) return;
    setSending(true);
    const content = input.trim();
    setInput('');
    await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: adminProfile.id,
      content,
      read: false,
    });
    setSending(false);
    loadMessages();
  }

  if (!user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-gradient-to-br from-blue-50 to-white">
        <div className="max-w-md text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-blue-100 flex items-center justify-center mb-4">
            <Headphones size={28} className="text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-3">Chat with ReapBW Customer Care</h1>
          <p className="text-gray-600 mb-6">Sign in to start a real-time conversation with our support team. We reply fast.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={() => navigate({ name: 'login' })} className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors">
              Sign In to Chat
            </button>
            <button onClick={() => navigate({ name: 'register' })} className="px-6 py-3 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50">
              Register
            </button>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-200">
            <p className="text-sm text-gray-500 mb-3">Or reach us directly:</p>
            <div className="flex items-center justify-center gap-4 flex-wrap">
              <a href={ADMIN_WA_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-[#25D366] hover:underline">
                <MessageCircle size={18} /> WhatsApp
              </a>
              <a href="mailto:support.ticketbridge@gmail.com" className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-blue-600">
                <Mail size={18} /> Email
              </a>
              <span className="inline-flex items-center gap-2 text-sm text-gray-500 cursor-default">
                <Phone size={18} /> +267 71 *** 763
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-3xl mx-auto px-4">
        <BackButton label="Back to Home" />
        <div className="text-center mb-4 sm:mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">Customer Care</h1>
          <p className="text-sm text-gray-500">Chat with ReapBW support - we reply in real time</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col" style={{ height: '75vh' }}>
          {/* Chat header */}
          <div className="px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-sky-50 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center text-white">
              <Headphones size={20} />
            </div>
            <div>
              <p className="font-bold text-gray-900 text-sm">ReapBW Customer Care</p>
              <p className="text-xs text-blue-600 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span> Online
              </p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 size={24} className="animate-spin text-blue-500" />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-12">
                <MessageCircle size={40} className="text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No messages yet. Say hello to customer care!</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender_id === user.id;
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

          {/* Input */}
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
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-sm">
          <a href={ADMIN_WA_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#25D366] hover:underline">
            <MessageCircle size={16} /> Chat on WhatsApp instead
          </a>
          <a href="mailto:support.ticketbridge@gmail.com" className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600">
            <Mail size={16} /> Email us
          </a>
          <span className="inline-flex items-center gap-2 text-gray-500 cursor-default">
            <Phone size={16} /> +267 71 *** 763
          </span>
        </div>
      </div>
    </div>
  );
}
