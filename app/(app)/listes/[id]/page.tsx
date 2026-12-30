import { redirect, notFound } from "next/navigation";
import type { ChordDisplayMode } from "@/lib/chordDisplay";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SetlistItemsEditor } from "../SetlistItemsEditor";
import { SetlistInfoSection } from "@/components/SetlistInfoSection";
import { GenerateLyricsButton } from "@/components/GenerateLyricsButton";
import { Breadcrumb } from "@/components/Breadcrumb";

export default async function SetlistDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [{ data: setlist }, { data: items }, { data: allSongs }, { data: me }, { data: events }, { data: worshipDepts }] =
    await Promise.all([
      supabase
        .from("setlists")
        .select("id, name, date, event_id, events(id, title, date), lead_id, profiles!setlists_lead_id_fkey(name)")
        .eq("id", id)
        .single(),
      supabase
        .from("setlist_items")
        .select("id, song_key, songs(id, title, lyrics, chords, reference_url, portail_ref, nashville_root)")
        .eq("setlist_id", id)
        .order("position"),
      supabase
        .from("songs")
        .select("id, title, song_key, lyrics, chords, reference_url, portail_ref, nashville_root")
        .order("title"),
      supabase.from("profiles").select("nashville_display_mode").eq("id", userId).single(),
      supabase.from("events").select("id, title, date").gte("date", today).order("date"),
      supabase.from("departments").select("id").eq("is_worship", true),
    ]);

  if (!setlist) notFound();

  const worshipDeptIds = (worshipDepts ?? []).map((d) => d.id);
  const { data: memberRows } = await supabase
    .from("department_members")
    .select("profiles(id, name)")
    .in(
      "department_id",
      worshipDeptIds.length ? worshipDeptIds : ["00000000-0000-0000-0000-000000000000"]
    );
  const members = (memberRows ?? []).map((m: any) => m.profiles).filter(Boolean);

  const event = (setlist as any).events;
  const lead = (setlist as any).profiles;
  const pdfItems = (items ?? []).map((i: any) => ({
    title: i.songs?.title ?? "",
    key: i.song_key,
    lyrics: i.songs?.lyrics ?? null,
  }));

  const eventOptions =
    event && !(events ?? []).some((e) => e.id === event.id)
      ? [{ id: event.id, title: event.title, date: event.date }, ...(events ?? [])]
      : events ?? [];

  return (
    <div className="p-6 md:p-8 max-w-xl">
      <Breadcrumb
        items={[
          { label: "Tableau de bord", href: "/" },
          { label: "Listes", href: "/listes" },
          { label: setlist.name },
        ]}
      />
      <Link href="/listes" className="text-sm text-gray-500 mb-4 inline-block">
        ‹ Retour aux listes
      </Link>
      <h1 className="font-display text-xl font-semibold mb-4">{setlist.name}</h1>

      <SetlistInfoSection
        setlistId={setlist.id}
        name={setlist.name}
        eventId={setlist.event_id}
        eventLabel={event ? `${event.title} — ${event.date}` : null}
        date={setlist.date}
        leadId={setlist.lead_id}
        events={eventOptions}
        members={members}
      />

      <SetlistItemsEditor
        setlistId={setlist.id}
        initialItems={(items ?? []) as any}
        allSongs={allSongs ?? []}
        preferredMode={(me?.nashville_display_mode as ChordDisplayMode) ?? "chords"}
      />

      <div className="mt-6">
        <GenerateLyricsButton setlistName={setlist.name} items={pdfItems} />
      </div>
    </div>
  );
}