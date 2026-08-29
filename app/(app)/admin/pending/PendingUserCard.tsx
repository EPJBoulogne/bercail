"use client";

import { useState, useTransition } from "react";
import { approveUser, rejectUser } from "./actions";
import { DepartmentPicker } from "@/components/DepartmentPicker";
import { badgeClasses, dotClasses } from "@/lib/departmentColors";
import { useCloseOnBack } from "@/lib/useCloseOnBack";

type Department = { id: string; name: string; color: string };

export function PendingUserCard({
  user,
  departments,
}: {
  user: { id: string; name: string; email: string; phone: string | null };
  departments: Department[];
}) {
  const [pending, startTransition] = useTransition();
  const [confirmingReject, setConfirmingReject] = useState(false);
  const [selectedDepartmentIds, setSelectedDepartmentIds] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useCloseOnBack(confirmingReject, () => setConfirmingReject(false));
  useCloseOnBack(pickerOpen, () => setPickerOpen(false));

  const selectedSet = new Set(selectedDepartmentIds);

  function toggleDepartment(id: string) {
    setSelectedDepartmentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleApprove() {
    setError(null);
    const fd = new FormData();
    fd.set("userId", user.id);
    selectedDepartmentIds.forEach((id) => fd.append("departmentIds", id));
    startTransition(async () => {
      try {
        await approveUser(fd);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleReject() {
    setError(null);
    const fd = new FormData();
    fd.set("userId", user.id);
    startTransition(async () => {
      try {
        await rejectUser(fd);
        setConfirmingReject(false);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
        setConfirmingReject(false);
      }
    });
  }

  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-white">
      <div className="mb-3">
        <p className="font-medium text-sm">{user.name}</p>
        <p className="text-xs text-gray-500">
          {user.email}
          {user.phone ? ` · ${user.phone}` : ""}
        </p>
      </div>

      {error && <p className="text-sm text-danger mb-2">{error}</p>}

      {departments.length > 0 && (
        <div className="mb-3">
          <p className="text-[11px] uppercase text-gray-500 mb-1.5">Départements</p>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-left"
          >
            {selectedDepartmentIds.length === 0 ? (
              <span className="text-sm text-gray-400">Aucun département sélectionné</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedDepartmentIds.map((id) => {
                  const dept = departments.find((d) => d.id === id);
                  if (!dept) return null;
                  return (
                    <span
                      key={id}
                      className={`text-[11px] rounded-full pl-2 pr-2.5 py-0.5 inline-flex items-center gap-1.5 ${
                        badgeClasses[dept.color] ?? badgeClasses.accent
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotClasses[dept.color] ?? dotClasses.accent}`}
                      />
                      {dept.name}
                    </span>
                  );
                })}
              </div>
            )}
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleApprove}
          disabled={pending}
          className="bg-accent text-white text-sm rounded-md px-3 py-1.5 disabled:opacity-60"
        >
          Approuver
        </button>
        <button
          onClick={() => setConfirmingReject(true)}
          disabled={pending}
          className="text-sm text-danger border border-danger rounded-md px-3 py-1.5"
        >
          Refuser
        </button>
      </div>

      {confirmingReject && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => !pending && setConfirmingReject(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-lg p-5 w-full max-w-sm">
            <p className="font-display text-base font-semibold mb-1">
              Refuser la demande de {user.name} ?
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Cette personne ne pourra pas accéder à l&apos;application.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmingReject(false)}
                disabled={pending}
                className="text-sm border border-gray-300 rounded-md px-3 py-2"
              >
                Annuler
              </button>
              <button
                onClick={handleReject}
                disabled={pending}
                className="bg-danger text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
              >
                {pending ? "…" : "Refuser"}
              </button>
            </div>
          </div>
        </div>
      )}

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
              selected={selectedSet}
              onToggle={toggleDepartment}
              onSelectAll={(all) =>
                setSelectedDepartmentIds(all ? departments.map((d) => d.id) : [])
              }
              onClose={() => setPickerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}