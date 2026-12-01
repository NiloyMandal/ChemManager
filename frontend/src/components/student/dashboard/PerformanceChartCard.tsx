"use client";

import Link from "next/link";
import { LineChart as LineChartIcon, TrendingUp, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface PerformanceData {
  assignment_average: number;
  experiment_average: number;
  overall_average: number;
}

function RadialGauge({
  label,
  value,
  strokeColor,
}: {
  label: string;
  value: number;
  strokeColor: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-16 h-16 flex items-center justify-center">
        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke="currentColor"
            className="text-slate-100 dark:text-slate-700"
            strokeWidth="6"
          />
          <motion.circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        </svg>
        <span className="absolute text-xs font-mono font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
          {Math.round(clamped)}%
        </span>
      </div>
      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
        {label}
      </span>
    </div>
  );
}

function ProgressBar({
  label,
  value,
  barClass,
}: {
  label: string;
  value: number;
  barClass: string;
}) {
  return (
    <div
      role="meter"
      aria-label={`${label}: ${value.toFixed(1)}%`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      className="space-y-1.5"
    >
      <div className="flex justify-between text-sm">
        <span className="font-medium text-slate-600 dark:text-slate-400">
          {label}
        </span>
        <span className="font-bold text-slate-800 dark:text-slate-200">
          {value.toFixed(1)}%
        </span>
      </div>
      <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(value, 100)}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className={`h-full rounded-full ${barClass}`}
        />
      </div>
    </div>
  );
}

interface PerformanceChartCardProps {
  data: PerformanceData | null;
  loading: boolean;
  error: string | null;
}

export default function PerformanceChartCard({
  data,
  loading,
  error,
}: PerformanceChartCardProps) {
  return (
    <motion.div
      variants={fadeInUp}
      className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col h-full"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2">
          <LineChartIcon
            className="w-5 h-5 text-blue-500"
            aria-hidden="true"
          />
          Performance
        </h3>
        <Link
          href="/student/performance"
          className="text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:underline"
        >
          View Detail &rarr;
        </Link>
      </div>

      {loading ? (
        <div className="flex-1 space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded w-24" />
                <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded w-10" />
              </div>
              <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
          <AlertCircle
            className="w-8 h-8 text-red-400 mb-2"
            aria-hidden="true"
          />
          <p className="text-sm text-red-500 dark:text-red-400 font-medium">
            {error}
          </p>
        </div>
      ) : !data ||
        (!data.assignment_average && !data.experiment_average) ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
          <TrendingUp
            className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3"
            aria-hidden="true"
          />
          <p className="font-medium text-slate-500 dark:text-slate-400">
            No performance data yet
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            Complete assignments and experiments to see your progress
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-3 gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
            <RadialGauge
              label="Assignments"
              value={data.assignment_average ?? 0}
              strokeColor="#6366f1"
            />
            <RadialGauge
              label="Experiments"
              value={data.experiment_average ?? 0}
              strokeColor="#10b981"
            />
            <RadialGauge
              label="Overall"
              value={data.overall_average ?? 0}
              strokeColor="#3b82f6"
            />
          </div>
          <ProgressBar
            label="Assignments"
            value={data.assignment_average ?? 0}
            barClass="bg-indigo-500"
          />
          <ProgressBar
            label="Experiments"
            value={data.experiment_average ?? 0}
            barClass="bg-emerald-500"
          />
          <ProgressBar
            label="Overall"
            value={data.overall_average ?? 0}
            barClass="bg-blue-500"
          />
        </div>
      )}
    </motion.div>
  );
}
