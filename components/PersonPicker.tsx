"use client";

import { useState, useMemo } from "react";
import { normalizeSearch } from "@/lib/normalizeSearch";

export type PickerPerson = { id: string; name: string };
export type PickerRole = { id: string; title: string };

export function PersonPicker({
  people,
  roles,
  selected,
  rolesByPerson,
  onToggle,
  onSelectAll,
  onRoleChange,
  onClose,
  title = "Participants",
}: {
  people: PickerPerson[];
  roles: PickerRole[];
  selected: Set<string>;
  rolesByPerson: Record<string, string>;
  onToggle: (id: string) => void;
  onSelectAll: (all: boolean) => void;
  onRoleChange: (personId: string, roleId: string) => void;
  onClose: () => void;
  title?: string;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return people;
    return people.filter((p) => normalizeSearch(p.name).includes(q));
  }, [people, search]);

  const allSelected = people.length > 0 && people.every((p) => selected.has(p.id));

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
          placeholder="Rechercher un nom…"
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

        {filtered.map((p) => (
          <div key={p.id} className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-50">
            <button
              type="button"
              onClick={() => onToggle(p.id)}
              className="flex items-center gap-2.5 text-sm text-left flex-1 min-w-0"
            >
              <Box checked={selected.has(p.id)} />
              <span className="truncate">{p.name}</span>
            </button>
            {selected.has(p.id) && roles.length > 0 && (
              <select
                value={rolesByPerson[p.id] ?? ""}
                onChange={(e) => onRoleChange(p.id, e.target.value)}
                className="text-xs border border-gray-300 rounded-md px-1.5 py-1 flex-shrink-0"
              >
                <option value="">Aucun rôle</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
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