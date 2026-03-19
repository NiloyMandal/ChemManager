"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  PlusCircle,
  Trash2,
} from "lucide-react";

type BatchSession = {
  id: number;
  class_name: string;
  session_link: string;
  scheduled_datetime: string;
};

export function BatchesModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [sessions, setSessions] = useState<BatchSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<BatchSession | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    class_name: "",
    session_link: "",
    scheduled_datetime: "",
  });

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadSessions = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/coaching/all", { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setSessions(Array.isArray(data?.sessions) ? data.sessions : []);
    } catch (err) {
      setSessions([]);
      setError(err instanceof Error ? err.message : "Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const createSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/backend/api/coaching", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create session");
      }
      showToast("✅ Batch created");
      setForm({ class_name: "", session_link: "", scheduled_datetime: "" });
      await loadSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create session");
      showToast("❌ Failed to create session");
    } finally {
      setSaving(false);
    }
  };

  const getSessionDetails = async (id: number) => {
    if (!token) return;
    setError(null);
    try {
      const res = await fetch(`/backend/api/coaching/${id}`, { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to load details");
      }
      setSelectedSession(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load details");
      setSelectedSession(null);
    }
  };

  const deleteSession = async (id: number) => {
    if (!token) return;
    if (
      !window.confirm(
        "Are you sure you want to delete this session? This cannot be undone.",
      )
    )
      return;
    setError(null);
    try {
      const res = await fetch(`/backend/api/coaching/${id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to delete session");
      }
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (selectedSession?.id === id) {
        setSelectedSession(null);
      }
      showToast("Session deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete session");
      showToast("❌ Failed to delete session");
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Batches</h2>
        <p className="text-sm text-slate-500">
          Create, view, and delete student batches (coaching classes).
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={createSession}
          className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800">Create session</h3>
          <input
            required
            value={form.class_name || ""}
            onChange={(e) =>
              setForm((f) => ({ ...f, class_name: e.target.value }))
            }
            placeholder="Class name"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <input
            required
            type="url"
            value={form.session_link || ""}
            onChange={(e) =>
              setForm((f) => ({ ...f, session_link: e.target.value }))
            }
            placeholder="Meeting link"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <input
            required
            type="datetime-local"
            value={form.scheduled_datetime || ""}
            onChange={(e) =>
              setForm((f) => ({ ...f, scheduled_datetime: e.target.value }))
            }
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4" />
            {saving ? "Creating..." : "Create"}
          </button>
        </form>

        <div className="bg-white border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-3">Sessions</h3>
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              No sessions found.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-auto pr-1">
              {sessions.map((s) => (
                <div key={s.id} className="border rounded-xl p-3">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      onClick={() => getSessionDetails(s.id)}
                      className="text-left flex-1">
                      <p className="font-medium text-slate-800">
                        {s.class_name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {new Date(s.scheduled_datetime).toLocaleString("en-IN")}
                      </p>
                    </button>
                    <button
                      onClick={() => deleteSession(s.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      aria-label="Delete session">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedSession && (
        <div className="bg-white border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-800">Session details</h3>
          <div className="mt-3 space-y-1 text-sm text-slate-600">
            <p>
              <span className="font-semibold">Class:</span>{" "}
              {selectedSession.class_name}
            </p>
            <p>
              <span className="font-semibold">Schedule:</span>{" "}
              {new Date(selectedSession.scheduled_datetime).toLocaleString(
                "en-IN",
              )}
            </p>
            <a
              className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline"
              target="_blank"
              rel="noreferrer"
              href={selectedSession.session_link}>
              <ExternalLink className="w-3.5 h-3.5" />
              Open session link
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
