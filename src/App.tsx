import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { Aquarium } from "./components/Visualization/Aquarium";
import { useAquariumMode } from "./context/AquariumModeContext";
import { useEndpoints } from "./context/EndpointContext";
import { useFullScreen } from "./hooks/useFullScreen";
import { isFishDown } from "./utils/fishStatus";
import { ModeSwitch } from "./components/Layout/ModeSwitch";
import { Icon } from "./components/Layout/Icon";

const viewButton =
  "inline-flex items-center justify-center gap-2 min-h-11 cursor-pointer rounded-lg border px-3 py-2 font-sans text-sm font-semibold shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const viewButtonOff =
  "border-border-secondary bg-bg-secondary text-text-secondary hover:text-text-primary";
const viewButtonOn =
  "border-accent-primary bg-accent-primary text-bg-primary hover:bg-accent-hover forced-colors:underline";

function App(): React.ReactElement {
  const { endpoints, endpointStatuses } = useEndpoints();
  const { showNames, setShowNames } = useAquariumMode();
  const tank = useRef<HTMLElement>(null);
  const { isFullScreen, enter, exit } = useFullScreen(tank);

  const errorCount = endpoints.filter((ep) => isFishDown(endpointStatuses[ep.id])).length;

  return (
    <main ref={tank} className="w-screen h-screen supports-[height:100dvh]:h-[100dvh] bg-[rgb(31,31,31)] relative overflow-hidden">
      <div className="absolute right-3 top-3 z-[100] flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-2 sm:right-5 sm:top-5 sm:gap-3">
        {!isFullScreen && (
          <>
            <div className="w-full rounded-lg shadow-md sm:w-auto"><ModeSwitch /></div>
            <Link to="/settings" className={`${viewButton} ${viewButtonOn}`}>
              <Icon name="settings" /> Settings
            </Link>
          </>
        )}
        {!isFullScreen && errorCount > 0 && (
          <Link
            to="/settings?status=down"
            className={`${viewButton} border-red-800 bg-red-700 text-white hover:bg-red-800`}
          >
            {errorCount} failing
          </Link>
        )}
      </div>

      {/* EMPTY TANK MESSAGE */}
      {!isFullScreen && endpoints.length === 0 && (
        <p className="absolute inset-x-3 bottom-20 sm:bottom-6 mx-auto w-fit z-50 rounded-lg bg-header-bg px-4 py-3 text-center font-sans text-sm text-text-primary backdrop-blur-md">
          <Link to="/settings#add" className="font-semibold underline underline-offset-2">
            Add an endpoint
          </Link>{" "}
          to see your first fish.
        </p>
      )}
      {/* FISH AREA */}
      <Aquarium fullScreen={isFullScreen} onDoubleTapWater={isFullScreen ? exit : undefined} />

      <div className="absolute bottom-3 right-3 z-[100] flex gap-2 sm:bottom-5 sm:right-5 sm:gap-3">
        {!isFullScreen && endpoints.length > 0 && (
          <button
            type="button"
            aria-pressed={showNames}
            onClick={() => setShowNames(!showNames)}
            className={`${viewButton} ${showNames ? viewButtonOn : viewButtonOff}`}
          >
            <Icon name="tag" /> Names
          </button>
        )}
        {/* One button for both actions, so keyboard focus stays put. In full screen
            it's invisible, but still works for keyboards and screen readers. */}
        <button
          type="button"
          onClick={isFullScreen ? exit : enter}
          className={isFullScreen ? "sr-only" : `${viewButton} ${viewButtonOff}`}
        >
          <Icon name={isFullScreen ? "shrink" : "expand"} />
          {isFullScreen ? "Exit full screen" : "Full screen"}
        </button>
      </div>
    </main>
  );
}

export default App;
