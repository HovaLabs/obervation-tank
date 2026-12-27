import { useLayoutEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useAquariumMode } from "../../context/AquariumModeContext";
import { useEndpoints } from "../../context/EndpointContext";
import { Appearance } from "../Brand/Appearance";
import { Footer } from "../Layout/Footer";
import { Header } from "../Layout/Header";
import { Icon } from "../Layout/Icon";
import { ModeSwitch } from "../Layout/ModeSwitch";
import { FishPreviewCanvas } from "../Visualization/FishPreview";
import { AddEndpointForm } from "./AddEndpointForm";
import { CSVImportSection } from "./CSVImportSection";
import { EndpointList } from "./EndpointList";

const sections = [
  ["endpoints", "Endpoints"],
  ["display", "Tank display"],
  ["appearance", "Appearance"],
  ["about", "About"],
] as const;

function SettingsIndex() {
  const { search } = useLocation();
  return (
    <div className="lg:sticky lg:top-28">
      <h1 className="font-title text-3xl tracking-wider text-accent-primary">Settings</h1>
      <nav aria-label="Settings sections" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 lg:mt-6 lg:flex-col">
        {sections.map(([id, label]) => (
          <Link key={id} to={{ search, hash: "#" + id }}
            className="flex min-h-10 items-center gap-3 text-sm font-medium text-text-secondary hover:text-accent-primary lg:-ml-3 lg:rounded-lg lg:px-3 lg:hover:bg-accent-bg">
            <Icon name={id} className="hidden size-[18px] lg:block" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function TankDisplay() {
  const { showNames, setShowNames } = useAquariumMode();
  return (
    <section className="settings-section" id="display" aria-labelledby="display-title" tabIndex={-1}>
      <h2 id="display-title" className="settings-heading">Tank display</h2>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium">Aquarium mode</span>
        <ModeSwitch />
      </div>
      <label className="mt-3 flex min-h-10 cursor-pointer items-center justify-between gap-3 text-sm font-medium">
        Show endpoint names
        <input type="checkbox" role="switch" checked={showNames}
          onChange={event => setShowNames(event.target.checked)}
          className="relative h-6 w-11 cursor-pointer appearance-none rounded-full border border-border-secondary bg-bg-tertiary before:absolute before:left-[3px] before:top-[3px] before:size-4 before:rounded-full before:bg-text-secondary checked:bg-accent-primary checked:before:translate-x-5 checked:before:bg-bg-primary forced-colors:appearance-auto forced-colors:before:hidden" />
      </label>
    </section>
  );
}

export default function SettingsPage() {
  const { addEndpoint, endpoints } = useEndpoints();
  const [params, setParams] = useSearchParams();
  const { hash, key } = useLocation();
  const [panel, setPanel] = useState<"add" | "import" | null>(hash === "#add" ? "add" : null);
  const [appearanceOpen, setAppearanceOpen] = useState(hash === "#appearance");

  // Handle links into the lazy-loaded page, including repeated jumps to the same section.
  useLayoutEffect(() => {
    if (!hash) return;
    if (hash === "#appearance") setAppearanceOpen(true);
    if (hash === "#add") setPanel("add");
    // Let the disclosure expand before computing the scroll position.
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(hash.slice(1));
      const focus = hash === "#add" ? target?.querySelector("input") : target;
      focus?.focus({ preventScroll: true });
      target?.scrollIntoView?.({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);

  return (
    <div className="min-h-screen bg-bg-primary font-sans text-text-primary">
      <Header />
      <main className="mx-auto grid max-w-[1120px] items-start gap-5 px-4 py-6 sm:px-8 sm:py-10 lg:grid-cols-[184px_minmax(0,1fr)] lg:gap-16">
        <SettingsIndex />
        <div className="min-w-0">
          <section id="endpoints" className="scroll-mt-8 pb-8" aria-labelledby="endpoints-title" tabIndex={-1}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="settings-heading" id="endpoints-title">Endpoints</h2>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" aria-controls="add" aria-expanded={panel === "add"}
                  onClick={() => setPanel(panel === "add" ? null : "add")}>
                  <Icon name="add" /> Add endpoint
                </button>
                <button type="button" className="btn-secondary" aria-controls="import" aria-expanded={panel === "import"}
                  onClick={() => setPanel(panel === "import" ? null : "import")}>
                  <Icon name="upload" /> Import CSV
                </button>
              </div>
            </div>
            <div id="add" hidden={panel !== "add"} className="settings-panel" tabIndex={-1}>
              <AddEndpointForm onAddEndpoint={addEndpoint} />
            </div>
            <div id="import" hidden={panel !== "import"} className="settings-panel">
              <CSVImportSection onAddEndpoint={addEndpoint} />
            </div>
            <EndpointList failingOnly={params.get("status") === "down"}
              onFailingChange={down => setParams(down ? { status: "down" } : {}, { replace: true })} />
          </section>

          <TankDisplay />

          <section className="settings-section" id="appearance" tabIndex={-1} aria-labelledby="appearance-title">
            <h2 id="appearance-title">
              <button type="button" className="settings-heading flex w-full items-center justify-between gap-3 hover:text-accent-primary"
                aria-controls="appearance-options" aria-expanded={appearanceOpen}
                onClick={() => setAppearanceOpen(!appearanceOpen)}>
                Appearance
                <Icon name="down" className={appearanceOpen ? "size-5 rotate-180" : "size-5"} />
              </button>
            </h2>
            <p className="mt-2 text-sm text-text-secondary">Customize theme colors or download the logo and fonts.</p>
            <div id="appearance-options" hidden={!appearanceOpen} className="mt-6">
              {appearanceOpen && <Appearance />}
            </div>
          </section>

          <section id="about" className="settings-section" tabIndex={-1} aria-labelledby="about-title">
            <h2 className="settings-heading" id="about-title">About</h2>
            <p className="mt-3 max-w-prose text-sm leading-6 text-text-secondary">
              Observation Tank checks each endpoint every 60 seconds while the app is open.
              Healthy fish swim through the tank. When a check fails, the fish floats to the
              surface until the endpoint recovers.
            </p>
          </section>
        </div>
      </main>
      <Footer />
      {endpoints.length > 0 && <FishPreviewCanvas />}
    </div>
  );
}
