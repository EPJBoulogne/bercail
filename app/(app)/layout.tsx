import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { AccountMenu } from "@/components/AccountMenu";
import { PageBanner } from "@/components/PageBanner";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // [PERF] instrumentation temporaire — à retirer après mesure
  const tStart = Date.now();

  const supabase = await createClient();
  const tClient = Date.now();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const tClaims = Date.now();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const [{ data: profile }, { data: memberships }, { data: managerRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("name, system_role, status")
      .eq("id", userId)
      .single(),
    supabase
      .from("department_members")
      .select("departments(is_worship)")
      .eq("user_id", userId),
    supabase
      .from("department_members")
      .select("department_id")
      .eq("user_id", userId)
      .eq("is_manager", true)
      .limit(1),
      ]);
  const tParallel = Date.now();

  if (!profile || profile.status !== "active") redirect("/en-attente");

  const isWorshipMember =
    profile.system_role === "admin" ||
    (memberships ?? []).some((m: any) => m.departments?.is_worship);

  const canAccessAdminHub =
    profile.system_role === "admin" || (managerRows ?? []).length > 0;

  let pendingCount = 0;
  if (profile.system_role === "admin") {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    pendingCount = count ?? 0;
  }
  const tPending = Date.now();

  // [PERF] instrumentation temporaire — à retirer après mesure
  console.log(
    `[perf] LAYOUT | createClient=${tClient - tStart}ms | getClaims=${tClaims - tClient}ms | 3-requetes-paralleles=${tParallel - tClaims}ms | pendingCount=${tPending - tParallel}ms | total=${tPending - tStart}ms | START=${tStart} END=${tPending}`
  );

  return (
    <>
      <PageBanner />
      <div className="min-h-screen flex flex-col md:flex-row">
        <Sidebar isWorshipMember={isWorshipMember} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="flex items-center gap-3 px-6 py-3 border-b border-gray-200 bg-white">
            <Link
              href="/"
              className="md:hidden font-display text-base font-semibold text-ink"
            >
              Bercail<span className="text-accent">.</span>
            </Link>
            <div className="ml-auto">
              <AccountMenu
                name={profile.name}
                role={profile.system_role}
                canAccessAdminHub={canAccessAdminHub}
                pendingCount={pendingCount}
              />
            </div>
          </header>
          <main
            className="flex-1 md:pb-0"
            style={{ paddingBottom: "calc(60px + env(safe-area-inset-bottom))" }}
          >
            {children}
          </main>
        </div>
        <MobileNav isWorshipMember={isWorshipMember} />
      </div>
    </>
  );
}