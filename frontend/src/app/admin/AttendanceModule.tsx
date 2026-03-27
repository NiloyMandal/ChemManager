"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  QrCode,
  Users,
  PlayCircle,
  StopCircle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  CalendarDays,
  BookOpen,
} from "lucide-react";
import { useSession } from "next-auth/react";
import {
  AttendanceCalendar,
  type TeacherCalendarDay,
} from "@/components/dashboard/AttendanceCalendar";

type Batch = {
  id: number;
  class_name: string;
  scheduled_datetime: string;
};

type AttendanceRecord = {
  student_id: number;
  student_name: string;
  status: string;
};

type ActiveSession = {
  session_id: number;
  otp: number;
  expiry_time: string;
};

type ScheduleEntry = {
  id: number;
  subject: string;
  batch: string;
  time_start: string;
  time_end: string;
  teacher: string;
  room: string;
  class_id: number | null;
};

export function AttendanceModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [classes, setClasses] = useState<Batch[]>([]);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(
    null,
  );
  const [roster, setRoster] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [rosterLoading, setRosterLoading] = useState(false);

  // Today's schedule
  const [todaySchedule, setTodaySchedule] = useState<ScheduleEntry[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  // Calendar state
  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calClass, setCalClass] = useState<number | null>(null);
  const [calDays, setCalDays] = useState<TeacherCalendarDay[]>([]);
  const [calLoading, setCalLoading] = useState(false);

  // Fetch coaching classes, today's schedule, and any active session on mount
  useEffect(() => {
    if (!token) return;
    fetch("/backend/api/coaching/all", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setClasses(d.sessions ?? []))
      .catch(() => setClasses([]));

    setScheduleLoading(true);
    fetch("/backend/api/attendance/today-schedule", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setTodaySchedule(d.schedule ?? []))
      .catch(() => setTodaySchedule([]))
      .finally(() => setScheduleLoading(false));

    // Restore any active session (persists OTP across page reloads)
    fetch("/backend/api/attendance/active-session", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.active_session) {
          setActiveSession({
            session_id: d.active_session.session_id,
            otp: d.active_session.otp,
            expiry_time: d.active_session.expiry_time,
          });
          setSelectedClass(d.active_session.class_id);
        }
      })
      .catch(() => {});
  }, [token]);

  // Fetch calendar data whenever calClass/calMonth/calYear change
  const fetchCalendar = useCallback(async () => {
    if (!token || !calClass) return;
    setCalLoading(true);
    try {
      const r = await fetch(
        `/backend/api/attendance/calendar?class_id=${calClass}&month=${calMonth}&year=${calYear}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (r.ok) {
        const d = await r.json();
        setCalDays(d.days ?? []);
      }
    } finally {
      setCalLoading(false);
    }
  }, [token, calClass, calMonth, calYear]);

  useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar]);

  const fetchRoster = useCallback(
    async (sessionId: number) => {
      if (!token) return;
      setRosterLoading(true);
      try {
        const r = await fetch(`/backend/api/attendance/session/${sessionId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await r.json();
        setRoster(d.attendance ?? []);
      } finally {
        setRosterLoading(false);
      }
    },
    [token],
  );

  // Auto-poll roster every 5 seconds while a session is active
  useEffect(() => {
    if (!activeSession) return;
    fetchRoster(activeSession.session_id);
    const interval = setInterval(() => {
      fetchRoster(activeSession.session_id);
    }, 5000);
    return () => clearInterval(interval);
  }, [activeSession, fetchRoster]);

  const startSession = async (classId?: number) => {
    const targetClass = classId ?? selectedClass;
    if (!targetClass || !token) return;
    setLoading(true);
    try {
      const res = await fetch("/backend/api/attendance/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ class_id: targetClass }),
      });
      if (!res.ok) {
        showToast("Failed to start session.");
        return;
      }
      const data = await res.json();
      setSelectedClass(targetClass);
      setActiveSession(data);
      setRoster([]);
      showToast("✅ Attendance session started!");
    } catch {
      showToast("Network error starting session.");
    } finally {
      setLoading(false);
    }
  };

  const closeSession = async () => {
    if (!activeSession || !token) return;
    setLoading(true);
    try {
      await fetch(
        `/backend/api/attendance/session/${activeSession.session_id}/close`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      await fetchRoster(activeSession.session_id);
      setActiveSession(null);
      showToast("Session closed.");
    } catch {
      showToast("Failed to close session.");
    } finally {
      setLoading(false);
    }
  };

  const selectedClassName =
    classes.find((c) => c.id === selectedClass)?.class_name ?? "Select a class";

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Attendance</h2>
        <p className="text-slate-500 text-sm">
          Start a session to generate an OTP students use to mark themselves
          present.
        </p>
      </div>

      {/* Today's Schedule */}
      <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-slate-700 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-500" />
          Today&apos;s Schedule
        </h3>

        {scheduleLoading ? (
          <p className="text-sm text-slate-400">Loading schedule…</p>
        ) : todaySchedule.length === 0 ? (
          <p className="text-sm text-slate-400 italic">No classes scheduled for today.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {todaySchedule.map((entry) => (
              <div key={entry.id} className="border rounded-xl p-4 bg-slate-50 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{entry.subject}</span>
                  <span className="text-xs text-slate-500">{entry.time_start} – {entry.time_end}</span>
                </div>
                <div className="text-xs text-slate-500">
                  {entry.batch && <span>Batch: {entry.batch}</span>}
                  {entry.room && <span className="ml-3">Room: {entry.room}</span>}
                </div>
                {entry.class_id && !activeSession && (
                  <button
                    onClick={() => startSession(entry.class_id!)}
                    disabled={loading}
                    className="mt-1 flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors w-fit">
                    <PlayCircle className="w-3.5 h-3.5" />
                    Start Session
                  </button>
                )}
                {!entry.class_id && (
                  <p className="text-xs text-amber-600 italic">No matching class found for this batch.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual class selector + Start */}
      <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-slate-700">Or Select Class Manually</h3>

        <div className="relative">
          <select
            value={selectedClass ?? ""}
            onChange={(e) =>
              setSelectedClass(e.target.value ? Number(e.target.value) : null)
            }
            className="w-full appearance-none px-4 py-3 border rounded-xl text-sm bg-slate-50 focus:ring-2 focus:ring-indigo-500 cursor-pointer pr-10">
            <option value="">— Choose a batch —</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        </div>

        {!activeSession ? (
          <button
            onClick={() => startSession()}
            disabled={!selectedClass || loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            <PlayCircle className="w-4 h-4" />
            {loading ? "Starting…" : "Start Session"}
          </button>
        ) : (
          <button
            onClick={closeSession}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 disabled:opacity-50 transition-colors">
            <StopCircle className="w-4 h-4" />
            {loading ? "Closing…" : "Close Session"}
          </button>
        )}
      </div>

      {/* Active session panel */}
      {activeSession && (
        <div className="bg-white rounded-2xl border-2 border-indigo-300 shadow-md p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-indigo-700 flex items-center gap-2">
              <QrCode className="w-5 h-5" />
              Active Session — {selectedClassName}
            </h3>
            <button
              onClick={() => fetchRoster(activeSession.session_id)}
              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
              aria-label="Refresh roster">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* OTP display */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 text-center">
            <p className="text-xs text-indigo-500 mb-2 uppercase tracking-wide font-medium">
              OTP (share with students)
            </p>
            <code className="text-lg font-mono font-bold text-indigo-800 break-all">
              {activeSession.otp}
            </code>
            <p className="text-xs text-slate-400 mt-2 flex items-center justify-center gap-1">
              <Clock className="w-3 h-3" />
              Expires:{" "}
              {new Date(activeSession.expiry_time).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>

          {/* Attendance roster */}
          <div>
            <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Users className="w-4 h-4" />
              Present ({roster.length})
            </h4>
            {rosterLoading ? (
              <p className="text-sm text-slate-400">Loading…</p>
            ) : roster.length === 0 ? (
              <p className="text-sm text-slate-400 italic">
                No students marked present yet. Waiting…
              </p>
            ) : (
              <ul className="divide-y border rounded-xl overflow-hidden">
                {roster.map((r) => (
                  <li
                    key={r.student_id}
                    className="flex items-center gap-3 px-4 py-3 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                    <span className="font-medium text-slate-800">
                      {r.student_name}
                    </span>
                    <span className="ml-auto text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-bold">
                      Present
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Closed session roster (after a session is closed) */}
      {!activeSession && roster.length > 0 && (
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            Last Session Summary — {roster.filter(r => r.status === "present").length} present, {roster.filter(r => r.status === "absent").length} absent
          </h3>
          <ul className="divide-y border rounded-xl overflow-hidden">
            {roster.map((r) => (
              <li
                key={r.student_id}
                className="flex items-center gap-3 px-4 py-3 text-sm">
                {r.status === "present" ? (
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                )}
                <span className="font-medium text-slate-800">
                  {r.student_name}
                </span>
                <span className={`ml-auto text-xs px-2 py-0.5 rounded-full font-bold ${
                  r.status === "present"
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }`}>
                  {r.status === "present" ? "Present" : "Absent"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Calendar View ── */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-700 flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-indigo-500" />
          Attendance Calendar
        </h3>

        {/* Class selector for calendar (independent of QR session selector) */}
        <div className="relative max-w-xs">
          <select
            value={calClass ?? ""}
            onChange={(e) =>
              setCalClass(e.target.value ? Number(e.target.value) : null)
            }
            className="w-full appearance-none px-4 py-2.5 border rounded-xl text-sm bg-slate-50 focus:ring-2 focus:ring-indigo-500 cursor-pointer pr-10"
          >
            <option value="">— Select class for calendar —</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        </div>

        {calClass ? (
          calLoading ? (
            <p className="text-sm text-slate-400">Loading calendar…</p>
          ) : (
            <AttendanceCalendar
              role="teacher"
              month={calMonth}
              year={calYear}
              days={calDays}
              onMonthChange={(m, y) => {
                setCalMonth(m);
                setCalYear(y);
              }}
            />
          )
        ) : (
          <p className="text-sm text-slate-400 italic">
            Select a class above to view the attendance calendar.
          </p>
        )}
      </div>
    </div>
  );
}
