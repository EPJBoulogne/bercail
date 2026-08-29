"use client";

import { useState, useTransition, useMemo } from "react";
import { createEvent, createLocation } from "@/app/(app)/calendrier/actions";
import { TogglePills } from "@/components/TogglePills";
import { PersonPicker } from "@/components/PersonPicker";
import { useCloseOnBack } from "@/lib/useCloseOnBack";
import { LocationPicker, PickerLocation } from "@/components/LocationPicker";

type Member = { id: string; name: string };
type Role = { id: string; title: string };
type Department = {
  id: string;
  name: string;
  members: Member[];
  roles: Role[];
  defaultLocationId?: string | null;
};

export function CreateEventModal({
  departments,
  locations = [], 
  defaultDate,
  defaultDepartmentId,
  hideTrigger = false,
  startOpen = false,
  dateNotice,
  onClosed,
}: {
  departments: Department[];
  locations: PickerLocation[];
  defaultDate: string;
  defaultDepartmentId?: string | null;
  hideTrigger?: boolean;
  startOpen?: boolean;
  dateNotice?: string;
  onClosed?: () => void;
}) {
  const initialDepartmentIds =
    defaultDepartmentId && departments.some((d) => d.id === defaultDepartmentId)
      ? [defaultDepartmentId]
      : [];

  const initialDepartment = departments.find((d) => d.id === defaultDepartmentId);
  const initialLocationId = initialDepartment?.defaultLocationId ?? null;

  const [open, setOpen] = useState(startOpen);
  useCloseOnBack(open, closeModal);
  const [view, setView] = useState<"form" | "participants" | "location">("form");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [recurrence, setRecurrence] = useState("none");
  const [departmentIds, setDepartmentIds] = useState<string[]>(initialDepartmentIds);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [rolesByPerson, setRolesByPerson] = useState<Record<string, string>>({});
  const [locationId, setLocationId] = useState<string | null>(initialLocationId);
  const [knownLocations, setKnownLocations] = useState<PickerLocation[]>(locations);

  const selectedDepartments = departments.filter((d) => departmentIds.includes(d.id));

  const availableMembers = useMemo(() => {
    const seen = new Map<string, Member>();
    for (const d of selectedDepartments) for (const m of d.members) seen.set(m.id, m);
    return Array.from(seen.values());
  }, [selectedDepartments]);

  const availableRoles = useMemo(() => {
    const seen = new Map<string, Role>();
    for (const d of selectedDepartments) for (const r of d.roles) seen.set(r.id, r);
    return Array.from(seen.values());
  }, [selectedDepartments]);

  const selectedLocation = knownLocations.find((l) => l.id === locationId) ?? null;

  function handleDepartmentChange(next: string[]) {
    setDepartmentIds(next);
    setChecked(new Set());
    setRolesByPerson({});
  }

  function togglePerson(id: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCreateLocation(name: string, address: string, mapLink: string) {
    const location = await createLocation(name, address, mapLink);
    setKnownLocations((prev) => [...prev, location]);
    return location;
  }

  function reset() {
    setView("form");
    setTitle("");
    setDate(defaultDate);
    setRecurrence("none");
    setDepartmentIds(initialDepartmentIds);
    setChecked(new Set());
    setRolesByPerson({});
    setLocationId(initialLocationId);
    setError(null);
  }

  function closeModal() {
    setOpen(false);
    onClosed?.();
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    if (departmentIds.length === 0) {
      setError("Sélectionnez au moins un département.");
      return;
    }
    startTransition(async () => {
      try {
        await createEvent(formData);
        closeModal();
        reset();
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  const selectedNames = availableMembers
    .filter((m) => checked.has(m.id))
    .map((m) => m.name);

  return (
    <>
      {!hideTrigger && (
        <button
          onClick={() => setOpen(true)}
          className="bg-accent text-white text-sm rounded-md px-4 py-2"
        >
          + Créer un événement
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => !pending && view === "form" && closeModal()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`bg-white rounded-lg w-full max-w-sm ${
              view === "form" ? "p-6 max-h-[90vh] overflow-y-auto" : "overflow-hidden"
            }`}
          >
            {view === "participants" ? (
              <PersonPicker
                people={availableMembers}
                roles={availableRoles}
                selected={checked}
                rolesByPerson={rolesByPerson}
                onToggle={togglePerson}
                onSelectAll={(all) =>
                  setChecked(all ? new Set(availableMembers.map((m) => m.id)) : new Set())
                }
                onRoleChange={(personId, roleId) =>
                  setRolesByPerson((prev) => ({ ...prev, [personId]: roleId }))
                }
                onClose={() => setView("form")}
              />
            ) : view === "location" ? (
              <LocationPicker
                locations={knownLocations}
                selectedId={locationId}
                onSelect={(location) => setLocationId(location?.id ?? null)}
                onCreate={handleCreateLocation}
                onClose={() => setView("form")}
              />
            ) : (
              <>
                <h2 className="font-display text-lg font-semibold mb-4">
                  Créer un événement
                </h2>

                <form action={handleSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Titre <span className="text-danger">*</span>
                    </label>
                    <input
                      name="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Date <span className="text-danger">*</span>
                    </label>
                    <input
                      name="date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  {dateNotice && date === defaultDate && (
                    <p className="text-[11px] text-warning -mt-1">⚠ {dateNotice}</p>
                  )}

                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1.5">
                      Départements concernés
                    </label>
                    <TogglePills
                      options={departments.map((d) => ({ id: d.id, label: d.name }))}
                      value={departmentIds}
                      onChange={handleDepartmentChange}
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Récurrence
                    </label>
                    <select
                      name="recurrence"
                      value={recurrence}
                      onChange={(e) => setRecurrence(e.target.value)}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    >
                      <option value="none">Ne se répète pas</option>
                      <option value="weekly">Toutes les semaines</option>
                      <option value="biweekly">Toutes les 2 semaines</option>
                      <option value="monthly">Tous les mois</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Lieu
                    </label>
                    <button
                      type="button"
                      onClick={() => setView("location")}
                      className="w-full flex items-center justify-between rounded-md border border-gray-300 px-3 py-2 text-sm text-left"
                    >
                      <span className={selectedLocation ? "" : "text-gray-400"}>
                        {selectedLocation
                          ? selectedLocation.name
                          : "Aucun lieu sélectionné"}
                      </span>
                      <span className="text-gray-400 flex-shrink-0">›</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Participants
                    </label>
                    <button
                      type="button"
                      onClick={() => setView("participants")}
                      disabled={availableMembers.length === 0}
                      className="w-full flex items-center justify-between rounded-md border border-gray-300 px-3 py-2 text-sm text-left disabled:opacity-60"
                    >
                      <span className={checked.size === 0 ? "text-gray-400" : ""}>
                        {availableMembers.length === 0
                          ? "Sélectionnez un département d'abord"
                          : checked.size === 0
                          ? "Aucun participant"
                          : `${checked.size} personne${checked.size > 1 ? "s" : ""} sélectionnée${checked.size > 1 ? "s" : ""}`}
                      </span>
                      <span className="text-gray-400 flex-shrink-0">›</span>
                    </button>
                    {selectedNames.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {selectedNames.map((n) => (
                          <span
                            key={n}
                            className="text-[11px] bg-gray-100 text-gray-700 rounded-full px-2.5 py-0.5"
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {departmentIds.map((id) => (
                    <input key={id} type="hidden" name="departmentIds" value={id} />
                  ))}
                  {Array.from(checked).map((id) => (
                    <input key={id} type="hidden" name="inviteeIds" value={id} />
                  ))}
                  {Array.from(checked).map((id) =>
                    rolesByPerson[id] ? (
                      <input
                        key={`role_${id}`}
                        type="hidden"
                        name={`role_${id}`}
                        value={rolesByPerson[id]}
                      />
                    ) : null
                  )}
                  <input type="hidden" name="locationId" value={locationId ?? ""} />

                  {error && <p className="text-sm text-danger">{error}</p>}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={pending}
                      className="text-sm border border-gray-300 rounded-md px-3 py-2"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={pending || departmentIds.length === 0}
                      className="bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
                    >
                      {pending ? "Création…" : "Créer"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}