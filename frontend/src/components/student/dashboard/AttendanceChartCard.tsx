"use client";

import Link from "next/link";
import { QrCode, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

export default function AttendanceChartCard() {
  return (
    <motion.div
      variants={fadeInUp}
      className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col items-center justify-center relative overflow-hidden h-full min-h-[220px]"
    >
      <div className="absolute top-6 left-6">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2">
          Attendance
        </h3>
      </div>

      <div
        className="relative w-28 h-28 mt-4 flex items-center justify-center"
        role="img"
        aria-label="Mark your attendance using QR code"
      >
        <div className="absolute inset-0 rounded-full bg-indigo-50 dark:bg-indigo-500/10" />
        <QrCode className="w-12 h-12 text-indigo-500 relative z-10" />
      </div>

      <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-400 text-center">
        Scan QR code to mark attendance
      </p>

      <Link
        href="/student/attendance"
        className="mt-3 inline-flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
      >
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        Mark Attendance
      </Link>
    </motion.div>
  );
}
