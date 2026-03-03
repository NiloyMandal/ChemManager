"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, Loader2, XCircle } from "lucide-react";

type Meeting = {
  id: number;
  meeting_name: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  meeting_link: string | null;
};

export default function StudentMeetingsPage() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const headers = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);

  const loadMeetings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/meetings/my", { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setMeetings(Array.isArray(data?.meetings) ? data.meetings : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load meetings");
      setMeetings([]);
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  const cancelMeeting = async (id: number) => {
    if (!token) return;
    if (!window.confirm("Are you sure you want to cancel this meeting?")) return;
    try {
      const res = await fetch(`/backend/api/meetings/${id}/cancel`, {
        method: "PUT",
        headers,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to cancel");
      }

      setMeetings((prev) => prev.map((m) => (m.id === id ? { ...m, status: "cancelled" } : m)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel meeting");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Meetings</h1>
          <p className="text-sm text-slate-500">View your scheduled meetings and cancel if needed.</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="bg-white border rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-slate-400 flex items-center justify-center gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : meetings.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">No meetings found.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">When</th>
                  <th className="px-4 py-3 text-left">Duration</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {meetings.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{m.meeting_name}</p>
                      {m.meeting_link && (
                        <a className="text-xs text-indigo-600 hover:underline" href={m.meeting_link} target="_blank" rel="noreferrer">
                          Join link
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{new Date(m.scheduled_at).toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3 text-slate-600">{m.duration_minutes} min</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-full text-xs bg-slate-100 text-slate-700 font-semibold">
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {m.status === "scheduled" && (
                        <button
                          onClick={() => cancelMeeting(m.id)}
                          className="px-2.5 py-1.5 bg-red-50 text-red-600 rounded text-xs font-bold hover:bg-red-100 inline-flex items-center gap-1.5">
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
