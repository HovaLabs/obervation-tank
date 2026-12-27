import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { Header } from "./Header";

it("offers a single way back to the tank and leaves the logo context menu alone", () => {
  render(<MemoryRouter initialEntries={["/settings"]}><Header /></MemoryRouter>);
  expect(screen.getByText("Observation Tank")).toBeInTheDocument();
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Back to tank" })).toHaveAttribute("href", "/");
  expect(fireEvent.contextMenu(screen.getByAltText(""))).toBe(true);
});
