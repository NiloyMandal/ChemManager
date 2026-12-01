import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StudentAITutorPage from "@/app/student/ai-tutor/page";

describe("StudentAITutorPage", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("submits question to syllabus-tutor endpoint and renders answer with sources", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: "Potassium reacts vigorously with water to produce KOH and H2 gas.",
          sources: [
            {
              type: "reaction",
              id: 1,
              title: "K + H2O -> KOH + H2",
              snippet: "Violent exothermic reaction",
            },
          ],
          follow_up_questions: ["Why do alkali metals get more reactive down the group?"],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<StudentAITutorPage />);

    const input = screen.getByPlaceholderText(/ask anything about chemistry/i);
    await user.type(input, "What happens when potassium reacts with water?");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Potassium reacts vigorously with water/i),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/reaction: K \+ H2O -> KOH \+ H2/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /why do alkali metals get more reactive down the group\?/i,
      }),
    ).toBeInTheDocument();
  });
});
