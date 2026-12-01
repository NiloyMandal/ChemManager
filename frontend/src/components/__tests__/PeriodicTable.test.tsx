import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PeriodicTable from "../PeriodicTable";

describe("PeriodicTable", () => {
  beforeEach(() => {
    // No external fetch required; dataset is local
  });

  it("displays Bohr shell model, orbital diagram, uses, and Studio links when clicking elements", async () => {
    const user = userEvent.setup();
    render(<PeriodicTable />);

    await user.click(screen.getByRole("button", { name: "Sodium (Na)" }));

    expect(screen.getByText("Bohr Shell Model")).toBeInTheDocument();
    expect(screen.getByText("[2, 8, 1]")).toBeInTheDocument();
    expect(screen.getByText("Aufbau / Hund Orbital Diagram")).toBeInTheDocument();
    expect(screen.getByText(/Flame: Intense Yellow/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /explore in lab/i }),
    ).toHaveAttribute("href", "/student/tools/chemistry-lab?element=Na");

    await user.click(screen.getByRole("button", { name: /pause electron orbits/i }));
    expect(
      screen.getByRole("button", { name: /play electron orbits/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copper (Cu)" }));
    expect(screen.getByText(/Common Uses:/i)).toBeInTheDocument();
    expect(screen.getByText(/Aufbau Exception/i)).toBeInTheDocument();
  });

  it("opens Trend Explorer when clicking grid Period header", async () => {
    const user = userEvent.setup();
    render(<PeriodicTable />);

    await user.click(screen.getByRole("button", { name: "P2" }));
    expect(screen.getByText(/Periodic Trends — Period 2/i)).toBeInTheDocument();
  });

  it("compares two elements and predicts Ionic bonding and binary formula", async () => {
    const user = userEvent.setup();
    render(<PeriodicTable />);

    await user.click(screen.getByRole("button", { name: /compare 2/i }));
    await user.click(screen.getByRole("button", { name: "Sodium (Na)" }));
    await user.click(screen.getByRole("button", { name: "Chlorine (Cl)" }));

    expect(screen.getByText("Ionic")).toBeInTheDocument();
    expect(screen.getByText("NaCl")).toBeInTheDocument();
  });

  it("switches to Ionization Energy and s/p/d/f Blocks view modes and opens Quiz Mode", async () => {
    const user = userEvent.setup();
    render(<PeriodicTable />);

    const modeSelect = screen.getByLabelText("Color view mode");
    await user.selectOptions(modeSelect, "ionization-energy");
    expect(screen.getByText(/2372 kJ\/mol/i)).toBeInTheDocument();

    await user.selectOptions(modeSelect, "blocks");
    expect(screen.getByText("d-block")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /quiz mode/i }));
    expect(screen.getByText(/Find the Element/i)).toBeInTheDocument();
  });
});
