"use client";

import Link from "next/link";
import {
  PieChart,
  Video,
  Clock,
  CalendarDays,
  Beaker,
  FlaskConical,
  Hexagon,
  Cuboid,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import UpcomingEvents from "@/components/dashboard/UpcomingEvents";
import StatsRow from "@/components/student/dashboard/StatsRow";
import PerformanceChartCard from "@/components/student/dashboard/PerformanceChartCard";
import AttendanceChartCard from "@/components/student/dashboard/AttendanceChartCard";

// Animation variants
const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

// ============================================
// DATA LAYER
// ============================================

interface PerformanceData {
  assignment_average: number;
  experiment_average: number;
  overall_average: number;
  total_assignment_score: number;
  total_assignment_max_score: number;
  total_experiment_score: number;
  total_experiment_max_score: number;
}

interface FeeRecord {
  fee_id: number;
  total_amount: number;
  paid_amount: number;
  due_date: string | null;
  status: string;
}

interface UpcomingMeeting {
  id: number;
  meeting_name: string;
  scheduled_at: string;
  duration_minutes: number;
  organizer_name: string;
  meeting_link: string | null;
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function StudentDashboard() {
  const { data: session, status } = useSession();

  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [perfError, setPerfError] = useState<string | null>(null);
  const [nextMeeting, setNextMeeting] = useState<UpcomingMeeting | null>(null);
  const [countdown, setCountdown] = useState("");

  useEffect(() => {
    // Still waiting for session to resolve
    if (status === "loading") return;

    async function fetchDashboardData() {
      setLoading(true);
      const [perfRes, feesRes, meetRes] = await Promise.allSettled([
        fetch("/api/backend/performance"),
        fetch("/api/backend/fees/my"),
        fetch("/api/backend/meetings/my"),
      ]);
      if (perfRes.status === "fulfilled" && perfRes.value.ok) {
        setPerformance(await perfRes.value.json());
      } else {
        setPerfError("Failed to load performance data");
      }
      if (feesRes.status === "fulfilled" && feesRes.value.ok) {
        const data = await feesRes.value.json();
        setFees(Array.isArray(data) ? data : []);
      }
      if (meetRes.status === "fulfilled" && meetRes.value.ok) {
        const data = await meetRes.value.json();
        const scheduled = (data.meetings ?? [])
          .filter((m: UpcomingMeeting & { status: string }) => m.status === "scheduled" && new Date(m.scheduled_at) > new Date())
          .sort((a: UpcomingMeeting, b: UpcomingMeeting) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
        setNextMeeting(scheduled[0] ?? null);
      }
      setLoading(false);
    }
    fetchDashboardData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Countdown timer for next meeting
  useEffect(() => {
    if (!nextMeeting) { setCountdown(""); return; }
    let id: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      const diff = new Date(nextMeeting.scheduled_at).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown("Starting now!");
        if (id) { clearInterval(id); id = null; }
        return;
      }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setCountdown(h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`);
    };
    tick();
    id = setInterval(tick, 1000);
    return () => { if (id) clearInterval(id); };
  }, [nextMeeting]);

  const feesDue = fees.reduce(
    (sum, f) => sum + (f.total_amount - f.paid_amount),
    0,
  );
  const feesOverdue = fees.some((f) => f.status === "overdue");

  return (
    <>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 sm:p-6 font-sans text-slate-900 dark:text-slate-100">
        {/* Animated Background Orbs */}
        <div
          className="fixed inset-0 overflow-hidden pointer-events-none -z-10"
          aria-hidden="true">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl motion-safe:animate-float" />
          <div className="absolute top-1/2 -left-40 w-80 h-80 bg-gradient-to-br from-teal-400/20 to-emerald-400/20 rounded-full blur-3xl motion-safe:animate-float delay-200" />
        </div>

        {/* Header */}
        <motion.header
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
              Welcome back, {session?.user?.name || "Student"}!
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
              Here&apos;s an overview of your progress today.
            </p>
          </div>
        </motion.header>

        {/* Quick Stats */}
        <StatsRow
          performance={performance}
          feesDue={feesDue}
          feesOverdue={feesOverdue}
          loading={loading}
        />

        {/* Quick-Launch Chemistry Studio Dock */}
        <section className="mb-6" aria-label="Chemistry Studio Quick Launch">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Chemistry Studio
            </h2>
            <span className="text-xs text-slate-400 hidden sm:inline">
              Press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">Ctrl+K</kbd> anytime to search elements &amp; 3D models
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                label: "Virtual Lab",
                sub: "Titration & Flame Tests",
                href: "/student/tools/chemistry-lab",
                icon: <Beaker className="w-5 h-5 text-white" />,
                grad: "from-cyan-500 to-blue-600",
              },
              {
                label: "Periodic Table",
                sub: "Bohr Orbits & Trends",
                href: "/student/tools/periodic-table",
                icon: <FlaskConical className="w-5 h-5 text-white" />,
                grad: "from-emerald-500 to-teal-600",
              },
              {
                label: "Organic Canvas",
                sub: "SMILES, Valence & 3D",
                href: "/student/tools/organic-canvas",
                icon: <Hexagon className="w-5 h-5 text-white" />,
                grad: "from-indigo-500 to-violet-600",
              },
              {
                label: "3D Models",
                sub: "VSEPR, ESP & Dipoles",
                href: "/student/tools/molecule-viewer",
                icon: <Cuboid className="w-5 h-5 text-white" />,
                grad: "from-amber-500 to-orange-600",
              },
              {
                label: "AI Tutor",
                sub: "Syllabus Q&A Assistant",
                href: "/student/ai-tutor",
                icon: <Sparkles className="w-5 h-5 text-white" />,
                grad: "from-fuchsia-500 to-pink-600",
              },
            ].map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tool.grad} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
                  {tool.icon}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">
                    {tool.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {tool.sub}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Upcoming Meeting Countdown */}
        {nextMeeting && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 rounded-2xl border border-blue-200 dark:border-blue-700 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shrink-0">
                <Video className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Upcoming: {nextMeeting.meeting_name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  with {nextMeeting.organizer_name} &middot;{" "}
                  {new Date(nextMeeting.scheduled_at).toLocaleString("en-IN", {
                    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                    timeZone: "Asia/Kolkata",
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-600 rounded-lg">
                <Clock className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-sm font-mono font-bold text-blue-700 dark:text-blue-300">
                  {countdown}
                </span>
              </div>
              {nextMeeting.meeting_link && (
                <a
                  href={nextMeeting.meeting_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-1.5 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 transition">
                  Join
                </a>
              )}
              <Link
                href="/student/meetings"
                className="px-4 py-1.5 border border-blue-300 text-blue-700 dark:text-blue-300 text-sm font-bold rounded-lg hover:bg-blue-100 dark:hover:bg-blue-800/40 transition">
                View All
              </Link>
            </div>
          </motion.div>
        )}

        {/* Continue Learning Banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="relative overflow-hidden rounded-3xl mb-6 group h-auto sm:h-32 flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm transition-shadow hover:shadow-md">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-50/50 dark:from-indigo-500/5 to-transparent" />

          <div className="relative z-10 p-6 flex flex-col lg:flex-row items-center justify-between gap-6 w-full">
            <div className="flex-1 w-full lg:max-w-xl">
              <div className="flex items-center gap-3 mb-1">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-indigo-100 dark:bg-indigo-500/20 rounded-full text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider shrink-0" aria-label="Active section">
                  <div
                    className="w-1.5 h-1.5 bg-indigo-500 rounded-full motion-safe:animate-pulse"
                    aria-hidden="true"
                  />
                  Active
                </div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  Recorded & Live Classes
                </h3>
              </div>
              <p className="text-slate-500 dark:text-slate-400 text-sm hidden sm:block">
                Access recorded lectures anytime and join live interactive
                sessions.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
              <Link
                  href="/student/modules/recorded-live-classes"
                  className="flex-1 sm:flex-none">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-full px-4 py-2 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/20 rounded-lg text-sm font-bold hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors shadow-sm whitespace-nowrap">
                    Browse
                  </motion.button>
                </Link>
                <Link href="/student/coaching" className="flex-1 sm:flex-none">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors shadow-sm whitespace-nowrap">
                    Live Coaching
                  </motion.button>
                </Link>
            </div>
          </div>
        </motion.div>

        {/* Study Planner Quick Access */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="mb-6 rounded-2xl border border-indigo-200 dark:border-indigo-700 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/25 dark:to-violet-900/25 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Weekly Study Planner
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Generate an AI weekly plan based on priorities, workload, and available time.
              </p>
            </div>
          </div>
          <Link
            href="/student/study-planner"
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition-colors"
          >
            Open Planner
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Left Column: Analytics & Tools */}
          <div className="md:col-span-2 space-y-6">
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="space-y-6">
              {/* Analytics Section - New */}
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <PieChart
                      className="w-5 h-5 text-indigo-500"
                      aria-hidden="true"
                    />
                    Insights & Analytics
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <PerformanceChartCard data={performance} loading={loading} error={perfError} />
                  <AttendanceChartCard />
                </div>
              </section>


            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}>
            <UpcomingEvents />
          </motion.div>
        </div>
      </div>
    </>
  );
}



