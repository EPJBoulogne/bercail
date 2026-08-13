import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateSetlistWizard } from "@/components/CreateSetlistWizard";

export default async function ListesPage() {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [
    { data: allSetlists },
    { data: songs },
    { data: events },
    { data: worshipDepts },
  ] = await Promise.all([
    supabase
      .from("setlists")
      .select(
        "id, name, date, events(title, date), profiles!setlists_lead_id_fkey(name), setlist_items(count)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("songs")
      .select("id, title, song_key, lyrics, chords, reference_url, portail_ref")
      .order("title"),
    supabase
      .from("events")
      .select("id, title, date")
      .gte("date", today)
      .order("date"),
    supabase.from("departments").select("id").eq("is_worship", true),
  ]);

  const setlists = (allSetlists ?? []).filter((s: any) => {
    const effectiveDate = s.events?.date ?? s.date;
    return effectiveDate >= today;
  });

  const worshipDeptIds = (worshipDepts ?? []).map((d) => d.id);
  const { data: memberRows } = await supabase
    .from("department_members")
    .select("profiles(id, name)")
    .in("department_id", worshipDeptIds.length ? worshipDeptIds : ["00000000-0000-0000-0000-000000000000"]);
  const members = (memberRows ?? []).map((m: any) => m.profiles).filter(Boolean);

  return (
    <div className="p-6 md:p-8">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold mb-1">Listes</h1>
          <p className="text-sm text-gray-500">Vos listes de louange.</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/listes/archives"
            className="text-sm border border-gray-300 rounded-md px-4 py-2 h-fit active:bg-gray-100 transition-colors duration-100"
          >
            Voir les archives ›
          </Link>
          <CreateSetlistWizard songs={songs ?? []} events={events ?? []} members={members} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {setlists?.map((s: any) => (
          <Link
            key={s.id}
            href={`/listes/${s.id}`}
            className="bg-white border border-gray-200 rounded-lg p-4 hover:border-accent"
          >
            <strong className="text-sm">{s.name}</strong>
            <p className="text-xs text-gray-500 mt-2">
              {s.setlist_items?.[0]?.count ?? 0} chant(s)
              {(s.events || s.date) &&
                ` · ${s.events?.title ?? "Sans événement"} — ${s.events?.date ?? s.date}`}
              {s.profiles && ` · Lead : ${s.profiles.name}`}
            </p>
          </Link>
        ))}
        {setlists?.length === 0 && (
          <p className="text-sm text-gray-500">Aucune liste créée pour l&apos;instant.</p>
        )}
      </div>
    </div>
  );
}