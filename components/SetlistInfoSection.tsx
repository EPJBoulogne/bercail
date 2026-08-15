"use client";

import { useState, useTransition } from "react";
import { updateSetlist, deleteSetlist } from "@/app/(app)/listes/actions";

type EventOption = { id: string; title: string; date: string };
type Member = { id: string; name: string };

export function SetlistInfoSection({
  setlistId,
  name,
  eventId,
  eventLabel,
  date,
  leadId,
  events,
  members,
}: {
  setlistId: string;
  name: string;
  eventId: string | null;
  eventLabel: string | null;
  date: string | null;
  leadId: string | null;
  events: EventOption[];
  members: Member[];
}) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, startDeleteTransition] = useTransition();

  const [formEventId, setFormEventId] = useState(eventId ?? "");
  const [formDate, setFormDate] = useState(date ?? "");

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await updateSetlist(setlistId, formData);
        setEditing(false);
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleDelete() {
    startDeleteTransition(async () => {
      try {
        await deleteSetlist(setlistId);
      } catch (e: any) {
        if (e?.digest?.startsWith("NEXT_REDIRECT")) throw e;
        setError(e.message ?? "Une erreur est survenue.");
        setConfirmingDelete(false);
      }
    });
  }

  if (!editing) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-gray-500">
              {eventLabel
                ? `Rattachée à : ${eventLabel}`
                : date
                ? `Date : ${date}`
                : "Non rattachée à un événement"}
            </p>
            <p className="text-sm text-gray-500">
              Lead : {members.find((m) => m.id === leadId)?.name ?? "Non renseigné"}
            </p>
          </div>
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
        </div>
        {error && <p className="text-sm text-danger mt-2">{error}</p>}

        {confirmingDelete && (
          <div
            className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
            onClick={() => !deleting && setConfirmingDelete(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-lg p-5 w-full max-w-sm"
            >
              <p className="font-display text-base font-semibold mb-1">
                Supprimer « {name} » ?
              </p>
              <p className="text-sm text-gray-500 mb-4">
                Cette liste et son contenu seront supprimés définitivement. Cette action est
                irréversible.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                  className="text-sm border border-gray-300 rounded-md px-3 py-2"
                >
                  Annuler
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="bg-danger text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
                >
                  {deleting ? "Suppression…" : "Supprimer"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <form action={handleSubmit} className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
      <div className="space-y-3 mb-3">
        <div>
          <label className="block text-xs uppercase text-gray-500 mb-1">
            Nom <span className="text-danger">*</span>
          </label>
          <input
            name="name"
            defaultValue={name}
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs uppercase text-gray-500 mb-1">Événement</label>
          <select
            name="eventId"
            value={formEventId}
            onChange={(e) => setFormEventId(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Aucun événement</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} — {ev.date}
              </option>
            ))}
          </select>
        </div>
        {!formEventId && (
          <div>
            <label className="block text-xs uppercase text-gray-500 mb-1">
              Date {!formEventId && <span className="text-danger">*</span>} (requise sans événement)
            </label>
            <input
              type="date"
              name="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        )}
        <div>
          <label className="block text-xs uppercase text-gray-500 mb-1">Lead</label>
          <select
            name="leadId"
            defaultValue={leadId ?? ""}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Aucun lead assigné</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="text-sm text-danger mb-2">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          disabled={pending}
          className="text-sm border border-gray-300 rounded-md px-3 py-2"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={pending || (!formEventId && !formDate)}
          className="bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
        >
          {pending ? "…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}