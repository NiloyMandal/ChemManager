"use client";

import { useState, useEffect, useCallback } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
  CalendarDays,
  ChevronDown,
} from "lucide-react";
import {
  AttendanceCalendar,
  type StudentCalendarDay,
} from "@/components/dashboard/AttendanceCalendar";

type Batch = {
  id: number;
  class_name: string;
};

export default function StudentAttendancePage() {
  const [otp, setOtp] = useState("");
  const [markClassId, setMarkClassId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Calendar state
  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calClass, setCalClass] = useState<number | null>(null);
  const [calDays, setCalDays] = useState<StudentCalendarDay[]>([]);
  const [calLoading, setCalLoading] = useState(false);
  const [classes, setClasses] = useState<Batch[]>([]);

  // Fetch enrolled classes
  useEffect(() => {
    fetch("/api/backend/coaching/all")
      .then((r) => r.json())
      .then((d) => setClasses(d.sessions ?? []))
      .catch(() => setClasses([]));
  }, []);

  // Fetch calendar data
  const fetchCalendar = useCallback(async () => {
    setCalLoading(true);
    try {
      const classParam = calClass ? `&class_id=${calClass}` : "";
      const r = await fetch(
        `/api/backend/attendance/my-calendar?month=${calMonth}&year=${calYear}${classParam}`
      );
      if (r.ok) {
        const d = await r.json();
        setCalDays(d.days ?? []);
      }
    } finally {
      setCalLoading(false);
    }
  }, [calClass, calMonth, calYear]);

  useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar]);

  const markAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim() || !markClassId) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/backend/attendance/mark", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: Number(otp.trim()), class_id: markClassId }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? `Failed with ${res.status}`);
      }

      setMessage(data?.message ?? "Attendance marked successfully");
      setOtp("");
      fetchCalendar(); // refresh calendar
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark attendance");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Mark Attendance Card */}
        <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Mark Attendance
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Enter the OTP shared by your teacher.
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
            <label className="text-sm font-medium text-slate-700 block">
              Class
            </label>
            <select
              required
              value={markClassId ?? ""}
              onChange={(e) =>
                setMarkClassId(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full px-3 py-2.5 border rounded-lg text-sm bg-slate-50"
            >
              <option value="">— Select your class —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>

            <label className="text-sm font-medium text-slate-700 block">
              OTP
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter 6-digit OTP"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                className="w-full pl-10 pr-3 py-2.5 border rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !otp.trim() || !markClassId}
              className="px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Marking..." : "Mark Attendance"}
            </button>
          </form>
        </div>

        {/* Attendance Calendar */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-indigo-500" />
            My Attendance Calendar
          </h2>

          {/* Class filter */}
          {classes.length > 1 && (
            <div className="relative max-w-xs">
              <select
                value={calClass ?? ""}
                onChange={(e) =>
                  setCalClass(e.target.value ? Number(e.target.value) : null)
                }
                className="w-full appearance-none px-4 py-2.5 border rounded-xl text-sm bg-slate-50 focus:ring-2 focus:ring-indigo-500 cursor-pointer pr-10"
              >
                <option value="">All classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.class_name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          )}

          {calLoading ? (
            <p className="text-sm text-slate-400">Loading calendar…</p>
          ) : (
            <AttendanceCalendar
              role="student"
              month={calMonth}
              year={calYear}
              days={calDays}
              onMonthChange={(m, y) => {
                setCalMonth(m);
                setCalYear(y);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

