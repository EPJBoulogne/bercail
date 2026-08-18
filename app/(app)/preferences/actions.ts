"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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

  // Un changement d'email passe par le flux sécurisé de Supabase : un
  // email de confirmation part vers la NOUVELLE adresse, et le
  // changement ne devient effectif qu'une fois ce lien cliqué. La copie
  // dans profiles.email n'est mise à jour qu'à ce moment-là (voir
  // /auth/callback), pas immédiatement ici.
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

export async function updateNashvilleMode(mode: "chords" | "nashville") {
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

export async function updateReminderTimings(timings: {
  remindDayBefore: boolean;
  remind2DaysBefore: boolean;
  remindWeekBefore: boolean;
}) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const anySelected =
    timings.remindDayBefore || timings.remind2DaysBefore || timings.remindWeekBefore;

  const { error } = await supabase
    .from("profiles")
    .update({
      remind_day_before: timings.remindDayBefore,
      remind_2days_before: timings.remind2DaysBefore,
      remind_week_before: timings.remindWeekBefore,
      reminders_enabled: anySelected,
    })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/preferences");
}