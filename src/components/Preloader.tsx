import { useEffect, useState } from 'react';
import { Handshake } from 'lucide-react';

export function HomePreloader({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const duration = 3000;
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min((elapsed / duration) * 100, 100);
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(interval);
        setTimeout(onDone, 200);
      }
    }, 30);
    return () => clearInterval(interval);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center" style={{ backgroundColor: '#0d1b2e' }}>
      {/* Logo */}
      <div className="flex flex-col items-center mb-10">
        <div
          className="w-20 h-20 rounded-full bg-amber-500 flex items-center justify-center shadow-2xl mb-4"
          style={{
            animation: 'preloaderPulse 1.5s ease-in-out infinite',
          }}
        >
          <Handshake size={40} className="text-white" strokeWidth={2.2} />
        </div>
        <div className="text-center">
          <span className="font-bold text-3xl tracking-tight text-white">
            Reap<span className="text-amber-400">BW</span>
          </span>
          <p className="text-xs text-white/50 font-medium tracking-widest uppercase mt-1">Save daily. Grow together.</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-48 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-100"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="text-white/40 text-xs mt-3">{Math.round(progress)}%</p>

      <style>{`
        @keyframes preloaderPulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.4); }
          50% { transform: scale(1.08); box-shadow: 0 0 0 12px rgba(245, 158, 11, 0); }
        }
      `}</style>
    </div>
  );
}

export function PagePreloader({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 2000);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white">
      <div className="relative w-12 h-12">
        <div
          className="absolute inset-0 rounded-full border-4 border-gray-100"
        />
        <div
          className="absolute inset-0 rounded-full border-4 border-transparent border-t-black border-r-orange-500"
          style={{ animation: 'pageSpin 0.8s linear infinite' }}
        />
        <style>{`
          @keyframes pageSpin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
}
