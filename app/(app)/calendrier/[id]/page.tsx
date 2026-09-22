import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EventDetailSection } from "./EventDetailSection";

export default async function EventDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;

  const { data: event } = await supabase
    .from("events")
    .select(
      "id, title, date, recur_group, location_id, locations(id, name, address, map_link), event_departments(department_id, departments(id, name, color)), event_assignments(id, user_id, status, role_id, profiles(name))"
    )
    .eq("id", id)
    .single();
  if (!event) notFound();

  const location = event.locations
    ? {
        name: (event.locations as any).name,
        address: (event.locations as any).address,
        mapLink:
          (event.locations as any).map_link ||
          ((event.locations as any).address
            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((event.locations as any).address)}`
            : null),
      }
    : null;

  const eventDepartmentIds = (event.event_departments ?? []).map((ed: any) => ed.department_id);
  const departments = (event.event_departments ?? []).map((ed: any) => ed.departments).filter(Boolean);

  const { data: me } = await supabase
    .from("profiles")
    .select("system_role")
    .eq("id", userId)
    .single();

  const { data: myMemberships } = await supabase
    .from("department_members")
    .select("department_id")
    .eq("user_id", userId);
  const myDepartmentIds = new Set((myMemberships ?? []).map((m) => m.department_id));

  const canManage =
    me?.system_role === "admin" ||
    (me?.system_role === "dept_manager" &&
      eventDepartmentIds.some((id: string) => myDepartmentIds.has(id)));

    const { data: allDepartmentsRaw } = await supabase
    .from("departments")
    .select("id, name, color");
    const editableDepartments = (allDepartmentsRaw ?? []).filter(
    (d: any) => me?.system_role === "admin" || myDepartmentIds.has(d.id)
    );

  const { data: departmentDetails } = await supabase
    .from("departments")
    .select("id, department_members(profiles(id, name)), department_roles(id, title)")
    .in("id", eventDepartmentIds.length ? eventDepartmentIds : ["00000000-0000-0000-0000-000000000000"]);

  const members = Array.from(
    new Map(
      (departmentDetails ?? []).flatMap((d: any) =>
        (d.department_members ?? []).map((m: any) => m.profiles).filter(Boolean)
      ).map((m: any) => [m.id, m])
    ).values()
  );
  const roles = Array.from(
    new Map(
      (departmentDetails ?? []).flatMap((d: any) => d.department_roles ?? []).map((r: any) => [r.id, r])
    ).values()
  );

  // Seules les indisponibilités chevauchant la date de l'événement sont utiles
  // ici : inutile de rapatrier toute la table pour n'en tester qu'une poignée.
  const { data: unavailabilityRaw } = await supabase
    .from("unavailability")
    .select("user_id, start_date, end_date, department_id")
    .lte("start_date", event.date)
    .gte("end_date", event.date);

  // Une indisponibilité ciblée sur un département ne compte que si ce
  // département fait partie de l'événement ; une indisponibilité générale
  // (department_id à null) compte toujours.
  const eventDepartmentIdSet = new Set(eventDepartmentIds);
  const unavailability = (unavailabilityRaw ?? []).filter(
    (u: any) => u.department_id === null || eventDepartmentIdSet.has(u.department_id)
  );

  const { data: linkedSetlists } = await supabase
    .from("setlists")
    .select("id, name")
    .eq("event_id", id);

  return (
    <div className="p-6 md:p-8 max-w-xl">
      <Link href="/calendrier" className="text-sm text-gray-500 mb-4 inline-block">
        ‹ Retour au calendrier
      </Link>

      <EventDetailSection
        eventId={event.id}
        title={event.title}
        date={event.date}
        departments={departments}
        allDepartments={editableDepartments}
        isRecurring={!!event.recur_group}
        assignments={(event.event_assignments ?? []) as any}
        currentUserId={userId}
        canManage={canManage}
        roles={roles as any}
        members={members as any}
        unavailability={unavailability}
        location={location}
      />

      {(linkedSetlists ?? []).length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 mt-4">
          <p className="text-xs uppercase text-gray-500 mb-2">Liste de louange</p>
          {linkedSetlists!.map((s) => (
            <Link
              key={s.id}
              href={`/listes/${s.id}`}
              className="flex items-center justify-between text-sm py-1"
            >
              {s.name}
              <span className="text-gray-300">›</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}