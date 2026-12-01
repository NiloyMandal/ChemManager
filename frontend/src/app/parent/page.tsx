"use client";

import React, { useState, useEffect, ReactElement } from "react";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  CreditCard,
  Megaphone,
  Users,
  LogOut,
  Menu,
  X,
  AlertCircle,
  Loader2,
  Bell,
  Settings,
  RotateCcw,
  Shield,
  Eye,
  EyeOff,
  CalendarClock,
  Sparkles,
} from "lucide-react";
import { ParentOnly } from "@/components/auth/AuthorizedComponents";
import ProgressChart from "@/components/parent/ProgressChart";
import PTMScheduler from "@/components/parent/PTMScheduler";
import MyMeetings from "@/components/parent/MyMeetings";

// ─── Types ───────────────────────────────────────────────────────────────────
type FeeRecord = {
  fee_id: number;
  student_id: number;
  student_name: string;
  total_amount: number;
  paid_amount: number;
  due_date: string | null;
  status: string;
  created_at: string;
  last_payment_date: string | null;
};

type Announcement = {
  id: number;
  title: string;
  body: string;
  batch_id: number | null;
  batch_name: string | null;
  author_name: string;
  created_at: string;
};

type AttendanceChild = {
  student_id: number;
  student_name: string;
  class_name: string;
  days: { date: string; status: string }[];
  summary: { total_sessions: number; present: number; absent: number; percentage: number };
};

type PerformanceRecord = {
  student_id: number;
  student_name: string;
  class_name?: string;
  assignment_average?: number;
  experiment_average?: number;
  overall_average?: number;
};

function getInitials(name?: string | null) {
  if (!name) return "P";
  const parts = name.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0][0].toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ─── NAV ─────────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { icon: <LayoutDashboard />, label: "Overview" },
  { icon: <CalendarClock />, label: "Schedule" },
  { icon: <CreditCard />, label: "Fees" },
  { icon: <Megaphone />, label: "Notices" },
  { icon: <Users />, label: "Book Meeting" },
  { icon: <Settings />, label: "Settings" },
];

function Sidebar({
  active,
  setActive,
  unreadNotices,
  onClose,
}: {
  active: string;
  setActive: (t: string) => void;
  unreadNotices: number;
  onClose?: () => void;
}) {
  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-full">
      <div className="p-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-sm font-bold">
              C
            </span>
            ChemManager
          </h2>
          <p className="text-xs text-slate-500 pl-10 mt-0.5">Parent Portal</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="md:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const badge = item.label === "Notices" ? unreadNotices : 0;
          return (
            <button
              key={item.label}
              onClick={() => {
                setActive(item.label);
                onClose?.();
              }}
              className={`flex items-center gap-3 px-4 py-3 w-full rounded-xl text-sm font-medium transition-all ${
                active === item.label
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}>
              {React.cloneElement(item.icon as ReactElement, {
                className: "w-5 h-5 shrink-0",
              })}
              <span className="truncate">{item.label}</span>
              {badge > 0 && (
                <span className="ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-3 px-4 py-2 text-sm text-red-400 hover:text-red-300 w-full">
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </aside>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({
  studentName,
  childList,
  fees,
  performanceData,
  attendanceData,
  className: classNameProp,
}: {
  studentName: string;
  childList: { id: number; name: string; class_name: string | null }[];
  fees: FeeRecord[];
  performanceData: PerformanceRecord[];
  attendanceData: AttendanceChild[];
  className: string;
}) {
  const totalDue = fees.reduce(
    (a, f) => a + (f.total_amount - f.paid_amount),
    0,
  );
  const feesByStudent = childList.map((child) => {
    const childFees = fees.filter((f) => f.student_id === child.id);
    const childTotal = childFees.reduce((acc, f) => acc + f.total_amount, 0);
    const childPaid = childFees.reduce((acc, f) => acc + f.paid_amount, 0);
    return {
      student_id: child.id,
      student_name: child.name,
      total_amount: childTotal,
      paid_amount: childPaid,
      remaining_amount: childTotal - childPaid,
    };
  });
  const hasOverdue = fees.some((f) => f.status === "overdue");

  // Aggregate attendance from all children
  const totalPresent = attendanceData.reduce((a, c) => a + c.summary.present, 0);
  const totalSessions = attendanceData.reduce((a, c) => a + c.summary.total_sessions, 0);
  const attendancePct = totalSessions > 0 ? Math.round((totalPresent / totalSessions) * 100) : 0;

  const className = classNameProp || attendanceData[0]?.class_name || performanceData[0]?.class_name || "";

  const [selectedChildId, setSelectedChildId] = useState<number | "">(
    childList[0]?.id ?? "",
  );
  const [aiSummary, setAiSummary] = useState<{
    student_name?: string;
    summary: string;
    strengths: string[];
    focus_areas: string[];
    action_items: string[];
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleGenerateParentInsights = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const targetId = selectedChildId || childList[0]?.id;
      const res = await fetch("/api/backend/performance/ai-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(targetId ? { student_id: Number(targetId) } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? `Failed (${res.status})`);
      }
      setAiSummary(data);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to generate summary",
      );
    } finally {
      setAiLoading(false);
    }
  };

  const childPerformance = performanceData.length > 0 ? performanceData : [];
  const overallAverage = childPerformance.length
    ? Math.round(
        childPerformance.reduce(
          (acc, perf) => acc + (perf.overall_average || 0),
          0,
        ) / childPerformance.length,
      )
    : 0;

  const chartData = childPerformance.length
    ? [
        {
          name: "Assignments",
          ...childPerformance.reduce((acc, perf) => {
            acc[`student_${perf.student_id}`] = Math.round(
              perf.assignment_average || 0,
            );
            return acc;
          }, {} as Record<string, number>),
        },
        {
          name: "Experiments",
          ...childPerformance.reduce((acc, perf) => {
            acc[`student_${perf.student_id}`] = Math.round(
              perf.experiment_average || 0,
            );
            return acc;
          }, {} as Record<string, number>),
        },
        {
          name: "Overall",
          ...childPerformance.reduce((acc, perf) => {
            acc[`student_${perf.student_id}`] = Math.round(
              perf.overall_average || 0,
            );
            return acc;
          }, {} as Record<string, number>),
        },
      ]
    : [
        { name: "Assignments", score: 0, avg: 75 },
        { name: "Experiments", score: 0, avg: 72 },
        { name: "Overall", score: 0, avg: 74 },
      ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header card */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-white flex items-center justify-center font-bold text-2xl shrink-0">
            {getInitials(studentName)}
          </div>
          <div className="min-w-0">
            <h2 className="text-2xl font-bold text-slate-800 truncate">
              {studentName}
            </h2>
            <p className="text-slate-500 text-sm">
              {className || "No class assigned"}
            </p>
          </div>
          {hasOverdue && (
            <div className="ml-auto flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm font-medium shrink-0">
              <AlertCircle className="w-4 h-4" />
              Fee Overdue
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
          <div className="bg-blue-50 p-4 rounded-xl text-center">
            <p className="text-xs font-bold uppercase text-blue-600">
              Attendance
            </p>
            <p className="text-3xl font-bold text-slate-800 mt-1">
              {attendancePct}%
            </p>
          </div>
          <div className="bg-green-50 p-4 rounded-xl text-center">
            <p className="text-xs font-bold uppercase text-green-600">
              Avg Score
            </p>
            <p className="text-3xl font-bold text-slate-800 mt-1">
              {overallAverage}%
            </p>
          </div>
          <div className="bg-purple-50 p-4 rounded-xl text-center">
            <p className="text-xs font-bold uppercase text-purple-600">
              Present
            </p>
            <p className="text-3xl font-bold text-slate-800 mt-1">
              {totalPresent}/{totalSessions}
            </p>
          </div>
          <div
            className={`${totalDue > 0 ? "bg-red-50" : "bg-emerald-50"} p-4 rounded-xl text-center`}>
            <p
              className={`text-xs font-bold uppercase ${totalDue > 0 ? "text-red-600" : "text-emerald-600"}`}>
              Fees Due
            </p>
            <p className="text-3xl font-bold text-slate-800 mt-1">
              {totalDue > 0 ? `₹${(totalDue / 1000).toFixed(0)}K` : "✓"}
            </p>
          </div>
        </div>
      </div>

      {childList.length > 1 && (
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Child Fee Summary</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {feesByStudent.map((summary) => (
              <div key={summary.student_id} className="bg-slate-50 rounded-2xl p-4 border">
                <p className="text-sm font-medium text-slate-600 mb-2">{summary.student_name}</p>
                <p className="text-2xl font-bold text-slate-800">₹{summary.remaining_amount.toLocaleString()}</p>
                <p className="text-sm text-slate-500 mt-1">Due of ₹{summary.total_amount.toLocaleString()}</p>
                <p className="text-sm text-slate-500">Paid ₹{summary.paid_amount.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Attendance calendar */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="font-bold text-slate-800 mb-4">
          Attendance — This Month
        </h3>
        {attendanceData.length === 0 ? (
          <p className="text-sm text-slate-400">No attendance data available.</p>
        ) : (
          attendanceData.map((child) => {
            const sessionDays = child.days.filter((d) => d.status !== "no_session");
            return (
              <div key={child.student_id} className="mb-4 last:mb-0">
                {attendanceData.length > 1 && (
                  <p className="text-sm font-medium text-slate-600 mb-2">{child.student_name}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {sessionDays.map((d) => {
                    const day = new Date(d.date).getDate();
                    const monthShort = new Date(d.date).toLocaleString("en-IN", { month: "short", timeZone: "Asia/Kolkata" });
                    return (
                      <div
                        key={d.date}
                        title={d.date}
                        className={`w-14 h-14 rounded-lg flex flex-col items-center justify-center text-xs font-bold ${
                          d.status === "present"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-600"
                        }`}>
                        <span className="text-[10px] font-medium opacity-70">{monthShort}</span>
                        <span className="text-sm leading-none">{day}</span>
                        <span className="text-[10px] leading-none">{d.status === "present" ? "✓" : "✗"}</span>
                      </div>
                    );
                  })}
                  {sessionDays.length === 0 && (
                    <p className="text-sm text-slate-400">No sessions this month.</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Progress chart */}
      <div className="h-[380px] min-w-0 w-full">
        <ProgressChart
          data={chartData}
          studentLabels={Object.fromEntries(
            childPerformance.map((perf) => [
              `student_${perf.student_id}`,
              perf.student_name || `Student ${perf.student_id}`,
            ]),
          )}
        />
      </div>

      {/* AI Child Progress Summary */}
      <div className="bg-white rounded-2xl border border-violet-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-600" /> AI Child Progress Summary
            </h3>
            <p className="text-xs text-slate-500">
              Plain-language overview of grades, lab activity, and attendance.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {childList.length > 1 && (
              <select
                value={selectedChildId || childList[0]?.id || ""}
                onChange={(e) => setSelectedChildId(Number(e.target.value))}
                className="px-3 py-1.5 border rounded-lg text-xs">
                {childList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleGenerateParentInsights}
              disabled={aiLoading}
              className="px-4 py-2 bg-violet-600 text-white rounded-xl text-xs font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center gap-1.5">
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {aiLoading ? "Summarizing..." : "Generate AI Summary"}
            </button>
          </div>
        </div>
        {aiError && <p className="text-xs text-red-600">{aiError}</p>}
        {aiSummary && (
          <div className="space-y-3 text-sm">
            {aiSummary.student_name && (
              <p className="text-xs font-bold text-violet-700 uppercase">
                Report for {aiSummary.student_name}
              </p>
            )}
            <p className="text-slate-700 leading-relaxed">{aiSummary.summary}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {aiSummary.strengths?.length > 0 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <p className="text-xs font-bold text-emerald-700 uppercase mb-1">Strengths</p>
                  <ul className="list-disc pl-4 text-xs text-emerald-900 space-y-1">
                    {aiSummary.strengths.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}
              {aiSummary.focus_areas?.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <p className="text-xs font-bold text-amber-700 uppercase mb-1">Areas to Support</p>
                  <ul className="list-disc pl-4 text-xs text-amber-900 space-y-1">
                    {aiSummary.focus_areas.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              )}
            </div>
            {aiSummary.action_items?.length > 0 && (
              <div className="bg-violet-50 border border-violet-200 rounded-xl p-3">
                <p className="text-xs font-bold text-violet-700 uppercase mb-1">Home Support Tips</p>
                <ul className="list-disc pl-4 text-xs text-violet-950 space-y-1">
                  {aiSummary.action_items.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Fees Tab ────────────────────────────────────────────────────────────────
function FeesTab({ fees, loading }: { fees: FeeRecord[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="text-sm">Loading fee data…</span>
      </div>
    );
  }

  if (fees.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-slate-400 bg-white rounded-2xl border">
        <CreditCard className="w-10 h-10 mb-3 opacity-40" />
        <p className="font-medium text-slate-700">No fee records found</p>
        <p className="text-sm mt-1">
          Records will appear once fees are assigned.
        </p>
      </div>
    );
  }

  const totalAmount = fees.reduce((a, f) => a + f.total_amount, 0);
  const totalPaid = fees.reduce((a, f) => a + f.paid_amount, 0);
  const totalDue = totalAmount - totalPaid;
  const pct = totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800">Fee Status</h2>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border shadow-sm p-5 text-center">
          <p className="text-xs font-bold uppercase text-slate-500">Total</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">
            ₹{totalAmount.toLocaleString()}
          </p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-100 shadow-sm p-5 text-center">
          <p className="text-xs font-bold uppercase text-emerald-600">Paid</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">
            ₹{totalPaid.toLocaleString()}
          </p>
        </div>
        <div
          className={`${totalDue > 0 ? "bg-red-50 border-red-100" : "bg-slate-50 border-slate-100"} rounded-2xl border shadow-sm p-5 text-center`}>
          <p
            className={`text-xs font-bold uppercase ${totalDue > 0 ? "text-red-600" : "text-slate-500"}`}>
            Due
          </p>
          <p className="text-2xl font-bold text-slate-800 mt-1">
            ₹{totalDue.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="bg-white rounded-2xl border shadow-sm p-5">
        <div className="flex justify-between text-sm mb-2">
          <span className="font-medium text-slate-600">
            Collection Progress
          </span>
          <span className="font-bold text-indigo-600">{pct}%</span>
        </div>
        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Individual records */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 border-b text-xs uppercase">
            <tr>
              <th className="px-5 py-3">Student</th>
              <th className="px-5 py-3">Fee</th>
              <th className="px-5 py-3">Paid</th>
              <th className="px-5 py-3">Due</th>
              <th className="px-5 py-3">Last Payment</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {fees.map((f) => (
              <tr key={f.fee_id} className="hover:bg-slate-50/50">
                <td className="px-5 py-4 text-slate-800">
                  {f.student_name || "Student"}
                </td>
                <td className="px-5 py-4 font-bold text-slate-800">
                  ₹{f.total_amount.toLocaleString()}
                </td>
                <td className="px-5 py-4 text-emerald-600 font-medium">
                  ₹{f.paid_amount.toLocaleString()}
                </td>
                <td className="px-5 py-4 text-red-600 font-medium">
                  ₹{(f.total_amount - f.paid_amount).toLocaleString()}
                </td>
                <td className="px-5 py-4 text-slate-600 text-xs">
                  {f.last_payment_date
                    ? new Date(f.last_payment_date).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        timeZone: "Asia/Kolkata",
                      })
                    : "—"}
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-bold ${
                      f.status === "paid"
                        ? "bg-green-100 text-green-700"
                        : f.status === "partial"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                    }`}>
                    {f.status.charAt(0).toUpperCase() + f.status.slice(1)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Notices Tab ──────────────────────────────────────────────────────────────
function NoticesTab({ fees, announcements }: { fees: FeeRecord[]; announcements: Announcement[] }) {

  const hasOverdue = fees.some((f) => f.status === "overdue");

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800">Notices & Updates</h2>

      {/* Fee reminder if overdue */}
      {hasOverdue && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
          <div>
            <p className="font-bold text-red-700">Fee Payment Overdue</p>
            <p className="text-sm text-red-600">
              Your child has an outstanding fee balance. Please contact the
              institute.
            </p>
          </div>
        </div>
      )}

      {announcements.length === 0 && !hasOverdue ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <Bell className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">No notices yet</p>
          <p className="text-sm mt-1">
            Institute announcements will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="bg-white rounded-2xl border shadow-sm p-5">
              <div className="flex items-center gap-2 mb-2">
                <Megaphone className="w-4 h-4 text-indigo-500 shrink-0" />
                <h4 className="font-bold text-slate-800">{a.title}</h4>
              </div>
              {a.body && (
                <p className="text-sm text-slate-600 leading-relaxed">
                  {a.body}
                </p>
              )}
              {a.batch_name && (
                <span className="inline-block text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full mt-2">
                  {a.batch_name}
                </span>
              )}
              <p className="text-xs text-slate-400 mt-2">
                {a.author_name} &middot;{" "}
                {new Date(a.created_at).toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Asia/Kolkata",
                })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Schedule Tab ──────────────────────────────────────────────────────────────
type ScheduleEntry = {
  id: number;
  day: string;
  subject: string;
  topic: string | null;
  time_start: string;
  time_end: string;
  batch: string | null;
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function ScheduleTab() {
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/backend/schedule")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setEntries(Array.isArray(d) ? d : []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, []);

  const byDay = DAYS.map((day) => ({
    day,
    items: entries.filter((e) => e.day === day),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800">Weekly Schedule</h2>

      {loading ? (
        <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm">Loading schedule…</span>
        </div>
      ) : byDay.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <CalendarClock className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">No schedule available</p>
          <p className="text-sm mt-1">The timetable will appear once classes are scheduled.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {byDay.map(({ day, items }) => (
            <div key={day} className="bg-white rounded-2xl border shadow-sm overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b">
                <h3 className="font-bold text-slate-800">{day}</h3>
              </div>
              <div className="divide-y">
                {items.map((entry) => (
                  <div key={entry.id} className="px-5 py-3 flex items-center gap-4">
                    <div className="text-xs font-mono text-slate-500 w-28 shrink-0">
                      {entry.time_start} – {entry.time_end}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">{entry.subject}</p>
                      {entry.topic && <p className="text-xs text-slate-500">{entry.topic}</p>}
                    </div>
                    {entry.batch && (
                      <span className="ml-auto text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full shrink-0">
                        {entry.batch}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Settings Tab ─────────────────────────────────────────────────────────────
function SettingsTab() {
  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", newPw: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const submitPasswordChange = async () => {
    setPwError(null);
    if (!pwForm.current) { setPwError("Current password is required."); return; }
    if (pwForm.newPw.length < 6) { setPwError("New password must be at least 6 characters."); return; }
    if (pwForm.newPw !== pwForm.confirm) { setPwError("New passwords do not match."); return; }
    setPwSaving(true);
    try {
      const res = await fetch("/api/backend/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: pwForm.current, new_password: pwForm.newPw }),
      });
      if (res.ok) {
        setSuccessMsg("Password changed successfully!");
        setTimeout(() => setSuccessMsg(null), 3000);
        setPwModal(false);
        setPwForm({ current: "", newPw: "", confirm: "" });
      } else {
        const err = await res.json().catch(() => null);
        setPwError(err?.message || "Failed to change password.");
      }
    } catch {
      setPwError("Failed to change password.");
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-slate-800">Settings</h2>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
          <div className="w-5 h-5 bg-emerald-600 rounded-full flex items-center justify-center text-white text-sm">✓</div>
          <p className="text-emerald-700 font-medium">{successMsg}</p>
        </div>
      )}

      {/* Security */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-slate-400" /> Security
        </h3>
        <button
          onClick={() => { setPwModal(true); setPwError(null); setPwForm({ current: "", newPw: "", confirm: "" }); }}
          className="w-full flex items-center justify-between p-4 border rounded-xl hover:bg-slate-50 transition-colors">
          <div className="flex items-center gap-3">
            <RotateCcw className="w-5 h-5 text-slate-400" />
            <span className="font-medium">Change Password</span>
          </div>
          <span className="text-slate-400">→</span>
        </button>
      </div>

      {/* Change Password Modal */}
      {pwModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-5">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Change Password</h2>
              <button onClick={() => setPwModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Current Password</label>
                <div className="relative">
                  <input type={showCurrent ? "text" : "password"} value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })} className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10" />
                  <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">New Password</label>
                <div className="relative">
                  <input type={showNew ? "text" : "password"} value={pwForm.newPw} onChange={(e) => setPwForm({ ...pwForm, newPw: e.target.value })} placeholder="Min. 6 characters" className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10" />
                  <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Confirm New Password</label>
                <input type="password" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" />
              </div>
            </div>
            {pwError && (
              <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 p-3 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pwError}</span>
              </div>
            )}
            <button onClick={submitPasswordChange} disabled={pwSaving} className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
              {pwSaving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Changing…</>) : (<><Shield className="w-4 h-4" /> Change Password</>)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ParentDashboard() {
  const { status } = useSession();
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [feesLoading, setFeesLoading] = useState(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [children, setChildren] = useState<{ id: number; name: string; class_name: string | null }[]>([]);

  const unreadNotices =
    announcements.length + (fees.some((f) => f.status === "overdue") ? 1 : 0);

  // Fetch children info
  useEffect(() => {
    if (status === "loading" || status !== "authenticated") return;
    fetch("/api/backend/profile/children")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setChildren(Array.isArray(d) ? d : []))
      .catch(() => setChildren([]));
  }, [status]);

  // Fetch announcements from API
  useEffect(() => {
    if (status === "loading" || status !== "authenticated") return;
    fetch("/api/backend/announcements")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setAnnouncements(Array.isArray(d) ? d : []))
      .catch(() => setAnnouncements([]));
  }, [status]);

  // Fetch fees
  useEffect(() => {
    if (status === "loading" || status !== "authenticated") return;
    fetch("/api/backend/fees/my")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setFees(Array.isArray(d) ? d : []))
      .catch(() => setFees([]))
      .finally(() => setFeesLoading(false));
  }, [status]);

  // Fetch performance data
  const [performanceData, setPerformanceData] = useState<PerformanceRecord[]>([]);

  useEffect(() => {
    if (status === "loading" || status !== "authenticated") return;
    fetch("/api/backend/performance")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.performances)) {
          setPerformanceData(d.performances);
        } else if (d?.student_id) {
          setPerformanceData([d]);
        } else {
          setPerformanceData([]);
        }
      })
      .catch(() => setPerformanceData([]));
  }, [status]);

  // Fetch attendance data for children
  const [attendanceData, setAttendanceData] = useState<AttendanceChild[]>([]);

  useEffect(() => {
    if (status === "loading" || status !== "authenticated") return;
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    fetch(`/api/backend/attendance/children-calendar?month=${month}&year=${year}`)
      .then((r) => (r.ok ? r.json() : { children: [] }))
      .then((d) => setAttendanceData(d.children ?? []))
      .catch(() => setAttendanceData([]));
  }, [status]);

  const childName = children[0]?.name || performanceData[0]?.student_name || attendanceData[0]?.student_name || "";
  const studentName = childName || "Student";
  const initials = getInitials(studentName);

  return (
    <ParentOnly>
      <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
        {/* Desktop sidebar */}
        <div className="hidden md:flex shrink-0">
          <Sidebar
            active={activeTab}
            setActive={setActiveTab}
            unreadNotices={unreadNotices}
          />
        </div>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-50 flex">
              <Sidebar
                active={activeTab}
                setActive={setActiveTab}
                unreadNotices={unreadNotices}
                onClose={() => setMobileOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="bg-white border-b h-16 flex items-center justify-between px-4 md:px-8 shrink-0 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="md:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-lg shrink-0"
                aria-label="Open menu">
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-xl font-bold text-slate-800 truncate">
                {activeTab}
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* Notice bell */}
              <button
                onClick={() => setActiveTab("Notices")}
                className="relative p-2 text-slate-500 hover:bg-slate-100 rounded-full"
                aria-label={`${unreadNotices} notices`}>
                <Bell className="w-5 h-5" />
                {unreadNotices > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
                )}
              </button>

              {/* Avatar */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-sm select-none">
                  {initials}
                </div>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-auto p-4 md:p-8">
            {activeTab === "Overview" && (
              <OverviewTab
                studentName={children.length === 1 ? children[0]?.name || "Student" : "Children Overview"}
                childList={children}
                fees={fees}
                performanceData={performanceData}
                attendanceData={attendanceData}
                className={children[0]?.class_name || ""}
              />
            )}
            {activeTab === "Fees" && (
              <FeesTab fees={fees} loading={feesLoading} />
            )}
            {activeTab === "Schedule" && <ScheduleTab />}
            {activeTab === "Notices" && <NoticesTab fees={fees} announcements={announcements} />}
            {activeTab === "Book Meeting" && (
              <div className="max-w-2xl mx-auto space-y-4">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">
                  Book a Teacher Meeting
                </h2>
                <PTMScheduler />
                <MyMeetings />
              </div>
            )}
            {activeTab === "Settings" && (
              <SettingsTab />
            )}
          </div>
        </main>
      </div>
    </ParentOnly>
  );
}
