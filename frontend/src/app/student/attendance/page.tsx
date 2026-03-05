"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, CheckCircle2, Loader2, QrCode } from "lucide-react";

export default function StudentAttendancePage() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const markAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !qrToken.trim()) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/backend/api/attendance/mark", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ qr_token: qrToken.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? `Failed with ${res.status}`);
      }

      setMessage(data?.message ?? "Attendance marked successfully");
      setQrToken("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark attendance");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-xl mx-auto bg-white rounded-2xl border shadow-sm p-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Mark Attendance</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter the QR token shared by your teacher.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {message && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {message}
          </div>
        )}

        <form onSubmit={markAttendance} className="space-y-3">
          <label className="text-sm font-medium text-slate-700 block">QR Token</label>
          <div className="relative">
            <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              required
              value={qrToken}
              onChange={(e) => setQrToken(e.target.value)}
              placeholder="Paste token here"
              className="w-full pl-10 pr-3 py-2.5 border rounded-lg text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !qrToken.trim()}
            className="px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-2">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? "Marking..." : "Mark Attendance"}
          </button>
        </form>
      </div>
    </div>
  );
}
