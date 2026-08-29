import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;

webpush.setVapidDetails(
  "mailto:contact@eglisedupointdujour.fr", // même adresse que côté Next.js
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

type Timing = "day" | "2days" | "week";

const TIMING_OFFSETS: { timing: Timing; days: number; column: string; label: string }[] = [
  { timing: "day", days: 1, column: "remind_day_before", label: "demain" },
  { timing: "2days", days: 2, column: "remind_2days_before", label: "dans 2 jours" },
  { timing: "week", days: 7, column: "remind_week_before", label: "dans une semaine" },
];

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function sendReminderEmail(email: string, name: string, eventTitle: string, eventId: string, label: string) {
  const eventUrl = `https://bercail.eglise-ccpj.fr/calendrier/${eventId}`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Bercail <notifications@bercail-mail.eglise-ccpj.fr>",
      to: email,
      subject: `Rappel : ${eventTitle}`,
      html: `<p>Bonjour ${name ?? ""},</p><p>Petit rappel : vous participez à <strong>${eventTitle}</strong>, ${label}.</p><p><a href="${eventUrl}">Voir l'événement</a></p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend a refusé l'envoi : ${res.status} ${await res.text()}`);
  }
}

async function sendReminderPush(userId: string, eventTitle: string, eventId: string, label: string) {
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  for (const sub of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({
          title: "Bercail",
          body: `Rappel : ${eventTitle}, ${label}`,
          url: `/calendrier/${eventId}`,
        })
      );
    } catch (e: any) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await supabase.from("push_subscriptions").delete().eq("id", sub.id);
      }
    }
  }
}

Deno.serve(async () => {
  const results: string[] = [];

  for (const { timing, days, column, label } of TIMING_OFFSETS) {
    const targetDate = dateOffset(days);

    const { data: events, error: eventsError } = await supabase
      .from("events")
      .select(
        "id, title, event_assignments(user_id, status, profiles(name, email, reminders_enabled, reminders_push_enabled, " +
          column +
          "))"
      )
      .eq("date", targetDate);

    if (eventsError) {
      results.push(`Erreur événements (${timing}): ${eventsError.message}`);
      continue;
    }

    for (const event of events ?? []) {
      for (const assignment of (event as any).event_assignments ?? []) {
        if (assignment.status !== "accepted") continue;
        const profile = assignment.profiles;
        if (!profile || !profile[column]) continue;

        const wantsEmail = Boolean(profile.reminders_enabled && profile.email);
        const wantsPush = Boolean(profile.reminders_push_enabled);
        if (!wantsEmail && !wantsPush) continue;

        // Insertion AVANT l'envoi : si un doublon existe déjà, la
        // contrainte unique bloque ici, avant tout appel à Resend/push.
        const { error: logError } = await supabase
          .from("reminder_log")
          .insert({ user_id: assignment.user_id, event_id: (event as any).id, timing });

        if (logError) {
          if (logError.code !== "23505") {
            results.push(`Erreur log (${timing}, event ${(event as any).id}): ${logError.message}`);
          }
          continue;
        }

        if (wantsEmail) {
          try {
            await sendReminderEmail(profile.email, profile.name, (event as any).title, (event as any).id, label);
            results.push(`Email envoyé : ${profile.email} — ${(event as any).title} (${timing})`);
          } catch (e) {
            results.push(`Échec email (${timing}, ${profile.email}): ${e}`);
          }
        }

        if (wantsPush) {
          try {
            await sendReminderPush(assignment.user_id, (event as any).title, (event as any).id, label);
            results.push(`Push envoyé : ${assignment.user_id} — ${(event as any).title} (${timing})`);
          } catch (e) {
            results.push(`Échec push (${timing}, ${assignment.user_id}): ${e}`);
          }
        }
      }
    }
  }

  return new Response(JSON.stringify({ results }), {
    headers: { "Content-Type": "application/json" },
  });
});