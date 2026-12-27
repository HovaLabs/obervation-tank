import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { AquariumModeProvider, useAquariumMode } from "./context/AquariumModeContext";
import { EndpointProvider } from "./context/EndpointContext";

vi.mock("./components/Visualization/Aquarium", () => ({
  Aquarium: () => <output>{useAquariumMode().mode}</output>,
}));

function renderTank() {
  return render(
    <MemoryRouter>
      <EndpointProvider>
        <AquariumModeProvider>
          <App />
        </AquariumModeProvider>
      </EndpointProvider>
    </MemoryRouter>
  );
}

describe("Aquarium mode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it.each([null, "unknown"])("defaults to Classic with a %s preference", (saved) => {
    if (saved) localStorage.setItem("aquarium-mode", saved);
    renderTank();

    expect(screen.getByRole("group", { name: "Aquarium mode" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Classic" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Super Realistic" })).not.toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("classic");
  });

  it("switches in place, restores the preference, and can switch back", () => {
    const { unmount } = renderTank();
    const aquarium = screen.getByRole("status");
    fireEvent.click(screen.getByRole("radio", { name: "Super Realistic" }));
    expect(aquarium).toHaveTextContent("realistic");
    expect(localStorage.getItem("aquarium-mode")).toBe("realistic");
    unmount();

    renderTank();
    expect(screen.getByRole("radio", { name: "Super Realistic" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Classic" }));
    expect(screen.getByRole("status")).toHaveTextContent("classic");
    expect(localStorage.getItem("aquarium-mode")).toBe("classic");
  });

  it("preserves the failed status and does not re-ping on a mode change", async () => {
    const ping = vi.fn().mockRejectedValue(new Error("Offline"));
    vi.stubGlobal("fetch", ping);
    localStorage.setItem("aquarium-endpoints", JSON.stringify([
      { id: "1", url: "https://example.test", color: "hsl(35, 90%, 60%)" },
    ]));
    renderTank();
    await waitFor(() => expect(screen.getByRole("link", { name: "1 failing" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("radio", { name: "Super Realistic" }));
    expect(screen.getByRole("link", { name: "1 failing" })).toBeInTheDocument();
    expect(ping).toHaveBeenCalledTimes(1);
  });
});

describe("View controls", () => {
  const endpoint = { id: "1", url: "https://example.test", color: "hsl(35, 90%, 60%)" };

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("OK")));
    localStorage.setItem("aquarium-endpoints", JSON.stringify([endpoint]));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
    Reflect.deleteProperty(document, "exitFullscreen");
    Reflect.deleteProperty(document, "fullscreenElement");
  });

  it("toggles names and remembers the choice", async () => {
    const { unmount } = await act(async () => renderTank());
    expect(screen.queryByRole("link", { name: /failing/ })).toBeNull();
    const names = screen.getByRole("button", { name: "Names" });
    expect(names).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(names);
    expect(names).toHaveAttribute("aria-pressed", "true");
    unmount();

    await act(async () => { renderTank(); });
    expect(screen.getByRole("button", { name: "Names" })).toHaveAttribute("aria-pressed", "true");
  });

  it("falls back to a chrome-free page, with button and Escape exits", async () => {
    await act(async () => { renderTank(); });
    const button = screen.getByRole("button", { name: "Full screen" });
    for (const leave of [
      () => fireEvent.click(button),
      () => fireEvent.keyDown(document, { key: "Escape" }),
    ]) {
      fireEvent.click(button);
      expect(button).toHaveTextContent("Exit full screen");
      expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
      leave();
      expect(button).toHaveTextContent(/^Full screen$/);
      expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
    }
  });

  it("hides every control in full screen, even with a failing endpoint", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    await act(async () => { renderTank(); });
    expect(await screen.findByRole("link", { name: "1 failing" })).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Full screen" });
    fireEvent.click(button);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getAllByRole("button")).toEqual([button]);
    expect(button).toHaveClass("sr-only", { exact: true });
    fireEvent.click(button);
    expect(button).not.toHaveClass("sr-only");
    expect(screen.getByRole("link", { name: "1 failing" })).toBeInTheDocument();
  });

  it("follows the browser when it leaves full screen by itself", async () => {
    let current: Element | null = null;
    const change = (next: Element | null) => {
      current = next;
      fireEvent(document, new Event("fullscreenchange"));
      return Promise.resolve();
    };
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => current });
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true, value(this: HTMLElement) { return change(this); },
    });
    await act(async () => { renderTank(); });
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(current).toBe(screen.getByRole("main"));
    change(null);
    expect(screen.getByRole("button", { name: "Full screen" })).toBeInTheDocument();
  });
});
