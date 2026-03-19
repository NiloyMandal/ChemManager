"use client";

import { motion } from "framer-motion";
import {
  Trophy,
  FlaskConical,
  BookOpen,
  CreditCard,
  AlertCircle,
} from "lucide-react";
import { ReactNode } from "react";

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  subtitle?: string;
  iconBg: string;
  alert?: boolean;
}

function StatCard({
  icon,
  label,
  value,
  subtitle,
  iconBg,
  alert,
}: StatCardProps) {
  return (
    <motion.div
      variants={fadeInUp}
      className={`bg-white dark:bg-slate-800 p-4 rounded-2xl border shadow-sm flex items-center gap-4 ${
        alert
          ? "border-red-200 dark:border-red-800"
          : "border-slate-100 dark:border-slate-700"
      }`}
    >
      <div
        className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${iconBg}`}
        aria-hidden="true"
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {label}
        </p>
        <p
          className={`text-lg font-bold leading-tight ${
            alert
              ? "text-red-600 dark:text-red-400"
              : "text-slate-800 dark:text-slate-100"
          }`}
        >
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {subtitle}
          </p>
        )}
      </div>
    </motion.div>
  );
}

interface StatsRowProps {
  performance: {
    assignment_average: number;
    experiment_average: number;
    overall_average: number;
  } | null;
  feesDue: number;
  feesOverdue: boolean;
  loading: boolean;
}

export default function StatsRow({
  performance,
  feesDue,
  feesOverdue,
  loading,
}: StatsRowProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-20 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 animate-pulse"
          />
        ))}
      </div>
    );
  }

  const assignAvg = performance?.assignment_average ?? null;
  const expAvg = performance?.experiment_average ?? null;
  const overallAvg = performance?.overall_average ?? null;

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
      }}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6"
    >
      <StatCard
        icon={<BookOpen className="w-5 h-5 text-indigo-600" />}
        iconBg="bg-indigo-50 dark:bg-indigo-500/10"
        label="Assignments"
        value={assignAvg !== null ? `${assignAvg.toFixed(1)}%` : "—"}
        subtitle={assignAvg !== null ? "Average score" : "No data yet"}
      />
      <StatCard
        icon={<FlaskConical className="w-5 h-5 text-emerald-600" />}
        iconBg="bg-emerald-50 dark:bg-emerald-500/10"
        label="Experiments"
        value={expAvg !== null ? `${expAvg.toFixed(1)}%` : "—"}
        subtitle={expAvg !== null ? "Average score" : "No data yet"}
      />
      <StatCard
        icon={<Trophy className="w-5 h-5 text-blue-600" />}
        iconBg="bg-blue-50 dark:bg-blue-500/10"
        label="Overall"
        value={overallAvg !== null ? `${overallAvg.toFixed(1)}%` : "—"}
        subtitle={overallAvg !== null ? "Combined average" : "No data yet"}
      />
      <StatCard
        icon={
          feesOverdue ? (
            <AlertCircle className="w-5 h-5 text-red-600" />
          ) : (
            <CreditCard className="w-5 h-5 text-amber-600" />
          )
        }
        iconBg={
          feesOverdue
            ? "bg-red-50 dark:bg-red-500/10"
            : "bg-amber-50 dark:bg-amber-500/10"
        }
        label="Fees Due"
        value={feesDue > 0 ? `₹${feesDue.toLocaleString()}` : "All Clear"}
        subtitle={
          feesOverdue
            ? "Payment overdue!"
            : feesDue > 0
              ? "Pending payment"
              : "No dues"
        }
        alert={feesOverdue}
      />
    </motion.div>
  );
}
