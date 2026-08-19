import React, { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

export default function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // 1. Do not show if the app is already installed and opened as standalone
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;

    if (isStandalone) return;

    // 2. Listen for native browser install eligibility
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handler);

    // 3. Hide banner automatically once installation completes
    const appInstalledHandler = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };
    window.addEventListener("appinstalled", appInstalledHandler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", appInstalledHandler);
    };
  }, []);

  if (!visible) return null;

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      setVisible(false);
    }
  };

  const dismiss = () => {
    setVisible(false);
  };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 no-print w-[92%] max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="bg-ledger-maroon text-white rounded-lg shadow-2xl px-4 py-3 flex items-center gap-3 border border-white/10">
        <div className="w-9 h-9 rounded bg-ledger-gold flex items-center justify-center shrink-0 shadow-sm">
          <Download size={18} className="text-ledger-maroon font-bold" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-white">Install ShivShakti App</div>
          <div className="text-xs text-white/70">
            Use offline on your desktop or mobile home screen.
          </div>
        </div>
        <button
          onClick={install}
          className="bg-ledger-gold hover:bg-[#d4a843] text-ledger-maroon text-xs font-bold px-3.5 py-1.5 rounded-md whitespace-nowrap shadow-sm transition"
        >
          Install
        </button>
        <button
          onClick={dismiss}
          className="text-white/60 hover:text-white shrink-0 p-1 transition-colors"
          title="Dismiss"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}