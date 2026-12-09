import { ArrowLeft } from 'lucide-react';
import { useRouter } from '@/contexts/RouterContext';

export function BackButton({ label = 'Back', dark = false }: { label?: string; dark?: boolean }) {
  const { navigate } = useRouter();
  return (
    <button
      onClick={() => navigate({ name: 'home' })}
      className={`inline-flex items-center gap-2 text-sm font-medium transition-colors mb-4 ${
        dark ? 'text-white/60 hover:text-white' : 'text-gray-500 hover:text-amber-600'
      }`}
    >
      <ArrowLeft size={16} /> {label}
    </button>
  );
}
