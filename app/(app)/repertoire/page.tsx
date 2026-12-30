import { redirect } from "next/navigation";
import type { ChordDisplayMode } from "@/lib/chordDisplay";
import { createClient } from "@/lib/supabase/server";
import { CreateSongModal } from "@/components/CreateSongModal";
import { SyncButton } from "@/components/SyncButton";
import { SongList } from "./SongList";

export default async function RepertoirePage() {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const [{ data: me }, { data: songs }] = await Promise.all([
    supabase.from("profiles").select("system_role, nashville_display_mode").eq("id", userId).single(),
    supabase
      .from("songs")
      .select("id, title, song_key, chords, lyrics, reference_url, portail_ref, nashville_root")
      .order("title"),
  ]);
  const canSync = me?.system_role === "admin";
  // La policy RLS autorise la modification aux responsables et aux
  // admins. Cette page n'étant visible que par les membres Louange,
  // le rôle suffit ici pour décider de l'affichage — la policy reste
  // le vrai verrou côté base.
  const canEdit = me?.system_role === "admin" || me?.system_role === "dept_manager";

  return (
    <div className="p-6 md:p-8">
      <div className="mb-4">
        <h1 className="font-display text-xl font-semibold mb-1">Répertoire</h1>
        <p className="text-sm text-gray-500">Réservé aux membres du département Louange.</p>
      </div>

      <SongList
        songs={songs ?? []}
        preferredMode={(me?.nashville_display_mode as ChordDisplayMode) ?? "chords"}
        canEdit={canEdit}
        actions={
          <>
            <CreateSongModal />
            {canSync && <SyncButton />}
          </>
        }
      />
    </div>
  );
}
