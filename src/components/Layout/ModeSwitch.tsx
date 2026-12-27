import { useAquariumMode } from "../../context/AquariumModeContext";

const modes = [
  { value: "classic", label: "Classic" },
  { value: "realistic", label: "Super Realistic" },
] as const;

export function ModeSwitch() {
  const { mode, setMode } = useAquariumMode();

  return (
    <fieldset className="flex min-w-0 items-center rounded-lg border border-border-secondary bg-bg-secondary p-[3px]">
      <legend className="sr-only">Aquarium mode</legend>
      {modes.map(({ value, label }) => (
        <label key={value} className="relative flex-1 cursor-pointer sm:flex-auto">
          <input
            type="radio"
            name="aquarium-mode"
            value={value}
            checked={mode === value}
            onChange={() => setMode(value)}
            className="peer absolute left-1 top-1/2 size-1 cursor-pointer opacity-0"
          />
          <span className="block whitespace-nowrap rounded-md px-3 py-2 text-center font-sans text-sm font-semibold text-text-secondary hover:text-text-primary peer-checked:bg-accent-primary peer-checked:text-bg-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-text-primary forced-colors:peer-checked:underline">
            {label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
