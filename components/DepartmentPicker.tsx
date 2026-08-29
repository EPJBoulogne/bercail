"use client";

import { useState, useMemo } from "react";
import { normalizeSearch } from "@/lib/normalizeSearch";
import { ToggleSwitch } from "@/components/ToggleSwitch";

export type PickerDepartment = { id: string; name: string; color?: string };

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

export function DepartmentPicker({
  departments,
  selected,
  onToggle,
  onSelectAll,
  managedIds,
  onManagerToggle,
  onClose,
  title = "Départements",
}: {
  departments: PickerDepartment[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onSelectAll: (all: boolean) => void;
  managedIds?: Set<string>;
  onManagerToggle?: (id: string, checked: boolean) => void;
  onClose: () => void;
  title?: string;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return departments;
    return departments.filter((d) => normalizeSearch(d.name).includes(q));
  }, [departments, search]);

  const allSelected = departments.length > 0 && departments.every((d) => selected.has(d.id));

  return (
    <div className="flex flex-col h-[70vh]">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 flex-shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Retour"
          className="text-lg leading-none text-gray-600"
        >
          ‹
        </button>
        <span className="text-sm font-medium flex-1">{title}</span>
        <span className="text-sm text-accent">{selected.size}</span>
      </div>

      <div className="px-4 py-2.5 border-b border-gray-200 flex-shrink-0">
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un département…"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {!search && (
          <button
            type="button"
            onClick={() => onSelectAll(!allSelected)}
            className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-left border-b border-gray-100 active:bg-gray-50"
          >
            <Box checked={allSelected} />
            Tout sélectionner
          </button>
        )}

        {filtered.map((d) => (
          <div key={d.id} className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-50">
            <button
              type="button"
              onClick={() => onToggle(d.id)}
              className="flex items-center gap-2.5 text-sm text-left flex-1 min-w-0"
            >
              <Box checked={selected.has(d.id)} />
              {d.color && (
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${dotClasses[d.color] ?? dotClasses.accent}`}
                />
              )}
              <span className="truncate">{d.name}</span>
            </button>
            {selected.has(d.id) && onManagerToggle && (
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className="text-[11px] text-gray-500">Responsable</span>
                <ToggleSwitch
                  name={`manager-${d.id}`}
                  defaultChecked={managedIds?.has(d.id) ?? false}
                  label=""
                  onChange={(checked) => onManagerToggle(d.id, checked)}
                />
              </div>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <p className="px-4 py-3 text-sm text-gray-400">Aucun résultat.</p>
        )}
      </div>

      <div className="px-4 py-3 border-t border-gray-200 flex-shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="w-full bg-accent text-white text-sm rounded-md py-2.5"
        >
          Terminé
        </button>
      </div>
    </div>
  );
}

function Box({ checked }: { checked: boolean }) {
  return (
    <span
      className={`w-[18px] h-[18px] flex-shrink-0 rounded border flex items-center justify-center text-[11px] ${
        checked ? "bg-accent border-accent text-white" : "border-gray-300"
      }`}
    >
      {checked ? "✓" : ""}
    </span>
  );
}