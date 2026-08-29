"use client";

import { useEffect, useState } from "react";

const INSTALLED_KEY_UNUSED = null; // conservé pour mémoire : décision prise de ne pas persister l'état d'installation

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as any).standalone === true
  );
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
}

function iosNonSafariBrowserName(): string | null {
  const ua = navigator.userAgent;
  if (/CriOS/i.test(ua)) return "Chrome";
  if (/FxiOS/i.test(ua)) return "Firefox";
  if (/EdgiOS/i.test(ua)) return "Edge";
  if (/OPiOS|OPT\//i.test(ua)) return "Opera";
  return null;
}

export function InstallPrompt() {
  const [installed, setInstalled] = useState(true);
  const [ios, setIos] = useState(false);
  const [nonSafariName, setNonSafariName] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());

    const onIOS = isIOS();
    setIos(onIOS);
    if (onIOS) setNonSafariName(iosNonSafariBrowserName());

    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e);
    }
    function handleAppInstalled() {
      setInstalled(true);
      setDeferredPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Se déclenche au moment précis où la carte devient réellement affichable
  // (ios déterminé, ou deferredPrompt reçu) — pas sur un délai fixe depuis
  // le montage, qui pouvait tomber avant que la carte n'existe dans le DOM.
  useEffect(() => {
    if (installed || dismissed) return;
    const willRender = ios || !!deferredPrompt;
    if (!willRender) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setVisible(true);
      return;
    }
    const raf1 = requestAnimationFrame(() => {
      const raf2 = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf2);
    });
    return () => cancelAnimationFrame(raf1);
  }, [installed, dismissed, ios, deferredPrompt]);

  if (installed || dismissed) return null;

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }

  const transitionClasses = `transition-all duration-300 ease-out ${
    visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-8"
  }`;

  if (ios) {
    return (
      <div
        className={`bg-accent-soft border border-accent rounded-lg p-4 flex items-start gap-3 ${transitionClasses}`}
      >
        <div className="min-w-0">
          <p className="text-sm font-medium mb-1">Installer Bercail sur cet iPhone</p>
          {nonSafariName ? (
            <p className="text-xs text-gray-500">
              Ouvrez cette page dans <strong>Safari</strong> (pas {nonSafariName}), puis appuyez sur{" "}
              <strong>Partager</strong> → <strong>Sur l&apos;écran d&apos;accueil</strong>. C&apos;est
              nécessaire pour recevoir les notifications push — les autres navigateurs ne le permettent
              pas sur iPhone.
            </p>
          ) : (
            <p className="text-xs text-gray-500">
              Appuyez sur <strong>Partager</strong> puis <strong>Sur l&apos;écran d&apos;accueil</strong>.
              Si vous êtes sur Brave, cette option n&apos;existe pas encore sur iPhone — utilisez Safari à
              la place.
            </p>
          )}
        </div>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Fermer"
          className="text-gray-300 flex-shrink-0"
        >
          ✕
        </button>
      </div>
    );
  }

  if (!deferredPrompt) return null;

  return (
    <div
      className={`bg-accent-soft border border-accent rounded-lg p-4 flex items-center justify-between gap-3 ${transitionClasses}`}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">Installer Bercail</p>
        <p className="text-xs text-gray-500">Accès rapide depuis votre écran d&apos;accueil.</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={handleInstallClick}
          className="bg-accent text-white text-sm rounded-md px-3 py-1.5"
        >
          Installer
        </button>
        <button onClick={() => setDismissed(true)} aria-label="Fermer" className="text-gray-300">
          ✕
        </button>
      </div>
    </div>
  );
}