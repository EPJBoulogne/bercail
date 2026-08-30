"use client";

import { ToggleSwitch } from "@/components/ToggleSwitch";
import { savePushSubscription, deletePushSubscription, sendTestPush } from "@/app/(app)/preferences/actions";
import { useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushToggle({
  supported,
  installed,
  subscribed,
  permissionDenied,
  ready,
  setSubscribed,
}: {
  supported: boolean;
  installed: boolean;
  subscribed: boolean;
  permissionDenied: boolean;
  ready: boolean;
  setSubscribed: (v: boolean) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(permissionDenied);
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  async function handleToggle(checked: boolean) {
    setError(null);
    setPending(true);
    try {
      if (checked) {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setDenied(permission === "denied");
          setSubscribed(false);
          return;
        }
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string
          ),
        });
        await savePushSubscription(subscription.toJSON() as any);
        setSubscribed(true);
      } else {
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
          const endpoint = existing.endpoint;
          await existing.unsubscribe();
          await deletePushSubscription(endpoint);
        }
        setSubscribed(false);
      }
    } catch (e: any) {
      setError(e.message ?? "Une erreur est survenue.");
    } finally {
      setPending(false);
    }
  }

  async function handleTestPush() {
    setTestResult(null);
    setTestSending(true);
    try {
      await sendTestPush();
      setTestResult("Envoyé — vérifie tes notifications.");
    } catch (e: any) {
      setTestResult(e.message ?? "Échec de l'envoi.");
    } finally {
      setTestSending(false);
    }
  }

  if (!ready) return null;

  if (!supported) {
    return (
      <ToggleSwitch
        name="pushDeviceEnabled"
        defaultChecked={false}
        disabled
        label="Notifications push sur cet appareil"
        description="Non pris en charge par ce navigateur."
      />
    );
  }

  if (!installed) {
    return (
      <ToggleSwitch
        name="pushDeviceEnabled"
        defaultChecked={false}
        disabled
        label="Notifications push sur cet appareil"
        description="Installez d'abord Bercail sur cet écran d'accueil."
      />
    );
  }

  return (
    <div>
      <ToggleSwitch
        name="pushDeviceEnabled"
        defaultChecked={subscribed}
        disabled={pending}
        label="Notifications push sur cet appareil"
        description={
          denied ? "Bloqué dans les réglages du navigateur — à autoriser manuellement." : undefined
        }
        onChange={handleToggle}
      />
      {error && <p className="text-xs text-danger mt-1">{error}</p>}
      {subscribed && (
        <div className="mt-2">
          <button
            type="button"
            onClick={handleTestPush}
            disabled={testSending}
            className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 disabled:opacity-60"
          >
            {testSending ? "…" : "Envoyer un test"}
          </button>
          {testResult && <p className="text-[11px] text-gray-500 mt-1">{testResult}</p>}
        </div>
      )}
    </div>
  );
}