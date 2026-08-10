"use client";

import { useState, useTransition, useRef } from "react";
import { updateReminders, updateDefaultDepartment, updateNashvilleMode } from "./actions";
import { ToggleSwitch } from "@/components/ToggleSwitch";

type Department = { id: string; name: string; color: string };

const badgeClasses: Record<string, string> = {
  accent: "bg-accent/10 text-accent",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
};

const dotClasses: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function PreferencesForm({
  remindersEnabled,
  defaultDepartmentId,
  departments,
  isManager,
  isWorshipMember,
  nashvilleDisplayMode,
}: {
  remindersEnabled: boolean;
  defaultDepartmentId: string | null;
  departments: Department[];
  isManager: boolean;
  isWorshipMember: boolean;
  nashvilleDisplayMode: "chords" | "nashville";
}) {
  const [, startTransition] = useTransition();
  const [mode, setMode] = useState<"chords" | "nashville">(nashvilleDisplayMode);
  const [error, setError] = useState<string | null>(null);
  const [savedField, setSavedField] = useState<string | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function flashSaved(field: string) {
    setSavedField(field);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSavedField(null), 2000);
  }

  function handleRemindersChange(checked: boolean) {
    setError(null);
    startTransition(async () => {
      try {
        await updateReminders(checked);
        flashSaved("reminders");
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleDepartmentChange(id: string) {
    setError(null);
    startTransition(async () => {
      try {
        await updateDefaultDepartment(id);
        flashSaved("department");
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  function handleModeChange(newMode: "chords" | "nashville") {
    setMode(newMode);
    setError(null);
    startTransition(async () => {
      try {
        await updateNashvilleMode(newMode);
        flashSaved("nashville");
      } catch (e: any) {
        setError(e.message ?? "Une erreur est survenue.");
      }
    });
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 max-w-sm">
      <p className="text-[10px] uppercase text-gray-300 tracking-wide mb-2.5">
        Où je me situe
      </p>

      {departments.length > 0 && (
        <div className="mb-3">
          <label className="block text-xs uppercase text-gray-500 mb-1.5">
            Mes départements
          </label>
          <div className="flex flex-wrap gap-1.5">
            {departments.map((d) => (
              <span
                key={d.id}
                className={`text-[11px] rounded-full pl-2 pr-2.5 py-0.5 inline-flex items-center gap-1.5 ${
                  badgeClasses[d.color] ?? badgeClasses.accent
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${dotClasses[d.color] ?? dotClasses.accent}`}
                />
                {d.name}
                {isManager && (
                  <span
                    className={`text-white text-[9px] font-semibold rounded-full px-1.5 py-0.5 ml-0.5 ${
                      dotClasses[d.color] ?? dotClasses.accent
                    }`}
                  >
                    RESPONSABLE
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs uppercase text-gray-500">
            Département par défaut
          </label>
          {savedField === "department" && (
            <span className="text-[10px] text-success">✓ Enregistré</span>
          )}
        </div>
        <select
          defaultValue={defaultDepartmentId ?? ""}
          disabled={departments.length === 0}
          onChange={(e) => handleDepartmentChange(e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-60"
        >
          <option value="">Aucune préférence</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        {departments.length === 0 && (
          <p className="text-[11px] text-gray-400 mt-1">
            Rejoignez un département pour activer ce réglage.
          </p>
        )}
      </div>

      <div className="h-px bg-gray-100 my-4" />

      <p className="text-[10px] uppercase text-gray-300 tracking-wide mb-2.5">
        Réglages
      </p>

      <div className={isWorshipMember ? "mb-4" : ""}>
        <div className="flex items-center justify-between">
          <ToggleSwitch
            name="remindersEnabled"
            defaultChecked={remindersEnabled}
            label="Recevoir un rappel avant mes événements"
            onChange={handleRemindersChange}
          />
        </div>
        {savedField === "reminders" && (
          <span className="text-[10px] text-success block mt-1">✓ Enregistré</span>
        )}
      </div>

      {isWorshipMember && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs uppercase text-gray-500">
              Affichage des accords
            </label>
            {savedField === "nashville" && (
              <span className="text-[10px] text-success">✓ Enregistré</span>
            )}
          </div>
          <span className="inline-flex border border-gray-300 rounded-md overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => handleModeChange("chords")}
              className={`px-3.5 py-1.5 ${mode === "chords" ? "bg-accent text-white" : "text-gray-600"}`}
            >
              Accords
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("nashville")}
              className={`px-3.5 py-1.5 ${mode === "nashville" ? "bg-accent text-white" : "text-gray-600"}`}
            >
              Nashville
            </button>
          </span>
          <p className="text-[11px] text-gray-400 mt-1.5">
            Mode d'ouverture par défaut des fiches de chant.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-danger mt-4">{error}</p>}
    </div>
  );
}