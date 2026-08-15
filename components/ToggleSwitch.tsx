"use client";

import { useState } from "react";

export function ToggleSwitch({
  name,
  defaultChecked = false,
  disabled = false,
  label,
  description,
  onChange,
}: {
  name: string;
  defaultChecked?: boolean;
  disabled?: boolean;
  label: string;
  description?: string;
  onChange?: (checked: boolean) => void;
}) {
  const [checked, setChecked] = useState(defaultChecked);

  return (
    <label
      className={`flex items-center justify-between gap-3 w-full ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      }`}
    >
      <span className="min-w-0">
        <span className="text-sm block">{label}</span>
        {description && (
          <span className="text-[11px] text-gray-400 block mt-0.5">{description}</span>
        )}
      </span>
      <span className="relative inline-flex flex-shrink-0">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          disabled={disabled}
          onChange={(e) => {
            setChecked(e.target.checked);
            onChange?.(e.target.checked);
          }}
          className="sr-only"
        />
        <span
          className={`w-10 h-6 rounded-full transition-colors duration-150 ${
            checked ? "bg-accent" : "bg-gray-300"
          }`}
        />
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-150 ${
            checked ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
    </label>
  );
}