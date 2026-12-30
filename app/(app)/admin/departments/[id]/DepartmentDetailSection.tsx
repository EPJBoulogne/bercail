"use client";

import { useState, useTransition } from "react";
import { updateDepartment, addMember, removeMember, toggleManager, addRole, removeRole } from "./actions";
import { createLocation } from "@/app/(app)/calendrier/actions";
import { ToggleSwitch } from "@/components/ToggleSwitch";
import { OverflowMenu } from "@/components/OverflowMenu";
import { useCloseOnBack } from "@/lib/useCloseOnBack";
import { LocationPicker, PickerLocation } from "@/components/LocationPicker";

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
const colorLabels: Record<string, string> = {
  accent: "Corail",
  success: "Vert",
  warning: "Ambre",
  danger: "Rouge",
  blue: "Bleu",
  violet: "Violet",
  teal: "Sarcelle",
  fuchsia: "Fuchsia",
};

type Member = { id: string; name: string; isManager: boolean };
type Role = { id: string; title: string };
type Profile = { id: string; name: string };

export function DepartmentDetailSection({
  departmentId,
  name,
  color,
  isWorship,
  sharesAssignments,
  defaultLocationId,
  locations,
  members,
  roles,
  allProfiles,
  isAdmin,
  canManage,
}: {
  departmentId: string;
  name: string;
  color: string;
  isWorship: boolean;
  sharesAssignments: boolean;
  defaultLocationId: string | null;
  locations: PickerLocation[];
  members: Member[];
  roles: Role[];
  allProfiles: Profile[];
  isAdmin: boolean;
  canManage: boolean;
}) {
  const [tab, setTab] = useState<"info" | "membres" | "roles">("info");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [editingInfo, setEditingInfo] = useState(false);
  const [current, setCurrent] = useState({
    name,
    color,
    isWorship,
    sharesAssignments,
    defaultLocationId,
  });
  const [knownLocations, setKnownLocations] = useState<PickerLocation[]>(locations);
  const [editLocationId, setEditLocationId] = useState<string | null>(defaultLocationId);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
useCloseOnBack(removingMemberId !== null, () => setRemovingMemberId(null));
useCloseOnBack(locationPickerOpen, () => setLocationPickerOpen(false));

  const editLocation = knownLocations.find((l) => l.id === editLocationId) ?? null;
  const currentLocation = knownLocations.find((l) => l.id === current.defaultLocationId) ?? null;

  function startEditing() {
    setEditLocationId(current.defaultLocationId);
    setEditingInfo(true);
  }

  function handleInfoSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await updateDepartment(formData);
        setCurrent({
          name: formData.get("name") as string,
          color: formData.get("color") as string,
          isWorship: formData.get("isWorship") === "on",
          sharesAssignments: formData.get("sharesAssignments") === "on",
          defaultLocationId: (formData.get("defaultLocationId") as string) || null,
        });
        setEditingInfo(false);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  async function handleCreateLocation(name: string, address: string, mapLink: string) {
    const location = await createLocation(name, address, mapLink);
    setKnownLocations((prev) => [...prev, location]);
    return location;
  }

  function run(action: (fd: FormData) => Promise<void>, fd: FormData) {
    startTransition(async () => {
      try {
        await action(fd);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function confirmRemoveMember(userId: string) {
    const fd = new FormData();
    fd.set("departmentId", departmentId);
    fd.set("userId", userId);
    run(removeMember, fd);
    setRemovingMemberId(null);
  }

  const candidates = allProfiles.filter((p) => !members.some((m) => m.id === p.id));
  const candidateSelectId = `add-member-${departmentId}`;
  const roleTitleId = `new-role-title-${departmentId}`;
  const removingMember = members.find((m) => m.id === removingMemberId);

  return (
    <div className="max-w-2xl">
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab("info")}
          className={`text-sm rounded-md px-3 py-1.5 ${tab === "info" ? "bg-accent text-white" : "border border-gray-300"}`}
        >
          Informations
        </button>
        <button
          onClick={() => setTab("membres")}
          className={`text-sm rounded-md px-3 py-1.5 ${tab === "membres" ? "bg-accent text-white" : "border border-gray-300"}`}
        >
          Membres
        </button>
        <button
          onClick={() => setTab("roles")}
          className={`text-sm rounded-md px-3 py-1.5 ${tab === "roles" ? "bg-accent text-white" : "border border-gray-300"}`}
        >
          Rôles
        </button>
      </div>

      {error && <p className="text-sm text-danger mb-3">{error}</p>}

      {tab === "info" && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Informations</h2>
            {isAdmin && !editingInfo && (
              <button
                onClick={startEditing}
                className="bg-accent text-white text-sm rounded-md px-3 py-1.5"
              >
                Modifier
              </button>
            )}
          </div>
          {!editingInfo ? (
            <dl className="space-y-3">
              <div>
                <dt className="text-[10px] uppercase text-gray-400">Nom</dt>
                <dd className="text-sm flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${colorClasses[current.color]}`} />
                  {current.name}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-gray-400">Couleur</dt>
                <dd className="text-sm">{colorLabels[current.color]}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-gray-400">Répertoire/Listes</dt>
                <dd className="text-sm">{current.isWorship ? "Débloqué pour ses membres" : "Non"}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-gray-400">Partage des affectations</dt>
                <dd className="text-sm">
                  {current.sharesAssignments
                    ? "Voit les autres départements qui partagent"
                    : "Cloisonné — ne voit que ses propres affectations"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase text-gray-400">Lieu habituel</dt>
                <dd className="text-sm">
                  {currentLocation ? currentLocation.name : "Aucun — champ laissé vide à chaque événement"}
                </dd>
              </div>
            </dl>
          ) : (
            <form action={handleInfoSubmit} className="space-y-4">
              <input type="hidden" name="id" value={departmentId} />
              <input type="hidden" name="defaultLocationId" value={editLocationId ?? ""} />
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">
                  Nom <span className="text-danger">*</span>
                </label>
                <input
                  name="name"
                  defaultValue={current.name}
                  required
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">Couleur</label>
                <select
                  name="color"
                  defaultValue={current.color}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                >
                  {Object.entries(colorLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">Lieu habituel</label>
                <button
                  type="button"
                  onClick={() => setLocationPickerOpen(true)}
                  className="w-full flex items-center justify-between rounded-md border border-gray-300 px-3 py-2 text-sm text-left"
                >
                  <span className={editLocation ? "" : "text-gray-400"}>
                    {editLocation ? editLocation.name : "Aucun"}
                  </span>
                  <span className="text-gray-400 flex-shrink-0">›</span>
                </button>
                <p className="text-[11px] text-gray-400 mt-1">
                  Pré-rempli automatiquement à la création d'un événement pour ce département.
                </p>
              </div>
              <ToggleSwitch
                name="sharesAssignments"
                defaultChecked={current.sharesAssignments}
                label="Partage des affectations"
              />
              <p className="text-[11px] text-gray-400 -mt-2">
                Ses membres voient qui sert dans les autres départements qui partagent aussi
                leurs affectations.
              </p>
              <ToggleSwitch
                name="isWorship"
                defaultChecked={current.isWorship}
                label="Débloque le Répertoire/Listes pour ses membres"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingInfo(false)}
                  disabled={pending}
                  className="text-sm border border-gray-300 rounded-md px-3 py-2"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
                >
                  {pending ? "…" : "Enregistrer"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === "membres" && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-3">Membres · {members.length}</h2>
          <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 mb-3">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-3 py-2.5 text-sm gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate">{m.name}</span>
                  {m.isManager && (
                    <span className="text-[9px] bg-accent-soft text-accent rounded-full px-1.5 py-0.5 flex-shrink-0">
                      Responsable
                    </span>
                  )}
                </div>
                {canManage && (
                  <OverflowMenu
                    items={[
                      {
                        label: m.isManager ? "Retirer la responsabilité" : "Rendre responsable",
                        onClick: () => {
                          const fd = new FormData();
                          fd.set("departmentId", departmentId);
                          fd.set("userId", m.id);
                          fd.set("isManager", String(!m.isManager));
                          run(toggleManager, fd);
                        },
                      },
                      {
                        label: "Retirer du département",
                        onClick: () => setRemovingMemberId(m.id),
                        destructive: true,
                      },
                    ]}
                  />
                )}
              </div>
            ))}
            {members.length === 0 && (
              <p className="text-sm text-gray-500 px-3 py-2">Aucun membre.</p>
            )}
          </div>
          {canManage && candidates.length > 0 && (
            <div className="flex gap-2">
              <select id={candidateSelectId} className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm">
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const select = document.getElementById(candidateSelectId) as HTMLSelectElement;
                  const fd = new FormData();
                  fd.set("departmentId", departmentId);
                  fd.set("userId", select.value);
                  run(addMember, fd);
                }}
                disabled={pending}
                className="text-sm border border-gray-300 rounded-md px-3 py-2"
              >
                Ajouter
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "roles" && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-3">Rôles</h2>
          <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 mb-3">
            {roles.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{r.title}</span>
                {canManage && (
                  <button
                    onClick={() => {
                      const fd = new FormData();
                      fd.set("departmentId", departmentId);
                      fd.set("roleId", r.id);
                      run(removeRole, fd);
                    }}
                    disabled={pending}
                    className="text-xs text-danger border border-danger rounded-md px-2 py-1"
                  >
                    Retirer
                  </button>
                )}
              </div>
            ))}
            {roles.length === 0 && (
              <p className="text-sm text-gray-500 px-3 py-2">Aucun rôle.</p>
            )}
          </div>
          {canManage && (
            <div className="flex gap-2">
              <input
                id={roleTitleId}
                placeholder="Intitulé du rôle"
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const titleInput = document.getElementById(roleTitleId) as HTMLInputElement;
                  const fd = new FormData();
                  fd.set("departmentId", departmentId);
                  fd.set("title", titleInput.value);
                  run(addRole, fd);
                  titleInput.value = "";
                }}
                disabled={pending}
                className="text-sm border border-gray-300 rounded-md px-3 py-2"
              >
                Ajouter
              </button>
            </div>
          )}
        </div>
      )}

      {removingMemberId && removingMember && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => !pending && setRemovingMemberId(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-lg p-5 w-full max-w-sm">
            <p className="font-display text-base font-semibold mb-1">
              Retirer {removingMember.name} du département ?
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Cette personne ne sera plus membre de {current.name}.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRemovingMemberId(null)}
                disabled={pending}
                className="text-sm border border-gray-300 rounded-md px-3 py-2"
              >
                Annuler
              </button>
              <button
                onClick={() => confirmRemoveMember(removingMember.id)}
                disabled={pending}
                className="bg-danger text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
              >
                {pending ? "…" : "Retirer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {locationPickerOpen && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => setLocationPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-lg w-full max-w-sm overflow-hidden"
          >
            <LocationPicker
              locations={knownLocations}
              selectedId={editLocationId}
              onSelect={(location) => setEditLocationId(location?.id ?? null)}
              onCreate={handleCreateLocation}
              onClose={() => setLocationPickerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}