import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LabModule } from "@/app/admin/LabModule";

const mockShowToast = vi.fn();

function makeResponse(data: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(data), { status }));
}

describe("LabModule", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockShowToast.mockReset();
  });

  it("normalizes unicode subscript formula before create submit", async () => {
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      const method = init?.method || "GET";

      if (urlStr.includes("/simulation/chemicals/all")) {
        return makeResponse({ chemicals: [] });
      }
      if (urlStr.includes("/simulation/reactions/all")) {
        return makeResponse({ reactions: [] });
      }
      if (urlStr.includes("/simulation/chemicals") && method === "POST") {
        return makeResponse({ message: "Chemical created" }, 201);
      }
      return makeResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<LabModule showToast={mockShowToast} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /add chemical/i }));
    await user.type(screen.getByPlaceholderText("e.g. hcl"), "h2so4");
    await user.type(screen.getByPlaceholderText("Hydrochloric Acid"), "Sulfuric Acid");
    await user.type(screen.getByPlaceholderText("H2SO4"), "H₂SO₄");

    await user.click(screen.getByRole("button", { name: /save chemical/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          typeof url === "string" &&
          url.includes("/simulation/chemicals") &&
          (init as RequestInit | undefined)?.method === "POST",
      );
      expect(postCall).toBeTruthy();
      const body = JSON.parse(((postCall?.[1] as RequestInit).body as string) || "{}");
      expect(body.formula).toBe("H2SO4");
    });
  });

  it("shows formula autocomplete suggestions", async () => {
    const fetchMock = vi.fn((url: string | URL | Request) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;

      if (urlStr.includes("/simulation/chemicals/all")) {
        return makeResponse({
          chemicals: [
            {
              id: 1,
              slug: "hcl",
              name: "Hydrochloric Acid",
              chemical_type: "acid",
              color: "",
              hex_color: "#ef4444",
              formula: "HCl",
              state: "liquid",
              ph_value: 1,
            },
          ],
        });
      }
      if (urlStr.includes("/simulation/reactions/all")) {
        return makeResponse({ reactions: [] });
      }
      return makeResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<LabModule showToast={mockShowToast} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /add chemical/i }));
    await user.type(screen.getByPlaceholderText("H2SO4"), "h2");

    expect(await screen.findByText("Water")).toBeInTheDocument();
  });

  it("supports edit mode and updates via PUT", async () => {
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      const method = init?.method || "GET";

      if (urlStr.includes("/simulation/chemicals/all")) {
        return makeResponse({
          chemicals: [
            {
              id: 1,
              slug: "hcl",
              name: "Hydrochloric Acid",
              chemical_type: "acid",
              color: "",
              hex_color: "#ef4444",
              formula: "HCl",
              state: "liquid",
              ph_value: 1,
            },
          ],
        });
      }
      if (urlStr.includes("/simulation/reactions/all")) {
        return makeResponse({ reactions: [] });
      }
      if (urlStr.endsWith("/simulation/chemicals/1") && method === "GET") {
        return makeResponse({
          id: 1,
          slug: "hcl",
          name: "Hydrochloric Acid",
          chemical_type: "acid",
          color: "",
          hex_color: "#ef4444",
          formula: "HCl",
          state: "liquid",
          ph_value: 1,
        });
      }
      if (urlStr.endsWith("/simulation/chemicals/1") && method === "PUT") {
        return makeResponse({ message: "Chemical updated" });
      }
      return makeResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<LabModule showToast={mockShowToast} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await user.click(screen.getByLabelText("Edit Hydrochloric Acid"));

    const slugInput = await screen.findByDisplayValue("hcl");
    expect(slugInput).toBeDisabled();

    const nameInput = screen.getByDisplayValue("Hydrochloric Acid");
    await user.clear(nameInput);
    await user.type(nameInput, "Hydrochloric Acid Updated");

    await user.click(screen.getByRole("button", { name: /update chemical/i }));

    await waitFor(() => {
      const putCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          typeof url === "string" &&
          url.endsWith("/simulation/chemicals/1") &&
          (init as RequestInit | undefined)?.method === "PUT",
      );
      expect(putCall).toBeTruthy();
    });
  });

  it("supports reaction edit mode and updates via PUT", async () => {
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      const method = init?.method || "GET";

      if (urlStr.includes("/simulation/chemicals/all")) {
        return makeResponse({
          chemicals: [
            {
              id: 1,
              slug: "hcl",
              name: "Hydrochloric Acid",
              chemical_type: "acid",
              color: "",
              hex_color: "#ef4444",
              formula: "HCl",
              state: "liquid",
              ph_value: 1,
            },
            {
              id: 2,
              slug: "naoh",
              name: "Sodium Hydroxide",
              chemical_type: "base",
              color: "",
              hex_color: "#6366f1",
              formula: "NaOH",
              state: "liquid",
              ph_value: 13,
            },
          ],
        });
      }

      if (urlStr.includes("/simulation/reactions/all")) {
        return makeResponse({
          reactions: [
            {
              id: 1,
              reactant_slugs: "hcl+naoh",
              equation: "HCl + NaOH -> NaCl + H2O",
              description: "Neutralization reaction",
              result_color: "",
              result_hex: "#ffffff",
              bubbles: false,
              precipitate: null,
              heat: 5,
              ph_change: 7,
              consumes_solids: false,
              safety_warning: null,
            },
          ],
        });
      }

      if (urlStr.endsWith("/simulation/reactions/1") && method === "GET") {
        return makeResponse({
          id: 1,
          reactant_slugs: "hcl+naoh",
          equation: "HCl + NaOH -> NaCl + H2O",
          description: "Neutralization reaction",
          result_color: "",
          result_hex: "#ffffff",
          bubbles: false,
          precipitate: null,
          heat: 5,
          ph_change: 7,
          consumes_solids: false,
          safety_warning: null,
        });
      }

      if (urlStr.endsWith("/simulation/reactions/1") && method === "PUT") {
        return makeResponse({ message: "Reaction updated" });
      }

      return makeResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<LabModule showToast={mockShowToast} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /reactions/i }));
    await user.click(screen.getByLabelText("Edit reaction hcl+naoh"));

    const descriptionInput = await screen.findByDisplayValue("Neutralization reaction");
    await user.clear(descriptionInput);
    await user.type(descriptionInput, "Updated neutralization");

    await user.click(screen.getByRole("button", { name: /update reaction/i }));

    await waitFor(() => {
      const putCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          typeof url === "string" &&
          url.endsWith("/simulation/reactions/1") &&
          (init as RequestInit | undefined)?.method === "PUT",
      );
      expect(putCall).toBeTruthy();
    });
  });
});
