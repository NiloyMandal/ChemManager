import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MeetingsModule } from "@/app/admin/MeetingsModule";

const mockShowToast = vi.fn();

function makeResponse(data: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(data), { status }));
}

describe("MeetingsModule", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockShowToast.mockReset();
  });

  it("blocks availability submit when from is not earlier than to", async () => {
    const fetchMock = vi.fn((url: string | URL | Request) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;

      if (urlStr.includes("/meetings/my")) {
        return makeResponse({ meetings: [] });
      }
      if (urlStr.includes("/meetings/availability/list")) {
        return makeResponse({ available_slots: [] });
      }
      if (urlStr.includes("/students/all") || urlStr.includes("/students/parents")) {
        return makeResponse([]);
      }
      return makeResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<MeetingsModule showToast={mockShowToast} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /add availability/i }));

    const dialog = screen.getByRole("dialog");
    const dateInputs = dialog.querySelectorAll(
      'input[type="datetime-local"]',
    );
    const fromInput = dateInputs[0] as HTMLInputElement;
    const toInput = dateInputs[1] as HTMLInputElement;

    fireEvent.change(fromInput, { target: { value: "2026-04-23T11:00" } });
    fireEvent.change(toInput, { target: { value: "2026-04-23T11:00" } });

    await user.click(screen.getByRole("button", { name: /^add slot$/i }));

    expect(mockShowToast).toHaveBeenCalledWith("Available from must be earlier than available to.");

    const postCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        typeof url === "string" &&
        url.includes("/meetings/availability") &&
        (init as RequestInit | undefined)?.method === "POST",
    );
    expect(postCall).toBeUndefined();
  });

  it("shows backend message when availability API returns 400", async () => {
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      const method = init?.method || "GET";

      if (urlStr.includes("/meetings/my")) {
        return makeResponse({ meetings: [] });
      }
      if (urlStr.includes("/meetings/availability/list")) {
        return makeResponse({ available_slots: [] });
      }
      if (urlStr.includes("/students/all") || urlStr.includes("/students/parents")) {
        return makeResponse([]);
      }
      if (urlStr.includes("/meetings/availability") && method === "POST") {
        return makeResponse({ message: "Validation error" }, 400);
      }
      return makeResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<MeetingsModule showToast={mockShowToast} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /add availability/i }));

    const dialog = screen.getByRole("dialog");
    const dateInputs = dialog.querySelectorAll(
      'input[type="datetime-local"]',
    );
    const fromInput = dateInputs[0] as HTMLInputElement;
    const toInput = dateInputs[1] as HTMLInputElement;

    fireEvent.change(fromInput, { target: { value: "2026-04-23T11:00" } });
    fireEvent.change(toInput, { target: { value: "2026-04-23T11:30" } });

    await user.click(screen.getByRole("button", { name: /^add slot$/i }));

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith("Validation error");
    });
  });
});
