import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DoubtForum from "@/components/student/DoubtForum";

describe("DoubtForum AI Hint", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("fetches and displays preliminary AI hint on Ask AI Hint click", async () => {
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      if (urlStr.includes("/doubts/my")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              my_doubts: [
                {
                  id: 11,
                  question_text: "Why is HF a weak acid compared to HCl?",
                  status: "pending",
                  student_name: "Student",
                  created_at: new Date().toISOString(),
                },
              ],
            }),
            { status: 200 },
          ),
        );
      }
      if (urlStr.includes("/doubts/11/ai-hint") && init?.method === "POST") {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              hint: "The H-F bond is very strong due to small F atomic size and H-bonding.",
              key_concepts: ["Bond strength", "Hydrogen bonding"],
              disclaimer: "AI preliminary explanation — pending teacher verification.",
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response("{}", { status: 200 }));
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<DoubtForum />);

    const askBtn = await screen.findByRole("button", { name: /ask ai hint/i });
    await user.click(askBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/The H-F bond is very strong/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(/AI preliminary explanation — pending teacher verification\./i),
    ).toBeInTheDocument();
    expect(screen.getByText("Bond strength")).toBeInTheDocument();
  });
});
