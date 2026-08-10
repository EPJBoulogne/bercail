"use client";

export type PillOption = { id: string; label: string };

export function TogglePills({
  options,
  value,
  onChange,
}: {
  options: PillOption[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const selected = new Set(value);

  function toggle(id: string) {
    onChange(selected.has(id) ? value.filter((v) => v !== id) : [...value, id]);
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.has(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.id)}
            className={`text-sm rounded-full px-3.5 py-1.5 border transition-colors duration-100 ${
              on
                ? "bg-accent-soft border-accent text-accent"
                : "border-gray-300 text-gray-500 active:bg-gray-100"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}