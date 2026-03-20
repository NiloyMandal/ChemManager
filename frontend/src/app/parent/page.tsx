"use client";

import React, { useState, useEffect, ReactElement } from "react";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  Calendar,
  CreditCard,
  Megaphone,
  Users,
  LogOut,
  Menu,
  X,
  Clock,
  AlertCircle,
  Loader2,
  BookOpen,
  Bell,
} from "lucide-react";
import { ParentOnly } from "@/components/auth/AuthorizedComponents";
import ProgressChart from "@/components/parent/ProgressChart";
import PTMScheduler from "@/components/parent/PTMScheduler";
import MyMeetings from "@/components/parent/MyMeetings";

// ─── Types ───────────────────────────────────────────────────────────────────
type FeeRecord = {
  fee_id: number;
  total_amount: number;
  paid_amount: number;
  due_date: string | null;
  status: string;
  created_at: string;
};

type CoachingSession = {
  id: number;
  class_name: string;
  scheduled_datetime: string;
  session_link: string;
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

const SCORE_DATA = [
  { name: "Jan", score: 65, avg: 70 },
  { name: "Feb", score: 72, avg: 72 },
  { name: "Mar", score: 68, avg: 75 },
  { name: "Apr", score: 85, avg: 78 },
  { name: "May", score: 82, avg: 80 },
  { name: "Jun", score: 92, avg: 82 },
];

// Last 4 weeks mock attendance for the calendar view
const ATTENDANCE_WEEKS = [
  [true, true, false, true, true],
  [true, false, true, true, true],
  [true, true, true, false, true],
  [true, true, true, true, true],
];
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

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
  { icon: <CreditCard />, label: "Fees" },
  { icon: <BookOpen />, label: "Schedule" },
  { icon: <Megaphone />, label: "Notices" },
  { icon: <Users />, label: "Book Meeting" },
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
            ChemMastery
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
  fees,
  performanceData,
}: {
  studentName: string;
  fees: FeeRecord[];
  performanceData: {
    assignment_average?: number;
    experiment_average?: number;
    overall_average?: number;
  } | null;
}) {
  const totalDue = fees.reduce(
    (a, f) => a + (f.total_amount - f.paid_amount),
    0,
  );
  const hasOverdue = fees.some((f) => f.status === "overdue");

  const presentCount = ATTENDANCE_WEEKS.flat().filter(Boolean).length;
  const totalCount = ATTENDANCE_WEEKS.flat().length;
  const attendancePct = Math.round((presentCount / totalCount) * 100);

  // Default mock data, overwrite with API if present.
  let chartData = SCORE_DATA;
  let overallAverage = 78;

  if (performanceData?.overall_average !== undefined) {
    overallAverage = performanceData.overall_average || 0;

    // Generate chart data matching the returned metrics
    const assignmentAvg = performanceData.assignment_average || 0;
    const experimentAvg = performanceData.experiment_average || 0;

    chartData = [
      { name: "Assignments", score: assignmentAvg, avg: 75 },
      { name: "Experiments", score: experimentAvg, avg: 72 },
      { name: "Overall", score: overallAverage, avg: 74 },
    ];
  }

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
              Class 11-A · Science Stream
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
              {presentCount}/{totalCount}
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

      {/* Attendance calendar */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="font-bold text-slate-800 mb-4">
          Attendance — Last 4 Weeks
        </h3>
        <div className="space-y-3">
          {ATTENDANCE_WEEKS.map((week, wi) => (
            <div key={wi} className="flex items-center gap-2">
              <span className="text-xs text-slate-400 w-12 shrink-0">
                Wk {4 - wi}
              </span>
              {week.map((present, di) => (
                <div key={di} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-slate-400">
                    {WEEK_DAYS[di]}
                  </span>
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold ${
                      present
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-600"
                    }`}>
                    {present ? "✓" : "✗"}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Progress chart */}
      <div className="h-[380px]">
        <ProgressChart data={chartData} />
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
              <th className="px-5 py-3">Fee</th>
              <th className="px-5 py-3">Paid</th>
              <th className="px-5 py-3">Due</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {fees.map((f) => (
              <tr key={f.fee_id} className="hover:bg-slate-50/50">
                <td className="px-5 py-4 font-bold text-slate-800">
                  ₹{f.total_amount.toLocaleString()}
                </td>
                <td className="px-5 py-4 text-emerald-600 font-medium">
                  ₹{f.paid_amount.toLocaleString()}
                </td>
                <td className="px-5 py-4 text-red-600 font-medium">
                  ₹{(f.total_amount - f.paid_amount).toLocaleString()}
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

// ─── Schedule Tab ─────────────────────────────────────────────────────────────
function ScheduleTab({
  sessions,
  loading,
}: {
  sessions: CoachingSession[];
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="text-sm">Loading sessions…</span>
      </div>
    );
  }

  const now = new Date();
  const upcoming = sessions
    .filter((s) => new Date(s.scheduled_datetime) > now)
    .sort(
      (a, b) =>
        new Date(a.scheduled_datetime).getTime() -
        new Date(b.scheduled_datetime).getTime(),
    );

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800">Upcoming Classes</h2>
      {upcoming.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <Calendar className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">No upcoming sessions</p>
          <p className="text-sm mt-1">Check back later.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {upcoming.map((s) => {
            const dt = new Date(s.scheduled_datetime);
            const isToday = dt.toDateString() === now.toDateString();
            return (
              <div
                key={s.id}
                className={`bg-white rounded-2xl border shadow-sm p-5 flex items-center gap-4 ${isToday ? "border-indigo-300 ring-1 ring-indigo-300" : ""}`}>
                <div className="shrink-0 w-14 h-14 rounded-xl bg-indigo-50 flex flex-col items-center justify-center">
                  <span className="text-xs font-bold text-indigo-600 uppercase">
                    {dt.toLocaleDateString("en-IN", { month: "short" })}
                  </span>
                  <span className="text-2xl font-bold text-slate-800 leading-none">
                    {dt.getDate()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 truncate">
                    {s.class_name}
                  </p>
                  <p className="text-sm text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {dt.toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {isToday && (
                      <span className="ml-2 px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                        Today
                      </span>
                    )}
                  </p>
                </div>
                {s.session_link && (
                  <a
                    href={s.session_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700">
                    Join
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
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
                })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ParentDashboard() {
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [feesLoading, setFeesLoading] = useState(true);
  const [schedLoading, setSchedLoading] = useState(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const studentName = session?.user?.name ?? "Student";
  const initials = getInitials(studentName);
  const unreadNotices =
    announcements.length + (fees.some((f) => f.status === "overdue") ? 1 : 0);

  // Fetch announcements from API
  useEffect(() => {
    if (status === "loading" || !session?.user?.token) return;
    fetch("/backend/api/announcements", {
      headers: { Authorization: `Bearer ${session.user.token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setAnnouncements(Array.isArray(d) ? d : []))
      .catch(() => setAnnouncements([]));
  }, [session?.user?.token, status]);

  // Fetch fees
  useEffect(() => {
    if (status === "loading" || !session?.user?.token) return;
    fetch("/backend/api/fees/my", {
      headers: { Authorization: `Bearer ${session.user.token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setFees(Array.isArray(d) ? d : []))
      .catch(() => setFees([]))
      .finally(() => setFeesLoading(false));
  }, [session?.user?.token, status]);

  // Fetch coaching sessions
  useEffect(() => {
    if (status === "loading" || !session?.user?.token) return;
    fetch("/backend/api/coaching/all", {
      headers: { Authorization: `Bearer ${session.user.token}` },
    })
      .then((r) => (r.ok ? r.json() : { sessions: [] }))
      .then((d) => setSessions(d.sessions ?? []))
      .catch(() => setSessions([]))
      .finally(() => setSchedLoading(false));
  }, [session?.user?.token, status]);

  // Fetch performance data
  const [performanceData, setPerformanceData] = useState<{
    assignment_average?: number;
    experiment_average?: number;
    overall_average?: number;
  } | null>(null);

  useEffect(() => {
    if (status === "loading" || !session?.user?.token) return;
    fetch("/backend/api/performance", {
      headers: { Authorization: `Bearer ${session.user.token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPerformanceData(d))
      .catch(() => setPerformanceData(null));
  }, [session?.user?.token, status]);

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
                <span className="hidden sm:block text-sm font-medium text-slate-700 truncate max-w-[120px]">
                  {studentName}
                </span>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-auto p-4 md:p-8">
            {activeTab === "Overview" && (
              <OverviewTab
                studentName={studentName}
                fees={fees}
                performanceData={performanceData}
              />
            )}
            {activeTab === "Fees" && (
              <FeesTab fees={fees} loading={feesLoading} />
            )}
            {activeTab === "Schedule" && (
              <ScheduleTab sessions={sessions} loading={schedLoading} />
            )}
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
          </div>
        </main>
      </div>
    </ParentOnly>
  );
}
