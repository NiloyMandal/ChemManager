"use client";

import {
  Calendar,
  Clock,
  ArrowRight,
  BookOpen,
  GraduationCap,
  FileText,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/ui";
import { useState, useEffect, ReactNode } from "react";

interface EventData {
  id: string;
  title: string;
  type: string;
  time: string;
  date: string;
  icon: ReactNode;
  color: string;
}

const getUpcomingDates = () => {
  const today = new Date();
  const dates = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push(
      d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
    );
  }
  return dates;
};

export default function UpcomingEvents() {
  const [mounted, setMounted] = useState(false);
  const [events, setEvents] = useState<EventData[]>([]);

  useEffect(() => {
    const upcomingDates = getUpcomingDates();
    const dynamicEvents: EventData[] = [
      {
        id: "1",
        title: "Organic Chem Test",
        type: "Exam",
        date: upcomingDates[0],
        time: "10:00 AM",
        color: "border-amber-500",
        icon: <GraduationCap className="w-4 h-4 text-amber-500" />,
      },
      {
        id: "2",
        title: "Thermodynamics Lecture",
        type: "Class",
        date: upcomingDates[1],
        time: "02:00 PM",
        color: "border-slate-300",
        icon: <BookOpen className="w-4 h-4 text-slate-500" />,
      },
      {
        id: "3",
        title: "Lab Report Due",
        type: "Deadline",
        date: upcomingDates[2],
        time: "11:59 PM",
        color: "border-red-500",
        icon: <FileText className="w-4 h-4 text-red-500" />,
      },
    ];
    setEvents(dynamicEvents);
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 animate-pulse">
        <div className="h-4 w-32 bg-slate-100 dark:bg-slate-700 rounded mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-4">
              <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-100 dark:bg-slate-700 rounded w-3/4" />
                <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-500" aria-hidden="true" />
          Your Schedule
        </h3>
        <button className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline transition-colors">
          View Calendar
        </button>
      </div>

      <div className="space-y-4">
        {events.map((event, index) => (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            className="flex items-start gap-4 group cursor-pointer bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-600 rounded-xl p-3 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <div
              className={cn(
                "flex flex-col items-center justify-center w-12 h-12 shrink-0 font-bold border-l-4 rounded-l bg-white",
                event.color,
              )}>
              <span className="text-[10px] uppercase tracking-wider leading-none mb-0.5 text-slate-500">
                {event.date.split(" ")[0]}
              </span>
              <span className="text-lg leading-none text-slate-800">
                {event.date.split(" ")[1]}
              </span>
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                {event.title}
              </h4>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                <span className="flex items-center gap-1">
                  {event.icon} {event.type}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" aria-hidden="true" /> {event.time}
                </span>
              </div>
            </div>

            <ArrowRight
              className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all self-center"
              aria-hidden="true"
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
