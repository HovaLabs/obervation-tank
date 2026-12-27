import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AddEndpointForm } from "./AddEndpointForm";

// Helper to submit form and wait for async action to complete
async function submitForm(form: HTMLFormElement | null): Promise<void> {
  if (!form) return;
  await act(async () => {
    form.requestSubmit();
  });
}

describe("AddEndpointForm", () => {
  it("renders the form with all required elements", () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    expect(screen.getByRole("form", { name: "New endpoint" })).toBeInTheDocument();
    expect(screen.getByLabelText("Endpoint URL")).toBeRequired();
    expect(screen.getByLabelText("Name (optional)")).not.toBeRequired();
    expect(screen.getByRole("button", { name: "Save endpoint" })).toBeInTheDocument();
    expect(screen.getByText(/Authentication \(optional\)/)).toBeInTheDocument();
  });

  it("defaults to Random and retains the selected fish type until a successful save", async () => {
    const onAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={onAddEndpoint} />);
    const select = screen.getByRole("combobox", { name: "Fish type" });
    expect(select).toHaveDisplayValue("Random");
    expect(Array.from(select.querySelectorAll("option"), option => option.value)).toEqual([
      "random", "clownfish", "blueTang", "yellowTang", "butterflyfish", "royalGramma",
      "pufferfish", "angelfish", "lionfish", "parrotfish", "firefish",
    ]);

    fireEvent.change(select, { target: { value: "blueTang" } });
    await submitForm(document.querySelector("form"));
    expect(onAddEndpoint).not.toHaveBeenCalled();
    expect(select).toHaveValue("blueTang");

    fireEvent.change(screen.getByLabelText("Endpoint URL"), { target: { value: "https://shop.test" } });
    await submitForm(document.querySelector("form"));
    expect(onAddEndpoint).toHaveBeenCalledWith("https://shop.test", "", null, "blueTang");
    expect(select).toHaveDisplayValue("Random");
  });

  it("shows error when submitting with empty URL", async () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(screen.getByText("Please enter a URL")).toBeInTheDocument();
    });
  });

  it("shows error when submitting with invalid URL", async () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: "not-a-valid-url" } });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(
        screen.getByText(
          "Please enter a valid URL (including http:// or https://)"
        )
      ).toBeInTheDocument();
    });
  });

  it("calls onAddEndpoint with correct params for valid URL", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalledWith(
        "https://api.example.com/health",
        "",
        null,
        "random"
      );
    });
  });

  it("includes description when provided", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    const descInput = screen.getByLabelText("Name (optional)") as HTMLInputElement;

    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });
    fireEvent.change(descInput, { target: { value: "My API endpoint" } });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalledWith(
        "https://api.example.com/health",
        "My API endpoint",
        null,
        "random"
      );
    });
  });

  it("clears form after successful submission", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    const descInput = screen.getByLabelText("Name (optional)") as HTMLInputElement;

    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });
    fireEvent.change(descInput, { target: { value: "My API endpoint" } });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalled();
    });

    await waitFor(() => {
      const newUrlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
      const newDescInput = screen.getByLabelText("Name (optional)") as HTMLInputElement;
      expect(newUrlInput.value).toBe("");
      expect(newDescInput.value).toBe("");
    });
  });

  it("keeps a second draft across status updates after a successful save", async () => {
    const onAddEndpoint = vi.fn();
    const { rerender } = render(<AddEndpointForm onAddEndpoint={onAddEndpoint} />);
    const url = screen.getByLabelText("Endpoint URL");
    fireEvent.change(url, { target: { value: "https://example.com/health" } });
    await submitForm(document.querySelector("form"));
    expect(screen.getByRole("status")).toHaveTextContent("Endpoint added.");

    fireEvent.change(url, { target: { value: "https://example.com/status" } });
    rerender(<AddEndpointForm onAddEndpoint={onAddEndpoint} />);
    expect(screen.getByLabelText("Endpoint URL")).toHaveValue("https://example.com/status");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("preserves credentials through validation and collapsing the disclosure", async () => {
    const onAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={onAddEndpoint} />);
    const disclosure = screen.getByText(/Authentication \(optional\)/);
    fireEvent.click(disclosure);
    fireEvent.change(screen.getByRole("combobox", { name: "Authentication type" }), { target: { value: "bearer" } });
    fireEvent.change(screen.getByLabelText("Bearer token"), { target: { value: "secret" } });
    await submitForm(document.querySelector("form"));

    const url = screen.getByLabelText("Endpoint URL");
    expect(url).toHaveFocus();
    expect(url).toHaveAccessibleDescription("Please enter a URL");
    expect(screen.getByLabelText("Bearer token")).toHaveValue("secret");
    fireEvent.change(url, { target: { value: "https://example.com" } });
    fireEvent.click(disclosure);
    expect(disclosure).toHaveTextContent("Bearer token");
    await submitForm(document.querySelector("form"));
    expect(onAddEndpoint).toHaveBeenCalledWith("https://example.com", "", {
      type: "bearer",
      token: "secret",
    }, "random");
  });

  it("toggles authentication options via the disclosure", () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    expect(screen.getByLabelText("Authentication type")).not.toBeVisible();

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    expect(screen.getByLabelText("Authentication type")).toBeVisible();
    expect(screen.getByText("No authentication")).toBeInTheDocument();
    expect(screen.getByText("Basic auth")).toBeInTheDocument();
    expect(screen.getByText("Bearer token")).toBeInTheDocument();
    expect(screen.getByText("API key")).toBeInTheDocument();
  });

  it("shows basic auth fields when Basic Auth is selected", () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "basic" } });

    expect(screen.getByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("passes basic auth credentials when submitted", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "basic" } });

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalledWith(
        "https://api.example.com/health",
        "",
        { type: "basic", username: "admin", password: "secret123" },
        "random"
      );
    });
  });

  it("shows bearer token field when Bearer Token is selected", () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "bearer" } });

    expect(screen.getByLabelText("Bearer token")).toBeInTheDocument();
  });

  it("passes bearer token when submitted", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "bearer" } });

    fireEvent.change(screen.getByLabelText("Bearer token"), {
      target: { value: "my-secret-token" },
    });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalledWith(
        "https://api.example.com/health",
        "",
        { type: "bearer", token: "my-secret-token" },
        "random"
      );
    });
  });

  it("shows API key fields when API Key is selected", () => {
    render(<AddEndpointForm onAddEndpoint={() => {}} />);

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "apikey" } });

    expect(
      screen.getByLabelText("Header name")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("API key value")).toBeInTheDocument();
  });

  it("passes API key credentials with custom header name", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "apikey" } });

    fireEvent.change(
      screen.getByLabelText("Header name"),
      { target: { value: "Authorization" } }
    );
    fireEvent.change(screen.getByLabelText("API key value"), {
      target: { value: "api-key-123" },
    });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalledWith(
        "https://api.example.com/health",
        "",
        {
          type: "apikey",
          headerName: "Authorization",
          headerValue: "api-key-123",
        },
        "random"
      );
    });
  });

  it("uses default header name X-API-Key when not provided", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "apikey" } });

    fireEvent.change(screen.getByLabelText("API key value"), {
      target: { value: "api-key-123" },
    });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalledWith(
        "https://api.example.com/health",
        "",
        { type: "apikey", headerName: "X-API-Key", headerValue: "api-key-123" },
        "random"
      );
    });
  });

  it("resets auth fields after successful submission", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    fireEvent.click(screen.getByText(/Authentication \(optional\)/));

    const select = screen.getByRole("combobox", { name: "Authentication type" });
    fireEvent.change(select, { target: { value: "basic" } });

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "admin" },
    });

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalled();
    });

    // Auth section should be hidden after submission
    await waitFor(() => {
      expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
    });
  });

  it("does not call onAddEndpoint when validation fails", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(screen.getByText("Please enter a URL")).toBeInTheDocument();
    });

    expect(mockOnAddEndpoint).not.toHaveBeenCalled();
  });

  it("clears error when resubmitting with valid data", async () => {
    const mockOnAddEndpoint = vi.fn();
    render(<AddEndpointForm onAddEndpoint={mockOnAddEndpoint} />);

    // First submit with empty URL
    const form = document.querySelector("form");
    await submitForm(form);

    await waitFor(() => {
      expect(screen.getByText("Please enter a URL")).toBeInTheDocument();
    });

    // Add valid URL and submit
    const urlInput = screen.getByLabelText("Endpoint URL") as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://api.example.com/health" },
    });

    await submitForm(document.querySelector("form"));

    await waitFor(() => {
      expect(mockOnAddEndpoint).toHaveBeenCalled();
    });

    // Error should be cleared after successful submission
    await waitFor(() => {
      expect(screen.queryByText("Please enter a URL")).not.toBeInTheDocument();
    });
  });
});
