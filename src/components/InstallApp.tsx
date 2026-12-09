import { useState } from 'react';
import { Download, X, Share, PlusSquare } from 'lucide-react';
import { useInstallApp } from '@/lib/pwa';

const DISMISS_KEY = 'reapbw_install_dismissed';

function wasDismissed() {
  try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
}

/** Small bar at the bottom of the screen inviting the member to install the app. */
export function InstallBanner() {
  const { available, needsIosSteps, install } = useInstallApp();
  const [dismissed, setDismissed] = useState(wasDismissed);

  if (!available || dismissed) return null;

  function close() {
    setDismissed(true);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
  }

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-4 sm:max-w-sm z-40">
      <div className="rounded-2xl p-4 shadow-2xl border border-white/10 text-white flex items-start gap-3" style={{ backgroundColor: '#0d1b2e' }}>
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="w-11 h-11 rounded-xl flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm">Install the ReapBW app</p>
          {needsIosSteps ? (
            <p className="text-xs text-white/70 mt-1 leading-relaxed">
              Tap <Share size={12} className="inline -mt-0.5" /> <span className="font-semibold">Share</span>, then{' '}
              <PlusSquare size={12} className="inline -mt-0.5" /> <span className="font-semibold">Add to Home Screen</span>.
            </p>
          ) : (
            <>
              <p className="text-xs text-white/70 mt-1">Open it from your home screen, like any other app.</p>
              <button onClick={install}
                className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors">
                <Download size={14} /> Install
              </button>
            </>
          )}
        </div>
        <button onClick={close} aria-label="Close" className="text-white/50 hover:text-white p-1 -mr-1 -mt-1"><X size={18} /></button>
      </div>
    </div>
  );
}

/** "Install app" link for the footer. Shows nothing if the app is already installed or cannot be installed. */
export function InstallLink({ className = '' }: { className?: string }) {
  const { available, needsIosSteps, install } = useInstallApp();
  if (!available) return null;
  return (
    <button onClick={needsIosSteps ? () => alert('On iPhone: tap the Share button, then "Add to Home Screen".') : install}
      className={`inline-flex items-center gap-1.5 ${className}`}>
      <Download size={14} /> Install app
    </button>
  );
}
