"use client";

import { useState } from "react";
import { CreateEventModal } from "@/components/CreateEventModal";
import type { PickerLocation } from "@/components/LocationPicker";

type Member = { id: string; name: string };
type Role = { id: string; title: string };
type Department = {
  id: string;
  name: string;
  members: Member[];
  roles: Role[];
  defaultLocationId?: string | null;
};

export function CalendarGrid({
  year,
  month,
  daysInMonth,
  firstWeekday,
  todayStr,
  matchingDates,
  otherDates,
  canManage,
  departments,
  locations,
  defaultDepartmentId,
}: {
  year: number;
  month: number;
  daysInMonth: number;
  firstWeekday: number;
  todayStr: string;
  matchingDates: string[];
  otherDates: string[];
  canManage: boolean;
  departments: Department[];
  locations: PickerLocation[];
  defaultDepartmentId?: string | null;
}) {
  const [createDate, setCreateDate] = useState<string | null>(null);

  const matching = new Set(matchingDates);
  const other = new Set(otherDates);

  return (
    <>
      <div className="grid grid-cols-7 gap-x-1 gap-y-2 max-w-xs mb-8">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <div key={i} className="text-center text-[10px] text-gray-400 py-1">
            {d}
          </div>
        ))}
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const hasMatching = matching.has(dateStr);
          const hasOther = other.has(dateStr);
          const isToday = dateStr === todayStr;

          const cellClass = `relative aspect-square rounded-md border text-xs flex items-center justify-center w-full ${
            hasMatching
              ? "bg-accent-soft border-accent text-accent font-medium"
              : "bg-white border-gray-200"
          }`;

          const inner = (
            <>
              {day}
              {hasOther && !hasMatching && (
                <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-gray-300" />
              )}
            </>
          );

          return (
            <div key={day} className="relative">
              {hasMatching ? (
                <a
                  href={`#day-${dateStr}`}
                  aria-label={`Voir les événements du ${day}`}
                  className={`${cellClass} active:bg-accent/20 transition-colors duration-100`}
                >
                  {inner}
                </a>
              ) : canManage ? (
                <button
                  type="button"
                  onClick={() => setCreateDate(dateStr)}
                  aria-label={`Créer un événement le ${day}`}
                  className={`${cellClass} active:bg-gray-100 transition-colors duration-100`}
                >
                  {inner}
                </button>
              ) : (
                <div className={cellClass}>{inner}</div>
              )}
              {isToday && (
                <span
                  aria-label="Aujourd'hui"
                  className="absolute -bottom-[5px] left-[18%] right-[18%] h-[2.5px] rounded-full bg-ink"
                />
              )}
            </div>
          );
        })}
      </div>

      {createDate && (
        <CreateEventModal
          key={createDate}
          departments={departments}
          locations={locations}
          defaultDate={createDate}
          defaultDepartmentId={defaultDepartmentId}
          hideTrigger
          startOpen
          dateNotice={
            other.has(createDate)
              ? "Un événement d'un autre département a déjà lieu ce jour-là."
              : undefined
          }
          onClosed={() => setCreateDate(null)}
        />
      )}
    </>
  );
}