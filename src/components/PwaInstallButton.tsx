'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const INSTALLED_STORAGE_KEY = 'vektra_pwa_installed';

export function PwaInstallButton() {
  const [isStandalone, setIsStandalone] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const standaloneMatch =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;

    if (standaloneMatch) {
      setIsStandalone(true);
      return;
    }

    const storedInstalled = window.localStorage.getItem(INSTALLED_STORAGE_KEY) === 'true';
    if (storedInstalled) {
      setIsInstalled(true);
    }

    const navWithRelated = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<{ id?: string }[]>;
    };
    if (typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (apps && apps.length > 0) {
            setIsInstalled(true);
            window.localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
          }
        })
        .catch(() => {});
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      window.localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const displayModeQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsStandalone(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    displayModeQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      displayModeQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  if (isStandalone) {
    return null;
  }

  if (isInstalled) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 opacity-85 cursor-not-allowed"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>Sudah Diinstal</span>
      </button>
    );
  }

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      window.localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  return (
    <button
      type="button"
      onClick={handleInstallClick}
      disabled={!deferredPrompt}
      title={
        deferredPrompt
          ? 'Install Vektra sebagai aplikasi'
          : 'Buka di Chrome/Edge untuk menginstall PWA'
      }
      className="inline-flex items-center gap-2 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <Download className="h-3.5 w-3.5" />
      <span>Install Aplikasi</span>
    </button>
  );
}
