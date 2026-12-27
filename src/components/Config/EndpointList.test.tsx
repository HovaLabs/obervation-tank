import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";
import { Endpoint, EndpointStatus } from "../../context/EndpointContext";
import { hslToRgb, RGBTuple } from "../../utils/colorUtils";
import { EndpointList } from "./EndpointList";

// Mock the hooks
vi.mock("../../context/EndpointContext", () => ({
  useEndpoints: vi.fn(),
}));

vi.mock("../../hooks/useStatusBadge", () => ({
  useStatusBadge: vi.fn(),
}));

// Mock FishPreview to avoid Three.js/WebGL issues in tests
vi.mock("../Visualization/FishPreview", () => ({
  FishPreview: ({
    id,
    color,
    fishType,
    hasError,
  }: {
    id: string;
    color: RGBTuple;
    fishType?: Endpoint["fishType"];
    hasError?: boolean;
  }) => (
    <div
      data-testid="fish-preview"
      data-id={id}
      data-type={fishType}
      data-color={JSON.stringify(color)}
      data-error={hasError}
    >
      Fish Preview
    </div>
  ),
}));

import { useEndpoints } from "../../context/EndpointContext";
import { useStatusBadge } from "../../hooks/useStatusBadge";

interface MockEndpointsContext {
  endpoints: Endpoint[];
  endpointStatuses: Record<string, EndpointStatus>;
  removeEndpoint: Mock;
  removeAllEndpoints: Mock;
  updateEndpoint: Mock;
  pingEndpoint: Mock;
  hslToRgb: Mock;
}

interface MockStatusBadge {
  getStatusBadge: Mock;
}

// Helper to create test endpoints with all required fields
const createTestEndpoint = (
  overrides: Partial<Endpoint> & { id: string; url: string }
): Endpoint => ({
  description: "",
  color: "hsl(120, 80%, 50%)",
  createdAt: "2024-01-01T00:00:00.000Z",
  credentials: null,
  ...overrides,
});

describe("EndpointList", () => {
  let mockEndpointsContext: MockEndpointsContext;
  let mockStatusBadge: MockStatusBadge;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Default mock values
    mockEndpointsContext = {
      endpoints: [],
      endpointStatuses: {},
      removeEndpoint: vi.fn(),
      removeAllEndpoints: vi.fn(),
      updateEndpoint: vi.fn(),
      pingEndpoint: vi.fn(),
      hslToRgb: vi.fn(hslToRgb),
    };

    mockStatusBadge = {
      getStatusBadge: vi.fn((id: string) => (
        <span data-testid={`badge-${id}`}>Pending</span>
      )),
    };

    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);
    (useStatusBadge as Mock).mockReturnValue(mockStatusBadge);
  });

  it("renders empty state when no endpoints", () => {
    render(<EndpointList />);

    expect(screen.getByText(/No endpoints configured yet/)).toBeInTheDocument();
  });

  it("does not show search and delete all when no endpoints", () => {
    render(<EndpointList />);

    expect(
      screen.queryByPlaceholderText("Search endpoints...")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Delete all endpoints")).not.toBeInTheDocument();
  });

  it("renders endpoint list with correct count", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
      createTestEndpoint({ id: "2", url: "https://api.example.com/status", description: "API 2", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(screen.getByRole("button", { name: "All 2", pressed: true })).toBeInTheDocument();
    expect(screen.getByText("API 1")).toBeInTheDocument();
    expect(screen.getByText("API 2")).toBeInTheDocument();
  });

  it("shows search input and delete all button when endpoints exist", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(
      screen.getByPlaceholderText("Search endpoints...")
    ).toBeInTheDocument();
    expect(screen.getByText("Delete all endpoints")).toBeInTheDocument();
  });

  it("combines the failing filter with search and counts a retry as failing", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API" }),
      createTestEndpoint({ id: "2", url: "https://app.example.com/", description: "App" }),
      createTestEndpoint({ id: "3", url: "https://static.example.com/", description: "Static" }),
    ];
    mockEndpointsContext.endpointStatuses = {
      "1": { status: "error", lastChecked: null, error: "Offline" },
      "2": { status: "pending", lastChecked: null, error: "Timed out" },
      "3": { status: "ok", lastChecked: null },
    };
    const change = vi.fn();
    const { rerender } = render(<EndpointList onFailingChange={change} />);
    fireEvent.click(screen.getByRole("button", { name: "Failing 2", pressed: false }));
    expect(change).toHaveBeenCalledWith(true);
    rerender(<EndpointList failingOnly onFailingChange={change} />);
    expect(screen.queryByText("Static")).not.toBeInTheDocument();
    expect(screen.getByText("App")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "api" } });
    expect(screen.getByText("API")).toBeInTheDocument();
    expect(screen.queryByText("App")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Failing 2", pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All 3" }));
    expect(change).toHaveBeenLastCalledWith(false);
  });

  it("distinguishes checks in progress from a healthy tank in the failing filter", () => {
    mockEndpointsContext.endpoints = [createTestEndpoint({ id: "1", url: "https://example.test" })];
    const { rerender } = render(<EndpointList failingOnly />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking endpoints");
    mockEndpointsContext.endpointStatuses["1"] = { status: "pending", lastChecked: null };
    rerender(<EndpointList failingOnly />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking endpoints");
    mockEndpointsContext.endpointStatuses["1"] = { status: "ok", lastChecked: null };
    rerender(<EndpointList failingOnly />);
    expect(screen.getByRole("status")).toHaveTextContent("No endpoints are failing.");
  });

  it("keeps a recovered endpoint and its draft in the failing list until the edit is finished", () => {
    mockEndpointsContext.endpoints = [createTestEndpoint({ id: "1", url: "https://example.test" })];
    mockEndpointsContext.endpointStatuses["1"] = { status: "error", lastChecked: null, error: "Offline" };
    const { rerender } = render(<EndpointList failingOnly />);
    fireEvent.click(screen.getByTitle("Edit endpoint"));
    const name = screen.getByLabelText("Edit endpoint name");
    fireEvent.change(name, { target: { value: "Draft" } });
    mockEndpointsContext.endpointStatuses["1"] = { status: "ok", lastChecked: null };
    rerender(<EndpointList failingOnly />);
    expect(screen.getByRole("button", { name: "Failing 0" })).toBeInTheDocument();
    expect(name).toHaveValue("Draft");
    expect(name).toHaveFocus();
    fireEvent.click(screen.getByText("Save"));
    expect(mockEndpointsContext.updateEndpoint).toHaveBeenCalledWith("1", expect.objectContaining({ description: "Draft" }));
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("filters endpoints by URL", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "Health API" }),
      createTestEndpoint({ id: "2", url: "https://api.other.com/status", description: "Status API", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    const searchInput = screen.getByPlaceholderText("Search endpoints...");
    fireEvent.change(searchInput, { target: { value: "example" } });

    expect(screen.getByText("Health API")).toBeInTheDocument();
    expect(screen.queryByText("Status API")).not.toBeInTheDocument();
  });

  it("filters endpoints by description", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "Health Check" }),
      createTestEndpoint({ id: "2", url: "https://api.example.com/status", description: "Status Monitor", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    const searchInput = screen.getByPlaceholderText("Search endpoints...");
    fireEvent.change(searchInput, { target: { value: "monitor" } });

    expect(screen.queryByText("Health Check")).not.toBeInTheDocument();
    expect(screen.getByText("Status Monitor")).toBeInTheDocument();
  });

  it("shows no results message when search matches nothing", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "Health API" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    const searchInput = screen.getByPlaceholderText("Search endpoints...");
    fireEvent.change(searchInput, { target: { value: "nonexistent" } });

    expect(
      screen.getByText("No endpoints match your search.")
    ).toBeInTheDocument();
  });

  it("search is case insensitive", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/HEALTH", description: "Health API" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    const searchInput = screen.getByPlaceholderText("Search endpoints...");
    fireEvent.change(searchInput, { target: { value: "health" } });

    expect(screen.getByText("Health API")).toBeInTheDocument();
  });

  it("calls removeAllEndpoints when Delete All is confirmed", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByText("Delete all endpoints"));

    expect(screen.getByRole("alert")).toHaveTextContent("Delete all 1 endpoint? This cannot be undone.");
    expect(mockEndpointsContext.removeAllEndpoints).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    expect(mockEndpointsContext.removeAllEndpoints).toHaveBeenCalled();
  });

  it("does not call removeAllEndpoints when Delete All is cancelled", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByText("Delete all endpoints"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockEndpointsContext.removeAllEndpoints).not.toHaveBeenCalled();
  });

  it("requires a fresh confirmation if an endpoint is added before deletion", () => {
    mockEndpointsContext.endpoints = [createTestEndpoint({ id: "1", url: "https://example.test" })];
    const { rerender } = render(<EndpointList />);
    fireEvent.click(screen.getByText("Delete all endpoints"));
    mockEndpointsContext.endpoints.push(createTestEndpoint({ id: "2", url: "https://other.test" }));
    rerender(<EndpointList />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockEndpointsContext.removeAllEndpoints).not.toHaveBeenCalled();
  });

  it("confirms the full count even when search only shows one row", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
      createTestEndpoint({ id: "2", url: "https://api.example.com/status", description: "API 2", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "API 1" } });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByText("Delete all endpoints"));
    expect(screen.getByRole("alert")).toHaveTextContent("Delete all 2 endpoints? This cannot be undone.");
    fireEvent.keyDown(screen.getByText("Delete all"), { key: "Escape" });
    expect(screen.getByText("Delete all endpoints")).toHaveFocus();
    expect(mockEndpointsContext.removeAllEndpoints).not.toHaveBeenCalled();
  });

  it("calls pingEndpoint when Ping button is clicked", () => {
    const endpoint = createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" });
    mockEndpointsContext.endpoints = [endpoint];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Ping now"));

    expect(mockEndpointsContext.pingEndpoint).toHaveBeenCalledWith(endpoint);
  });

  it("calls removeEndpoint when Remove button is clicked", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Remove endpoint"));

    expect(mockEndpointsContext.removeEndpoint).toHaveBeenCalledWith("1");
  });

  it("enters edit mode when Edit button is clicked", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));

    // Edit mode should show input fields
    expect(
      screen.getByPlaceholderText("https://api.example.com/health")
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Edit endpoint name")
    ).toBeInTheDocument();
    expect(screen.getByText("Save")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();
  });

  it("populates edit fields with current values", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "My API" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));

    const urlInput = screen.getByPlaceholderText(
      "https://api.example.com/health"
    ) as HTMLInputElement;
    const descInput = screen.getByLabelText("Edit endpoint name") as HTMLInputElement;

    expect(urlInput.value).toBe("https://api.example.com/health");
    expect(descInput.value).toBe("My API");
    expect(screen.getByRole("combobox", { name: "Edit fish type" })).toHaveDisplayValue("Random");
  });

  it("previews fish type changes and restores the original selection on cancel", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://shop.test", fishType: "yellowTang" }),
    ];
    render(<EndpointList />);
    const preview = screen.getByTestId("fish-preview");
    expect(preview).toHaveAttribute("data-type", "yellowTang");
    fireEvent.click(screen.getByTitle("Edit endpoint"));
    const select = screen.getByRole("combobox", { name: "Edit fish type" });
    expect(select).toHaveValue("yellowTang");
    fireEvent.change(select, { target: { value: "royalGramma" } });
    expect(preview).toHaveAttribute("data-type", "royalGramma");
    fireEvent.click(screen.getByText("Cancel"));
    expect(mockEndpointsContext.updateEndpoint).not.toHaveBeenCalled();
    expect(preview).toHaveAttribute("data-type", "yellowTang");
  });

  it.each(["random", "butterflyfish", "pufferfish", "angelfish", "lionfish", "parrotfish", "firefish"])(
    "saves a changed fish type of %s", fishType => {
      mockEndpointsContext.endpoints = [
        createTestEndpoint({ id: "1", url: "https://shop.test", fishType: "clownfish" }),
      ];
      render(<EndpointList />);
      fireEvent.click(screen.getByTitle("Edit endpoint"));
      fireEvent.change(screen.getByLabelText("Edit fish type"), { target: { value: fishType } });
      fireEvent.click(screen.getByText("Save"));
      expect(mockEndpointsContext.updateEndpoint).toHaveBeenCalledWith("1", expect.objectContaining({ fishType }));
    },
  );

  it("cancels editing and restores view mode", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));
    fireEvent.click(screen.getByText("Cancel"));

    // Should be back to view mode
    expect(screen.getByTitle("Edit endpoint")).toBeInTheDocument();
    expect(screen.queryByText("Save")).not.toBeInTheDocument();
  });

  it("saves edited endpoint with valid URL", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));

    const urlInput = screen.getByPlaceholderText(
      "https://api.example.com/health"
    );
    const descInput = screen.getByLabelText("Edit endpoint name");

    fireEvent.change(urlInput, {
      target: { value: "https://api.new.com/status" },
    });
    fireEvent.change(descInput, { target: { value: "Updated API" } });
    fireEvent.click(screen.getByText("Save"));

    expect(mockEndpointsContext.updateEndpoint).toHaveBeenCalledWith("1", {
      url: "https://api.new.com/status",
      description: "Updated API",
      fishType: "random",
      color: "hsl(120, 80%, 50%)",
    });
  });

  it("shows error when saving with empty URL", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));

    const urlInput = screen.getByPlaceholderText(
      "https://api.example.com/health"
    );
    fireEvent.change(urlInput, { target: { value: "" } });
    fireEvent.click(screen.getByText("Save"));

    expect(screen.getByText("Please enter a URL")).toBeInTheDocument();
    expect(mockEndpointsContext.updateEndpoint).not.toHaveBeenCalled();
  });

  it("shows error when saving with invalid URL", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));

    const urlInput = screen.getByPlaceholderText(
      "https://api.example.com/health"
    );
    fireEvent.change(urlInput, { target: { value: "not-a-valid-url" } });
    fireEvent.click(screen.getByText("Save"));

    expect(
      screen.getByText(
        "Please enter a valid URL (including http:// or https://)"
      )
    ).toBeInTheDocument();
    expect(mockEndpointsContext.updateEndpoint).not.toHaveBeenCalled();
  });

  it("exits edit mode after successful save", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    fireEvent.click(screen.getByTitle("Edit endpoint"));
    fireEvent.click(screen.getByText("Save"));

    // Should be back to view mode
    expect(screen.getByTitle("Edit endpoint")).toBeInTheDocument();
    expect(screen.queryByText("Save")).not.toBeInTheDocument();
  });

  it("renders status badge for each endpoint", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
      createTestEndpoint({ id: "2", url: "https://api.example.com/status", description: "API 2", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(mockStatusBadge.getStatusBadge).toHaveBeenCalledWith("1");
    expect(mockStatusBadge.getStatusBadge).toHaveBeenCalledWith("2");
    expect(screen.getByTestId("badge-1")).toBeInTheDocument();
    expect(screen.getByTestId("badge-2")).toBeInTheDocument();
  });

  it("renders FishPreview for each endpoint", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(screen.getByTestId("fish-preview")).toBeInTheDocument();
    expect(mockEndpointsContext.hslToRgb).toHaveBeenCalled();
  });

  it("keeps the same fish belly-up on retry and updates its accent while editing", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "reef-1", url: "https://example.test" }),
    ];
    mockEndpointsContext.endpointStatuses = {
      "reef-1": { status: "pending", lastChecked: null, error: "Offline" },
    };
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);
    const { rerender } = render(<EndpointList />);
    const preview = screen.getByTestId("fish-preview");
    expect(preview).toHaveAttribute("data-id", "reef-1");
    expect(preview).toHaveAttribute("data-error", "true");

    fireEvent.click(screen.getByTitle("Edit endpoint"));
    fireEvent.change(screen.getByLabelText("Edit fish color"), { target: { value: "#0000ff" } });
    expect(preview).toHaveAttribute("data-color", "[0,0,1]");

    mockEndpointsContext.endpointStatuses["reef-1"] = { status: "ok", lastChecked: null };
    rerender(<EndpointList />);
    expect(preview).toHaveAttribute("data-error", "false");
    expect(preview).toHaveAttribute("data-id", "reef-1");
  });

  it("displays endpoint URL", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(
      screen.getByText("https://api.example.com/health")
    ).toBeInTheDocument();
  });

  it("displays auth badge when credentials exist", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1", credentials: { type: "basic", username: "user", password: "pass" } }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(screen.getByText("basic")).toBeInTheDocument();
  });

  it("does not display auth badge when credentials type is none", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1", credentials: { type: "none" } }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(screen.queryByText("none")).not.toBeInTheDocument();
  });

  it("displays last checked time when available", () => {
    const lastChecked = new Date().toISOString();
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    mockEndpointsContext.endpointStatuses = {
      "1": { status: "ok", lastChecked, error: null },
    };
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(screen.getByText(/Last checked:/)).toBeInTheDocument();
  });

  it("displays error message when endpoint has error status", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
    ];
    mockEndpointsContext.endpointStatuses = {
      "1": {
        status: "error",
        error: "Connection refused",
        lastChecked: new Date().toISOString(),
      },
    };
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    expect(screen.getByText("Connection refused")).toBeInTheDocument();
  });

  it("only allows editing one endpoint at a time", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
      createTestEndpoint({ id: "2", url: "https://api.example.com/status", description: "API 2", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    const editButtons = screen.getAllByTitle("Edit endpoint");
    fireEvent.click(editButtons[0]);

    // First endpoint should be in edit mode
    expect(screen.getByText("Save")).toBeInTheDocument();

    expect(editButtons[1]).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("form"), { key: "Escape" });
    expect(editButtons[1]).toBeEnabled();
    expect(editButtons[0]).toHaveFocus();
  });

  it("clears search when all text is removed", () => {
    mockEndpointsContext.endpoints = [
      createTestEndpoint({ id: "1", url: "https://api.example.com/health", description: "API 1" }),
      createTestEndpoint({ id: "2", url: "https://api.other.com/status", description: "API 2", color: "hsl(240, 80%, 50%)" }),
    ];
    (useEndpoints as Mock).mockReturnValue(mockEndpointsContext);

    render(<EndpointList />);

    const searchInput = screen.getByPlaceholderText("Search endpoints...");

    // Filter
    fireEvent.change(searchInput, { target: { value: "example" } });
    expect(screen.queryByText("API 2")).not.toBeInTheDocument();

    // Clear filter
    fireEvent.change(searchInput, { target: { value: "" } });
    expect(screen.getByText("API 1")).toBeInTheDocument();
    expect(screen.getByText("API 2")).toBeInTheDocument();
  });
});
