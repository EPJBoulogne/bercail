import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CreateEventModal } from "@/components/CreateEventModal";
import { CalendarGrid } from "./CalendarGrid";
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
  const now = new Date();
  const month = parseInt(searchParams.month ?? String(now.getMonth() + 1), 10);
  const year = parseInt(searchParams.year ?? String(now.getFullYear()), 10);

  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const todayLabel = now.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear();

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

  const rawDept = searchParams.dept !== undefined ? searchParams.dept : me?.default_department_id ?? "";
  const activeDept = rawDept === "mine" || myDepartmentIds.has(rawDept) ? rawDept : "";

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDateObj = new Date(year, month, 0);
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(endDateObj.getDate()).padStart(2, "0")}`;

  const { data: departmentsRaw } = await supabase
    .from("departments")
    .select(
      "id, name, color, default_location_id, department_members(profiles(id, name)), department_roles(id, title)"
    );

  const departmentsForModal = (departmentsRaw ?? [])
    .filter((d: any) => me?.system_role === "admin" || myDepartmentIds.has(d.id))
    .map((d: any) => ({
      id: d.id,
      name: d.name,
      members: (d.department_members ?? []).map((m: any) => m.profiles).filter(Boolean),
      roles: d.department_roles ?? [],
      defaultLocationId: d.default_location_id ?? null,
    }));

  const departmentDefaultLocationById = new Map(
    (departmentsRaw ?? []).map((d: any) => [d.id, d.default_location_id ?? null])
  );

  const { data: locationsRaw } = await supabase
    .from("locations")
    .select("id, name, address, map_link")
    .eq("archived", false)
    .order("name");
  const locations = locationsRaw ?? [];

  const { data: events } = await supabase
    .from("events")
    .select(
      "id, title, date, department_id, location_id, locations(id, name, address, map_link), event_departments(department_id, departments(id, name, color)), event_assignments(id, user_id, status, role_id, department_roles(title))"
    )
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date");

  const eventsForDisplay = (events ?? []).map((e: any) => {
    const defaultLocationId = departmentDefaultLocationById.get(e.department_id) ?? null;
    return {
      ...e,
      departmentIds: (e.event_departments ?? []).map((ed: any) => ed.department_id),
      departments: (e.event_departments ?? []).map((ed: any) => ed.departments).filter(Boolean),
      location: e.locations ? { name: e.locations.name } : null,
      showLocation: Boolean(e.location_id) && e.location_id !== defaultLocationId,
    };
  });

  function matchesFilter(e: any) {
    if (!activeDept) return true;
    if (activeDept === "mine") return e.departmentIds.some((id: string) => myDepartmentIds.has(id));
    return e.departmentIds.includes(activeDept);
  }

  const filteredEvents = eventsForDisplay.filter(matchesFilter);

  // La RLS ne renvoie que les affectations qu'on a le droit de lire : compter
  // le tableau reçu donnerait zéro sur les événements d'un autre département.
  const confirmedById = new Map<string, number>();
  if (filteredEvents.length > 0) {
    const { data: counts } = await supabase.rpc("event_confirmed_counts", {
      event_ids: filteredEvents.map((e: any) => e.id),
    });
    for (const row of counts ?? []) {
      confirmedById.set((row as any).event_id, (row as any).confirmed);
    }
  }

  const daysInMonth = endDateObj.getDate();
  let firstWeekday = new Date(year, month - 1, 1).getDay();
  firstWeekday = firstWeekday === 0 ? 6 : firstWeekday - 1;

  const matchingDates = Array.from(new Set(filteredEvents.map((e: any) => e.date)));
  const otherDates = Array.from(
    new Set(eventsForDisplay.filter((e: any) => !matchesFilter(e)).map((e: any) => e.date))
  );

  function monthLink(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    const deptParam = activeDept ? `&dept=${activeDept}` : "";
    return `/calendrier?month=${m}&year=${y}${deptParam}`;
  }

  function todayLink() {
    const deptParam = activeDept ? `&dept=${activeDept}` : "";
    return `/calendrier?month=${now.getMonth() + 1}&year=${now.getFullYear()}${deptParam}`;
  }

  function deptLink(id: string) {
    return `/calendrier?month=${month}&year=${year}${id ? `&dept=${id}` : "&dept="}`;
  }

  const colorClasses: Record<string, string> = {
    accent: "bg-accent",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
    blue: "bg-blue",
    violet: "bg-violet",
    teal: "bg-teal",
    fuchsia: "bg-fuchsia",
  };

  return (
      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold mb-1">Calendrier</h1>
            <p className="text-sm text-gray-500">Le calendrier partagé de l&apos;église.</p>
          </div>
          {canManage && (
            <CreateEventModal
              departments={departmentsForModal}
              locations={locations}
              defaultDate={startDate}
              defaultDepartmentId={me?.default_department_id ?? null}
            />
          )}
        </div>

        <div className="flex items-center gap-3 mb-1">
          <Link href={monthLink(-1)} className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5">
            ‹
          </Link>
          <strong className="text-sm font-mono">
            {monthNames[month - 1]} {year}
          </strong>
          <Link href={monthLink(1)} className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5">
            ›
          </Link>
          {!isCurrentMonth && (
            <Link
              href={todayLink()}
              className="text-xs bg-ink text-white rounded-md px-2.5 py-1.5 ml-auto md:ml-2"
            >
              Aujourd&apos;hui
            </Link>
          )}
        </div>

        <p className="text-xs text-gray-500 mb-4">
          Nous sommes le <strong className="text-ink">{todayLabel}</strong>
        </p>

        <CalendarGrid
          year={year}
          month={month}
          daysInMonth={daysInMonth}
          firstWeekday={firstWeekday}
          todayStr={todayStr}
          matchingDates={matchingDates}
          otherDates={otherDates}
          canManage={canManage}
          departments={departmentsForModal}
          locations={locations}
          defaultDepartmentId={me?.default_department_id ?? null}
        />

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
          {filteredEvents.map((e: any, i: number) => {
            const isFirstOfDate = i === 0 || filteredEvents[i - 1].date !== e.date;
            return (
              <div key={e.id} id={isFirstOfDate ? `day-${e.date}` : undefined} className="scroll-mt-4">
                <EventCard
                  event={e}
                  currentUserId={userId}
                  confirmedCount={confirmedById.get(e.id) ?? 0}
                />
              </div>
            );
          })}
          {filteredEvents.length === 0 && (
            <p className="text-sm text-gray-500">
              {activeDept ? "Aucun événement pour ce filtre ce mois-ci." : "Aucun événement ce mois-ci."}
            </p>
          )}
        </div>
      </div>
  );
}
