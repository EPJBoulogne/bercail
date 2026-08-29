"use client";

import { useState, useMemo } from "react";
import { normalizeSearch } from "@/lib/normalizeSearch";

export type PickerLocation = { id: string; name: string; address: string | null; map_link: string | null };

export function LocationPicker({
  locations,
  selectedId,
  onSelect,
  onCreate,
  onClose,
}: {
  locations: PickerLocation[];
  selectedId: string | null;
  onSelect: (location: PickerLocation | null) => void;
  onCreate: (name: string, address: string, mapLink: string) => Promise<PickerLocation>;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newMapLink, setNewMapLink] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return locations;
    return locations.filter((l) => normalizeSearch(l.name).includes(q));
  }, [locations, search]);

  function startCreate() {
    setNewName(search.trim());
    setNewAddress("");
    setNewMapLink("");
    setError(null);
    setCreating(true);
  }

  async function handleCreate() {
    if (!newName.trim()) {
      setError("Le nom est requis.");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const location = await onCreate(newName.trim(), newAddress.trim(), newMapLink.trim());
      onSelect(location);
      onClose();
    } catch (e: any) {
      setError(e.message ?? "Une erreur est survenue.");
    } finally {
      setIsSaving(false);
    }
  }

  if (creating) {
    return (
      <div className="flex flex-col h-[70vh]">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 flex-shrink-0">
          <button
            type="button"
            onClick={() => setCreating(false)}
            aria-label="Retour"
            className="text-lg leading-none text-gray-600"
          >
            ‹
          </button>
          <span className="text-sm font-medium flex-1">Nouveau lieu</span>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          <div>
            <label className="block text-xs uppercase text-gray-500 mb-1">
              Nom <span className="text-danger">*</span>
            </label>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase text-gray-500 mb-1">Adresse</label>
            <input
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="12 rue des Lilas, 77000 Melun"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase text-gray-500 mb-1">
              Lien carte (optionnel)
            </label>
            <input
              value={newMapLink}
              onChange={(e) => setNewMapLink(e.target.value)}
              placeholder="https://maps.app.goo.gl/…"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Si vide, un lien sera généré automatiquement à partir de l'adresse.
            </p>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
        <div className="px-4 py-3 border-t border-gray-200 flex-shrink-0">
          <button
            type="button"
            onClick={handleCreate}
            disabled={isSaving}
            className="w-full bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
          >
            {isSaving ? "…" : "Ajouter et sélectionner"}
          </button>
        </div>
      </div>
    );
  }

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
        <span className="text-sm font-medium flex-1">Lieu</span>
        {selectedId && (
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              onClose();
            }}
            className="text-xs text-danger"
          >
            Retirer
          </button>
        )}
      </div>

      <div className="px-4 py-2.5 border-b border-gray-200 flex-shrink-0">
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un lieu…"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
        {filtered.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => {
              onSelect(l);
              onClose();
            }}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left ${
              selectedId === l.id ? "bg-accent-soft" : ""
            }`}
          >
            <div className="min-w-0">
              <p className="text-sm">{l.name}</p>
              {l.address && <p className="text-xs text-gray-500 truncate">{l.address}</p>}
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-sm text-gray-500 text-center px-4 py-4">Aucun lieu trouvé</p>
        )}
      </div>

      {filtered.length === 0 && (
        <div className="px-4 py-3 border-t border-gray-200 flex-shrink-0">
          <button
            type="button"
            onClick={startCreate}
            className="w-full text-sm text-accent bg-accent-soft rounded-md px-3 py-2"
          >
            {search.trim() ? `+ Créer « ${search.trim()} »` : "+ Créer un lieu"}
          </button>
        </div>
      )}
    </div>
  );
}