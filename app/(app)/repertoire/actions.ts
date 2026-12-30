"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { stripChordPro } from "@/lib/chordpro";
import { convertPortailTextToChordPro } from "@/lib/portailSync";

/**
 * Résultat d'une action modifiant un chant.
 *
 * Ces actions renvoient un résultat au lieu de lever une erreur : en
 * production, Next.js remplace le message d'une erreur levée dans une
 * server action par un texte générique, pour ne pas divulguer de
 * détails internes. Un `throw new Error("Le titre est requis.")`
 * n'arrive donc jamais tel quel jusqu'à l'utilisateur.
 */
export type SongActionResult = { ok: true } | { ok: false; error: string };

export async function createSong(formData: FormData) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const title = formData.get("title") as string;
  const songKey = (formData.get("songKey") as string) || null;
  const chords = (formData.get("chords") as string) || "";
  const referenceUrl = (formData.get("referenceUrl") as string) || null;
  if (!title) throw new Error("Le titre est requis.");
  const lyrics = stripChordPro(chords).trim() || null;
  const { error } = await supabase.from("songs").insert({
    title,
    song_key: songKey,
    chords: chords || null,
    lyrics,
    reference_url: referenceUrl,
    created_by: userId,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/repertoire");
}

/**
 * Modifie un chant créé dans Bercail.
 *
 * Réservé aux chants sans portail_ref : ceux qui viennent de portail.yt
 * ont le portail pour source unique, et une modification locale serait
 * écrasée dès que la synchronisation saura mettre à jour les chants
 * existants.
 */
export async function updateSong(formData: FormData): Promise<SongActionResult> {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) return { ok: false, error: "Non connecté." };

  const songId = (formData.get("songId") as string) ?? "";
  const title = (((formData.get("title") as string) ?? "")).trim();
  const songKey = (((formData.get("songKey") as string) ?? "")).trim() || null;
  const chords = (((formData.get("chords") as string) ?? "")).trim();
  const referenceUrl = (((formData.get("referenceUrl") as string) ?? "")).trim() || null;

  if (!songId) return { ok: false, error: "Chant introuvable." };
  if (!title) return { ok: false, error: "Le titre est requis." };

  const { data: song, error: readError } = await supabase
    .from("songs")
    .select("portail_ref")
    .eq("id", songId)
    .single();
  if (readError || !song) return { ok: false, error: "Chant introuvable." };
  if (song.portail_ref !== null) {
    return {
      ok: false,
      error: "Ce chant vient de portail.yt : il se modifie sur le portail.",
    };
  }

  const { data: updated, error } = await supabase
    .from("songs")
    .update({
      title,
      song_key: songKey,
      chords: chords || null,
      // Les paroles sont la version des accords débarrassée des balises.
      // Elles servent à la recherche et aux PDF : si on ne les recalcule
      // pas ici, elles divergent du contenu réel dès la première édition.
      lyrics: stripChordPro(chords).trim() || null,
      reference_url: referenceUrl,
    })
    .eq("id", songId)
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!updated || updated.length === 0) {
    return { ok: false, error: "Modification refusée : droits insuffisants." };
  }

  revalidatePath("/repertoire");
  return { ok: true };
}

export async function updateReferenceUrl(formData: FormData): Promise<SongActionResult> {
  const supabase = await createClient();
  const songId = formData.get("songId") as string;
  const referenceUrl = (formData.get("referenceUrl") as string) || null;

  const { data: updated, error } = await supabase
    .from("songs")
    .update({ reference_url: referenceUrl })
    .eq("id", songId)
    .select("id");

  if (error) return { ok: false, error: error.message };
  // Un UPDATE refusé par RLS ne lève aucune erreur : Postgres modifie
  // zéro ligne et répond que tout s'est bien passé. Sans ce contrôle,
  // l'interface affiche un succès alors que rien n'a été enregistré.
  if (!updated || updated.length === 0) {
    return { ok: false, error: "Modification refusée : droits insuffisants." };
  }

  revalidatePath("/repertoire");
  return { ok: true };
}

export async function updateNashvilleRoot(formData: FormData): Promise<SongActionResult> {
  const supabase = await createClient();
  const songId = formData.get("songId") as string;
  const nashvilleRoot = (formData.get("nashvilleRoot") as string) || null;

  const { data: updated, error } = await supabase
    .from("songs")
    .update({ nashville_root: nashvilleRoot })
    .eq("id", songId)
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!updated || updated.length === 0) {
    return { ok: false, error: "Modification refusée : droits insuffisants." };
  }

  revalidatePath("/repertoire");
  return { ok: true };
}

type PortailSong = {
  ref: string | number;
  name: string;
  note: string | null;
  text: string;
};

export async function syncFromPortail() {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const url = process.env.PORTAIL_API_URL;
  const token = process.env.PORTAIL_API_TOKEN;
  if (!url || !token) {
    throw new Error(
      "Synchronisation non configurée (PORTAIL_API_URL / PORTAIL_API_TOKEN manquants)."
    );
  }
  let response: Response;
  try {
    response = await fetch(`${url}?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
  } catch (e) {
    throw new Error(`Impossible de contacter portail.yt (${e instanceof Error ? e.message : "erreur réseau"}).`);
  }
  if (!response.ok) {
    throw new Error(`portail.yt a répondu une erreur (${response.status}).`);
  }
  const data: { songs: PortailSong[] } = await response.json();
  const { data: existing } = await supabase
    .from("songs")
    .select("portail_ref")
    .not("portail_ref", "is", null);
  const knownRefs = new Set((existing ?? []).map((s) => s.portail_ref));
  const toInsert = data.songs
    .filter((s) => !knownRefs.has(Number(s.ref)))
    .map((s) => {
      const chords = convertPortailTextToChordPro(s.text);
      return {
        title: s.name,
        song_key: s.note || null,
        chords,
        lyrics: stripChordPro(chords).trim() || null,
        portail_ref: Number(s.ref),
        created_by: userId,
      };
    });
  if (toInsert.length > 0) {
    const { error } = await supabase.from("songs").insert(toInsert);
    if (error) throw new Error(error.message);
  }
  revalidatePath("/repertoire");
  return { imported: toInsert.length, skipped: data.songs.length - toInsert.length };
}

export async function updateNashvilleDisplayMode(formData: FormData) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const mode = formData.get("mode") as string;
  // La contrainte check de la base rejetterait une valeur inconnue par
  // une erreur Postgres brute : on la refuse ici, lisiblement.
  if (!["chords", "solfege", "nashville"].includes(mode)) {
    throw new Error("Mode d'affichage inconnu.");
  }
  const { error } = await supabase
    .from("profiles")
    .update({ nashville_display_mode: mode })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}
