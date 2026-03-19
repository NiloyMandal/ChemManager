"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { ReactNode } from "react";

interface ToolCardProps {
  href: string;
  icon: ReactNode;
  gradient: string;
  title: string;
  desc: string;
  glow: string;
  hoverColor: string;
}

export default function ToolCard({
  href,
  icon,
  gradient,
  title,
  desc,
  glow,
  hoverColor,
}: ToolCardProps) {
  return (
    <Link
      href={href}
      className="group h-full block"
      aria-label={`Go to ${title}`}
    >
      <motion.div
        whileHover={{ y: -4, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className={`bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md ${glow} transition-all h-full flex items-center gap-3 sm:gap-4`}
      >
        <div
          className={`shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-sm group-hover:scale-110 group-hover:rotate-3 transition-all`}
          aria-hidden="true"
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0 pr-1 sm:pr-2">
          <h3
            className={`font-bold text-slate-800 dark:text-slate-100 ${hoverColor} transition-colors text-base leading-tight md:text-lg mb-0.5`}
          >
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
            {desc}
          </p>
        </div>
        <div
          className={`shrink-0 text-slate-300 dark:text-slate-600 ${hoverColor} group-hover:translate-x-1 transition-all`}
          aria-hidden="true"
        >
          <ChevronRight className="w-5 h-5" />
        </div>
      </motion.div>
    </Link>
  );
}
