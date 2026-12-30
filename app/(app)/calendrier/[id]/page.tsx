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
  const isAdmin = me?.system_role === "admin";

  // is_manager est la source de vérité côté base (cf. is_manager_of) : la simple
  // appartenance à un département ne donne pas le droit de gérer ses affectations.
  const { data: myMemberships } = await supabase
    .from("department_members")
    .select("department_id, is_manager")
    .eq("user_id", userId);
  const myDepartmentIds = new Set((myMemberships ?? []).map((m: any) => m.department_id));
  const myManagedDepartmentIds = new Set(
    (myMemberships ?? []).filter((m: any) => m.is_manager).map((m: any) => m.department_id)
  );

  const canManage =
    isAdmin || eventDepartmentIds.some((deptId: string) => myManagedDepartmentIds.has(deptId));

  const { data: allDepartmentsRaw } = await supabase
    .from("departments")
    .select("id, name, color, shares_assignments");

  const editableDepartments = (allDepartmentsRaw ?? []).filter(
    (d: any) => isAdmin || myDepartmentIds.has(d.id)
  );

  // Miroir exact de la policy RLS de lecture sur event_assignments : on voit les
  // affectations si on appartient à un département de l'événement, ou si l'un de
  // ses départements partage et que l'un des nôtres partage aussi.
  const sharesById = new Map(
    (allDepartmentsRaw ?? []).map((d: any) => [d.id, Boolean(d.shares_assignments)])
  );
  const eventSharesAssignments = eventDepartmentIds.some((deptId: string) => sharesById.get(deptId));
  const iShareAssignments = Array.from(myDepartmentIds).some((deptId) => sharesById.get(deptId as string));
  const canSeeAssignments =
    isAdmin ||
    eventDepartmentIds.some((deptId: string) => myDepartmentIds.has(deptId)) ||
    (eventSharesAssignments && iShareAssignments);

  const { data: departmentDetails } = await supabase
    .from("departments")
    .select("id, name, department_members(profiles(id, name)), department_roles(id, title, department_id)")
    .in("id", eventDepartmentIds.length ? eventDepartmentIds : ["00000000-0000-0000-0000-000000000000"]);

  // La liste des membres ne sert qu'au menu « Inviter un membre » du responsable.
  // Sans cette garde, elle partait dans la charge de la page de tout le monde.
  const members = canManage
    ? Array.from(
        new Map(
          (departmentDetails ?? []).flatMap((d: any) =>
            (d.department_members ?? []).map((m: any) => m.profiles).filter(Boolean)
          ).map((m: any) => [m.id, m])
        ).values()
      )
    : [];
  const roles = Array.from(
    new Map(
      (departmentDetails ?? []).flatMap((d: any) => d.department_roles ?? []).map((r: any) => [r.id, r])
    ).values()
  );

  // `event_assignments` ne dit pas au titre de quel département une personne
  // sert : on le déduit du croisement entre ses appartenances et les
  // départements de l'événement. Sert à n'offrir que les rôles pertinents, et
  // à ne donner la main qu'au responsable concerné.
  const departmentNames: Record<string, string> = {};
  const participantDepartments: Record<string, string[]> = {};
  for (const d of departmentDetails ?? []) {
    departmentNames[(d as any).id] = (d as any).name;
    for (const m of (d as any).department_members ?? []) {
      const memberId = m.profiles?.id;
      if (!memberId) continue;
      (participantDepartments[memberId] ??= []).push((d as any).id);
    }
  }

  const managedDepartmentIds = eventDepartmentIds.filter((deptId: string) =>
    myManagedDepartmentIds.has(deptId)
  );

  const assignments = (event.event_assignments ?? []) as any[];
  const myAssignment = assignments.find((a: any) => a.user_id === userId) ?? null;

  // Quand la RLS masque les affectations, le client ne peut plus les compter :
  // la fonction renvoie le nombre de confirmés sans révéler d'identité.
  let confirmedCount = assignments.filter((a: any) => a.status === "accepted").length;
  if (!canSeeAssignments) {
    const { data: counts } = await supabase.rpc("event_confirmed_counts", { event_ids: [id] });
    confirmedCount = (counts ?? [])[0]?.confirmed ?? 0;
  }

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
        assignments={assignments as any}
        myAssignment={myAssignment as any}
        currentUserId={userId}
        isAdmin={isAdmin}
        canManage={canManage}
        managedDepartmentIds={managedDepartmentIds}
        participantDepartments={participantDepartments}
        departmentNames={departmentNames}
        canSeeAssignments={canSeeAssignments}
        confirmedCount={confirmedCount}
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
