import { useTheme } from "../../context/ThemeContext";
import { colorDescriptions } from "../../utils/colorUtils";
import { EditableColorSwatch } from "./EditableColorSwatch";

const themes = [
  { mode: "dark", name: "Deep Ocean" },
  { mode: "light", name: "Shallow Water" },
] as const;

export function Appearance() {
  const { resetAllColors, customColors, currentTheme } = useTheme();
  const hasCustomColors = themes.some(({ mode }) => Object.keys(customColors[mode] ?? {}).length > 0);

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Theme colors</h3>
        <button
          type="button"
          className="btn-secondary disabled:cursor-default disabled:opacity-60"
          disabled={!hasCustomColors}
          onClick={resetAllColors}
        >
          Reset all colors
        </button>
      </div>
      <p className="mt-1 text-sm text-text-secondary">
        The theme follows your device. Select a swatch to edit or a hex code to copy.
        Changes save automatically.
      </p>
      <div className="mt-4 grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:gap-x-9">
        {themes.map(({ mode, name }) => (
          <fieldset key={mode} className="min-w-0">
            <legend className="mb-2 flex w-full flex-wrap items-center gap-x-2 text-sm font-semibold">
              {name}
              <span className="text-xs font-normal text-text-secondary">
                {mode === "dark" ? "Dark" : "Light"}{mode === currentTheme && " · Active"}
              </span>
            </legend>
            {Object.entries(colorDescriptions).map(([key, description]) => (
              <EditableColorSwatch key={key} name={key} theme={mode} description={description} />
            ))}
          </fieldset>
        ))}
      </div>

      <h3 className="mt-6 font-semibold">Logo and type</h3>
      <div className="mt-3 grid gap-5 text-sm sm:grid-cols-3">
        <div>
          <p className="text-text-secondary">Logo</p>
          <img
            src={import.meta.env.BASE_URL + "logo.svg"}
            alt="Observation Tank"
            className="my-2 h-10 w-auto"
            style={{ filter: "var(--logo-filter)" }}
          />
          <a href={import.meta.env.BASE_URL + "logo.svg"} download className="btn-secondary inline-flex items-center">
            Download SVG
          </a>
        </div>
        <div>
          <p className="text-text-secondary">Headings</p>
          <p className="my-2 flex min-h-10 items-center font-title text-xl tracking-wider">Nurse Holiday</p>
          <a href={import.meta.env.BASE_URL + "nurse-holiday.regular.otf"} download className="btn-secondary inline-flex items-center">
            Download OTF
          </a>
        </div>
        <div>
          <p className="text-text-secondary">Body text</p>
          <p className="my-2 flex min-h-10 items-center text-xl">Google Sans</p>
          <a
            href="https://fonts.google.com/specimen/Google+Sans"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex items-center"
          >
            View on Google Fonts
          </a>
        </div>
      </div>
    </div>
  );
}
