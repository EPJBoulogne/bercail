"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createSetlist(formData: FormData) {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;

  const name = formData.get("name") as string;
  const eventId = (formData.get("eventId") as string) || null;
  const leadId = (formData.get("leadId") as string) || null;
  const date = (formData.get("date") as string) || null;
  const songIds = formData.getAll("songIds") as string[];

  if (!name || songIds.length === 0) {
    throw new Error("Le nom et au moins un chant sont requis.");
  }
  if (!eventId && !date) {
    throw new Error("Rattachez un événement ou renseignez une date.");
  }

  const { data: setlist, error } = await supabase
    .from("setlists")
    .insert({ name, event_id: eventId, lead_id: leadId, date, created_by: userId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { data: songs } = await supabase
    .from("songs")
    .select("id, song_key")
    .in("id", songIds);
  const keyMap = new Map((songs ?? []).map((s) => [s.id, s.song_key]));

  const items = songIds.map((songId, i) => ({
    setlist_id: setlist.id,
    song_id: songId,
    position: i,
    song_key: keyMap.get(songId) || "C",
  }));
  const { error: itemsError } = await supabase.from("setlist_items").insert(items);
  if (itemsError) throw new Error(itemsError.message);

  revalidatePath("/listes");
  redirect(`/listes/${setlist.id}`);
}
export async function reorderSetlistItems(setlistId: string, orderedItemIds: string[]) {
  const supabase = await createClient();

  const tempResults = await Promise.all(
    orderedItemIds.map((id, i) =>
      supabase.from("setlist_items").update({ position: -(100000 + i) }).eq("id", id)
    )
  );
  const tempError = tempResults.find((r) => r.error)?.error;
  if (tempError) throw new Error(tempError.message);

  const finalResults = await Promise.all(
    orderedItemIds.map((id, i) =>
      supabase.from("setlist_items").update({ position: i }).eq("id", id)
    )
  );
  const finalError = finalResults.find((r) => r.error)?.error;
  if (finalError) throw new Error(finalError.message);

  revalidatePath(`/listes/${setlistId}`);
}

export async function updateItemKey(itemId: string, setlistId: string, key: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from("setlist_items")
    .update({ song_key: key })
    .eq("id", itemId);
  if (error) throw new Error(error.message);

  revalidatePath(`/listes/${setlistId}`);
}

export async function deleteSetlistItem(itemId: string, setlistId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from("setlist_items")
    .delete()
    .eq("id", itemId);
  if (error) throw new Error(error.message);

  revalidatePath(`/listes/${setlistId}`);
}

export async function addSongsToSetlist(setlistId: string, songIds: string[]) {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("setlist_items")
    .select("position")
    .eq("setlist_id", setlistId)
    .order("position", { ascending: false })
    .limit(1);
  const startPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0;

  const { data: songs } = await supabase
    .from("songs")
    .select("id, song_key")
    .in("id", songIds);
  const keyMap = new Map((songs ?? []).map((s) => [s.id, s.song_key]));

  const items = songIds.map((songId, i) => ({
    setlist_id: setlistId,
    song_id: songId,
    position: startPosition + i,
    song_key: keyMap.get(songId) || "C",
  }));

  const { data: inserted, error } = await supabase
    .from("setlist_items")
    .insert(items)
    .select("id, song_key, song_id");
  if (error) throw new Error(error.message);

  revalidatePath(`/listes/${setlistId}`);
  return inserted ?? [];
}

export async function updateSetlist(setlistId: string, formData: FormData) {
  const supabase = await createClient();

  const name = formData.get("name") as string;
  const eventId = (formData.get("eventId") as string) || null;
  const leadId = (formData.get("leadId") as string) || null;
  const date = (formData.get("date") as string) || null;

  if (!name) throw new Error("Le nom est requis.");
  if (!eventId && !date) {
    throw new Error("Rattachez un événement ou renseignez une date.");
  }

  const { error } = await supabase
    .from("setlists")
    .update({ name, event_id: eventId, lead_id: leadId, date })
    .eq("id", setlistId);
  if (error) throw new Error(error.message);

  revalidatePath(`/listes/${setlistId}`);
  revalidatePath("/listes");
}

export async function deleteSetlist(setlistId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from("setlists")
    .delete()
    .eq("id", setlistId);
  if (error) throw new Error(error.message);

  revalidatePath("/listes");
  redirect("/listes");
}