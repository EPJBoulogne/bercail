import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DepartmentDetailSection } from "./DepartmentDetailSection";
import { Breadcrumb } from "@/components/Breadcrumb";

export default async function DepartmentDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const { data: me } = await supabase
    .from("profiles")
    .select("system_role")
    .eq("id", userId)
    .single();
  const isAdmin = me?.system_role === "admin";

  const { data: myMembership } = await supabase
    .from("department_members")
    .select("is_manager")
    .eq("department_id", id)
    .eq("user_id", userId)
    .maybeSingle();
  const canManage = isAdmin || myMembership?.is_manager === true;

  if (!canManage) redirect("/");

  const { data: department } = await supabase
    .from("departments")
    .select("id, name, color, is_worship, shares_assignments, default_location_id")
    .eq("id", id)
    .single();
  if (!department) notFound();

  const { data: memberRows } = await supabase
    .from("department_members")
    .select("user_id, is_manager, profiles(id, name)")
    .eq("department_id", id);
  const members = (memberRows ?? [])
    .map((m: any) => ({
      id: m.profiles?.id,
      name: m.profiles?.name,
      isManager: m.is_manager,
    }))
    .filter((m) => m.id);

  const { data: roleRows } = await supabase
    .from("department_roles")
    .select("id, title")
    .eq("department_id", id);
  const roles = roleRows ?? [];

  const { data: allProfiles } = await supabase
    .from("profiles")
    .select("id, name")
    .eq("status", "active")
    .order("name");
    
      const { data: locationsRaw } = await supabase
    .from("locations")
    .select("id, name, address, map_link")
    .eq("archived", false)
    .order("name");

  return (
    <div className="p-6 md:p-8">
        <Breadcrumb
      items={
        isAdmin
          ? [
              { label: "Tableau de bord", href: "/" },
              { label: "Administration", href: "/admin" },
              { label: "Départements", href: "/admin/departments" },
              { label: department.name },
            ]
          : [
              { label: "Tableau de bord", href: "/" },
              { label: "Administration", href: "/admin" },
              { label: department.name },
            ]
      }
    />
     <Link href={isAdmin ? "/admin/departments" : "/admin"} className="text-sm text-gray-500 mb-4 inline-block">
      ‹ Retour
      </Link>
      <h1 className="font-display text-xl font-semibold mb-6">{department.name}</h1>
       <DepartmentDetailSection
        departmentId={department.id}
        name={department.name}
        color={department.color}
        isWorship={department.is_worship}
        sharesAssignments={department.shares_assignments ?? false}
        defaultLocationId={department.default_location_id ?? null}
        locations={locationsRaw ?? []}
        members={members as any}
        roles={roles}
        allProfiles={allProfiles ?? []}
        isAdmin={isAdmin}
        canManage={canManage}
      />
    </div>
  );
}