import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  Users,
  TrendingUp,
  Wallet,
  AlertCircle,
  Clock,
  CheckCircle2,
  BookOpen,
  PieChart,
  BarChart2,
  Link2,
  GraduationCap,
} from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import { Student, FeeRecord } from "./types";

function getTodayDayName(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "long" });
}

// ── SVG Bar Chart: fee paid-amount grouped by month ──────────────────────────
function FeeBarChart({ fees }: { fees: FeeRecord[] }) {
  // Group by "Mon YYYY"
  const grouped: Record<string, number> = {};
  fees.forEach((f) => {
    if (!f.lastPayment || f.paid === 0) return;
    const key = new Date(f.lastPayment).toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });
    grouped[key] = (grouped[key] ?? 0) + f.paid;
  });

  const entries = Object.entries(grouped).slice(-6); // last 6 months
  if (entries.length === 0) return null;

  const max = Math.max(...entries.map(([, v]) => v));
  const BAR_H = 100;
  const BAR_W = 32;
  const GAP = 12;
  const totalW = entries.length * (BAR_W + GAP);

  return (
    <div className="bg-white rounded-2xl border shadow-sm p-6">
      <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
        <BarChart2 className="w-5 h-5 text-indigo-500" />
        Monthly Fee Collection
      </h3>
      <svg
        width={totalW}
        height={BAR_H + 40}
        className="w-full overflow-visible"
        viewBox={`0 0 ${totalW} ${BAR_H + 40}`}>
        {entries.map(([label, value], i) => {
          const barH = Math.max(4, (value / max) * BAR_H);
          const x = i * (BAR_W + GAP);
          const y = BAR_H - barH;
          return (
            <g key={label}>
              <rect
                x={x}
                y={y}
                width={BAR_W}
                height={barH}
                rx={6}
                className="fill-indigo-500 hover:fill-indigo-400 transition-colors"
              />
              <text
                x={x + BAR_W / 2}
                y={BAR_H + 16}
                textAnchor="middle"
                className="fill-slate-400 text-[9px]"
                fontSize={9}>
                {label.split(" ")[0]}
              </text>
              <text
                x={x + BAR_W / 2}
                y={y - 6}
                textAnchor="middle"
                className="fill-indigo-700 font-bold"
                fontSize={9}>
                ₹{(value / 1000).toFixed(0)}K
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── SVG Donut: batch distribution ────────────────────────────────────────────
const DONUT_COLORS = ["#6366f1", "#8b5cf6", "#06b6d4", "#10b981", "#f59e0b"];

function BatchDonut({ students }: { students: Student[] }) {
  const counts: Record<string, number> = {};
  students.forEach((s) => {
    counts[s.batch] = (counts[s.batch] ?? 0) + 1;
  });
  const entries = Object.entries(counts);
  if (entries.length === 0) return null;

  const total = students.length;
  const R = 48;
  const CX = 64;
  const CY = 64;
  let cumAngle = -Math.PI / 2;

  const slices = entries.map(([label, count], i) => {
    const angle = (count / total) * 2 * Math.PI;
    const x1 = CX + R * Math.cos(cumAngle);
    const y1 = CY + R * Math.sin(cumAngle);
    cumAngle += angle;
    const x2 = CX + R * Math.cos(cumAngle);
    const y2 = CY + R * Math.sin(cumAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    return {
      label,
      count,
      x1,
      y1,
      x2,
      y2,
      largeArc,
      color: DONUT_COLORS[i % DONUT_COLORS.length],
    };
  });

  return (
    <div className="bg-white rounded-2xl border shadow-sm p-6">
      <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
        <PieChart className="w-5 h-5 text-purple-500" />
        Batch Distribution
      </h3>
      <div className="flex items-center gap-6">
        <svg width={128} height={128} className="shrink-0">
          {slices.map((s) => (
            <path
              key={s.label}
              d={`M ${CX} ${CY} L ${s.x1} ${s.y1} A ${R} ${R} 0 ${s.largeArc} 1 ${s.x2} ${s.y2} Z`}
              fill={s.color}
              className="hover:opacity-80 transition-opacity"
            />
          ))}
          {/* Center hole */}
          <circle cx={CX} cy={CY} r={R * 0.55} fill="white" />
          <text
            x={CX}
            y={CY + 5}
            textAnchor="middle"
            fontSize={14}
            fontWeight="bold"
            fill="#1e293b">
            {total}
          </text>
        </svg>
        <ul className="space-y-2 min-w-0">
          {slices.map((s) => (
            <li key={s.label} className="flex items-center gap-2 text-sm">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ background: s.color }}
              />
              <span className="text-slate-600 truncate">{s.label}</span>
              <span className="ml-auto font-bold text-slate-800">
                {s.count}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── Main OverviewModule ───────────────────────────────────────────────────────
type ScheduleEntry = {
  id: number;
  day: string;
  time_start: string;
  time_end: string | null;
  subject: string;
  batch: string | null;
  teacher: string | null;
  room: string | null;
  meeting_link: string | null;
};

type CoachingSession = {
  id: number;
  class_name: string;
  session_link: string | null;
  scheduled_datetime: string | null;
};

export function OverviewModule({
  students,
  fees,
}: {
  students: Student[];
  fees: FeeRecord[];
}) {
  const { data: session } = useSession();
  const [todayClasses, setTodayClasses] = useState<ScheduleEntry[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<CoachingSession[]>([]);
  const [avgAttendance, setAvgAttendance] = useState<number | null>(null);
  const [totalSessions, setTotalSessions] = useState(0);
  const [fetchErrors, setFetchErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!session?.user?.token) return;
    const headers = { Authorization: `Bearer ${session.user.token}` };
    const today = getTodayDayName();
    const now = Date.now();
    const errors: string[] = [];

    fetch("/backend/api/schedule", { headers })
      .then((r) => (r.ok ? r.json() : []))
      .then((entries: ScheduleEntry[]) =>
        setTodayClasses(entries.filter((e) => e.day === today)),
      )
      .catch(() => { errors.push("Failed to load schedule"); setFetchErrors([...errors]); });

    fetch("/backend/api/coaching/all", { headers })
      .then((r) => (r.ok ? r.json() : { sessions: [] }))
      .then((data) => {
        const future = (data.sessions ?? [])
          .filter((s: CoachingSession) => s.scheduled_datetime && new Date(s.scheduled_datetime).getTime() >= now)
          .sort((a: CoachingSession, b: CoachingSession) => new Date(a.scheduled_datetime!).getTime() - new Date(b.scheduled_datetime!).getTime())
          .slice(0, 5);
        setUpcomingSessions(future);
      })
      .catch(() => { errors.push("Failed to load coaching sessions"); setFetchErrors([...errors]); });

    fetch("/backend/api/attendance/stats", { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setAvgAttendance(data.average_attendance_percent);
          setTotalSessions(data.total_sessions);
        }
      })
      .catch(() => { errors.push("Failed to load attendance stats"); setFetchErrors([...errors]); });
  }, [session?.user?.token]);

  const totalCollected = fees.reduce((a, f) => a + f.paid, 0);
  const totalDue = fees.reduce((a, f) => a + f.due, 0);
  const totalAmount = fees.reduce((a, f) => a + f.amount, 0);
  const collectionPercent =
    totalAmount > 0 ? Math.round((totalCollected / totalAmount) * 100) : 0;

  const today = getTodayDayName();

  const recentPayments = [...fees]
    .filter((f) => f.paid > 0)
    .sort(
      (a, b) =>
        new Date(b.lastPayment).getTime() - new Date(a.lastPayment).getTime(),
    )
    .slice(0, 5);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Fetch Errors */}
      {fetchErrors.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-800 text-sm">
          <p className="font-medium mb-1">Some data could not be loaded:</p>
          <ul className="list-disc list-inside">
            {fetchErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}
      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total Students"
          value={String(students.length)}
          trend={`${students.length} enrolled`}
          icon={<Users className="w-5 h-5 text-blue-600" />}
          bg="bg-blue-50"
        />
        <StatCard
          label="Avg. Attendance"
          value={avgAttendance !== null ? `${avgAttendance}%` : "—"}
          trend={totalSessions > 0 ? `${totalSessions} sessions held` : "No sessions yet"}
          trendColor={avgAttendance !== null && avgAttendance >= 75 ? "text-green-600" : "text-red-500"}
          icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
          bg="bg-emerald-50"
        />
        <StatCard
          label="Fees Collected"
          value={totalCollected >= 1000 ? `₹ ${(totalCollected / 1000).toFixed(1)}K` : `₹ ${totalCollected.toLocaleString()}`}
          trend={`${collectionPercent}% of total`}
          icon={<Wallet className="w-5 h-5 text-purple-600" />}
          bg="bg-purple-50"
        />
        <StatCard
          label="Pending Dues"
          value={totalDue >= 1000 ? `₹ ${(totalDue / 1000).toFixed(1)}K` : `₹ ${totalDue.toLocaleString()}`}
          trend={
            fees.filter((f) => f.status === "Overdue").length > 0
              ? `${fees.filter((f) => f.status === "Overdue").length} overdue`
              : "All current"
          }
          trendColor={
            fees.filter((f) => f.status === "Overdue").length > 0
              ? "text-red-600"
              : "text-green-600"
          }
          icon={<AlertCircle className="w-5 h-5 text-red-600" />}
          bg="bg-red-50"
        />
      </div>

      {/* Fee Collection Progress */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-800">Fee Collection Progress</h3>
          <span className="text-sm font-bold text-slate-500">
            ₹{(totalCollected / 1000).toFixed(0)}K / ₹
            {(totalAmount / 1000).toFixed(0)}K
          </span>
        </div>
        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-700"
            style={{ width: `${collectionPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-slate-400 mt-2">
          <span>0%</span>
          <span className="font-bold text-indigo-600">
            {collectionPercent}% collected
          </span>
          <span>100%</span>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FeeBarChart fees={fees} />
        <BatchDonut students={students} />
      </div>

      {/* Upcoming Coaching Sessions */}
      {upcomingSessions.length > 0 && (
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-purple-500" />
            Upcoming Coaching Sessions
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingSessions.map((s) => {
              const dt = new Date(s.scheduled_datetime!);
              return (
                <div key={s.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                  <div className="flex flex-col items-center justify-center w-12 h-12 shrink-0 border-l-4 border-purple-500 rounded-l bg-white">
                    <span className="text-[10px] uppercase tracking-wider leading-none mb-0.5 text-slate-500">
                      {dt.toLocaleDateString("en-US", { month: "short" })}
                    </span>
                    <span className="text-lg leading-none font-bold text-slate-800">
                      {dt.getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-800 text-sm truncate">{s.class_name}</p>
                    <p className="text-xs text-slate-500">
                      {dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}
                    </p>
                  </div>
                  {s.session_link && (
                    <a
                      href={s.session_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-purple-500 hover:text-purple-700 shrink-0"
                      title="Session link">
                      <Link2 className="w-4 h-4" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Grid: Today's Classes + Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-500" />
            Today&apos;s Classes
            <span className="ml-auto text-xs text-slate-400 font-normal">
              {today}
            </span>
          </h3>
          {todayClasses.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No classes scheduled today.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayClasses.map((cls) => (
                <div
                  key={cls.id}
                  className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                  <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold whitespace-nowrap">
                    {cls.time_start}{cls.time_end ? ` – ${cls.time_end}` : ""}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-800 text-sm truncate">
                      {cls.subject}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {cls.batch || "All Batches"} · {cls.teacher || "—"}
                    </p>
                  </div>
                  {cls.meeting_link && (
                    <a
                      href={cls.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-500 hover:text-indigo-700 shrink-0"
                      title="Meeting link">
                      <Link2 className="w-4 h-4" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            Recent Payments
          </h3>
          {recentPayments.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <Wallet className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No payments recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentPayments.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <div>
                    <p className="font-bold text-slate-800 text-sm">{f.name}</p>
                    <p className="text-xs text-slate-500">{f.lastPayment}</p>
                  </div>
                  <span className="text-emerald-600 font-bold text-sm">
                    ₹{f.paid.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
