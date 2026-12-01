import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CommandPalette from "../CommandPalette";

describe("CommandPalette", () => {
  it("opens on Ctrl+K, filters tools/elements/molecules, and closes on Escape", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);

    expect(
      screen.queryByRole("dialog", { name: /chemistry studio command palette/i }),
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    const dialog = screen.getByRole("dialog", {
      name: /chemistry studio command palette/i,
    });
    expect(dialog).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/jump to tools/i);
    await user.type(input, "Benzene");

    expect(screen.getByText(/Benzene \(C₆H₆\)/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: /chemistry studio command palette/i }),
    ).not.toBeInTheDocument();
  });
});
