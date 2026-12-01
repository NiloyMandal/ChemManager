import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OrganicCanvas from "../OrganicCanvas";

vi.mock("@/components/lab/MoleculePreviewModal", () => ({
  default: ({ molecule }: { molecule: { name: string } | null }) =>
    molecule ? <div data-testid="mock-3d-modal">{molecule.name}</div> : null,
}));

describe("OrganicCanvas", () => {
  it("renders live chemistry telemetry bar, studio tools, practice mode, and export buttons", async () => {
    const user = userEvent.setup();
    render(<OrganicCanvas />);

    expect(screen.getByText("Structure Editor")).toBeInTheDocument();
    expect(screen.getByText(/Formula:/i)).toBeInTheDocument();
    expect(screen.getByText(/Valence OK/i)).toBeInTheDocument();

    // Open Stamps palette
    await user.click(screen.getByRole("button", { name: /^stamps$/i }));
    expect(screen.getByRole("button", { name: "-COOH" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Naphthalene" })).toBeInTheDocument();

    // Open Practice challenge banner and check drawing
    await user.click(screen.getByRole("button", { name: /practice/i }));
    expect(screen.getByText(/Practice Target/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /check drawing/i }));
    expect(screen.getByText(/Canvas is empty/i)).toBeInTheDocument();

    // Verify Skeletal style toggle, Aromatic circle toggle & Canvas theme switcher
    await user.click(screen.getByRole("button", { name: /style: color/i }));
    expect(
      screen.getByRole("button", { name: /style: skeletal/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /aromatic ○/i }),
    ).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Canvas theme"), "blueprint");

    // Verify 3D bridge & Export buttons exist
    expect(screen.getByRole("button", { name: /view in 3d/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^svg$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^png$/i })).toBeInTheDocument();
  });
});
