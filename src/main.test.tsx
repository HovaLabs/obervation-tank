import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assignRandomSpecies } from "./components/Visualization/fishSpecies";
import { AppRoutes } from "./AppRoutes";
import { AquariumModeProvider } from "./context/AquariumModeContext";
import { EndpointProvider } from "./context/EndpointContext";
import { ThemeProvider } from "./context/ThemeContext";

vi.mock("./components/Visualization/Aquarium", () => ({ Aquarium: () => null }));
vi.mock("./components/Visualization/FishPreview", () => ({
  FishPreviewCanvas: () => null,
  FishPreview: () => null,
}));

function CurrentLocation() {
  const { pathname, hash, search } = useLocation();
  return <span data-testid="location">{pathname + search + hash}</span>;
}

function openPage(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <EndpointProvider>
          <AquariumModeProvider>
            <AppRoutes />
            <CurrentLocation />
          </AquariumModeProvider>
        </EndpointProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Tank and Settings", () => {
  it.each([
    ["/config", "/settings"],
    ["/deadfish", "/settings?status=down"],
    ["/brand", "/settings#appearance"],
  ])("redirects %s into the single Settings page", async (old, current) => {
    openPage(old);
    await screen.findByRole("heading", { name: "Settings" });
    expect(screen.getByTestId("location").textContent).toBe(current);
    for (const name of ["Endpoints", "Tank display", "Appearance", "About"]) {
      expect(screen.getByRole("region", { name })).toBeVisible();
    }
    expect(screen.getByRole("button", { name: "Appearance" }))
      .toHaveAttribute("aria-expanded", String(old === "/brand"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("links from the empty tank directly to a draft that survives section changes", async () => {
    openPage("/");
    fireEvent.click(await screen.findByRole("link", { name: "Add an endpoint" }));
    const url = await screen.findByLabelText("Endpoint URL");
    expect(url).toBeVisible();
    fireEvent.change(url, { target: { value: "https://shop.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Import CSV" }));
    expect(url).not.toBeVisible();
    expect(screen.getByLabelText("Choose CSV file")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Appearance" }));
    expect(await screen.findByText("Theme colors")).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Endpoints" }));
    fireEvent.click(screen.getByRole("button", { name: "Add endpoint" }));
    expect(url).toBeVisible();
    expect(url).toHaveValue("https://shop.test");
  });

  it("filters active failures from the tank, retaining monitoring and display preferences", async () => {
    const ping = vi.fn().mockResolvedValueOnce(new Response("OK")).mockRejectedValueOnce(new Error("Offline"));
    vi.stubGlobal("fetch", ping);
    localStorage.setItem("aquarium-endpoints", JSON.stringify([
      { id: "1", url: "https://store.test", description: "Store" },
      { id: "2", url: "https://orders.test", description: "Orders" },
    ]));
    openPage("/");
    fireEvent.click(await screen.findByRole("link", { name: "1 failing" }));
    expect(await screen.findByRole("button", { name: "Failing 1" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Orders")).toBeVisible();
    expect(screen.queryByText("Store")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "All 2" }));
    expect(await screen.findByText("Store")).toBeVisible();
    fireEvent.click(screen.getByRole("switch", { name: "Show endpoint names" }));
    fireEvent.click(screen.getByLabelText("Super Realistic"));
    fireEvent.click(screen.getByRole("link", { name: "Back to tank" }));
    expect(await screen.findByRole("button", { name: "Names" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Super Realistic")).toBeChecked();
    expect(screen.getByRole("link", { name: "1 failing" })).toBeVisible();
    expect(ping).toHaveBeenCalledTimes(2);
  });

  it("restores a selected species after reload and saves switching back to Random", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("OK")));
    const page = openPage("/settings#add");
    const picker = await screen.findByRole("combobox", { name: "Fish type" });
    expect(picker).toHaveValue("random");
    fireEvent.change(screen.getByLabelText("Endpoint URL"), { target: { value: "https://shop.test" } });
    fireEvent.change(picker, { target: { value: "pufferfish" } });
    fireEvent.click(screen.getByRole("button", { name: "Save endpoint" }));
    await screen.findByText("Endpoint added.");
    const readEndpoint = () => JSON.parse(localStorage.getItem("aquarium-endpoints")!)[0];
    const saved = readEndpoint();
    expect(saved.fishType).toBe("pufferfish");
    expect(saved.randomSpecies).toBe(assignRandomSpecies(saved.id));
    page.unmount();

    openPage("/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const edit = screen.getByRole("combobox", { name: "Edit fish type" });
    expect(edit).toHaveValue("pufferfish");
    fireEvent.change(edit, { target: { value: "random" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(readEndpoint()).toMatchObject({
      id: saved.id, url: saved.url, fishType: "random", randomSpecies: saved.randomSpecies,
    }));
  });

  it("keeps CSV rows added in the same millisecond independently removable", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000000);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("OK")));
    openPage("/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Import CSV" }));
    const file = new File(["url,description\nhttps://a.test,A\nhttps://b.test,B"], "import.csv");
    fireEvent.change(screen.getByLabelText("Choose CSV file"), { target: { files: [file] } });
    await screen.findByText("Imported 2 endpoints");
    const a = screen.getByRole("group", { name: "Actions for A" });
    fireEvent.click(within(a).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.queryByText("A")).toBeNull());
    expect(screen.getByText("B")).toBeVisible();
    expect(JSON.parse(localStorage.getItem("aquarium-endpoints")!)).toMatchObject([{ description: "B" }]);
  });
});
