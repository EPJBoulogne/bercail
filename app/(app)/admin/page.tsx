import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Breadcrumb } from "@/components/Breadcrumb";

const colorClasses: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  blue: "bg-blue",
  violet: "bg-violet",
  teal: "bg-teal",
  fuchsia: "bg-fuchsia",
};

export default async function AdminHubPage() {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const { data: me } = await supabase
    .from("profiles")
    .select("system_role")
    .eq("id", userId)
    .single();

  if (me?.system_role !== "admin" && me?.system_role !== "dept_manager") redirect("/");

  if (me.system_role === "admin") {
    const { count: pendingCount } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");

    const { count: usersCount } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "active");

    const { data: departments } = await supabase
      .from("departments")
      .select("id, department_members(count)");
    const departmentsCount = departments?.length ?? 0;
    
    return (
      <div className="p-6 md:p-8">
        <Breadcrumb items={[{ label: "Tableau de bord", href: "/" }, { label: "Administration" }]} />
        <h1 className="font-display text-xl font-semibold mb-1">Administration</h1>
        <p className="text-sm text-gray-500 mb-6">Gestion des comptes et de l&apos;organisation.</p>

        <div className="flex flex-col gap-3 max-w-md">
          <Link
            href="/admin/pending"
            className={`bg-white border rounded-lg p-4 flex items-center justify-between hover:border-accent ${
              (pendingCount ?? 0) > 0 ? "border-accent" : "border-gray-200"
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">Comptes en attente</span>
                {(pendingCount ?? 0) > 0 && (
                  <span className="text-[11px] bg-accent text-white rounded-full px-2 py-0.5 font-semibold">
                    {pendingCount}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                {(pendingCount ?? 0) > 0
                  ? `${pendingCount} demande(s) à valider`
                  : "Aucune demande en attente"}
              </p>
            </div>
            <span className="text-gray-300">›</span>
          </Link>

          <Link
            href="/admin/users"
            className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between hover:border-accent"
          >
            <div>
              <p className="text-sm font-semibold">Utilisateurs</p>
              <p className="text-xs text-gray-400 mt-0.5">{usersCount ?? 0} membre(s) actif(s)</p>
            </div>
            <span className="text-gray-300">›</span>
          </Link>

          <Link
            href="/admin/departments"
            className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between hover:border-accent"
          >
            <div>
              <p className="text-sm font-semibold">Départements</p>
              <p className="text-xs text-gray-400 mt-0.5">{departmentsCount} département(s)</p>
            </div>
            <span className="text-gray-300">›</span>
          </Link>
        </div>
      </div>
    );
  }

  // Responsable de département (pas admin) : uniquement ses départements.
  const { data: myManagedDepartments } = await supabase
    .from("department_members")
    .select("departments(id, name, color)")
    .eq("user_id", userId)
    .eq("is_manager", true);

  const managed = (myManagedDepartments ?? []).map((m: any) => m.departments).filter(Boolean);

  if (managed.length === 0) redirect("/");
  if (managed.length === 1) redirect(`/admin/departments/${managed[0].id}`);

  return (
    <div className="p-6 md:p-8">
      <Breadcrumb items={[{ label: "Tableau de bord", href: "/" }, { label: "Administration" }]} />
      <h1 className="font-display text-xl font-semibold mb-1">Mes départements</h1>
      <p className="text-sm text-gray-500 mb-6">Départements dont vous êtes responsable.</p>

      <div className="flex flex-col gap-3 max-w-md">
        {managed.map((d: any) => (
          <Link
            key={d.id}
            href={`/admin/departments/${d.id}`}
            className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between hover:border-accent"
          >
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${colorClasses[d.color] ?? colorClasses.accent}`} />
              <span className="text-sm font-semibold">{d.name}</span>
            </div>
            <span className="text-gray-300">›</span>
          </Link>
        ))}
      </div>
    </div>
  );
}