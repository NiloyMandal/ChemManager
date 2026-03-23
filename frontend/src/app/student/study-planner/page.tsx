"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, CalendarDays, Loader2, Sparkles } from "lucide-react";

type WeeklyPlan = Record<string, string[]>;

type LatestPlanResponse = {
  task_id: number;
  student_id: number;
  week_start: string;
  week_end: string;
  weekly_plan: WeeklyPlan;
  raw_text?: string | null;
};

type DayHours = {
  Monday: string;
  Tuesday: string;
  Wednesday: string;
  Thursday: string;
  Friday: string;
  Saturday: string;
  Sunday: string;
};

const DAY_ORDER = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export default function StudyPlannerPage() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [preferences, setPreferences] = useState("");
  const [performanceSummary, setPerformanceSummary] = useState("");
  const [issues, setIssues] = useState("");

  const [subjectName, setSubjectName] = useState("");
  const [subjectPriority, setSubjectPriority] = useState("3");
  const [subjectPriorities, setSubjectPriorities] = useState<
    { subject: string; priority: number }[]
  >([]);

  const [hours, setHours] = useState<DayHours>({
    Monday: "2",
    Tuesday: "2",
    Wednesday: "2",
    Thursday: "2",
    Friday: "2",
    Saturday: "3",
    Sunday: "2",
  });

  const [plan, setPlan] = useState<LatestPlanResponse | null>(null);
  const [loadingLatest, setLoadingLatest] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadLatest() {
      if (!token) {
        setLoadingLatest(false);
        return;
      }
      setLoadingLatest(true);
      setError(null);
      try {
        const res = await fetch("/backend/api/tasks/latest", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 404) {
          setPlan(null);
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message ?? `Failed (${res.status})`);
        }

        const data = (await res.json()) as LatestPlanResponse;
        setPlan(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load latest plan");
      } finally {
        setLoadingLatest(false);
      }
    }

    loadLatest();
  }, [token]);

  const subjectPriorityMap = useMemo(() => {
    const out: Record<string, number> = {};
    subjectPriorities.forEach((item) => {
      out[item.subject] = item.priority;
    });
    return out;
  }, [subjectPriorities]);

  const dailyAvailableHours = useMemo(() => {
    return DAY_ORDER.reduce<Record<string, number>>((acc, day) => {
      const value = Number(hours[day]);
      acc[day] = Number.isFinite(value) && value > 0 ? value : 0;
      return acc;
    }, {});
  }, [hours]);

  const addSubjectPriority = () => {
    const clean = subjectName.trim();
    if (!clean) return;
    const priority = Number(subjectPriority);
    setSubjectPriorities((prev) => {
      const withoutSame = prev.filter((item) => item.subject.toLowerCase() !== clean.toLowerCase());
      return [...withoutSame, { subject: clean, priority }];
    });
    setSubjectName("");
    setSubjectPriority("3");
  };

  const removeSubjectPriority = (subject: string) => {
    setSubjectPriorities((prev) => prev.filter((item) => item.subject !== subject));
  };

  const generatePlan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token) return;

    setGenerating(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/backend/api/tasks/weekly-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          preferences: preferences.trim() || null,
          performance_summary: performanceSummary.trim() || null,
          issues: issues.trim() || null,
          subject_priorities: subjectPriorityMap,
          daily_available_hours: dailyAvailableHours,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? `Failed (${res.status})`);
      }

      setPlan(data as LatestPlanResponse);
      setMessage("Weekly study plan generated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate study plan");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-2">
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h1 className="text-2xl font-bold text-slate-800">Weekly Study Planner</h1>
          <p className="text-sm text-slate-500 mt-1">
            Share workload and challenges. AI generates a day-wise plan and saves it for your week.
          </p>

          <form onSubmit={generatePlan} className="space-y-4 mt-5">
            <div>
              <label className="text-sm font-medium text-slate-700 block">Preferences (optional)</label>
              <textarea
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                rows={2}
                placeholder="Preferred study time, break pattern, revision style..."
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 block">Current Performance</label>
              <textarea
                value={performanceSummary}
                onChange={(e) => setPerformanceSummary(e.target.value)}
                rows={2}
                placeholder="Example: weak in numericals, good in theory"
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 block">Issues in Specific Subjects</label>
              <textarea
                value={issues}
                onChange={(e) => setIssues(e.target.value)}
                rows={2}
                placeholder="Example: organic reaction mechanisms are confusing"
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="border rounded-xl p-3 bg-slate-50">
              <p className="text-sm font-semibold text-slate-700 mb-2">Subject Priorities (1 low - 5 high)</p>
              <div className="flex gap-2">
                <input
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Subject name"
                  className="flex-1 border rounded-lg px-3 py-2 text-sm"
                />
                <select
                  value={subjectPriority}
                  onChange={(e) => setSubjectPriority(e.target.value)}
                  className="border rounded-lg px-3 py-2 text-sm bg-white">
                  {[1, 2, 3, 4, 5].map((p) => (
                    <option key={p} value={p}>
                      P{p}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addSubjectPriority}
                  className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">
                  Add
                </button>
              </div>
              {subjectPriorities.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {subjectPriorities.map((item) => (
                    <button
                      type="button"
                      key={item.subject}
                      onClick={() => removeSubjectPriority(item.subject)}
                      className="text-xs px-2 py-1 rounded-full bg-indigo-100 text-indigo-700">
                      {item.subject} (P{item.priority}) x
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border rounded-xl p-3 bg-slate-50">
              <p className="text-sm font-semibold text-slate-700 mb-2">Available Hours Per Day</p>
              <div className="grid grid-cols-2 gap-2">
                {DAY_ORDER.map((day) => (
                  <label key={day} className="text-xs text-slate-600">
                    {day}
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={hours[day]}
                      onChange={(e) =>
                        setHours((prev) => ({
                          ...prev,
                          [day]: e.target.value,
                        }))
                      }
                      className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 disabled:opacity-60">
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? "Generating..." : "Generate Weekly Plan"}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <CalendarDays className="w-5 h-5" /> Latest Weekly Plan
          </h2>

          {error && (
            <div className="mt-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {message && (
            <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm">
              {message}
            </div>
          )}

          {loadingLatest ? (
            <div className="mt-6 text-sm text-slate-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading latest plan...
            </div>
          ) : !plan ? (
            <p className="mt-6 text-sm text-slate-500">No plan generated yet.</p>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="text-xs text-slate-500">
                Week: {plan.week_start} to {plan.week_end}
              </div>
              {DAY_ORDER.map((day) => (
                <div key={day} className="border rounded-xl p-3">
                  <p className="font-semibold text-slate-700">{day}</p>
                  {plan.weekly_plan?.[day]?.length ? (
                    <ul className="mt-2 list-disc pl-5 text-sm text-slate-700 space-y-1">
                      {plan.weekly_plan[day].map((item, idx) => (
                        <li key={`${day}-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm text-slate-400">No tasks</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
