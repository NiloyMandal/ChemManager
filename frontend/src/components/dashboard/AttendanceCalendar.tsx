"use client";

import React from "react";
import { ChevronLeft, ChevronRight, CheckCircle2, XCircle, MinusCircle } from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────

export type TeacherCalendarDay = {
  date: string;
  has_session: boolean;
  session_id?: number;
  total_students?: number;
  present_count?: number;
};

export type StudentCalendarDay = {
  date: string;
  status: "present" | "absent" | "no_session";
};

type CalendarProps = {
  month: number;
  year: number;
  onMonthChange: (month: number, year: number) => void;
} & (
  | { role: "teacher"; days: TeacherCalendarDay[] }
  | { role: "student"; days: StudentCalendarDay[] }
);

// ── Helpers ─────────────────────────────────────────────────────────

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  return new Date(year, month - 1, 1).getDay();
}

// ── Component ───────────────────────────────────────────────────────

export function AttendanceCalendar(props: CalendarProps) {
  const { month, year, onMonthChange, role, days } = props;
  const daysInMonth = getDaysInMonth(year, month);
  const firstDow = getFirstDayOfWeek(year, month);

  const goPrev = () => {
    if (month === 1) onMonthChange(12, year - 1);
    else onMonthChange(month - 1, year);
  };

  const goNext = () => {
    if (month === 12) onMonthChange(1, year + 1);
    else onMonthChange(month + 1, year);
  };

  // Build lookup by day number
  const dayMap = new Map<number, (typeof days)[number]>();
  for (const d of days) {
    const dayNum = parseInt(d.date.split("-")[2], 10);
    dayMap.set(dayNum, d);
  }

  // Compute summary
  let totalSessions = 0;
  let totalPresent = 0;

  if (role === "teacher") {
    for (const d of days as TeacherCalendarDay[]) {
      if (d.has_session) {
        totalSessions++;
        totalPresent += d.present_count ?? 0;
      }
    }
  } else {
    for (const d of days as StudentCalendarDay[]) {
      if (d.status !== "no_session") {
        totalSessions++;
        if (d.status === "present") totalPresent++;
      }
    }
  }

  const percentage = totalSessions > 0 ? Math.round((totalPresent / (role === "teacher" ? (totalSessions * ((days as TeacherCalendarDay[])[0]?.total_students || 1)) : totalSessions)) * 100) : 0;

  // For student, percentage is straightforward: present / total sessions
  const studentPct = role === "student" && totalSessions > 0 ? Math.round((totalPresent / totalSessions) * 100) : 0;

  return (
    <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
      {/* Header with month navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={goPrev}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="w-5 h-5 text-slate-600" />
        </button>
        <h3 className="text-lg font-bold text-slate-800">
          {MONTH_NAMES[month - 1]} {year}
        </h3>
        <button
          onClick={goNext}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="w-5 h-5 text-slate-600" />
        </button>
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-4 text-sm">
        <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full font-semibold">
          {totalSessions} session{totalSessions !== 1 ? "s" : ""}
        </span>
        {role === "student" ? (
          <>
            <span className="px-3 py-1 bg-green-50 text-green-700 rounded-full font-semibold">
              {totalPresent} present
            </span>
            <span className="px-3 py-1 bg-red-50 text-red-700 rounded-full font-semibold">
              {totalSessions - totalPresent} absent
            </span>
            <span className={`px-3 py-1 rounded-full font-bold ${studentPct >= 75 ? "bg-green-100 text-green-800" : studentPct >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}`}>
              {studentPct}%
            </span>
          </>
        ) : (
          <span className="text-slate-500">
            Total attendance marks: {totalPresent}
          </span>
        )}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Day-of-week headers */}
        {DAY_LABELS.map((label) => (
          <div
            key={label}
            className="text-center text-xs font-semibold text-slate-400 py-2"
          >
            {label}
          </div>
        ))}

        {/* Empty cells before month starts */}
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`empty-${i}`} className="aspect-square" />
        ))}

        {/* Day cells */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNum = i + 1;
          const info = dayMap.get(dayNum);

          if (role === "teacher") {
            const td = info as TeacherCalendarDay | undefined;
            const hasSession = td?.has_session ?? false;
            return (
              <div
                key={dayNum}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs transition-colors ${
                  hasSession
                    ? "bg-indigo-50 border-2 border-indigo-200"
                    : "bg-slate-50"
                }`}
              >
                <span className={`font-semibold ${hasSession ? "text-indigo-800" : "text-slate-400"}`}>
                  {dayNum}
                </span>
                {hasSession && (
                  <span className="text-[10px] font-bold text-indigo-600 mt-0.5">
                    {td!.present_count}/{td!.total_students}
                  </span>
                )}
              </div>
            );
          } else {
            const sd = info as StudentCalendarDay | undefined;
            const status = sd?.status ?? "no_session";
            const cellClass =
              status === "present"
                ? "bg-green-100 border-2 border-green-300"
                : status === "absent"
                  ? "bg-red-100 border-2 border-red-300"
                  : "bg-slate-50";
            const textClass =
              status === "present"
                ? "text-green-800"
                : status === "absent"
                  ? "text-red-700"
                  : "text-slate-400";

            return (
              <div
                key={dayNum}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs transition-colors ${cellClass}`}
              >
                <span className={`font-semibold ${textClass}`}>{dayNum}</span>
                {status === "present" && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600 mt-0.5" />
                )}
                {status === "absent" && (
                  <XCircle className="w-3.5 h-3.5 text-red-500 mt-0.5" />
                )}
              </div>
            );
          }
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-slate-500 pt-2 border-t">
        {role === "teacher" ? (
          <>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-indigo-100 border border-indigo-300 inline-block" />
              Session held
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-slate-100 inline-block" />
              No session
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-green-600" />
              Present
            </span>
            <span className="flex items-center gap-1">
              <XCircle className="w-3 h-3 text-red-500" />
              Absent
            </span>
            <span className="flex items-center gap-1">
              <MinusCircle className="w-3 h-3 text-slate-400" />
              No session
            </span>
          </>
        )}
      </div>
    </div>
  );
}
