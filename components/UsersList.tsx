"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { normalizeSearch } from "@/lib/normalizeSearch";

const roleLabel: Record<string, string> = {
  admin: "Admin",
  dept_manager: "Responsable",
  member: "Membre",
};

type UserRow = {
  id: string;
  name: string;
  system_role: string;
  status: string;
  departmentNames: string;
};

export function UsersList({ users }: { users: UserRow[] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return users;
    return users.filter(
      (u) => normalizeSearch(u.name).includes(q) || normalizeSearch(u.departmentNames).includes(q)
    );
  }, [users, search]);

  return (
    <>
      <div className="relative w-full mb-4">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
          ⌕
        </span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un nom, ou un département…"
          className="w-full rounded-md border border-gray-300 pl-9 pr-8 py-2.5 text-sm"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            aria-label="Effacer la recherche"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-200">
        {filtered.map((u) => {
          const initials = u.name
            .split(" ")
            .map((s) => s[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return (
            <Link
              key={u.id}
              href={`/admin/users/${u.id}`}
              className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50"
            >
              <span className="w-8 h-8 rounded-full bg-accent-soft text-accent text-xs font-medium flex items-center justify-center flex-shrink-0">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm truncate">{u.name}</p>
                <p className="text-xs text-gray-500 truncate">
                  {u.departmentNames || "Aucun département"}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end max-w-[40%]">
                {u.status !== "active" && (
                  <span className="text-[10px] bg-warning/10 text-warning rounded-full px-2 py-0.5 whitespace-nowrap">
                    {u.status === "pending" ? "en attente" : "refusé"}
                  </span>
                )}
                <span className="text-[11px] bg-gray-100 text-gray-600 rounded-full px-2 py-0.5 whitespace-nowrap">
                  {roleLabel[u.system_role] ?? u.system_role}
                </span>
              </div>
            </Link>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-sm text-gray-500 px-4 py-3">Aucun utilisateur trouvé.</p>
        )}
      </div>
    </>
  );
}