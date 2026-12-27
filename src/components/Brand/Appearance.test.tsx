import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../context/ThemeContext";
import { Appearance } from "./Appearance";

function renderAppearance() {
  render(<ThemeProvider><Appearance /></ThemeProvider>);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("Appearance", () => {
  it("edits and persists the two palettes separately and resets individual or all colors", () => {
    renderAppearance();
    const darkLabel = "Edit Primary background (dark)";
    const lightLabel = "Edit Primary background (light)";
    const dark = screen.getByLabelText(darkLabel);
    const light = screen.getByLabelText(lightLabel);
    const resetAll = screen.getByRole("button", { name: "Reset all colors" });
    expect(resetAll).toBeDisabled();
    fireEvent.change(dark, { target: { value: "#012345" } });
    fireEvent.change(light, { target: { value: "#abcdef" } });
    expect(resetAll).toBeEnabled();
    expect(document.documentElement.style.getPropertyValue("--bg-primary")).toBe("#012345");
    cleanup();

    renderAppearance();
    expect(screen.getByLabelText(darkLabel)).toHaveValue("#012345");
    expect(screen.getByLabelText(lightLabel)).toHaveValue("#abcdef");
    fireEvent.click(screen.getByRole("button", { name: "Reset Primary background (dark)" }));
    expect(screen.getByLabelText(darkLabel)).toHaveFocus();
    expect(screen.getByLabelText(darkLabel)).toHaveValue("#0a1520");
    expect(screen.getByLabelText(lightLabel)).toHaveValue("#abcdef");
    fireEvent.click(screen.getByRole("button", { name: "Reset all colors" }));
    expect(screen.getByLabelText(lightLabel)).toHaveValue("#e8f4f8");
  });

  it("provides feedback when copying a hex code succeeds or fails", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    renderAppearance();
    const copy = screen.getByRole("button", { name: "Copy Primary background (light) #e8f4f8" });
    fireEvent.click(copy);
    expect(writeText).toHaveBeenCalledWith("#e8f4f8");
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    fireEvent.click(copy);
    expect(await screen.findByText("Copy failed")).toBeInTheDocument();
  });

  it("links to the local logo and font from the deployment base", () => {
    renderAppearance();
    for (const [label, file] of [["Download SVG", "logo.svg"], ["Download OTF", "nurse-holiday.regular.otf"]]) {
      const link = screen.getByRole("link", { name: label });
      expect(link).toHaveAttribute("href", import.meta.env.BASE_URL + file);
      expect(link).toHaveAttribute("download");
    }
    expect(screen.getByRole("link", { name: "View on Google Fonts" })).toHaveAttribute("href", "https://fonts.google.com/specimen/Google+Sans");
  });
});
