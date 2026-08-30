import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;

webpush.setVapidDetails(
  "mailto:contact@eglisedupointdujour.fr",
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

const INVITE_NUDGE_DAYS_BEFORE = 2;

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

async function sendInviteNudgeEmail(email: string, name: string, eventTitle: string, eventId: string) {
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
      subject: `Invitation en attente : ${eventTitle}`,
      html: `<p>Bonjour ${name ?? ""},</p><p>Vous avez été invité(e) à <strong>${eventTitle}</strong>, dans 2 jours, et vous n'avez pas encore répondu.</p><p><a href="${eventUrl}">Répondre à l'invitation</a></p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend a refusé l'envoi : ${res.status} ${await res.text()}`);
  }
}

async function sendPushToUser(userId: string, payload: { title: string; body: string; url: string }) {
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  for (const sub of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload)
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

  // --- Rappels classiques (événements acceptés) ---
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
            await sendPushToUser(assignment.user_id, {
              title: "Bercail",
              body: `Rappel : ${(event as any).title}, ${label}`,
              url: `/calendrier/${(event as any).id}`,
            });
            results.push(`Push envoyé : ${assignment.user_id} — ${(event as any).title} (${timing})`);
          } catch (e) {
            results.push(`Échec push (${timing}, ${assignment.user_id}): ${e}`);
          }
        }
      }
    }
  }

  // --- Relance des invitations sans réponse, 2 jours avant l'événement ---
  // Rattachée au scope "Invitation" (notify_on_invite / notify_on_invite_push),
  // pas au scope "Rappel" — ce n'est pas un rappel d'un engagement confirmé,
  // c'est la suite logique de l'invitation initiale.
  const inviteNudgeDate = dateOffset(INVITE_NUDGE_DAYS_BEFORE);

  const { data: pendingEvents, error: pendingEventsError } = await supabase
    .from("events")
    .select(
      "id, title, event_assignments(user_id, status, profiles(name, email, notify_on_invite, notify_on_invite_push))"
    )
    .eq("date", inviteNudgeDate);

  if (pendingEventsError) {
    results.push(`Erreur événements (relance invitation): ${pendingEventsError.message}`);
  } else {
    for (const event of pendingEvents ?? []) {
      for (const assignment of (event as any).event_assignments ?? []) {
        if (assignment.status !== "invited") continue;
        const profile = assignment.profiles;
        if (!profile) continue;

        const wantsEmail = Boolean(profile.notify_on_invite && profile.email);
        const wantsPush = Boolean(profile.notify_on_invite_push);
        if (!wantsEmail && !wantsPush) continue;

        // Réutilise la clé "2days" du log : au moment où le cron tourne,
        // une invitation est soit "invited" soit "accepted", jamais les
        // deux — pas de collision réelle possible avec le rappel classique.
        const { error: logError } = await supabase
          .from("reminder_log")
          .insert({ user_id: assignment.user_id, event_id: (event as any).id, timing: "2days" });

        if (logError) {
          if (logError.code !== "23505") {
            results.push(`Erreur log (relance invitation, event ${(event as any).id}): ${logError.message}`);
          }
          continue;
        }

        if (wantsEmail) {
          try {
            await sendInviteNudgeEmail(profile.email, profile.name, (event as any).title, (event as any).id);
            results.push(`Relance email : ${profile.email} — ${(event as any).title}`);
          } catch (e) {
            results.push(`Échec relance email (${profile.email}): ${e}`);
          }
        }

        if (wantsPush) {
          try {
            await sendPushToUser(assignment.user_id, {
              title: "Bercail",
              body: `Vous n'avez pas encore répondu à l'invitation « ${(event as any).title} » (dans 2 jours)`,
              url: `/calendrier/${(event as any).id}`,
            });
            results.push(`Relance push : ${assignment.user_id} — ${(event as any).title}`);
          } catch (e) {
            results.push(`Échec relance push (${assignment.user_id}): ${e}`);
          }
        }
      }
    }
  }

  return new Response(JSON.stringify({ results }), {
    headers: { "Content-Type": "application/json" },
  });
});