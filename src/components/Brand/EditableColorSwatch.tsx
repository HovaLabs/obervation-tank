import { useEffect, useRef, useState } from "react";
import { useTheme, type ThemeMode } from "../../context/ThemeContext";

interface EditableColorSwatchProps {
  name: string;
  theme: ThemeMode;
  description: string;
}

export function EditableColorSwatch({ name, theme, description }: EditableColorSwatchProps) {
  const { getColors, updateColor, resetColor, isColorCustomized, getDefaultColor } = useTheme();
  const input = useRef<HTMLInputElement>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const value = getColors(theme)[name];
  const label = `${description} (${theme})`;

  useEffect(() => {
    if (!copyStatus) return;
    const timeout = window.setTimeout(() => setCopyStatus(""), 1800);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Copy failed");
    }
  }

  return (
    <div className="flex items-center gap-2 border-t border-border-primary py-1.5">
      <label
        className="relative size-8 shrink-0 rounded-md border border-border-secondary focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-primary"
        title={`Edit ${label}`}
      >
        <span className="absolute inset-0 rounded-[inherit] forced-color-adjust-none" style={{ backgroundColor: value }} />
        <input
          ref={input}
          type="color"
          value={value}
          onChange={(event) => updateColor(theme, name, event.target.value)}
          aria-label={`Edit ${label}`}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
      <span className="flex-1 text-[13px] text-text-secondary" title={name}>{description}</span>
      <button
        type="button"
        className="min-h-8 font-mono text-xs text-accent-primary hover:underline"
        aria-label={`Copy ${label} ${value}`}
        title={`Copy ${value}`}
        onClick={copyValue}
        onBlur={() => setCopyStatus("")}
      >
        <span aria-live="polite">{copyStatus}</span>
        {!copyStatus && value}
      </button>
      {isColorCustomized(theme, name) && (
        <button
          type="button"
          aria-label={`Reset ${label}`}
          title={`Reset to ${getDefaultColor(theme, name)}`}
          className="min-h-8 text-xs font-medium text-text-secondary underline underline-offset-2 hover:text-accent-primary"
          onClick={() => {
            resetColor(theme, name);
            input.current?.focus();
          }}
        >
          Reset
        </button>
      )}
    </div>
  );
}
