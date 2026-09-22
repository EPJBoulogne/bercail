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
  const rawDepartment = (formData.get("departmentId") as string) ?? "";
  const rawNote = ((formData.get("note") as string) ?? "").trim();

  if (!startDate || !endDate) throw new Error("Les deux dates sont requises.");
  if (endDate < startDate) throw new Error("La date de fin doit être après la date de début.");

  // Chaîne vide = indisponibilité générale. Sinon on vérifie que la personne
  // appartient bien au département visé : la policy RLS actuelle autorise
  // n'importe quelle valeur dès lors que user_id correspond.
  let departmentId: string | null = rawDepartment === "" ? null : rawDepartment;
  if (departmentId) {
    const { data: membership } = await supabase
      .from("department_members")
      .select("department_id")
      .eq("user_id", userId)
      .eq("department_id", departmentId)
      .maybeSingle();
    if (!membership) throw new Error("Vous n'appartenez pas à ce département.");
  }

  const { data, error } = await supabase
    .from("unavailability")
    .insert({
      user_id: userId,
      start_date: startDate,
      end_date: endDate,
      department_id: departmentId,
    })
    .select("id, start_date, end_date, department_id")
    .single();
  if (error) throw new Error(error.message);

  if (rawNote) {
    const { error: noteError } = await supabase
      .from("unavailability_notes")
      .insert({ unavailability_id: data.id, note: rawNote });
    // La période est déjà enregistrée : on le signale sans la supprimer,
    // pour que la personne puisse simplement réessayer le message.
    if (noteError) {
      revalidatePath("/disponibilite");
      throw new Error(
        "La période a bien été enregistrée, mais le message n'a pas pu être ajouté."
      );
    }
  }

  revalidatePath("/disponibilite");
  return { ...data, note: rawNote || null };
}

export async function deleteUnavailability(id: string) {
  const supabase = await createClient();
  // Le message éventuel part avec, via on delete cascade.
  const { error } = await supabase.from("unavailability").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/disponibilite");
}