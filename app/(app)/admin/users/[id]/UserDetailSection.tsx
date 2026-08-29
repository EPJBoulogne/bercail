"use client";

import { useState, useTransition } from "react";
import { updateUserInfo, setAdmin, addUserToDepartment, removeUserFromDepartment, toggleManager } from "./actions";
import { DepartmentPicker } from "@/components/DepartmentPicker";
import { useCloseOnBack } from "@/lib/useCloseOnBack";

const badgeClasses: Record<string, string> = {
  accent: "bg-accent/10 text-accent",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  blue: "bg-blue/10 text-blue",
  violet: "bg-violet/10 text-violet",
  teal: "bg-teal/10 text-teal",
  fuchsia: "bg-fuchsia/10 text-fuchsia",
};
const dotClasses: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  blue: "bg-blue",
  violet: "bg-violet",
  teal: "bg-teal",
  fuchsia: "bg-fuchsia",
};

type Department = { id: string; name: string; color: string };
type Membership = { departmentId: string; isManager: boolean };

export function UserDetailSection({
  userId,
  name,
  email,
  phone,
  isAdmin,
  status,
  departments,
  memberships,
}: {
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  isAdmin: boolean;
  status: string;
  departments: Department[];
  memberships: Membership[];
}) {
  const [tab, setTab] = useState<"info" | "departements">("info");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [editingInfo, setEditingInfo] = useState(false);
  const [current, setCurrent] = useState({ name, phone });
  const [currentIsAdmin, setCurrentIsAdmin] = useState(isAdmin);
  const [currentMemberships, setCurrentMemberships] = useState(memberships);
  const [confirmingAdminAction, setConfirmingAdminAction] = useState<"promote" | "revoke" | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useCloseOnBack(confirmingAdminAction !== null, () => setConfirmingAdminAction(null));
  useCloseOnBack(pickerOpen, () => setPickerOpen(false));

  function run(action: (fd: FormData) => Promise<void>, fd: FormData) {
    startTransition(async () => {
      try {
        await action(fd);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleInfoSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await updateUserInfo(formData);
        setCurrent({
          name: formData.get("name") as string,
          phone: (formData.get("phone") as string) || null,
        });
        setEditingInfo(false);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handlePromoteAdmin() {
    setError(null);
    startTransition(async () => {
      try {
        await setAdmin(userId, true);
        setCurrentIsAdmin(true);
        setConfirmingAdminAction(null);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleRevokeAdmin() {
    setError(null);
    startTransition(async () => {
      try {
        await setAdmin(userId, false);
        setCurrentIsAdmin(false);
        setConfirmingAdminAction(null);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleDepartmentSelectionChange(nextIds: string[]) {
    setError(null);
    const currentIds = currentMemberships.map((m) => m.departmentId);
    const added = nextIds.filter((id) => !currentIds.includes(id));
    const removed = currentIds.filter((id) => !nextIds.includes(id));

    setCurrentMemberships((prev) => [
      ...prev.filter((m) => !removed.includes(m.departmentId)),
      ...added.map((id) => ({ departmentId: id, isManager: false })),
    ]);

    for (const departmentId of added) {
      const fd = new FormData();
      fd.set("userId", userId);
      fd.set("departmentId", departmentId);
      run(addUserToDepartment, fd);
    }
    for (const departmentId of removed) {
      const fd = new FormData();
      fd.set("userId", userId);
      fd.set("departmentId", departmentId);
      run(removeUserFromDepartment, fd);
    }
  }

  function handleManagerToggle(departmentId: string, checked: boolean) {
    setError(null);
    setCurrentMemberships((prev) =>
      prev.map((m) => (m.departmentId === departmentId ? { ...m, isManager: checked } : m))
    );
    const fd = new FormData();
    fd.set("departmentId", departmentId);
    fd.set("userId", userId);
    fd.set("isManager", String(checked));
    run(toggleManager, fd);
  }

  const selectedDepartmentIds = currentMemberships.map((m) => m.departmentId);
  const selectedNames = currentMemberships
    .map((m) => departments.find((d) => d.id === m.departmentId)?.name)
    .filter(Boolean);

  return (
    <div className="max-w-lg">
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab("info")}
          className={`text-sm rounded-md px-3 py-1.5 ${tab === "info" ? "bg-accent text-white" : "border border-gray-300"}`}
        >
          Informations
        </button>
        <button
          onClick={() => setTab("departements")}
          className={`text-sm rounded-md px-3 py-1.5 ${tab === "departements" ? "bg-accent text-white" : "border border-gray-300"}`}
        >
          Départements & rôles
        </button>
      </div>

      {error && <p className="text-sm text-danger mb-3">{error}</p>}

      {tab === "info" && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Informations</h2>
            {!editingInfo && (
              <button
                onClick={() => setEditingInfo(true)}
                className="bg-accent text-white text-sm rounded-md px-3 py-1.5"
              >
                Modifier
              </button>
            )}
          </div>

          {!editingInfo ? (
            <>
              <dl className="space-y-3">
                <div>
                  <dt className="text-[10px] uppercase text-gray-400">Nom complet</dt>
                  <dd className="text-sm">{current.name}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-gray-400">Email</dt>
                  <dd className="text-sm">{email}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-gray-400">Téléphone</dt>
                  <dd className="text-sm">{current.phone || "—"}</dd>
                </div>
              </dl>
              {status !== "active" && (
                <p className="text-xs text-warning mt-3">
                  Statut actuel : {status === "pending" ? "en attente" : "refusé"} — passez
                  par « Comptes en attente » pour l&apos;activer.
                </p>
              )}
            </>
          ) : (
            <form action={handleInfoSubmit} className="space-y-4">
              <input type="hidden" name="id" value={userId} />
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">
                  Nom complet <span className="text-danger">*</span>
                </label>
                <input
                  name="name"
                  defaultValue={current.name}
                  required
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">Email</label>
                <input
                  value={email}
                  disabled
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-gray-50 text-gray-400 cursor-not-allowed"
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  Modifiable uniquement par la personne elle-même, depuis ses préférences.
                </p>
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">Téléphone</label>
                <input
                  name="phone"
                  defaultValue={current.phone ?? ""}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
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

      {tab === "departements" && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <p className="text-sm font-semibold mb-1">Administrateur</p>
            <p className="text-xs text-gray-500 mb-3">
              Accès complet, indépendamment des départements ci-dessous.
            </p>
            {currentIsAdmin ? (
              <div className="flex items-center justify-between">
                <span className="text-[11px] bg-accent-soft text-accent rounded-full px-2.5 py-0.5">
                  Administrateur
                </span>
                <button
                  onClick={() => setConfirmingAdminAction("revoke")}
                  disabled={pending}
                  className="text-xs text-danger border border-danger rounded-md px-2.5 py-1.5"
                >
                  Retirer les droits administrateur
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmingAdminAction("promote")}
                disabled={pending}
                className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5"
              >
                Promouvoir administrateur
              </button>
            )}
          </div>

          {confirmingAdminAction && (
            <div
              className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
              onClick={() => !pending && setConfirmingAdminAction(null)}
            >
              <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-lg p-5 w-full max-w-sm">
                <p className="font-display text-base font-semibold mb-1">
                  {confirmingAdminAction === "promote"
                    ? `Promouvoir ${current.name} administrateur ?`
                    : `Retirer les droits administrateur de ${current.name} ?`}
                </p>
                <p className="text-sm text-gray-500 mb-4">
                  {confirmingAdminAction === "promote"
                    ? "Cette personne aura un accès complet à toute l'application."
                    : "Son rôle redeviendra membre ou responsable, selon les départements ci-dessous."}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setConfirmingAdminAction(null)}
                    disabled={pending}
                    className="text-sm border border-gray-300 rounded-md px-3 py-2"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={confirmingAdminAction === "promote" ? handlePromoteAdmin : handleRevokeAdmin}
                    disabled={pending}
                    className="bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
                  >
                    {pending ? "…" : "Confirmer"}
                  </button>
                </div>
              </div>
            </div>
          )}

                    <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold">Départements</p>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5"
              >
                Modifier
              </button>
            </div>
            {currentMemberships.length === 0 ? (
              <p className="text-sm text-gray-400">Aucun département.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {currentMemberships.map((m) => {
                  const dept = departments.find((d) => d.id === m.departmentId);
                  if (!dept) return null;
                  return (
                    <span
                      key={m.departmentId}
                      className={`text-[11px] rounded-full pl-2 pr-2.5 py-0.5 inline-flex items-center gap-1.5 ${
                        badgeClasses[dept.color] ?? badgeClasses.accent
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotClasses[dept.color] ?? dotClasses.accent}`}
                      />
                      {dept.name}
                      {m.isManager && (
                        <span
                          className={`text-white text-[9px] font-semibold rounded-full px-1.5 py-0.5 ml-0.5 ${
                            dotClasses[dept.color] ?? dotClasses.accent
                          }`}
                        >
                          RESPONSABLE
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {pickerOpen && (
            <div
              className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
              onClick={() => setPickerOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-lg w-full max-w-sm overflow-hidden"
              >
                <DepartmentPicker
                  departments={departments}
                  selected={new Set(selectedDepartmentIds)}
                  onToggle={(id) => {
                    const isSelected = selectedDepartmentIds.includes(id);
                    handleDepartmentSelectionChange(
                      isSelected
                        ? selectedDepartmentIds.filter((x) => x !== id)
                        : [...selectedDepartmentIds, id]
                    );
                  }}
                  onSelectAll={(all) =>
                    handleDepartmentSelectionChange(all ? departments.map((d) => d.id) : [])
                  }
                  managedIds={
                    new Set(currentMemberships.filter((m) => m.isManager).map((m) => m.departmentId))
                  }
                  onManagerToggle={handleManagerToggle}
                  onClose={() => setPickerOpen(false)}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}