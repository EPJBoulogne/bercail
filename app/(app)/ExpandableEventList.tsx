"use client";

import { useState } from "react";
import { EventCard } from "./calendrier/EventCard";

type DisplayEvent = {
  id: string;
  title: string;
  date: string;
  departments: any[];
  event_assignments: any[];
  isRecurring: boolean;
  remainingCount?: number;
  recurrenceLabel?: string | null;
  bucket?: string;
  location?: { name: string } | null;
  showLocation?: boolean;
  confirmedCount?: number;
};

export function ExpandableEventList({
  events,
  currentUserId,
  emptyText,
  initialCount = 4,
}: {
  events: DisplayEvent[];
  currentUserId: string;
  emptyText: string;
  initialCount?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (events.length === 0) return <p className="text-sm text-gray-500">{emptyText}</p>;

  const hasMore = events.length > initialCount;
  const visible = expanded ? events : events.slice(0, initialCount);
  const hiddenCount = events.length - initialCount;
  let lastBucket: string | undefined;

  return (
    <div className="space-y-3">
      {visible.map((e) => {
        const showHeader = !!e.bucket && e.bucket !== lastBucket;
        lastBucket = e.bucket;
        return (
          <div key={e.id}>
            {showHeader && (
              <p className="text-[10px] uppercase text-gray-400 tracking-wide mb-1.5">
                {e.bucket}
              </p>
            )}
              <EventCard
              event={{ ...e, location: e.location ?? null, showLocation: e.showLocation ?? false }}
              currentUserId={currentUserId}
              confirmedCount={e.confirmedCount}
              recurrenceInfo={
                e.isRecurring
                  ? { remainingCount: e.remainingCount ?? 0, label: e.recurrenceLabel ?? null }
                  : undefined
              }
            />
          </div>
        );
      })}
      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-xs text-accent w-full text-center py-1.5"
        >
          {expanded ? "Réduire" : `+ voir ${hiddenCount} de plus`}
        </button>
      )}
    </div>
  );
}
