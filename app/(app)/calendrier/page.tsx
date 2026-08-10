import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CreateEventModal } from "@/components/CreateEventModal";
import { EventCard } from "./EventCard";

const monthNames = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export default async function CalendrierPage({
  searchParams,
}: {
  searchParams: { month?: string; year?: string; dept?: string };
}) {
  const today = new Date();
  const month = parseInt(searchParams.month ?? String(today.getMonth() + 1), 10);
  const year = parseInt(searchParams.year ?? String(today.getFullYear()), 10);

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims.sub as string;

  const { data: me } = await supabase
    .from("profiles")
    .select("system_role, default_department_id")
    .eq("id", userId)
    .single();
  const canManage = me?.system_role === "admin" || me?.system_role === "dept_manager";

  const { data: myMemberships } = await supabase
    .from("department_members")
    .select("department_id, departments(id, name, color)")
    .eq("user_id", userId);
  const myDepartments = (myMemberships ?? []).map((m: any) => m.departments).filter(Boolean);
  const myDepartmentIds = new Set(myDepartments.map((d: any) => d.id));

  // Le paramètre d'URL prend le dessus dès qu'il est présent (même
  // vide, pour "Tous" choisi explicitement) ; sinon, on retombe sur
  // le département par défaut du profil — mais seulement s'il fait
  // partie des départements de l'utilisateur (sinon "Tous").
  const rawDept = searchParams.dept !== undefined ? searchParams.dept : me?.default_department_id ?? "";
  const activeDept = rawDept === "mine" || myDepartmentIds.has(rawDept) ? rawDept : "";

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDateObj = new Date(year, month, 0);
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(endDateObj.getDate()).padStart(2, "0")}`;

  const { data: events } = await supabase
    .from("events")
    .select(
      "id, title, date, event_departments(department_id, departments(id, name, color)), event_assignments(id, user_id, status)"
    )
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date");

  const eventsForDisplay = (events ?? []).map((e: any) => ({
    ...e,
    departmentIds: (e.event_departments ?? []).map((ed: any) => ed.department_id),
    departments: (e.event_departments ?? []).map((ed: any) => ed.departments).filter(Boolean),
  }));

  function matchesFilter(e: any) {
    if (!activeDept) return true;
    if (activeDept === "mine") return e.departmentIds.some((id: string) => myDepartmentIds.has(id));
    return e.departmentIds.includes(activeDept);
  }

  const filteredEvents = eventsForDisplay.filter(matchesFilter);

  const { data: departments } = await supabase
    .from("departments")
    .select("id, name, color, department_members(profiles(id, name)), department_roles(id, title)");

  const departmentsForModal = (departments ?? [])
    .filter((d: any) => me?.system_role === "admin" || myDepartmentIds.has(d.id))
    .map((d: any) => ({
      id: d.id,
      name: d.name,
      members: (d.department_members ?? []).map((m: any) => m.profiles).filter(Boolean),
      roles: d.department_roles ?? [],
    }));

  const daysInMonth = endDateObj.getDate();
  let firstWeekday = new Date(year, month - 1, 1).getDay();
  firstWeekday = firstWeekday === 0 ? 6 : firstWeekday - 1;

  // La grille reste toujours calculée sur TOUS les événements du mois,
  // jamais sur filteredEvents — c'est le radar de conflit d'espace
  // partagé, il ne doit jamais dépendre du filtre.
  const eventDatesMatching = new Set(eventsForDisplay.filter(matchesFilter).map((e: any) => e.date));
  const eventDatesOther = new Set(
    eventsForDisplay.filter((e: any) => !matchesFilter(e)).map((e: any) => e.date)
  );

  function monthLink(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    const deptParam = activeDept ? `&dept=${activeDept}` : "";
    return `/calendrier?month=${m}&year=${y}${deptParam}`;
  }

  function deptLink(id: string) {
    return `/calendrier?month=${month}&year=${year}${id ? `&dept=${id}` : "&dept="}`;
  }

  const colorClasses: Record<string, string> = {
    accent: "bg-accent",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
  };

  return (
      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold mb-1">Calendrier</h1>
            <p className="text-sm text-gray-500">Le calendrier partagé de l&apos;église.</p>
          </div>
          {canManage && (
            <CreateEventModal departments={departmentsForModal} defaultDate={startDate} />
          )}
        </div>

        <div className="flex items-center gap-3 mb-4">
          <Link href={monthLink(-1)} className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5">
            ‹
          </Link>
          <strong className="text-sm font-mono">
            {monthNames[month - 1]} {year}
          </strong>
          <Link href={monthLink(1)} className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5">
            ›
          </Link>
        </div>

        <div className="grid grid-cols-7 gap-1 max-w-xs mb-4">
          {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
            <div key={i} className="text-center text-[10px] text-gray-400 py-1">
              {d}
            </div>
          ))}
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const matching = eventDatesMatching.has(dateStr);
            const other = eventDatesOther.has(dateStr);
            return (
              <div
                key={day}
                className={`relative aspect-square rounded-md border text-xs flex items-center justify-center ${
                  matching
                    ? "bg-accent-soft border-accent text-accent font-medium"
                    : "bg-white border-gray-200"
                }`}
              >
                {day}
                {other && !matching && (
                  <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-gray-300" />
                )}
              </div>
            );
          })}
        </div>

        {myDepartments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-6">
            <Link
              href={deptLink("")}
              className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 ${
                !activeDept
                  ? "bg-accent-soft border-accent text-accent"
                  : "border-gray-300 text-gray-500 active:bg-gray-100"
              }`}
            >
              Tous
            </Link>
            {myDepartments.map((d: any) => (
              <Link
                key={d.id}
                href={deptLink(d.id)}
                className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 inline-flex items-center gap-1.5 ${
                  activeDept === d.id
                    ? "bg-accent-soft border-accent text-accent"
                    : "border-gray-300 text-gray-500 active:bg-gray-100"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${colorClasses[d.color] ?? colorClasses.accent}`} />
                {d.name}
              </Link>
            ))}
            {myDepartments.length >= 2 && (
              <Link
                href={deptLink("mine")}
                className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 ${
                  activeDept === "mine"
                    ? "bg-accent-soft border-accent text-accent"
                    : "border-gray-300 text-gray-500 active:bg-gray-100"
                }`}
              >
                Mes départements
              </Link>
            )}
          </div>
        )}

        <div className="space-y-3 max-w-xl">
          {filteredEvents.map((e: any) => (
            <EventCard key={e.id} event={e} currentUserId={userId} />
          ))}
          {filteredEvents.length === 0 && (
            <p className="text-sm text-gray-500">
              {activeDept ? "Aucun événement pour ce filtre ce mois-ci." : "Aucun événement ce mois-ci."}
            </p>
          )}
        </div>
      </div>
  );
}