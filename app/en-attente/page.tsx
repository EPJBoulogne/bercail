import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function EnAttentePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("status, name")
    .eq("id", user.id)
    .single();

  if (profile?.status === "active") redirect("/");

  const firstName = profile?.name ? profile.name.split(" ")[0] : "";
  const isPending = profile?.status === "pending";

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-accent via-[#F3897F] to-gold">
      <div className="w-full max-w-sm text-center bg-white rounded-2xl p-8 shadow-sm">
        <h1 className="font-display text-2xl font-semibold mb-4">
          Bercail<span className="text-accent">.</span>
        </h1>
        {isPending ? (
          <p className="text-sm text-gray-600">
            Merci {firstName}, votre email est confirmé. Votre compte est{" "}
            <strong>en attente de validation</strong> par un administrateur —
            vous recevrez un accès dès qu&apos;il aura vérifié votre demande.
          </p>
        ) : (
          <p className="text-sm text-gray-600">
            Bonjour {firstName}, votre compte n&apos;est pas actif. Rapprochez-vous
            d&apos;un responsable si vous pensez qu&apos;il s&apos;agit d&apos;une erreur.
          </p>
        )}
      </div>
    </main>
  );
}