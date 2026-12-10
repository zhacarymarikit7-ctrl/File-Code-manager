import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileCode2,
  Laptop,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

interface AppDownloadModalProps {
  onClose: () => void;
}

export const AppDownloadModal: React.FC<AppDownloadModalProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<'zip' | 'launcher' | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [swActive, setSwActive] = useState<boolean | null>(null);
  const [manifestOk, setManifestOk] = useState<boolean | null>(null);

  const originUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-dev-k74jyljjwpxhohuxpyabub-559354627092.asia-northeast1.run.app';

  const directDownloadUrl = `${originUrl}/api/app/download`;
  const launcherDownloadUrl = `${originUrl}/api/app/download?format=launcher`;

  useEffect(() => {
    let active = true;
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          if (active) setSwActive(regs.length > 0);
        })
        .catch(() => {
          if (active) setSwActive(false);
        });
    } else {
      setSwActive(false);
    }

    fetch('/manifest.webmanifest')
      .then((res) => {
        if (active) setManifestOk(res.ok);
      })
      .catch(() => {
        if (active) setManifestOk(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard?.writeText(directDownloadUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const triggerRealDownload = async (mode: 'zip' | 'launcher') => {
    setDownloading(mode);
    setDownloadFeedback(null);
    const endpoint =
      mode === 'zip' ? '/api/app/download' : '/api/app/download?format=launcher';
    const fileName =
      mode === 'zip'
        ? 'File-Code-Manager-App.zip'
        : 'File-Code-Manager-Launcher.html';
    try {
      const res = await fetch(endpoint);
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      setDownloadFeedback(`Downloaded ${fileName} cleanly.`);
    } catch (err) {
      setDownloadFeedback(
        err instanceof Error
          ? `Download error: ${err.message}`
          : 'Unable to download package right now.',
      );
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-download-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-[#2A313C] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5C451] text-[#0D1117] font-mono text-sm font-bold shrink-0">
              CV
            </div>
            <div>
              <h3
                id="app-download-title"
                className="font-display text-base font-bold text-slate-900 dark:text-[#E6EDF3]"
              >
                Download & Install CodeVault
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E]">
                Direct App Package (.ZIP), Launcher (.HTML) & Official PWA Install
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 dark:text-[#8B949E] hover:bg-slate-100 dark:hover:bg-[#1C2128] hover:text-slate-700 dark:hover:text-[#E6EDF3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Direct Workable File Downloads */}
          <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] whitespace-nowrap">
                Direct Download Link
              </span>
              <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-[#8B949E] whitespace-nowrap">
                {manifestOk === true
                  ? 'Verified PWA Manifest'
                  : manifestOk === false
                    ? 'Manifest Unavailable'
                    : 'Checking Manifest'}
                {' · '}
                {swActive === true
                  ? 'Offline Cache Active'
                  : 'Standard Web Ready'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={directDownloadUrl}
                aria-label="Direct app package download link"
                className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] px-3 py-2 font-mono text-xs text-slate-700 dark:text-[#E6EDF3] select-all"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Link
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void triggerRealDownload('zip')}
                disabled={downloading !== null}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5C451] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:brightness-105 transition-all whitespace-nowrap shrink-0"
              >
                <FileArchive className="w-3.5 h-3.5" aria-hidden="true" />
                {downloading === 'zip'
                  ? 'Preparing ZIP...'
                  : 'Download App Package (.ZIP)'}
              </button>

              <button
                type="button"
                onClick={() => void triggerRealDownload('launcher')}
                disabled={downloading !== null}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                {downloading === 'launcher'
                  ? 'Preparing...'
                  : 'Download Quick Launcher (.HTML)'}
              </button>

              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C451]/40 bg-[#F5C451]/15 px-3.5 py-2 text-xs font-semibold text-[#9a6b00] dark:text-[#F5C451] hover:bg-[#F5C451]/25 whitespace-nowrap shrink-0"
                >
                  <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
                  Install Browser App
                </button>
              )}
            </div>

            {downloadFeedback && (
              <p
                role="status"
                className="text-xs font-medium text-emerald-400"
              >
                {downloadFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              <a
                href={launcherDownloadUrl}
                download="File-Code-Manager-Launcher.html"
                className="inline-flex items-center gap-1 font-medium text-[#9a6b00] dark:text-[#F5C451] hover:underline whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Direct Launcher Link
              </a>
              <a
                href={`${originUrl}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-[#8B949E] hover:text-[#E6EDF3] hover:underline whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Open App in New Tab
              </a>
              <a
                href="/manifest.webmanifest"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-[#8B949E] hover:text-[#E6EDF3] hover:underline whitespace-nowrap"
              >
                <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                manifest.webmanifest
              </a>
            </div>
          </div>

          {/* Platform Install Guides */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-[#E6EDF3]">
                <Laptop className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
                Windows & macOS
              </div>
              <p className="text-slate-600 dark:text-[#8B949E] leading-relaxed">
                Click <strong className="text-slate-900 dark:text-[#E6EDF3]">Download App Package (.ZIP)</strong> for full source + launcher, or open the app in Chrome/Edge and install via the address bar.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-[#E6EDF3]">
                <Smartphone className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
                Android & iOS Mobile
              </div>
              <p className="text-slate-600 dark:text-[#8B949E] leading-relaxed">
                {isIOS
                  ? 'Tap Share in Safari and choose Add to Home Screen for full standalone access.'
                  : 'Download Quick Launcher (.HTML) or tap Browser Menu -> Install App / Add to Home Screen.'}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-[#8B949E] leading-relaxed">
            Packages contain verified source code, database schema, custom backdrop assets, and the HTTPS app launcher—zero third-party executables.
          </p>
        </div>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstalled } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  if (isInstalled) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-transparent px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#E6EDF3] hc:text-white hover:border-[#F5C451]/60 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
        Download App
      </button>

      {showModal && <AppDownloadModal onClose={() => setShowModal(false)} />}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-[#F5C451] bg-[#161B22] px-3 py-2 text-xs font-medium text-[#F5C451] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
      Offline Mode — Viewing cached workspace files.
    </div>
  );
};
