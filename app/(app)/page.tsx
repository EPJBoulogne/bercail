import { createClient } from "@/lib/supabase/server";
import { EventCard } from "./calendrier/EventCard";

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData) return null; // le layout gère déjà la redirection si non connecté
  const userId = claimsData.claims.sub as string;

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const { data: events } = await supabase
    .from("events")
    .select(
      "id, title, date, event_departments(departments(name, color)), event_assignments(id, user_id, status)"
    )
    .gte("date", today)
    .order("date");

  const eventsForDisplay = (events ?? []).map((e: any) => ({
    ...e,
    departments: (e.event_departments ?? []).map((ed: any) => ed.departments).filter(Boolean),
  }));

  const invited = eventsForDisplay.filter((e: any) =>
    e.event_assignments.some((a: any) => a.user_id === userId && a.status === "invited")
  );
  const accepted = eventsForDisplay.filter((e: any) =>
    e.event_assignments.some((a: any) => a.user_id === userId && a.status === "accepted")
  );
  const openEvents = eventsForDisplay.filter(
    (e: any) => !e.event_assignments.some((a: any) => a.user_id === userId)
  );

  function renderList(list: any[], emptyText: string) {
    if (list.length === 0) return <p className="text-sm text-gray-500">{emptyText}</p>;
    return (
      <div className="space-y-3">
        {list.map((e: any) => (
          <EventCard key={e.id} event={e} currentUserId={userId} />
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-xl">
      <h1 className="font-display text-xl font-semibold mb-1">Tableau de bord</h1>
      <p className="text-sm text-gray-500 mb-6">
        Vos invitations, vos événements confirmés, et ceux ouverts à tous.
      </p>

      <p className="text-sm font-semibold mb-2">En attente de votre réponse</p>
      <div className="mb-8">{renderList(invited, "Aucune invitation en attente.")}</div>

      <p className="text-sm font-semibold mb-2">À venir, confirmés</p>
      <div className="mb-8">{renderList(accepted, "Aucun événement confirmé à venir.")}</div>

      <p className="text-sm font-semibold mb-2">Autres événements — proposez-vous</p>
      <div>{renderList(openEvents, "Rien de nouveau à proposer.")}</div>
    </div>
  );
}