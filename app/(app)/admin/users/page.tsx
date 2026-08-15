import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateUserModal } from "@/components/CreateUserModal";
import { Breadcrumb } from "@/components/Breadcrumb";
import { UsersList } from "@/components/UsersList";

export default async function AdminUsersPage() {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;
  const { data: me } = await supabase
    .from("profiles")
    .select("system_role")
    .eq("id", userId)
    .single();
  if (me?.system_role !== "admin") redirect("/");

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name, system_role, status, department_members(departments(name))")
    .order("name");

  const { data: departments } = await supabase
    .from("departments")
    .select("id, name")
    .order("name");

  const users = (profiles ?? []).map((p: any) => ({
    id: p.id,
    name: p.name,
    system_role: p.system_role,
    status: p.status,
    departmentNames: (p.department_members ?? [])
      .map((m: any) => m.departments?.name)
      .filter(Boolean)
      .join(", "),
  }));

  return (
    <div className="p-6 md:p-8">
      <Breadcrumb items={[{ label: "Tableau de bord", href: "/" }, { label: "Administration", href: "/admin" }, { label: "Utilisateurs" }]} />      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold mb-1">
            Gestion des utilisateurs
          </h1>
          <p className="text-sm text-gray-500">
            Droits, département, statut du compte.
          </p>
        </div>
        <CreateUserModal departments={departments ?? []} />
      </div>
      <UsersList users={users} />
    </div>
  );
}