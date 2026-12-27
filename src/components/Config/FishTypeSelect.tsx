import { fishTypeOptions, type FishType } from "../Visualization/fishSpecies";

interface FishTypeSelectProps {
  value: FishType;
  onChange: (value: FishType) => void;
  editing?: boolean;
}

export function FishTypeSelect({ value, onChange, editing }: FishTypeSelectProps) {
  return (
    <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-text-secondary">
      Fish type
      <select
        name="fishType"
        aria-label={editing ? "Edit fish type" : undefined}
        value={value}
        onChange={event => onChange(event.target.value as FishType)}
        className="input-base min-w-0 cursor-pointer"
      >
        {fishTypeOptions.map(({ value, label }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}
