"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addUnavailability(formData: FormData) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const startDate = formData.get("startDate") as string;
  const endDate = formData.get("endDate") as string;
  if (!startDate || !endDate) throw new Error("Les deux dates sont requises.");
  if (endDate < startDate) throw new Error("La date de fin doit être après la date de début.");
  const { data, error } = await supabase
    .from("unavailability")
    .insert({ user_id: userId, start_date: startDate, end_date: endDate })
    .select("id, start_date, end_date")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/disponibilite");
  return data;
}

export async function deleteUnavailability(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("unavailability").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/disponibilite");
}