"use client";
import { useState, useTransition, useRef } from "react";
import { deleteUnavailability } from "./actions";
import { CreateUnavailabilityModal } from "@/components/CreateUnavailabilityModal";

const UNDO_DELAY = 5000;
const SWIPE_DISMISS_THRESHOLD = 80;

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

type DeptInfo = { id: string; name: string; color: string };
type MineItem = {
  id: string;
  start_date: string;
  end_date: string;
  department_id: string | null;
  note: string | null;
};
type TeamItem = {
  id: string;
  start_date: string;
  end_date: string;
  userId: string;
  name: string;
  departments: DeptInfo[];
  department: DeptInfo | null;
  note: string | null;
};

export function DisponibiliteSection({
  initialMine,
  team,
  myDepartments,
  defaultDepartmentId,
  todayStr,
}: {
  initialMine: MineItem[];
  team: TeamItem[];
  myDepartments: DeptInfo[];
  defaultDepartmentId: string | null;
  todayStr: string;
}) {
  const [tab, setTab] = useState<"mine" | "departement">("mine");
  const [items, setItems] = useState(initialMine);
  const [showPast, setShowPast] = useState(false);
  const [, startTransition] = useTransition();

  const [pendingDelete, setPendingDelete] = useState<{ item: MineItem; index: number } | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [swipeX, setSwipeX] = useState(0);
  const swipeStartX = useRef<number | null>(null);

  const myDeptIds = new Set(myDepartments.map((d) => d.id));
  const initialDept =
    defaultDepartmentId && myDeptIds.has(defaultDepartmentId) ? defaultDepartmentId : "";
  const [activeDept, setActiveDept] = useState(initialDept);
  const [search, setSearch] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");

  const [confirmation, setConfirmation] = useState<string | null>(null);
  const confirmationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const departmentName = (id: string | null) =>
    id ? myDepartments.find((d) => d.id === id)?.name ?? null : null;

  function handleCreated(inserted: MineItem) {
    setItems((prev) => [...prev, inserted]);
    setConfirmation(`Période ${inserted.start_date} → ${inserted.end_date} ajoutée.`);
    if (confirmationTimerRef.current) clearTimeout(confirmationTimerRef.current);
    confirmationTimerRef.current = setTimeout(() => setConfirmation(null), 3000);
  }

  function handleDeleteClick(item: MineItem) {
    const index = items.findIndex((i) => i.id === item.id);
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setPendingDelete({ item, index });
    setSwipeX(0);
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    deleteTimerRef.current = setTimeout(() => {
      startTransition(() => {
        deleteUnavailability(item.id);
      });
      setPendingDelete(null);
    }, UNDO_DELAY);
  }

  function handleUndo() {
    if (!pendingDelete) return;
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    setItems((prev) => {
      const next = [...prev];
      next.splice(pendingDelete.index, 0, pendingDelete.item);
      return next;
    });
    setPendingDelete(null);
  }

  function dismissToast() {
    setPendingDelete(null);
  }

  function handleSwipeStart(clientX: number) {
    swipeStartX.current = clientX;
  }
  function handleSwipeMove(clientX: number) {
    if (swipeStartX.current === null) return;
    setSwipeX(clientX - swipeStartX.current);
  }
  function handleSwipeEnd() {
    if (Math.abs(swipeX) > SWIPE_DISMISS_THRESHOLD) {
      dismissToast();
    } else {
      setSwipeX(0);
    }
    swipeStartX.current = null;
  }

  const futureItems = items.filter((u) => u.end_date >= todayStr);
  const pastItems = items
    .filter((u) => u.end_date < todayStr)
    .sort((a, b) => (a.start_date < b.start_date ? 1 : -1));

  const periodFilterActive = Boolean(periodStart && periodEnd);

  // Une indisponibilité ciblée ne concerne que son département ; une
  // indisponibilité générale concerne tous ceux de la personne.
  const concernsDepartment = (u: TeamItem, deptId: string) =>
    u.department ? u.department.id === deptId : u.departments.some((d) => d.id === deptId);

  const filteredTeam = team.filter((u) => {
    if (activeDept === "mine") {
      const match = u.department
        ? myDeptIds.has(u.department.id)
        : u.departments.some((d) => myDeptIds.has(d.id));
      if (!match) return false;
    } else if (activeDept) {
      if (!concernsDepartment(u, activeDept)) return false;
    }
    if (search && !u.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (periodFilterActive) {
      const overlaps = u.start_date <= periodEnd && u.end_date >= periodStart;
      if (!overlaps) return false;
    } else if (u.end_date < todayStr) {
      // Les indisponibilités passées de l'équipe sont masquées, comme le sont
      // les siennes. Une période explicitement demandée reste prioritaire :
      // sinon filtrer sur un intervalle passé ne renverrait jamais rien.
      return false;
    }
    return true;
  });

  const grouped = new Map<string, TeamItem[]>();
  filteredTeam.forEach((u) => {
    const list = grouped.get(u.userId) ?? [];
    list.push(u);
    grouped.set(u.userId, list);
  });
  const groupedEntries = Array.from(grouped.entries()).sort((a, b) =>
    a[1][0].name.localeCompare(b[1][0].name)
  );

  // Onglets en soulignement plutôt qu'en aplat : la couleur pleine reste
  // réservée à l'unique action primaire de l'écran.
  const tabClass = (active: boolean) =>
    `text-sm pb-2 -mb-px border-b-2 transition-colors duration-100 ${
      active
        ? "border-accent text-accent font-medium"
        : "border-transparent text-gray-500"
    }`;

  return (
    <div className="p-6 md:p-8 max-w-lg">
      <h1 className="font-display text-xl font-semibold mb-1">Disponibilité</h1>
      <p className="text-sm text-gray-500 mb-5">
        Déclarez une période, modifiable à tout moment. Les dates sont visibles
        par l&apos;équipe ; le message, uniquement par vos responsables.
      </p>

      <div className="flex gap-5 border-b border-gray-200 mb-5">
        <button onClick={() => setTab("mine")} className={tabClass(tab === "mine")}>
          Mes disponibilités
        </button>
        <button
          onClick={() => setTab("departement")}
          className={tabClass(tab === "departement")}
        >
          Département
        </button>
      </div>

      {confirmation && <p className="text-sm text-success mb-3">{confirmation}</p>}

      {tab === "mine" && (
        <>
          <div className="mb-5">
            <CreateUnavailabilityModal
              myDepartments={myDepartments}
              onCreated={handleCreated}
            />
          </div>

          <p className="text-sm font-semibold mb-2">Mes indisponibilités</p>
          <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100 mb-2">
            {futureItems.map((u) => (
              <div key={u.id} className="flex items-start justify-between px-4 py-2.5 gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-mono">
                    {u.start_date} → {u.end_date}
                  </p>
                  {u.department_id && (
                    <p className="text-xs uppercase text-gray-500 mt-0.5">
                      {departmentName(u.department_id) ?? "Département"} uniquement
                    </p>
                  )}
                  {u.note && (
                    <p className="text-sm text-gray-600 mt-1 break-words">{u.note}</p>
                  )}
                </div>
                <button
                  onClick={() => handleDeleteClick(u)}
                  className="text-xs text-danger border border-danger rounded-md px-2 py-1 flex-shrink-0"
                >
                  Supprimer
                </button>
              </div>
            ))}
            {futureItems.length === 0 && (
              <p className="text-sm text-gray-500 px-4 py-2.5">
                Aucune indisponibilité à venir.
              </p>
            )}
          </div>

          {pendingDelete && (
            <div
              onPointerDown={(e) => handleSwipeStart(e.clientX)}
              onPointerMove={(e) => handleSwipeMove(e.clientX)}
              onPointerUp={handleSwipeEnd}
              onPointerCancel={handleSwipeEnd}
              style={{
                transform: `translateX(${swipeX}px)`,
                opacity: Math.max(1 - Math.abs(swipeX) / 200, 0.2),
                touchAction: "pan-y",
              }}
              className="mb-6 flex items-center justify-between bg-gray-800 text-white text-sm rounded-md px-3 py-2 cursor-grab select-none"
            >
              <span>
                Période {pendingDelete.item.start_date} → {pendingDelete.item.end_date} retirée
              </span>
              <button
                onClick={handleUndo}
                onPointerDown={(e) => e.stopPropagation()}
                className="underline text-accent-soft"
              >
                Annuler
              </button>
            </div>
          )}

          {pastItems.length > 0 && (
            <>
              <button
                onClick={() => setShowPast((prev) => !prev)}
                className="text-xs text-gray-500 underline mb-3"
              >
                {showPast
                  ? "Masquer les indisponibilités passées"
                  : `Voir mes indisponibilités passées (${pastItems.length})`}
              </button>

              {showPast && (
                <>
                  <p className="text-sm font-semibold mb-2 text-gray-500">Passées</p>
                  <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100 mb-8">
                    {pastItems.map((u) => (
                      <div key={u.id} className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-sm font-mono text-gray-400">
                          {u.start_date} → {u.end_date}
                        </span>
                        <button
                          onClick={() => handleDeleteClick(u)}
                          className="text-xs text-danger border border-danger rounded-md px-2 py-1"
                        >
                          Supprimer
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
      {tab === "departement" && (
        <>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un nom…"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm mb-3"
          />

          <div className="bg-white border border-gray-200 rounded-lg p-3 mb-4">
            <p className="text-[10px] uppercase text-gray-500 mb-2">
              Qui est indisponible sur une période ?
            </p>
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-[10px] uppercase text-gray-400 mb-1">Du</label>
                <input
                  type="date"
                  value={periodStart}
                  onChange={(e) => {
                    setPeriodStart(e.target.value);
                    if (!periodEnd || periodEnd < e.target.value) setPeriodEnd(e.target.value);
                  }}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-gray-400 mb-1">Au</label>
                <input
                  type="date"
                  value={periodEnd}
                  min={periodStart || undefined}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              {periodFilterActive && (
                <button
                  onClick={() => {
                    setPeriodStart("");
                    setPeriodEnd("");
                  }}
                  className="text-xs text-gray-500 underline"
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </div>

          {myDepartments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              <button
                onClick={() => setActiveDept("")}
                className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 ${
                  !activeDept
                    ? "bg-accent-soft border-accent text-accent"
                    : "border-gray-300 text-gray-500 active:bg-gray-100"
                }`}
              >
                Tous
              </button>
              {myDepartments.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setActiveDept(d.id)}
                  className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 inline-flex items-center gap-1.5 ${
                    activeDept === d.id
                      ? "bg-accent-soft border-accent text-accent"
                      : "border-gray-300 text-gray-500 active:bg-gray-100"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${colorClasses[d.color] ?? colorClasses.accent}`}
                  />
                  {d.name}
                </button>
              ))}
              {myDepartments.length >= 2 && (
                <button
                  onClick={() => setActiveDept("mine")}
                  className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 ${
                    activeDept === "mine"
                      ? "bg-accent-soft border-accent text-accent"
                      : "border-gray-300 text-gray-500 active:bg-gray-100"
                  }`}
                >
                  Mes départements
                </button>
              )}
            </div>
          )}

          <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
            {groupedEntries.map(([userId, periods]) => (
              <div key={userId} className="px-4 py-2.5">
                <p className="text-sm font-medium mb-1">{periods[0].name}</p>
                <div className="space-y-1.5">
                  {periods.map((p) => (
                    <div key={p.id}>
                      <p className="text-xs text-gray-500 font-mono">
                        {p.start_date} → {p.end_date}
                        {p.department && (
                          <span className="font-sans"> · {p.department.name} uniquement</span>
                        )}
                      </p>
                      {p.note && (
                        <p className="text-sm text-gray-600 mt-0.5 break-words">{p.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {groupedEntries.length === 0 && (
              <p className="text-sm text-gray-500 px-4 py-2.5">
                {periodFilterActive
                  ? "Personne d'indisponible sur cette période."
                  : search || activeDept
                    ? "Aucun résultat pour ce filtre."
                    : "Personne n'a déclaré d'indisponibilité."}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}