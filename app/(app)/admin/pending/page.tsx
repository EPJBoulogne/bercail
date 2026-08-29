import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PendingUserCard } from "./PendingUserCard";

export default async function PendingUsersPage() {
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

  const { data: pending } = await supabase
    .from("profiles")
    .select("id, name, email, phone, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  const { data: departments } = await supabase
    .from("departments")
    .select("id, name, color")
    .order("name");

  return (
    <div className="p-6 md:p-8">
      <Breadcrumb
        items={[{ label: "Tableau de bord", href: "/" }, { label: "Administration", href: "/admin" }, { label: "Comptes en attente" }]}
      />
      <Link href="/admin" className="text-sm text-gray-500 mb-4 inline-block">
        ‹ Retour à l&apos;administration
      </Link>
      <h1 className="font-display text-xl font-semibold mb-1">
        Comptes en attente
      </h1>
      <p className="text-sm text-gray-500 mb-6">
        {pending?.length ?? 0} demande(s) à valider.
      </p>
      <div className="space-y-4 max-w-3xl">
        {pending?.map((p) => (
          <PendingUserCard
            key={p.id}
            user={{ id: p.id, name: p.name, email: p.email, phone: p.phone }}
            departments={departments ?? []}
          />
        ))}
        {pending?.length === 0 && (
          <p className="text-sm text-gray-500">Aucune demande en attente.</p>
        )}
      </div>
    </div>
  );
}