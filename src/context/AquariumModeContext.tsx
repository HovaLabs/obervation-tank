import { createContext, use, useState, type ReactNode } from "react";

export type AquariumMode = "classic" | "realistic";

interface AquariumModeValue {
  mode: AquariumMode;
  setMode: (mode: AquariumMode) => void;
  showNames: boolean;
  setShowNames: (show: boolean) => void;
}

const AquariumModeContext = createContext<AquariumModeValue | null>(null);
const MODE_KEY = "aquarium-mode";
const NAMES_KEY = "aquarium-names";

function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Preferences can be unavailable in private browsing.
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Keep the in-memory selection if browser storage is full.
  }
}

export function AquariumModeProvider({ children }: { children: ReactNode }) {
  const [mode, updateMode] = useState<AquariumMode>(
    () => readPreference(MODE_KEY) === "realistic" ? "realistic" : "classic"
  );
  const [showNames, updateShowNames] = useState(() => readPreference(NAMES_KEY) === "on");

  function setMode(next: AquariumMode) {
    updateMode(next);
    savePreference(MODE_KEY, next);
  }

  function setShowNames(next: boolean) {
    updateShowNames(next);
    savePreference(NAMES_KEY, next ? "on" : "off");
  }

  return (
    <AquariumModeContext.Provider value={{ mode, setMode, showNames, setShowNames }}>
      {children}
    </AquariumModeContext.Provider>
  );
}

export function useAquariumMode(): AquariumModeValue {
  const context = use(AquariumModeContext);
  if (!context) {
    throw new Error("useAquariumMode must be used within an AquariumModeProvider");
  }
  return context;
}
