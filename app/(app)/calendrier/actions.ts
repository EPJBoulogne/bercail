"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push";

export async function createEvent(formData: FormData) {
  const supabase = await createClient();
  const title = formData.get("title") as string;
  const date = formData.get("date") as string;
  const departmentIds = formData.getAll("departmentIds") as string[];
  const recurrence = formData.get("recurrence") as string;
  const inviteeIds = formData.getAll("inviteeIds") as string[];
  const locationId = (formData.get("locationId") as string) || null;
  if (!title || !date || departmentIds.length === 0) {
    throw new Error("Champs requis manquants (au moins un département).");
  }
  const stepDays: Record<string, number> = { weekly: 7, biweekly: 14, monthly: 30 };
  const occurrenceCount: Record<string, number> = {
    none: 1,
    weekly: 10,
    biweekly: 10,
    monthly: 6,
  };
  const count = occurrenceCount[recurrence] ?? 1;
  const recurGroup = recurrence !== "none" ? crypto.randomUUID() : null;
  let current = new Date(`${date}T00:00:00`);
  for (let i = 0; i < count; i++) {
    const iso = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
    const { data: event, error: eventError } = await supabase
      .from("events")
      .insert({
        title,
        date: iso,
        department_id: departmentIds[0],
        recur_group: recurGroup,
        recurrence: recurrence !== "none" ? recurrence : null,
        location_id: locationId,
      })
      .select("id")
      .single();
    if (eventError) throw new Error(eventError.message);
    const departmentRows = departmentIds.map((departmentId) => ({
      event_id: event.id,
      department_id: departmentId,
    }));
    const { error: deptError } = await supabase
      .from("event_departments")
      .insert(departmentRows);
    if (deptError) throw new Error(deptError.message);
    if (inviteeIds.length > 0) {
      const rows = inviteeIds.map((userId) => ({
        event_id: event.id,
        user_id: userId,
        status: "invited",
        role_id: (formData.get(`role_${userId}`) as string) || null,
      }));
      const { error: assignError } = await supabase.from("event_assignments").insert(rows);
      if (assignError) throw new Error(assignError.message);
      // Un seul email par personne, uniquement pour la première
      // occurrence — éviter 10 emails identiques sur une série.
      if (i === 0) {
        for (const userId of inviteeIds) {
          await sendInviteEmail(userId, title, event.id);
        }
      }
    }
    if (recurrence === "none") break;
    current.setDate(current.getDate() + stepDays[recurrence]);
  }
  revalidatePath("/calendrier");
  revalidatePath("/");
}

export async function createLocation(name: string, address: string, mapLink: string) {
  const supabase = await createClient();
  if (!name.trim()) throw new Error("Le nom est requis.");
  const { data, error } = await supabase
    .from("locations")
    .insert({
      name: name.trim(),
      address: address.trim() || null,
      map_link: mapLink.trim() || null,
    })
    .select("id, name, address, map_link")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/calendrier");
  return data;
}

export async function respondToAssignment(formData: FormData) {
  const supabase = await createClient();
  const assignmentId = formData.get("assignmentId") as string;
  const status = formData.get("status") as string;
  const { error } = await supabase
    .from("event_assignments")
    .update({ status })
    .eq("id", assignmentId);
  if (error) throw new Error(error.message);
  revalidatePath("/calendrier");
  revalidatePath("/");
}



export async function proposeSelf(formData: FormData) {
  const supabase = await createClient();
  const eventId = formData.get("eventId") as string;
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) throw new Error("Non connecté.");
  const userId = claimsData.claims.sub as string;
  const { error } = await supabase
    .from("event_assignments")
    .insert({ event_id: eventId, user_id: userId, status: "proposed" });
  if (error) throw new Error(error.message);
  revalidatePath("/calendrier");
  revalidatePath("/");
}

async function sendInviteEmail(userId: string, eventTitle: string, eventId: string) {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("name, email, notify_on_invite, notify_on_invite_push")
    .eq("id", userId)
    .single();
  if (!profile) return;
  const eventUrl = `https://bercail.eglise-ccpj.fr/calendrier/${eventId}`;

  if (profile.notify_on_invite && profile.email) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Bercail <notifications@bercail-mail.eglise-ccpj.fr>",
          to: profile.email,
          subject: `Invitation : ${eventTitle}`,
          html: `<p>Bonjour ${profile.name ?? ""},</p><p>Vous avez été invité(e) à l'événement <strong>${eventTitle}</strong>.</p><p><a href="${eventUrl}">Voir l'événement et répondre</a></p>`,
        }),
      });
      if (!res.ok) {
        console.error("Échec envoi Resend:", res.status, await res.text());
      }
    } catch (e) {
      console.error("Erreur réseau Resend:", e);
    }
  }

  if (profile.notify_on_invite_push) {
    try {
      await sendPushToUser(userId, {
        title: "Bercail",
        body: `Vous avez été invité(e) à « ${eventTitle} »`,
        url: `/calendrier/${eventId}`,
      });
    } catch (e) {
      console.error("Erreur envoi push:", e);
    }
  }
}

export async function inviteMember(formData: FormData) {
  const supabase = await createClient();
  const eventId = formData.get("eventId") as string;
  const userId = formData.get("userId") as string;
  if (!userId) return;
  const { data: event } = await supabase.from("events").select("title").eq("id", eventId).single();
  const { error } = await supabase
    .from("event_assignments")
    .insert({ event_id: eventId, user_id: userId, status: "invited" });
  if (error) throw new Error(error.message);
  if (event) await sendInviteEmail(userId, event.title, eventId);
  revalidatePath("/calendrier");
  revalidatePath("/");
}

export async function setAssignmentRole(formData: FormData) {
  const supabase = await createClient();
  const assignmentId = formData.get("assignmentId") as string;
  const roleId = formData.get("roleId") as string;
  const { error } = await supabase
    .from("event_assignments")
    .update({ role_id: roleId || null })
    .eq("id", assignmentId);
  if (error) throw new Error(error.message);
  revalidatePath("/calendrier");
  revalidatePath("/");
}

async function resolveScopeEventIds(
  supabase: any,
  eventId: string,
  scope: "this" | "following" | "all"
): Promise<string[]> {
  if (scope === "this") return [eventId];
  const { data: current } = await supabase
    .from("events")
    .select("recur_group, date")
    .eq("id", eventId)
    .single();
  if (!current?.recur_group) return [eventId];
  let query = supabase
    .from("events")
    .select("id")
    .eq("recur_group", current.recur_group);
  if (scope === "following") {
    query = query.gte("date", current.date);
  }
  const { data: rows } = await query;
  return (rows ?? []).map((r: any) => r.id);
}

export async function updateEvent(
  eventId: string,
  scope: "this" | "following" | "all",
  formData: FormData
) {
  const supabase = await createClient();
  const title = formData.get("title") as string;
  const date = (formData.get("date") as string) || null;
  const departmentIds = formData.getAll("departmentIds") as string[];
  if (!title || departmentIds.length === 0) {
    throw new Error("Titre et au moins un département requis.");
  }
  const eventIds = await resolveScopeEventIds(supabase, eventId, scope);
  const updatePayload: { title: string; date?: string } = { title };
  if (scope === "this" && date) updatePayload.date = date;
  const { error: updateError } = await supabase
    .from("events")
    .update(updatePayload)
    .in("id", eventIds);
  if (updateError) throw new Error(updateError.message);
  const { error: deleteDeptError } = await supabase
    .from("event_departments")
    .delete()
    .in("event_id", eventIds);
  if (deleteDeptError) throw new Error(deleteDeptError.message);
  const departmentRows = eventIds.flatMap((id) =>
    departmentIds.map((departmentId) => ({ event_id: id, department_id: departmentId }))
  );
  const { error: insertDeptError } = await supabase
    .from("event_departments")
    .insert(departmentRows);
  if (insertDeptError) throw new Error(insertDeptError.message);
  revalidatePath("/calendrier");
  revalidatePath(`/calendrier/${eventId}`);
  revalidatePath("/");
}

export async function deleteEvent(eventId: string, scope: "this" | "following" | "all") {
  const supabase = await createClient();
  const eventIds = await resolveScopeEventIds(supabase, eventId, scope);
  const { data: eventsToDelete } = await supabase
    .from("events")
    .select("id, date")
    .in("id", eventIds);
  for (const ev of eventsToDelete ?? []) {
    await supabase.from("setlists").update({ date: ev.date }).eq("event_id", ev.id);
  }
  const { error } = await supabase.from("events").delete().in("id", eventIds);
  if (error) throw new Error(error.message);
  revalidatePath("/calendrier");
  revalidatePath("/");
  redirect("/calendrier");
}

export async function removeAssignment(formData: FormData) {
  const supabase = await createClient();
  const assignmentId = formData.get("assignmentId") as string;
  const { error } = await supabase
    .from("event_assignments")
    .delete()
    .eq("id", assignmentId);
  if (error) throw new Error(error.message);
  revalidatePath("/calendrier");
  revalidatePath("/");
}