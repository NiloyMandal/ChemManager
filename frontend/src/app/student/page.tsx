"use client";

import Link from "next/link";
import { FlaskConical, Hexagon, MessageSquare, BookOpen, PieChart, Video } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import UpcomingEvents from "@/components/dashboard/UpcomingEvents";
import StatsRow from "@/components/student/dashboard/StatsRow";
import PerformanceChartCard from "@/components/student/dashboard/PerformanceChartCard";
import AttendanceChartCard from "@/components/student/dashboard/AttendanceChartCard";
import ToolCard from "@/components/student/dashboard/ToolCard";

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

// ============================================
// MAIN COMPONENT
// ============================================

export default function StudentDashboard() {
  const { data: session, status } = useSession();
  const token = session?.user?.token;

  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [perfError, setPerfError] = useState<string | null>(null);

  useEffect(() => {
    // Still waiting for session to resolve
    if (status === "loading") return;

    // Session resolved but no token (shouldn't happen on protected route)
    if (!token) {
      setLoading(false);
      return;
    }

    async function fetchDashboardData() {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}` };
      const [perfRes, feesRes] = await Promise.allSettled([
        fetch("/backend/api/performance", { headers }),
        fetch("/backend/api/fees/my", { headers }),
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
      setLoading(false);
    }
    fetchDashboardData();
  }, [token, status]);

  const feesDue = fees.reduce(
    (sum, f) => sum + (f.total_amount - f.paid_amount),
    0,
  );
  const feesOverdue = fees.some((f) => f.status === "overdue");
  const assignAvg = performance?.assignment_average ?? 0;
  const expAvg = performance?.experiment_average ?? 0;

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

              {/* Interactive Tools */}
              {/* <section>
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
                  <Hexagon
                    className="w-5 h-5 text-indigo-500"
                    aria-hidden="true"
                  />
                  Interactive Tools
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      id: "scored-experiments",
                      title: "Scored Experiments",
                      desc: expAvg > 0 ? `Avg: ${expAvg.toFixed(1)}% — Keep experimenting!` : "Start and submit graded lab attempts.",
                      href: "/student/experiments",
                      icon: <FlaskConical className="w-6 h-6 text-white" />,
                      gradient: "from-emerald-500 to-emerald-600",
                      glow: "hover:shadow-emerald-500/20",
                      hoverColor: "group-hover:text-emerald-600",
                    },
                    {
                      id: "doubt-forum",
                      title: "Doubt Forum",
                      desc: "Ask questions, get expert answers.",
                      href: "/student/forum",
                      icon: <MessageSquare className="w-6 h-6 text-white" />,
                      gradient: "from-purple-500 to-purple-600",
                      glow: "hover:shadow-purple-500/20",
                      hoverColor: "group-hover:text-purple-600",
                    },
                    {
                      id: "assignments",
                      title: "Assignments",
                      desc: assignAvg > 0 ? `Avg: ${assignAvg.toFixed(1)}% — Take more quizzes!` : "Take quizzes and earn points.",
                      href: "/student/assignments",
                      icon: <BookOpen className="w-6 h-6 text-white" />,
                      gradient: "from-amber-500 to-amber-600",
                      glow: "hover:shadow-amber-500/20",
                      hoverColor: "group-hover:text-amber-600",
                    },
                    {
                      id: "meetings",
                      title: "My Meetings",
                      desc: "Schedule and join 1-on-1 sessions.",
                      href: "/student/meetings",
                      icon: <Video className="w-6 h-6 text-white" />,
                      gradient: "from-blue-500 to-blue-600",
                      glow: "hover:shadow-blue-500/20",
                      hoverColor: "group-hover:text-blue-600",
                    },
                  ].map((tool) => (
                    <ToolCard key={tool.id} {...tool} />
                  ))}
                </div>
              </section> */}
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



