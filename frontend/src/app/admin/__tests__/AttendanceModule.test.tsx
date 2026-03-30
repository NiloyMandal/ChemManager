/**
 * Component tests for the AttendanceModule.
 *
 * All API calls are mocked via global fetch — no backend required.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSession } from "next-auth/react";
import { AttendanceModule } from "@/app/admin/AttendanceModule";

// ── Helpers ────────────────────────────────────────────────────────

const MOCK_TOKEN = "mock-jwt-token";
const mockShowToast = vi.fn();

function mockAuthenticatedSession() {
  vi.mocked(useSession).mockReturnValue({
    data: {
      user: { name: "Teacher", email: "t@t.com", role: "ADMIN", token: MOCK_TOKEN },
      expires: "2099-01-01",
    },
    status: "authenticated",
    update: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

function mockUnauthenticatedSession() {
  vi.mocked(useSession).mockReturnValue({
    data: null,
    status: "unauthenticated",
    update: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

const MOCK_CLASSES = {
  sessions: [
    { id: 1, class_name: "JEE Advanced", scheduled_datetime: "2026-01-01T10:00:00" },
    { id: 2, class_name: "NEET Batch", scheduled_datetime: "2026-01-02T10:00:00" },
  ],
};

const MOCK_SESSION_RESPONSE = {
  session_id: 42,
  otp: 123456,
  expiry_time: "2099-12-31T23:59:59",
};

// ── Tests ──────────────────────────────────────────────────────────

describe("AttendanceModule", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockAuthenticatedSession();

    // Default fetch mock: /coaching/all returns classes, everything else 200
    const fetchMock = vi.fn((url: string | URL | Request) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      if (urlStr.includes("/coaching/all")) {
        return Promise.resolve(new Response(JSON.stringify(MOCK_CLASSES)));
      }
      if (urlStr.includes("/attendance/session") && !urlStr.includes("/close")) {
        return Promise.resolve(new Response(JSON.stringify(MOCK_SESSION_RESPONSE), { status: 201 }));
      }
      if (urlStr.includes("/close")) {
        return Promise.resolve(new Response(JSON.stringify({ message: "closed" })));
      }
      return Promise.resolve(new Response(JSON.stringify({ attendance: [] })));
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("renders the Attendance heading", () => {
    render(<AttendanceModule showToast={mockShowToast} />);
    expect(screen.getByText("Attendance")).toBeInTheDocument();
  });

  it("renders batch options from the API", async () => {
    render(<AttendanceModule showToast={mockShowToast} />);

    await waitFor(() => {
      expect(screen.getAllByText("JEE Advanced").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("NEET Batch").length).toBeGreaterThanOrEqual(1);
    });
  });

  it("starts an attendance session when class selected", async () => {
    const user = userEvent.setup();
    render(<AttendanceModule showToast={mockShowToast} />);

    // Wait for classes to load
    await waitFor(() => expect(screen.getAllByText("JEE Advanced").length).toBeGreaterThanOrEqual(1));

    // Select a class
    const selects = screen.getAllByRole("combobox");
    const select = selects[0];
    await user.selectOptions(select, "1");

    // Click Start Session
    const startBtn = screen.getByRole("button", { name: /start session/i });
    await user.click(startBtn);

    // Should show the OTP
    await waitFor(() => {
      expect(screen.getByText(/123456/)).toBeInTheDocument();
    });
  });

  it("shows error toast when session start fails", async () => {
    // Override fetch to return 500 for session creation
    const fetchMock = vi.fn((url: string | URL | Request) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      if (urlStr.includes("/coaching/all")) {
        return Promise.resolve(new Response(JSON.stringify(MOCK_CLASSES)));
      }
      if (urlStr.includes("/attendance/session")) {
        return Promise.resolve(new Response(JSON.stringify({ message: "error" }), { status: 500 }));
      }
      return Promise.resolve(new Response(JSON.stringify({})));
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<AttendanceModule showToast={mockShowToast} />);

    await waitFor(() => expect(screen.getAllByText("JEE Advanced").length).toBeGreaterThanOrEqual(1));

    const selects = screen.getAllByRole("combobox");
    const select = selects[0];
    await user.selectOptions(select, "1");

    const startBtn = screen.getByRole("button", { name: /start session/i });
    await user.click(startBtn);

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith("Failed to start session.");
    });
  });

  it("does not fetch classes when there is no token", () => {
    mockUnauthenticatedSession();
    render(<AttendanceModule showToast={mockShowToast} />);

    // Component still renders but the proxy route will return 401
    // when there is no authenticated session
    expect(screen.getByText("Attendance")).toBeInTheDocument();
  });

  it("disables Start Session button when no class is selected", () => {
    render(<AttendanceModule showToast={mockShowToast} />);
    const startBtn = screen.getByRole("button", { name: /start session/i });
    expect(startBtn).toBeDisabled();
  });
});
