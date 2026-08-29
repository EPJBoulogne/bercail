import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { UserDetailSection } from "./UserDetailSection";
import { Breadcrumb } from "@/components/Breadcrumb";

export default async function UserDetailPage({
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
  if (me?.system_role !== "admin") redirect("/");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, email, phone, system_role, status")
    .eq("id", id)
    .single();
  if (!profile) notFound();

  const { data: membershipRows } = await supabase
    .from("department_members")
    .select("department_id, is_manager")
    .eq("user_id", id);
  const memberships = (membershipRows ?? []).map((m: any) => ({
    departmentId: m.department_id,
    isManager: m.is_manager,
  }));

  const { data: departments } = await supabase
    .from("departments")
    .select("id, name, color")
    .order("name");

  return (
    <div className="p-6 md:p-8">
      <Breadcrumb
        items={[
          { label: "Tableau de bord", href: "/" },
          { label: "Administration", href: "/admin" },
          { label: "Utilisateurs", href: "/admin/users" },
          { label: profile.name },
        ]}
      />
      <Link href="/admin/users" className="text-sm text-gray-500 mb-4 inline-block">
        ‹ Retour aux utilisateurs
      </Link>
      <h1 className="font-display text-xl font-semibold mb-6">{profile.name}</h1>
      <UserDetailSection
        userId={profile.id}
        name={profile.name}
        email={profile.email}
        phone={profile.phone}
        isAdmin={profile.system_role === "admin"}
        status={profile.status}
        departments={departments ?? []}
        memberships={memberships}
      />
    </div>
  );
}