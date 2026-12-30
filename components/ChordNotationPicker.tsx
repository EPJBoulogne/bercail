"use client";

import type { ChordDisplayMode } from "@/lib/chordDisplay";

// Le libellé montre la notation elle-même plutôt que son nom : « Accords »
// opposé à « Do Ré Mi » serait trompeur, puisque Do Ré Mi sont aussi des
// accords. Le vrai choix porte sur la notation, pas sur la nature.
// Le nom explicite reste accessible via aria-label.
const OPTIONS: { value: ChordDisplayMode; label: string; name: string }[] = [
  { value: "chords", label: "C D E", name: "Notation internationale" },
  { value: "solfege", label: "Do Ré Mi", name: "Notation latine" },
  { value: "nashville", label: "1 4 5", name: "Notation Nashville" },
];

export function ChordNotationPicker({
  value,
  onChange,
  size = "sm",
}: {
  value: ChordDisplayMode;
  onChange: (mode: ChordDisplayMode) => void;
  size?: "sm" | "md";
}) {
  const padding = size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs";

  return (
    <span className="inline-flex border border-gray-300 rounded-md overflow-hidden flex-shrink-0">
      {OPTIONS.map((option, index) => (
        <button
          key={option.value}
          type="button"
          aria-label={option.name}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          // Un séparateur entre chaque segment : à trois options, les deux
          // segments inactifs se touchent et rien ne marque leur frontière.
          // Le survol et l'état pressé signalent qu'ils sont cliquables.
          className={`${padding} font-mono whitespace-nowrap transition-colors duration-100 ${
            index > 0 ? "border-l border-gray-300" : ""
          } ${
            value === option.value
              ? "bg-accent text-white"
              : "text-gray-600 hover:bg-gray-50 active:bg-gray-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </span>
  );
}
