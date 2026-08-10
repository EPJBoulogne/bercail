"use client";

export type RecurrenceScope = "this" | "following" | "all";

export function RecurrenceScopeDialog({
  title,
  destructive = false,
  onConfirm,
  onCancel,
  pending,
}: {
  title: string;
  destructive?: boolean;
  onConfirm: (scope: RecurrenceScope) => void;
  onCancel: () => void;
  pending: boolean;
}) {
  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      onClick={() => !pending && onCancel()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-lg p-5 w-full max-w-sm"
      >
        <p className="font-display text-base font-semibold mb-1">{title}</p>
        <p className="text-sm text-gray-500 mb-4">
          Cet événement fait partie d&apos;une série.
        </p>

        <div className="space-y-2 mb-4">
          {(
            [
              ["this", "Cette date uniquement"],
              ["following", "Cette date et les suivantes"],
              ["all", "Toute la série"],
            ] as [RecurrenceScope, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={pending}
              onClick={() => onConfirm(value)}
              className="w-full text-left text-sm border border-gray-300 rounded-md px-3 py-2.5 hover:border-accent disabled:opacity-60"
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 disabled:opacity-60"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}