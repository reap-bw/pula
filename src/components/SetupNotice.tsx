import { Settings } from 'lucide-react';

/** Shown instead of a blank page when the site was built without its Supabase connection values. */
export function SetupNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ backgroundColor: '#0d1b2e' }}>
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-2xl p-6 sm:p-8">
        <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center mb-4">
          <Settings size={24} className="text-amber-600" />
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">ReapBW is almost ready</h1>
        <p className="text-sm text-gray-600 mb-4">
          This site was built without its database connection. Add these two values, then build again:
        </p>
        <ul className="text-sm text-gray-800 space-y-1.5 mb-4 font-mono bg-gray-50 rounded-lg p-3 border border-gray-100">
          <li>VITE_SUPABASE_URL</li>
          <li>VITE_SUPABASE_ANON_KEY</li>
        </ul>
        <p className="text-xs text-gray-500">
          On GitHub: Settings, Secrets and variables, Actions, then run the "Deploy to GitHub Pages" workflow again.
          Running locally: copy <span className="font-mono">.env.example</span> to <span className="font-mono">.env</span> and fill it in.
        </p>
      </div>
    </div>
  );
}
