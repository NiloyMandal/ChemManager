"use client";

import Link from "next/link";

import {
  FlaskConical,
  Hexagon,
  TestTube,
  Cuboid,
  Trophy,
  Target,
  Sparkles,
  MessageSquare,
  BookOpen,
  CreditCard,
} from "lucide-react";
import { motion } from "framer-motion";
import { ReactNode, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle } from "lucide-react";
import UpcomingEvents from "@/components/dashboard/UpcomingEvents";
import { handleLogout } from "./actions";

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
// DATA LAYER - Fetch from backend API
// ============================================

interface StatData {
  id: string;
  icon: ReactNode;
  label: string;
  value: string;
  gradient: string;
}

interface ToolData {
  id: string;
  section: string;
  href: string;
  icon: ReactNode;
  gradient: string;
  title: string;
  desc: string;
  glow: string;
}

const STATS_DATA: StatData[] = [
  {
    id: "points",
    icon: <Trophy className="w-6 h-6" />,
    label: "Total Points",
    value: "1,250",
    gradient: "from-blue-500 to-indigo-600",
  },
  {
    id: "labs",
    icon: <TestTube className="w-6 h-6" />,
    label: "Labs Completed",
    value: "12",
    gradient: "from-emerald-500 to-teal-600",
  },
  {
    id: "score",
    icon: <Target className="w-6 h-6" />,
    label: "Average Score",
    value: "94%",
    gradient: "from-purple-500 to-violet-600",
  },
];

const TOOLS_DATA: ToolData[] = [
  {
    id: "virtual-lab",
    section: "labs",
    title: "Virtual Lab",
    desc: "Simulate reactions safely.",
    href: "/student/tools/chemistry-lab",
    icon: <TestTube className="w-6 h-6 text-white" />,
    gradient: "from-blue-500 to-indigo-600",
    glow: "shadow-blue-500/20",
  },
  {
    id: "scored-experiments",
    section: "labs",
    title: "Scored Experiments",
    desc: "Start and submit graded attempts.",
    href: "/student/experiments",
    icon: <FlaskConical className="w-6 h-6 text-white" />,
    gradient: "from-fuchsia-500 to-purple-600",
    glow: "shadow-purple-500/20",
  },
  {
    id: "organic-canvas",
    section: "labs",
    title: "Organic Canvas",
    desc: "Draw chemical structures.",
    href: "/student/tools/organic-canvas",
    icon: <Hexagon className="w-6 h-6 text-white" />,
    gradient: "from-emerald-500 to-teal-600",
    glow: "shadow-emerald-500/20",
  },
  {
    id: "3d-library",
    section: "reference",
    title: "3D Models",
    desc: "Visualize molecules & browse model library.",
    href: "/student/models",
    icon: <Cuboid className="w-6 h-6 text-white" />,
    gradient: "from-purple-500 to-pink-600",
    glow: "shadow-purple-500/20",
  },
  {
    id: "periodic-table",
    section: "reference",
    title: "Periodic Table",
    desc: "Element properties & trends.",
    href: "/student/tools/periodic-table",
    icon: <FlaskConical className="w-6 h-6 text-white" />,
    gradient: "from-indigo-500 to-blue-600",
    glow: "shadow-indigo-500/20",
  },
  {
    id: "doubt-forum",
    section: "community",
    title: "Doubt Forum",
    desc: "Ask questions, get answers.",
    href: "/student/forum",
    icon: <MessageSquare className="w-6 h-6 text-white" />,
    gradient: "from-cyan-500 to-blue-600",
    glow: "shadow-cyan-500/20",
  },
  {
    id: "assignments",
    section: "practice",
    title: "Assignments",
    desc: "Take quizzes, earn points.",
    href: "/student/assignments",
    icon: <BookOpen className="w-6 h-6 text-white" />,
    gradient: "from-amber-500 to-orange-600",
    glow: "shadow-amber-500/20",
  },
  {
    id: "fees",
    section: "finance",
    title: "Fee Status",
    desc: "Check your fee payment records.",
    href: "/student/fees",
    icon: <CreditCard className="w-6 h-6 text-white" />,
    gradient: "from-cyan-500 to-blue-600",
    glow: "shadow-cyan-500/20",
  },
  {
    id: "attendance",
    section: "practice",
    title: "Attendance",
    desc: "Mark attendance with QR token.",
    href: "/student/attendance",
    icon: <Sparkles className="w-6 h-6 text-white" />,
    gradient: "from-teal-500 to-cyan-600",
    glow: "shadow-cyan-500/20",
  },
  {
    id: "performance",
    section: "practice",
    title: "Performance",
    desc: "Track assignment and lab performance.",
    href: "/student/performance",
    icon: <Trophy className="w-6 h-6 text-white" />,
    gradient: "from-indigo-500 to-blue-600",
    glow: "shadow-indigo-500/20",
  },
  {
    id: "meetings",
    section: "community",
    title: "My Meetings",
    desc: "View and manage booked meetings.",
    href: "/student/meetings",
    icon: <MessageSquare className="w-6 h-6 text-white" />,
    gradient: "from-emerald-500 to-green-600",
    glow: "shadow-emerald-500/20",
  },
];

// ============================================
// MAIN COMPONENT
// ============================================

export default function StudentDashboard() {
  const { data: session, status } = useSession();
  const [completedLabs, setCompletedLabs] = useState("0");
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      if (status === "loading") return;
      if (!session?.user?.token || session.user.token === "undefined") {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setFetchError(null);
      try {
        const res = await fetch("/backend/api/simulation/experiments/all", {
          headers: { Authorization: `Bearer ${session.user.token}` },
        });
        if (res.ok) {
          const experiments = await res.json();
          setCompletedLabs(String(experiments.length || 0));
        } else {
          setFetchError(`Server returned ${res.status}`);
        }
      } catch (err) {
        setFetchError("Could not connect to the server.");
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [session?.user?.token, status]);

  // Inject dynamic completed labs count into the static template
  const dynamicStatsData = STATS_DATA.map((stat) =>
    stat.id === "labs" ? { ...stat, value: completedLabs } : stat,
  );

  return (
    <>
      <div className="min-h-screen bg-[#F4F7F9] p-4 sm:p-6 font-sans text-slate-900">
        {/* Animated Background Orbs */}
        <div
          className="fixed inset-0 overflow-hidden pointer-events-none -z-10"
          aria-hidden="true">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl animate-float" />
          <div className="absolute top-1/2 -left-40 w-80 h-80 bg-gradient-to-br from-teal-400/20 to-emerald-400/20 rounded-full blur-3xl animate-float delay-200" />
        </div>

        {/* Header */}
        <motion.header
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          className="flex flex-col md:flex-row justify-between items-start md:items-end mb-4 sm:mb-6 gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-100 rounded-full text-indigo-700 text-xs font-medium mb-2">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              Your Learning Hub
            </div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">
              Student Dashboard
            </h1>
            <p className="text-slate-500 mt-1">
              Welcome back, {session?.user?.name || "Student"}!
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/student/profile">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-4 py-2 text-sm bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full text-white font-bold shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-purple-600 transition-all">
                Profile
              </motion.button>
            </Link>
            <form action={handleLogout}>
              <motion.button
                type="submit"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-4 py-2 text-sm bg-slate-700 rounded-full text-white font-bold shadow-lg hover:bg-slate-800 transition-all">
                Logout
              </motion.button>
            </form>
          </div>
        </motion.header>

        {/* Stats Row - Data-Driven */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-4 sm:mb-6">
          {fetchError && (
            <div className="col-span-full flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm mb-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>{fetchError}</p>
            </div>
          )}
          {isLoading
            ? [...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-20 bg-white rounded-2xl border border-slate-100 animate-pulse"
                />
              ))
            : dynamicStatsData.map((stat) => (
                <StatCard key={stat.id} {...stat} />
              ))}
        </motion.div>

        {/* Continue Learning Banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="relative overflow-hidden rounded-3xl mb-4 sm:mb-6 group">
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 animate-gradient" />
          <div
            className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50"
            aria-hidden="true"
          />

          <div className="relative z-10 p-5 md:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 text-white">
            <div className="flex-1 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-[11px] font-medium mb-3 backdrop-blur-sm border border-white/10 uppercase tracking-wider">
                <div
                  className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse"
                  aria-hidden="true"
                />
                Active Module
              </div>
              <h3 className="text-2xl font-bold mb-1.5">
                Recorded & Live Classes
              </h3>
              <p className="text-slate-300 text-sm leading-relaxed">
                Access recorded lectures anytime and join live interactive
                sessions with expert tutors. Learn at your own pace.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full lg:w-auto bg-white/5 p-4 rounded-2xl border border-white/10 backdrop-blur-sm shrink-0 lg:-mt-1.5">
              <div className="flex gap-6 text-center">
                <div>
                  <p className="text-[11px] text-slate-300 uppercase tracking-wider mb-1">
                    Recorded
                  </p>
                  <p className="text-xl font-bold leading-none">4</p>
                </div>
                <div className="w-px bg-white/20" />
                <div>
                  <p className="text-[11px] text-slate-300 uppercase tracking-wider mb-1">
                    Live
                  </p>
                  <p className="text-xl font-bold leading-none">3</p>
                </div>
              </div>

              <Link
                href="/student/modules/recorded-live-classes"
                className="w-full sm:w-auto sm:mt-1">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-white text-slate-900 rounded-xl text-sm font-bold hover:bg-slate-100 transition-colors shadow-lg shadow-black/20 whitespace-nowrap">
                  Browse →
                </motion.button>
              </Link>
              <Link
                href="/student/coaching"
                className="w-full sm:w-auto sm:mt-1">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-indigo-500 text-white rounded-xl text-sm font-bold hover:bg-indigo-400 transition-colors shadow-lg shadow-black/20 whitespace-nowrap">
                  Live Coaching →
                </motion.button>
              </Link>
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Tools & Learning (2/3) */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="space-y-6">
              {/* Interactive Tools - Combined 2x2 Grid */}
              <section>
                <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <Hexagon
                    className="w-5 h-5 text-indigo-500"
                    aria-hidden="true"
                  />
                  Interactive Tools
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {TOOLS_DATA.map((tool, index) => (
                    <div
                      key={tool.id}
                      className={
                        TOOLS_DATA.length % 2 !== 0 &&
                        index === TOOLS_DATA.length - 1
                          ? "sm:col-span-2"
                          : ""
                      }>
                      <ToolCard {...tool} />
                    </div>
                  ))}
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

// ============================================
// REUSABLE COMPONENTS
// ============================================

function StatCard({
  icon,
  label,
  value,
  gradient,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  gradient: string;
}) {
  return (
    <motion.div
      variants={fadeInUp}
      whileHover={{ y: -4, scale: 1.02 }}
      className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-100 shadow-md hover:shadow-xl transition-all flex items-center gap-4 group cursor-pointer">
      <div
        className={`shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg text-white group-hover:scale-110 transition-transform`}
        aria-hidden="true">
        {icon}
      </div>
      <div>
        <p className="text-sm text-slate-500 font-medium">{label}</p>
        <p className="text-3xl font-extrabold text-slate-900 tracking-tight">
          {value}
        </p>
      </div>
    </motion.div>
  );
}

function ToolCard({
  href,
  icon,
  gradient,
  title,
  desc,
  glow,
}: {
  href: string;
  icon: ReactNode;
  gradient: string;
  title: string;
  desc: string;
  glow: string;
}) {
  return (
    <Link href={href} className="group h-full block">
      <motion.div
        whileHover={{ y: -6, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className={`bg-white p-4 sm:p-5 rounded-2xl border border-slate-100 shadow-md hover:shadow-xl ${glow} transition-all h-full flex items-center gap-4`}>
        <div
          className={`shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all`}
          aria-hidden="true">
          {icon}
        </div>
        <div>
          <h3 className="font-bold text-slate-800 group-hover:text-indigo-600 transition-colors text-lg">
            {title}
          </h3>
          <p className="text-sm text-slate-500 leading-relaxed mt-0.5">
            {desc}
          </p>
        </div>
      </motion.div>
    </Link>
  );
}
