import { createClient } from "@/lib/supabase/server";
import { ExpandableEventList } from "./ExpandableEventList";
import Link from "next/link";
import { InstallPrompt } from "@/components/InstallPrompt";

const recurrenceLabels: Record<string, string> = {
  weekly: "Toutes les semaines",
  biweekly: "Toutes les 2 semaines",
  monthly: "Tous les mois",
};

function groupAndBound(events: any[], todayStr: string, horizonStr: string) {
  const byGroup = new Map<string, any[]>();
  const standalone: any[] = [];

  for (const e of events) {
    if (e.recur_group) {
      if (!byGroup.has(e.recur_group)) byGroup.set(e.recur_group, []);
      byGroup.get(e.recur_group)!.push(e);
    } else {
      standalone.push({ ...e, isRecurring: false });
    }
  }

  const grouped: any[] = [];
  for (const occurrences of byGroup.values()) {
    occurrences.sort((a, b) => a.date.localeCompare(b.date));
    const nearest = occurrences[0];
    grouped.push({
      ...nearest,
      isRecurring: true,
      remainingCount: occurrences.length - 1,
      recurrenceLabel: nearest.recurrence ? recurrenceLabels[nearest.recurrence] ?? null : null,
    });
  }

  const all = [...standalone, ...grouped].sort((a, b) => a.date.localeCompare(b.date));
  return all.filter((e) => e.date >= todayStr && e.date <= horizonStr);
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData) return null;
  const userId = claimsData.claims.sub as string;

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const horizonDate = new Date(now);
  horizonDate.setDate(horizonDate.getDate() + 60);
  const horizon = `${horizonDate.getFullYear()}-${String(horizonDate.getMonth() + 1).padStart(2, "0")}-${String(horizonDate.getDate()).padStart(2, "0")}`;

  const weekEndDate = new Date(now);
  weekEndDate.setDate(weekEndDate.getDate() + 7);
  const weekEnd = `${weekEndDate.getFullYear()}-${String(weekEndDate.getMonth() + 1).padStart(2, "0")}-${String(weekEndDate.getDate()).padStart(2, "0")}`;

  // Pas de borne haute ici : on a besoin de connaître TOUTES les
  // occurrences futures d'une série pour compter "X dates prévues"
  // correctement, même au-delà de la fenêtre d'affichage de 60 jours.
  const { data: events } = await supabase
    .from("events")
    .select(
      "id, title, date, recur_group, recurrence, event_departments(departments(name, color)), event_assignments(id, user_id, status, role_id, department_roles(title))"
    )
    .gte("date", today)
    .order("date");

  const eventsForDisplay = (events ?? []).map((e: any) => ({
    ...e,
    departments: (e.event_departments ?? []).map((ed: any) => ed.departments).filter(Boolean),
  }));

  const invitedRaw = eventsForDisplay.filter((e: any) =>
    e.event_assignments.some((a: any) => a.user_id === userId && a.status === "invited")
  );
  const acceptedRaw = eventsForDisplay.filter((e: any) =>
    e.event_assignments.some((a: any) => a.user_id === userId && a.status === "accepted")
  );
  const openRaw = eventsForDisplay.filter(
    (e: any) => !e.event_assignments.some((a: any) => a.user_id === userId)
  );

  const invited = groupAndBound(invitedRaw, today, horizon);
  const openEvents = groupAndBound(openRaw, today, horizon);

  const acceptedGrouped = groupAndBound(acceptedRaw, today, horizon).map((e: any) => ({
    ...e,
    bucket: e.date <= weekEnd ? "Cette semaine" : "Plus tard",
  }));

  // La RLS ne renvoie que les affectations qu'on a le droit de lire : compter
  // le tableau reçu donnerait zéro sur les événements d'un autre département.
  const displayedIds = Array.from(
    new Set([...invited, ...acceptedGrouped, ...openEvents].map((e: any) => e.id))
  );
  const confirmedById = new Map<string, number>();
  if (displayedIds.length > 0) {
    const { data: counts } = await supabase.rpc("event_confirmed_counts", {
      event_ids: displayedIds,
    });
    for (const row of counts ?? []) {
      confirmedById.set((row as any).event_id, (row as any).confirmed);
    }
  }
  const withCount = (list: any[]) =>
    list.map((e: any) => ({ ...e, confirmedCount: confirmedById.get(e.id) ?? 0 }));

  const thisWeekCount = acceptedGrouped.filter((e: any) => e.bucket === "Cette semaine").length;

  return (
    <div className="p-6 md:p-8 max-w-xl">
      <div className="mb-6 max-w-sm">
        <InstallPrompt />
      </div>
      <h1 className="font-display text-xl font-semibold mb-1">Tableau de bord</h1>
      <p className="text-sm text-gray-500 mb-6">
        Vos invitations, vos événements confirmés, et ceux ouverts à tous.
      </p>

      <div className="flex gap-3 mb-6">
        <div className="flex-1 bg-white border border-gray-200 rounded-lg p-3 text-center">
          <p className="text-lg font-bold text-accent">{invited.length}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">en attente</p>
        </div>
        <div className="flex-1 bg-white border border-gray-200 rounded-lg p-3 text-center">
          <p className="text-lg font-bold text-ink">{thisWeekCount}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">cette semaine</p>
        </div>

      </div>

      <p className="text-sm font-semibold mb-2">En attente de votre réponse</p>
      <div className="mb-8">
        <ExpandableEventList
          events={withCount(invited)}
          currentUserId={userId}
          emptyText="Aucune invitation en attente."
        />
      </div>

      <p className="text-sm font-semibold mb-2">À venir, confirmés</p>
      <div className="mb-8">
        <ExpandableEventList
          events={withCount(acceptedGrouped)}
          currentUserId={userId}
          emptyText="Aucun événement confirmé à venir."
        />
      </div>

      <p className="text-sm font-semibold mb-2">Autres événements — proposez-vous</p>
      <div>
        <ExpandableEventList
          events={withCount(openEvents)}
          currentUserId={userId}
          emptyText="Rien de nouveau à proposer."
        />
      </div>
      <Link
        href="/calendrier"
        className="block text-center text-xs text-gray-400 mt-4"
      >
        Voir plus sur le Calendrier ›
      </Link>
    </div>
  );
}
