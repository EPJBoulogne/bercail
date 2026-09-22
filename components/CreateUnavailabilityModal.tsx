"use client";

import { useState } from "react";
import { addUnavailability } from "@/app/(app)/disponibilite/actions";
import { useCloseOnBack } from "@/lib/useCloseOnBack";

type DeptInfo = { id: string; name: string; color: string };
type MineItem = {
  id: string;
  start_date: string;
  end_date: string;
  department_id: string | null;
  note: string | null;
};

export function CreateUnavailabilityModal({
  myDepartments,
  onCreated,
}: {
  myDepartments: DeptInfo[];
  onCreated: (item: MineItem) => void;
}) {
  const [open, setOpen] = useState(false);
  useCloseOnBack(open, () => setOpen(false));

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // La grande majorité des indisponibilités tiennent sur un seul jour :
  // recopier le début dans la fin évite une seconde saisie. La fin n'est
  // écrasée que si elle est vide ou devenue antérieure au début.
  function handleStartChange(value: string) {
    setStartDate(value);
    if (!endDate || endDate < value) setEndDate(value);
  }

  function close() {
    setOpen(false);
    setStartDate("");
    setEndDate("");
    setError(null);
  }

  async function handleSubmit(formData: FormData) {
    setError(null);
    setPending(true);
    try {
      const inserted = await addUnavailability(formData);
      onCreated(inserted);
      close();
    } catch (e: any) {
      setError(e.message ?? "Une erreur est survenue.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="bg-accent text-white text-sm rounded-md px-4 py-2"
      >
        + Ajouter une indisponibilité
      </button>

      {open && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => !pending && close()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
          >
            <h2 className="font-display text-lg font-semibold mb-4">
              Ajouter une indisponibilité
            </h2>

            <form action={handleSubmit} className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <div>
                  <label className="block text-xs uppercase text-gray-500 mb-1">
                    Du <span className="text-danger">*</span>
                  </label>
                  <input
                    type="date"
                    name="startDate"
                    required
                    value={startDate}
                    onChange={(e) => handleStartChange(e.target.value)}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase text-gray-500 mb-1">
                    Au <span className="text-danger">*</span>
                  </label>
                  <input
                    type="date"
                    name="endDate"
                    required
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {myDepartments.length >= 2 && (
                <div>
                  <label className="block text-xs uppercase text-gray-500 mb-1">
                    Concerne
                  </label>
                  <select
                    name="departmentId"
                    defaultValue=""
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Tous mes départements</option>
                    {myDepartments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} uniquement
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs uppercase text-gray-500 mb-1">
                  Message pour vos responsables
                </label>
                <textarea
                  name="note"
                  rows={2}
                  maxLength={500}
                  placeholder="Facultatif — ex. en déplacement, joignable par téléphone"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              {error && <p className="text-sm text-danger">{error}</p>}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={pending}
                  className="bg-accent text-white text-sm rounded-md px-4 py-2 disabled:opacity-60"
                >
                  {pending ? "Enregistrement…" : "Enregistrer"}
                </button>
                <button
                  type="button"
                  onClick={close}
                  disabled={pending}
                  className="text-sm border border-gray-300 rounded-md px-4 py-2 disabled:opacity-60"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}