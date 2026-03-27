"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, Loader2, Video, XCircle } from "lucide-react";

type Meeting = {
  id: number;
  meeting_name: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  meeting_link: string | null;
};

export default function MyMeetings() {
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
    <div className="bg-white border rounded-2xl p-4 shadow-sm">
      <h3 className="font-bold text-slate-800 mb-3">My Meetings</h3>

      {error && (
        <div className="mb-3 flex items-center gap-2 p-2 bg-red-50 border border-red-200 rounded text-red-700 text-xs">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-6 text-slate-400 text-sm flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      ) : meetings.length === 0 ? (
        <p className="text-sm text-slate-400">No meetings found.</p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-auto pr-1">
          {meetings.map((m) => (
            <div key={m.id} className="border rounded-lg p-3 text-sm">
              <p className="font-medium text-slate-800">{m.meeting_name}</p>
              <p className="text-xs text-slate-500">{new Date(m.scheduled_at).toLocaleString("en-IN")}</p>
              {m.meeting_link && m.status === "scheduled" && (
                <a
                  href={m.meeting_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 text-xs text-indigo-600 hover:underline inline-flex items-center gap-1">
                  <Video className="w-3 h-3" /> Join Meeting
                </a>
              )}
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{m.status}</span>
                {m.status === "scheduled" && (
                  <button
                    onClick={() => cancelMeeting(m.id)}
                    className="px-2 py-1 rounded text-xs bg-red-50 text-red-600 hover:bg-red-100 inline-flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
