"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  respondToAssignment,
  proposeSelf,
  inviteMember,
  setAssignmentRole,
  removeAssignment,
  updateEvent,
  deleteEvent,
} from "../actions";
import { colorClasses, statusLabel, statusClass } from "../EventCard";
import { TogglePills } from "@/components/TogglePills";
import { RecurrenceScopeDialog, type RecurrenceScope } from "@/components/RecurrenceScopeDialog";
import { useCloseOnBack } from "@/lib/useCloseOnBack";
import { MapPinIcon } from "@/components/NavIcons";

type Assignment = {
  id: string;
  user_id: string;
  status: string;
  role_id: string | null;
  profiles: { name: string } | null;
};
type Role = { id: string; title: string; department_id: string };
type Member = { id: string; name: string };
type DepartmentTag = { id: string; name: string; color: string };
type UnavailabilityRow = { user_id: string; start_date: string; end_date: string };
type EventLocation = { name: string; address: string | null; mapLink: string | null };

export function EventDetailSection({
  eventId,
  title,
  date,
  departments,
  allDepartments,
  isRecurring,
  assignments,
  myAssignment,
  currentUserId,
  isAdmin,
  canManage,
  managedDepartmentIds,
  participantDepartments,
  departmentNames,
  canSeeAssignments,
  confirmedCount,
  roles,
  members,
  unavailability,
  location,
}: {
  eventId: string;
  title: string;
  date: string;
  departments: DepartmentTag[];
  allDepartments: DepartmentTag[];
  isRecurring: boolean;
  assignments: Assignment[];
  myAssignment: Assignment | null;
  currentUserId: string;
  isAdmin: boolean;
  canManage: boolean;
  managedDepartmentIds: string[];
  participantDepartments: Record<string, string[]>;
  departmentNames: Record<string, string>;
  canSeeAssignments: boolean;
  confirmedCount: number;
  roles: Role[];
  members: Member[];
  unavailability: UnavailabilityRow[];
  location: EventLocation | null;
}) {
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [scopeAction, setScopeAction] = useState<"edit" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useCloseOnBack(editing, () => setEditing(false));
  useCloseOnBack(confirmingDelete, () => setConfirmingDelete(false));
  useCloseOnBack(removingId !== null, () => setRemovingId(null));
  useCloseOnBack(scopeAction !== null, () => setScopeAction(null));

  const [formTitle, setFormTitle] = useState(title);
  const [formDate, setFormDate] = useState(date);
  const [formDepartmentIds, setFormDepartmentIds] = useState<string[]>(
    departments.map((d) => d.id)
  );

  const assignedIds = new Set(assignments.map((a) => a.user_id));
  const candidates = members.filter((m) => !assignedIds.has(m.id));
  const roleTitleById = new Map(roles.map((r) => [r.id, r.title]));

  // Un participant hors de tout département de l'événement — quelqu'un qui
  // s'est proposé — retombe sur le cadrage par événement, faute de quoi plus
  // personne hormis l'admin ne pourrait le retirer.
  function departmentsOf(userId: string) {
    return participantDepartments[userId] ?? [];
  }
  function canManageParticipant(userId: string) {
    if (isAdmin) return true;
    if (!canManage) return false;
    const depts = departmentsOf(userId);
    if (depts.length === 0) return true;
    return depts.some((deptId) => managedDepartmentIds.includes(deptId));
  }
  // Pas de rattrapage ici, à la différence du retrait : proposer le rôle d'un
  // département à quelqu'un qui n'en fait pas partie n'a aucun sens. Sans
  // département commun avec l'événement, aucun rôle n'est offert.
  function rolesFor(userId: string) {
    const depts = departmentsOf(userId);
    return roles.filter((r) => depts.includes(r.department_id));
  }

  function isUnavailable(userId: string) {
    return unavailability.some(
      (u) => u.user_id === userId && date >= u.start_date && date <= u.end_date
    );
  }

  function run(action: (fd: FormData) => Promise<void>, fd: FormData) {
    startTransition(async () => {
      await action(fd);
    });
  }

  function respondPersonal(status: "accepted" | "declined") {
    const fd = new FormData();
    if (myAssignment) {
      fd.set("assignmentId", myAssignment.id);
      fd.set("status", status);
      run(respondToAssignment, fd);
    } else {
      fd.set("eventId", eventId);
      run(proposeSelf, fd);
    }
  }

  function handleRemove(assignmentId: string) {
    const fd = new FormData();
    fd.set("assignmentId", assignmentId);
    startTransition(async () => {
      await removeAssignment(fd);
      setRemovingId(null);
    });
  }

  function handleEditSubmit() {
    setError(null);
    if (formDepartmentIds.length === 0) {
      setError("Sélectionnez au moins un département.");
      return;
    }
    if (isRecurring) {
      setScopeAction("edit");
    } else {
      submitEdit("this");
    }
  }

  function submitEdit(scope: RecurrenceScope) {
    const fd = new FormData();
    fd.set("title", formTitle);
    fd.set("date", formDate);
    formDepartmentIds.forEach((id) => fd.append("departmentIds", id));
    startTransition(async () => {
      try {
        await updateEvent(eventId, scope, fd);
        setEditing(false);
        setScopeAction(null);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
        setScopeAction(null);
      }
    });
  }

  function handleDeleteClick() {
    if (isRecurring) {
      setScopeAction("delete");
    } else {
      submitDelete("this");
    }
  }

  function submitDelete(scope: RecurrenceScope) {
    startTransition(async () => {
      try {
        await deleteEvent(eventId, scope);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
        setScopeAction(null);
      }
    });
  }

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            {departments.map((d) => (
              <span
                key={d.id}
                className={`w-2 h-2 rounded-full flex-shrink-0 ${colorClasses[d.color] ?? colorClasses.accent}`}
              />
            ))}
            <span className="text-xs text-gray-500">{departments.map((d) => d.name).join(", ")}</span>
          </div>
          <h1 className="font-display text-xl font-semibold">{title}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{date}</p>
        </div>

        {canManage && (
          <div className="flex gap-2 flex-shrink-0">
            <button
              onClick={() => setEditing(true)}
              className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5"
            >
              Modifier
            </button>
            <button
              onClick={() => setConfirmingDelete(true)}
              className="text-xs border border-danger text-danger rounded-md px-2.5 py-1.5"
            >
              Supprimer
            </button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-danger mb-4">{error}</p>}

      {location && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4 flex items-start gap-3">
          <span className="w-5 h-5 flex-shrink-0 mt-0.5 text-gray-400"><MapPinIcon /></span>
          <div className="min-w-0">
            <p className="text-sm font-medium">{location.name}</p>
            {location.address && (
              <p className="text-xs text-gray-500 mt-0.5">{location.address}</p>
            )}
            {location.mapLink && (
              <a
                href={location.mapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-accent underline mt-1 inline-block"
              >
                Itinéraire
              </a>
            )}
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
        <p className="text-xs uppercase text-gray-500 mb-2">Ma participation</p>
        {myAssignment?.status === "accepted" || myAssignment?.status === "declined" ? (
          <div>
            <span className={`inline-flex text-sm rounded-full px-3 py-1.5 ${statusClass[myAssignment.status]}`}>
              {statusLabel[myAssignment.status]}
              <button
                disabled={pending}
                onClick={() => respondPersonal(myAssignment.status === "accepted" ? "declined" : "accepted")}
                className="ml-2 underline disabled:opacity-60"
              >
                Modifier
              </button>
            </span>
            {myAssignment.status === "accepted" && rolesFor(currentUserId).length > 0 && (
              <p className="text-sm text-gray-500 mt-2">
                <span className="text-xs uppercase text-gray-500">Ton rôle</span>{" "}
                {myAssignment.role_id && roleTitleById.get(myAssignment.role_id) ? (
                  <span className="text-ink font-medium">{roleTitleById.get(myAssignment.role_id)}</span>
                ) : (
                  <span className="italic text-gray-400">non précisé</span>
                )}
              </p>
            )}
          </div>
        ) : myAssignment?.status === "invited" ? (
          <div className="flex gap-2">
            <button
              disabled={pending}
              onClick={() => respondPersonal("accepted")}
              className="text-sm bg-accent text-white rounded-md px-3 py-1.5 disabled:opacity-60"
            >
              Accepter
            </button>
            <button
              disabled={pending}
              onClick={() => respondPersonal("declined")}
              className="text-sm border border-gray-300 rounded-md px-3 py-1.5 disabled:opacity-60"
            >
             Indisponible
            </button>
          </div>
        ) : myAssignment?.status === "proposed" ? (
          <span className="text-sm bg-accent-soft text-accent rounded-full px-3 py-1.5">
            Proposé — en attente
          </span>
        ) : (
          <button
            disabled={pending}
            onClick={() => respondPersonal("accepted")}
            className="text-sm border border-gray-300 rounded-md px-3 py-1.5 disabled:opacity-60"
          >
            Se proposer
          </button>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <p className="text-xs uppercase text-gray-500 mb-2">
          {canSeeAssignments ? `Participants · ${assignments.length}` : "Participants"}
        </p>

        {canSeeAssignments ? (
          <div className="divide-y divide-gray-100 mb-3">
            {assignments.map((a) => {
              const isMe = a.user_id === currentUserId;
              const roleTitle = a.role_id ? roleTitleById.get(a.role_id) ?? null : null;
              const canManageThis = canManageParticipant(a.user_id);
              const availableRoles = rolesFor(a.user_id);
              const roleDepartmentIds = Array.from(
                new Set(availableRoles.map((r) => r.department_id))
              );
              return (
                <div
                  key={a.id}
                  className={`flex items-center justify-between py-2 text-sm gap-2 ${
                    isMe ? "bg-accent-soft -mx-2 px-2 rounded-md" : ""
                  }`}
                >
                  <span className="min-w-0 truncate">
                    {isMe ? "Toi" : a.profiles?.name}
                    {isUnavailable(a.user_id) && (
                      <span className="text-danger text-xs"> · indisponible</span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {availableRoles.length === 0 ? null : canManageThis ? (
                      <select
                        defaultValue={a.role_id ?? ""}
                        onChange={(e) => {
                          const fd = new FormData();
                          fd.set("assignmentId", a.id);
                          fd.set("roleId", e.target.value);
                          run(setAssignmentRole, fd);
                        }}
                        className="text-xs border border-gray-300 rounded-md px-1.5 py-1"
                      >
                        <option value="">Aucun rôle</option>
                        {roleDepartmentIds.length > 1
                          ? roleDepartmentIds.map((deptId) => (
                              <optgroup key={deptId} label={departmentNames[deptId] ?? "Département"}>
                                {availableRoles
                                  .filter((r) => r.department_id === deptId)
                                  .map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.title}
                                    </option>
                                  ))}
                              </optgroup>
                            ))
                          : availableRoles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.title}
                              </option>
                            ))}
                      </select>
                    ) : roleTitle ? (
                      <span className={`text-xs ${isMe ? "text-accent" : "text-gray-500"}`}>
                        {roleTitle}
                      </span>
                    ) : (
                      <span className="text-xs italic text-gray-400">non précisé</span>
                    )}
                    <span className={`text-[11px] rounded-full px-2 py-0.5 ${statusClass[a.status] ?? "bg-warning/10 text-warning"}`}>
                      {statusLabel[a.status]}
                    </span>
                    {canManageThis && (
                      <button
                        onClick={() => setRemovingId(a.id)}
                        aria-label={`Retirer ${a.profiles?.name}`}
                        title="Retirer"
                        className="w-6 h-6 flex items-center justify-center text-gray-300 hover:text-danger flex-shrink-0"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {assignments.length === 0 && (
              <p className="text-xs text-gray-500 py-2">Personne assigné pour l&apos;instant.</p>
            )}
          </div>
        ) : (
          <p className="text-xs text-gray-500 py-2 mb-3">
            {confirmedCount > 0
              ? `${confirmedCount} personne${confirmedCount > 1 ? "s" : ""} de service. Le détail est réservé aux départements concernés.`
              : "Aucune personne confirmée pour l'instant."}
          </p>
        )}

        {canManage && roles.length === 0 && (
          <p className="text-[11px] text-gray-400 mb-3">
            Aucun rôle défini pour ce département.{" "}
            <Link href="/admin" className="underline">
              Les créer
            </Link>
          </p>
        )}

        {canManage && candidates.length > 0 && (
          <select
            defaultValue=""
            onChange={(e) => {
              const fd = new FormData();
              fd.set("eventId", eventId);
              fd.set("userId", e.target.value);
              run(inviteMember, fd);
            }}
            className="w-full text-sm border border-gray-300 rounded-md px-3 py-2"
          >
            <option value="">Inviter un membre…</option>
            {candidates.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4"
          onClick={() => !pending && setEditing(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-lg p-6 w-full max-w-sm max-h-[90vh] overflow-y-auto"
          >
            <h2 className="font-display text-lg font-semibold mb-4">Modifier l&apos;événement</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">Titre</label>
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">
                  Date {isRecurring && "(uniquement pour cette occurrence)"}
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1.5">
                  Départements concernés
                </label>
                <TogglePills
                  options={allDepartments.map((d) => ({ id: d.id, label: d.name }))}
                  value={formDepartmentIds}
                  onChange={setFormDepartmentIds}
                />
              </div>
              {error && <p className="text-sm text-danger">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  disabled={pending}
                  className="text-sm border border-gray-300 rounded-md px-3 py-2"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleEditSubmit}
                  disabled={pending || formDepartmentIds.length === 0}
                  className="bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
                >
                  {pending ? "…" : "Enregistrer"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmingDelete && !isRecurring && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4"
          onClick={() => !pending && setConfirmingDelete(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-lg p-5 w-full max-w-sm">
            <p className="font-display text-base font-semibold mb-1">Supprimer « {title} » ?</p>
            <p className="text-sm text-gray-500 mb-4">Cette action est irréversible.</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmingDelete(false)}
                disabled={pending}
                className="text-sm border border-gray-300 rounded-md px-3 py-2"
              >
                Annuler
              </button>
              <button
                onClick={() => submitDelete("this")}
                disabled={pending}
                className="bg-danger text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
              >
                {pending ? "…" : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmingDelete && isRecurring && (
        <RecurrenceScopeDialog
          title={`Supprimer « ${title} »`}
          destructive
          pending={pending}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={(scope) => submitDelete(scope)}
        />
      )}

      {scopeAction === "edit" && (
        <RecurrenceScopeDialog
          title="Enregistrer les modifications"
          pending={pending}
          onCancel={() => setScopeAction(null)}
          onConfirm={(scope) => submitEdit(scope)}
        />
      )}

      {removingId && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4"
          onClick={() => !pending && setRemovingId(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-lg p-5 w-full max-w-sm">
            <p className="font-display text-base font-semibold mb-1">
              Retirer {assignments.find((a) => a.id === removingId)?.profiles?.name} ?
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Cette personne ne sera plus associée à cet événement.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRemovingId(null)}
                disabled={pending}
                className="text-sm border border-gray-300 rounded-md px-3 py-2"
              >
                Annuler
              </button>
              <button
                onClick={() => handleRemove(removingId)}
                disabled={pending}
                className="bg-danger text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
              >
                {pending ? "…" : "Retirer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
