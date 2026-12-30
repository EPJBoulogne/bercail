"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { respondToAssignment, proposeSelf } from "./actions";
import { MapPinIcon } from "@/components/NavIcons";

export const colorClasses: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  blue: "bg-blue",
  violet: "bg-violet",
  teal: "bg-teal",
  fuchsia: "bg-fuchsia",
};

export const statusLabel: Record<string, string> = {
  invited: "Invité",
  accepted: "Accepté",
  declined: "Indisponible",
  proposed: "Proposé",
};

export const statusClass: Record<string, string> = {
  accepted: "bg-success/10 text-success",
  declined: "bg-danger/10 text-danger",
  proposed: "bg-accent-soft text-accent",
};

type Assignment = {
  id: string;
  user_id: string;
  status: string;
  role_id?: string | null;
  department_roles?: { title: string } | null;
};
type DepartmentTag = { name: string; color: string };
type RecurrenceInfo = { remainingCount: number; label: string | null };
type EventLocation = { name: string };

export function EventCard({
  event,
  currentUserId,
  recurrenceInfo,
  confirmedCount,
}: {
  event: {
    id: string;
    title: string;
    date: string;
    departments: DepartmentTag[];
    event_assignments: Assignment[];
    location: EventLocation | null;
    showLocation: boolean;
  };
  currentUserId: string;
  recurrenceInfo?: RecurrenceInfo;
  confirmedCount?: number;
}) {
  const [pending, startTransition] = useTransition();
  const myAssignment = event.event_assignments.find((a) => a.user_id === currentUserId);

  // Quand la RLS masque les affectations des autres départements, le tableau
  // reçu est tronqué : le compte faisant autorité vient du serveur.
  const confirmed =
    confirmedCount ??
    event.event_assignments.filter((a) => a.status === "accepted").length;

  // La carte ne sait pas distinguer « rôle non attribué » de « le département
  // n'en définit aucun » : la ligne n'apparaît donc que si un rôle est posé.
  const myRoleTitle = myAssignment?.department_roles?.title ?? null;
  const showMyRole =
    !!myRoleTitle &&
    (myAssignment?.status === "accepted" || myAssignment?.status === "invited");

  function respond(status: "accepted" | "declined") {
    startTransition(async () => {
      const fd = new FormData();
      if (myAssignment) {
        fd.set("assignmentId", myAssignment.id);
        fd.set("status", status);
        await respondToAssignment(fd);
      } else {
        fd.set("eventId", event.id);
        await proposeSelf(fd);
      }
    });
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <Link href={`/calendrier/${event.id}`} className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {event.departments.map((d) => (
              <span
                key={d.name}
                className={`w-2 h-2 rounded-full flex-shrink-0 ${colorClasses[d.color] ?? colorClasses.accent}`}
              />
            ))}
            <strong className="text-sm truncate">{event.title}</strong>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 ml-3.5">
            {event.date} · {confirmed} confirmé{confirmed > 1 ? "s" : ""}
          </p>
          {event.showLocation && event.location && (
            <p className="text-xs text-gray-500 mt-0.5 ml-3.5 flex items-center gap-1">
              <span className="w-3 h-3 flex-shrink-0"><MapPinIcon /></span>
              {event.location.name}
            </p>
          )}
          {recurrenceInfo && (
            <p className="text-[11px] text-gray-400 mt-0.5 ml-3.5">
              ↻ {recurrenceInfo.label ?? "Récurrent"} · {recurrenceInfo.remainingCount} date
              {recurrenceInfo.remainingCount > 1 ? "s" : ""} prévue
              {recurrenceInfo.remainingCount > 1 ? "s" : ""}
            </p>
          )}
          {showMyRole && (
            <p className="text-xs mt-1 ml-3.5 pt-1 border-t border-gray-100 inline-flex items-center gap-1.5">
              <span className="uppercase text-[10px] tracking-wide text-gray-500">Ton rôle</span>
              <span className="text-ink font-medium">{myRoleTitle}</span>
            </p>
          )}
        </div>
        <span className="text-gray-300 flex-shrink-0">›</span>
      </Link>

      {myAssignment?.status === "accepted" || myAssignment?.status === "declined" ? (
        <span className={`inline-flex text-[11px] rounded-full px-2.5 py-1 ${statusClass[myAssignment.status]}`}>
          {statusLabel[myAssignment.status]}
          <button
            disabled={pending}
            onClick={() => respond(myAssignment.status === "accepted" ? "declined" : "accepted")}
            className="ml-1.5 underline disabled:opacity-60"
          >
            Modifier
          </button>
        </span>
      ) : myAssignment?.status === "invited" ? (
        <div className="flex items-center gap-2">
          <button
            disabled={pending}
            onClick={() => respond("accepted")}
            className="text-xs bg-accent text-white rounded-md px-2.5 py-1.5 disabled:opacity-60"
          >
            Accepter
          </button>
          <button
            disabled={pending}
            onClick={() => respond("declined")}
            className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 disabled:opacity-60"
          >
           Indisponible
          </button>
        </div>
      ) : myAssignment?.status === "proposed" ? (
        <span className="text-[11px] bg-accent-soft text-accent rounded-full px-2.5 py-1">
          Proposé — en attente
        </span>
      ) : (
        <button
          disabled={pending}
          onClick={() => respond("accepted")}
          className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 disabled:opacity-60"
        >
          Se proposer
        </button>
      )}
    </div>
  );
}
