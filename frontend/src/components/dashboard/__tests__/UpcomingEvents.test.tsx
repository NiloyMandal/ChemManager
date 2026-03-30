/**
 * Integration tests for the UpcomingEvents dashboard component.
 *
 * Verifies:
 * - Loading skeleton renders initially
 * - Events from all 4 API sources (schedule, coaching, meetings, assignments) are displayed
 * - Empty state ("No upcoming events") when APIs return no data
 * - API errors are handled gracefully (no crash)
 * - Weekly schedule entries are converted to real upcoming dates
 * - Events are sorted by date and capped at 6
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { useSession } from "next-auth/react";
import React from "react";

// Mock framer-motion to avoid jsdom animation issues
vi.mock("framer-motion", () => {
  const MotionDiv = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
  >((props, ref) => <div ref={ref} {...props} />);
  MotionDiv.displayName = "MotionDiv";
  return {
    motion: { div: MotionDiv },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
  };
});

import UpcomingEvents, {
  nextOccurrence,
} from "@/components/dashboard/UpcomingEvents";

// ── Helpers ────────────────────────────────────────────────────────

/** Build a mock authenticated session. */
function mockAuthenticated() {
  vi.mocked(useSession).mockReturnValue({
    data: { user: { token: "test-jwt-token" }, expires: "" } as never,
    status: "authenticated",
    update: vi.fn(),
  });
}

/** Build a mock unauthenticated session. */
function mockUnauthenticated() {
  vi.mocked(useSession).mockReturnValue({
    data: null,
    status: "unauthenticated",
    update: vi.fn(),
  });
}

function futureISO(hours: number) {
  return new Date(Date.now() + hours * 3600_000).toISOString();
}

/** Day name for a given offset from today (0 = today, 1 = tomorrow, etc.) */
function dayNameOffset(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

type FetchResponse = {
  ok: boolean;
  status?: number;
  json: () => Promise<unknown>;
};

/**
 * Create a mock fetch that returns tailored responses per URL pattern.
 */
function mockFetch(overrides: {
  schedule?: unknown;
  coaching?: unknown;
  meetings?: unknown;
  assignments?: unknown;
  failAll?: boolean;
}) {
  return vi.fn((url: string): Promise<FetchResponse> => {
    if (overrides.failAll) {
      return Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ message: "Server Error" }),
      });
    }

    if (url.includes("/api/backend/schedule")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(overrides.schedule ?? []),
      });
    }
    if (url.includes("/api/backend/coaching/all")) {
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve(overrides.coaching ?? { sessions: [] }),
      });
    }
    if (url.includes("/api/backend/meetings/my")) {
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve(overrides.meetings ?? { meetings: [] }),
      });
    }
    if (url.includes("/api/backend/assignments/level/")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(overrides.assignments ?? []),
      });
    }

    return Promise.resolve({
      ok: false,
      status: 404,
      json: () => Promise.resolve({}),
    });
  });
}

// ── Tests ──────────────────────────────────────────────────────────

describe("UpcomingEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders loading skeleton while session is loading", () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "loading",
      update: vi.fn(),
    });

    const { container } = render(<UpcomingEvents />);
    expect(container.querySelector(".animate-pulse")).toBeTruthy();
  });

  it('shows "No upcoming events" when all APIs return empty data', async () => {
    mockAuthenticated();
    global.fetch = mockFetch({}) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("No upcoming events")).toBeInTheDocument();
    });
  });

  it("renders events from weekly schedule entries", async () => {
    mockAuthenticated();

    const tomorrow = dayNameOffset(1);
    global.fetch = mockFetch({
      schedule: [
        {
          id: 1,
          day: tomorrow,
          time_start: "09:00",
          subject: "Organic Chemistry",
          teacher: "Dr. Smith",
        },
      ],
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("Organic Chemistry")).toBeInTheDocument();
    });
  });

  it("renders events from coaching sessions", async () => {
    mockAuthenticated();
    global.fetch = mockFetch({
      coaching: {
        sessions: [
          {
            id: 10,
            class_name: "JEE Advanced Batch",
            scheduled_datetime: futureISO(24),
          },
        ],
      },
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("JEE Advanced Batch")).toBeInTheDocument();
    });
  });

  it("renders events from meetings", async () => {
    mockAuthenticated();
    global.fetch = mockFetch({
      meetings: {
        meetings: [
          {
            id: 20,
            meeting_name: "Doubt Clearing Session",
            scheduled_at: futureISO(12),
            status: "scheduled",
          },
        ],
      },
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(
        screen.getByText("Doubt Clearing Session"),
      ).toBeInTheDocument();
    });
  });

  it("renders events from assignments with deadlines", async () => {
    mockAuthenticated();
    // Only return data for level 1 to avoid duplicates across 5 level fetches
    global.fetch = vi.fn((url: string): Promise<FetchResponse> => {
      if (typeof url === "string" && url.includes("/api/backend/assignments/level/1")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { id: 30, title: "Chapter 5 Quiz", deadline: futureISO(48) },
            ]),
        });
      }
      if (typeof url === "string" && url.includes("/api/backend/assignments/level/")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (typeof url === "string" && url.includes("/api/backend/schedule")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (typeof url === "string" && url.includes("/api/backend/coaching/all")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ sessions: [] }),
        });
      }
      if (typeof url === "string" && url.includes("/api/backend/meetings/my")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ meetings: [] }),
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({}),
      });
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("Chapter 5 Quiz")).toBeInTheDocument();
    });
  });

  it("filters out cancelled meetings", async () => {
    mockAuthenticated();
    global.fetch = mockFetch({
      meetings: {
        meetings: [
          {
            id: 1,
            meeting_name: "Cancelled Meeting",
            scheduled_at: futureISO(12),
            status: "cancelled",
          },
          {
            id: 2,
            meeting_name: "Active Meeting",
            scheduled_at: futureISO(24),
            status: "scheduled",
          },
        ],
      },
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("Active Meeting")).toBeInTheDocument();
      expect(
        screen.queryByText("Cancelled Meeting"),
      ).not.toBeInTheDocument();
    });
  });

  it("filters out assignments without deadlines", async () => {
    mockAuthenticated();
    // Only return data for level 1 to avoid duplicates across 5 level fetches
    global.fetch = vi.fn((url: string): Promise<FetchResponse> => {
      if (typeof url === "string" && url.includes("/api/backend/assignments/level/1")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { id: 1, title: "No Deadline", deadline: null },
              { id: 2, title: "Has Deadline", deadline: futureISO(24) },
            ]),
        });
      }
      if (typeof url === "string" && url.includes("/api/backend/assignments/level/")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (typeof url === "string" && url.includes("/api/backend/schedule")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (typeof url === "string" && url.includes("/api/backend/coaching/all")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ sessions: [] }),
        });
      }
      if (typeof url === "string" && url.includes("/api/backend/meetings/my")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ meetings: [] }),
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({}),
      });
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("Has Deadline")).toBeInTheDocument();
      expect(screen.queryByText("No Deadline")).not.toBeInTheDocument();
    });
  });

  it("handles all API errors gracefully without crashing", async () => {
    mockAuthenticated();
    global.fetch = mockFetch({ failAll: true }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("No upcoming events")).toBeInTheDocument();
    });
  });

  it("caps events at 6 items", async () => {
    mockAuthenticated();

    const tomorrow = dayNameOffset(1);
    // Create 8 schedule entries
    const entries = Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      day: tomorrow,
      time_start: `${String(8 + i).padStart(2, "0")}:00`,
      subject: `Subject ${i + 1}`,
    }));

    global.fetch = mockFetch({ schedule: entries }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      expect(screen.getByText("Subject 1")).toBeInTheDocument();
      expect(screen.getByText("Subject 6")).toBeInTheDocument();
      expect(screen.queryByText("Subject 7")).not.toBeInTheDocument();
      expect(screen.queryByText("Subject 8")).not.toBeInTheDocument();
    });
  });

  it("sorts events chronologically", async () => {
    mockAuthenticated();
    global.fetch = mockFetch({
      meetings: {
        meetings: [
          {
            id: 1,
            meeting_name: "Later Meeting",
            scheduled_at: futureISO(48),
            status: "scheduled",
          },
          {
            id: 2,
            meeting_name: "Earlier Meeting",
            scheduled_at: futureISO(6),
            status: "scheduled",
          },
        ],
      },
    }) as unknown as typeof fetch;

    render(<UpcomingEvents />);

    await waitFor(() => {
      const items = screen.getAllByRole("heading", { level: 4 });
      const titles = items.map((el) => el.textContent);
      expect(titles.indexOf("Earlier Meeting")).toBeLessThan(
        titles.indexOf("Later Meeting"),
      );
    });
  });

  it("does not render events for unauthenticated users", async () => {
    mockUnauthenticated();
    global.fetch = vi.fn() as unknown as typeof fetch;

    const { container } = render(<UpcomingEvents />);

    // Should show loading skeleton (useEffect skipped, loading stays true)
    expect(container.querySelector(".animate-pulse")).toBeTruthy();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

// ── nextOccurrence unit tests ──────────────────────────────────────

describe("nextOccurrence", () => {
  it("returns a Date for a valid day name", () => {
    const result = nextOccurrence("Monday", "09:00");
    expect(result).toBeInstanceOf(Date);
    expect(result!.getDay()).toBe(1); // Monday = 1
    expect(result!.getHours()).toBe(9);
    expect(result!.getMinutes()).toBe(0);
  });

  it("returns null for an invalid day name", () => {
    expect(nextOccurrence("Funday", "09:00")).toBeNull();
  });

  it("returns a date within the next 7 days", () => {
    const now = Date.now();
    const result = nextOccurrence("Wednesday", "10:00");
    expect(result).not.toBeNull();
    const diff = result!.getTime() - now;
    // Should be within 0–7 days
    expect(diff).toBeGreaterThan(-1);
    expect(diff).toBeLessThanOrEqual(7 * 24 * 60 * 60 * 1000 + 60_000);
  });

  it("sets correct hours and minutes from time string", () => {
    const result = nextOccurrence("Friday", "14:30");
    expect(result).not.toBeNull();
    expect(result!.getHours()).toBe(14);
    expect(result!.getMinutes()).toBe(30);
  });

  it("returns today's date if it matches and time hasn't passed", () => {
    const now = new Date();
    const todayName = now.toLocaleDateString("en-US", { weekday: "long" });
    // Use a time far in the future today
    const result = nextOccurrence(todayName, "23:59");
    if (now.getHours() < 23 || (now.getHours() === 23 && now.getMinutes() < 59)) {
      expect(result!.toDateString()).toBe(now.toDateString());
    }
  });
});
