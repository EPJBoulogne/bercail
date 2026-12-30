"use server";
import { revalidatePath } from "next/cache";
import type { ChordDisplayMode } from "@/lib/chordDisplay";
import { createClient } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push";

export async function updateAccount(formData: FormData) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;
  const currentEmail = claimsData.claims.email as string;

  const name = (formData.get("name") as string)?.trim();
  const phone = (formData.get("phone") as string)?.trim();
  const email = (formData.get("email") as string)?.trim();
  if (!name) throw new Error("Le nom est requis.");

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ name, phone: phone || null })
    .eq("id", userId);
  if (profileError) throw new Error(profileError.message);

  let emailChangeRequested = false;
  if (email && email !== currentEmail) {
    const { error: emailError } = await supabase.auth.updateUser({ email });
    if (emailError) throw new Error(emailError.message);
    emailChangeRequested = true;
  }

  revalidatePath("/preferences");
  return { emailChangeRequested };
}

export async function updateReminders(enabled: boolean) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({ reminders_enabled: enabled })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function updateRemindersPush(enabled: boolean) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({ reminders_push_enabled: enabled })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function updateDefaultDepartment(departmentId: string) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({ default_department_id: departmentId || null })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function updateNashvilleMode(mode: ChordDisplayMode) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({ nashville_display_mode: mode })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function updateNotifyOnInvite(enabled: boolean) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({ notify_on_invite: enabled })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function updateNotifyOnInvitePush(enabled: boolean) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({ notify_on_invite_push: enabled })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function updateReminderTimings(timings: {
  remindDayBefore: boolean;
  remind2DaysBefore: boolean;
  remindWeekBefore: boolean;
}) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase
    .from("profiles")
    .update({
      remind_day_before: timings.remindDayBefore,
      remind_2days_before: timings.remind2DaysBefore,
      remind_week_before: timings.remindWeekBefore,
    })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}

export async function savePushSubscription(subscription: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    { onConflict: "endpoint" }
  );
  if (error) throw new Error(error.message);
}

export async function deletePushSubscription(endpoint: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

export async function sendTestPush() {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const result = await sendPushToUser(userId, {
    title: "Bercail",
    body: "Ceci est une notification de test.",
    url: "/",
  });

  if (result.sent === 0) {
    throw new Error("Aucun abonnement push actif trouvé pour cet appareil.");
  }
  return result;
}