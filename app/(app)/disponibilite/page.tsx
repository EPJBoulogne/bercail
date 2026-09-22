import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DisponibiliteSection } from "./DisponibiliteSection";

// Le message est embarqué depuis unavailability_notes : la policy RLS filtre
// déjà les lignes interdites, donc une note absente du résultat signifie que
// la personne connectée n'a pas le droit de la lire. Aucun filtrage à refaire
// côté client. PostgREST renvoie l'embed tantôt en objet, tantôt en tableau.
function extractNote(raw: any): string | null {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw[0]?.note ?? null;
  return raw.note ?? null;
}

export default async function DisponibilitePage() {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const { data: me } = await supabase
    .from("profiles")
    .select("default_department_id")
    .eq("id", userId)
    .single();

  const { data: myMemberships } = await supabase
    .from("department_members")
    .select("department_id, departments(id, name, color)")
    .eq("user_id", userId);
  const myDepartments = (myMemberships ?? [])
    .map((m: any) => m.departments)
    .filter(Boolean);

  const { data: allDepartments } = await supabase
    .from("departments")
    .select("id, name, color");
  const departmentById = new Map<string, { id: string; name: string; color: string }>();
  (allDepartments ?? []).forEach((d: any) => departmentById.set(d.id, d));

  const { data: mineRaw } = await supabase
    .from("unavailability")
    .select("id, start_date, end_date, department_id, unavailability_notes(note)")
    .eq("user_id", userId)
    .order("start_date");

  const mine = (mineRaw ?? []).map((u: any) => ({
    id: u.id,
    start_date: u.start_date,
    end_date: u.end_date,
    department_id: u.department_id,
    note: extractNote(u.unavailability_notes),
  }));

  const { data: teamRaw } = await supabase
    .from("unavailability")
    .select(
      "id, start_date, end_date, user_id, department_id, profiles(name), unavailability_notes(note)"
    )
    .neq("user_id", userId)
    .order("start_date");

  const { data: allMemberships } = await supabase
    .from("department_members")
    .select("user_id, department_id, departments(id, name, color)");

  const membershipsByUser = new Map<string, { id: string; name: string; color: string }[]>();
  (allMemberships ?? []).forEach((m: any) => {
    if (!m.departments) return;
    const list = membershipsByUser.get(m.user_id) ?? [];
    list.push(m.departments);
    membershipsByUser.set(m.user_id, list);
  });

  const team = (teamRaw ?? []).map((u: any) => ({
    id: u.id,
    start_date: u.start_date,
    end_date: u.end_date,
    userId: u.user_id,
    name: u.profiles?.name ?? "?",
    departments: membershipsByUser.get(u.user_id) ?? [],
    department: u.department_id ? departmentById.get(u.department_id) ?? null : null,
    note: extractNote(u.unavailability_notes),
  }));

  return (
    <DisponibiliteSection
      initialMine={mine}
      team={team}
      myDepartments={myDepartments}
      defaultDepartmentId={me?.default_department_id ?? null}
      todayStr={todayStr}
    />
  );
}