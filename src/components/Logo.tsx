import { Handshake } from 'lucide-react';

export function Logo({ size = 40, className = '', dark = false }: { size?: number; className?: string; dark?: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <div className="absolute inset-0 rounded-full bg-[#1a4fa0] flex items-center justify-center shadow-lg">
          <Handshake size={size * 0.5} className="text-white" strokeWidth={2.2} />
        </div>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`font-bold text-lg tracking-tight ${dark ? 'text-white' : 'text-gray-900'}`}>
          Reap<span className="text-amber-400">BW</span>
        </span>
        {!dark && <span className="text-[10px] text-gray-500 font-medium tracking-wide uppercase">Save daily. Grow together.</span>}
        {dark && <span className="text-[10px] text-white/50 font-medium tracking-wide">Daily Savings</span>}
      </div>
    </div>
  );
}
