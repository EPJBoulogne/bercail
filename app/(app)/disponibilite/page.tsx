import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DisponibiliteSection } from "./DisponibiliteSection";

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

  const { data: mineRaw } = await supabase
    .from("unavailability")
    .select("id, start_date, end_date")
    .eq("user_id", userId)
    .order("start_date");

  const { data: teamRaw } = await supabase
    .from("unavailability")
    .select("id, start_date, end_date, user_id, profiles(name)")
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
  }));

  return (
    <DisponibiliteSection
      initialMine={mineRaw ?? []}
      team={team}
      myDepartments={myDepartments}
      defaultDepartmentId={me?.default_department_id ?? null}
      todayStr={todayStr}
    />
  );
}