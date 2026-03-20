"use client";

import {
  Calendar,
  Clock,
  ArrowRight,
  BookOpen,
  Video,
  FileText,
  CalendarX2,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/ui";
import { useState, useEffect, ReactNode } from "react";
import { useSession } from "next-auth/react";

interface EventData {
  id: string;
  title: string;
  type: string;
  time: string;
  date: string;
  icon: ReactNode;
  color: string;
  sortKey: number;
}

const DAY_INDEX: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

/**
 * Return the next occurrence of a given weekday + time within the next 7 days.
 * If today matches the weekday and the time hasn't passed, returns today.
 */
export function nextOccurrence(dayName: string, timeStr: string): Date | null {
  const target = DAY_INDEX[dayName];
  if (target === undefined) return null;

  const now = new Date();
  const todayIdx = now.getDay();
  let diff = target - todayIdx;
  if (diff < 0) diff += 7;

  const dt = new Date(now);
  dt.setDate(dt.getDate() + diff);

  // Parse HH:MM time
  const parts = (timeStr ?? "").split(":");
  const h = parseInt(parts[0] ?? "0", 10);
  const m = parseInt(parts[1] ?? "0", 10);
  dt.setHours(h, m, 0, 0);

  // If it's today but the time already passed, push to next week
  if (diff === 0 && dt.getTime() < now.getTime()) {
    dt.setDate(dt.getDate() + 7);
  }

  return dt;
}

function formatDate(dt: Date) {
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTime(dt: Date) {
  return dt.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function UpcomingEvents() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventData[]>([]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.token) return;
    const headers = { Authorization: `Bearer ${session.user.token}` };
    const now = Date.now();
    const weekAhead = now + 7 * 24 * 60 * 60 * 1000;

    async function fetchSchedule() {
      setLoading(true);
      const items: EventData[] = [];

      // Track coaching events for dedup against weekly schedule
      const coachingKeys = new Set<string>();

      // Fetch coaching sessions
      try {
        const res = await fetch("/backend/api/coaching/all", { headers });
        if (res.ok) {
          const data = await res.json();
          for (const s of data.sessions ?? []) {
            const dt = new Date(s.scheduled_datetime);
            if (dt.getTime() >= now) {
              coachingKeys.add(
                `${s.class_name}::${dt.toISOString().slice(0, 10)}`,
              );
              items.push({
                id: `coaching-${s.id}`,
                title: s.class_name,
                type: "Class",
                date: formatDate(dt),
                time: formatTime(dt),
                sortKey: dt.getTime(),
                color: "border-indigo-500",
                icon: <BookOpen className="w-4 h-4 text-indigo-500" />,
              });
            }
          }
        }
      } catch (err) {
        console.error("UpcomingEvents: failed to fetch coaching sessions", err);
      }

      // Fetch weekly schedule entries and convert to upcoming dates
      try {
        const res = await fetch("/backend/api/schedule", { headers });
        if (res.ok) {
          const entries: Array<{
            id: number;
            day: string;
            time_start: string;
            subject: string;
            teacher?: string;
            room?: string;
          }> = await res.json();
          for (const entry of entries) {
            const dt = nextOccurrence(entry.day, entry.time_start);
            if (!dt) continue;
            const ts = dt.getTime();
            if (ts < now || ts > weekAhead) continue;

            // Deduplicate against coaching sessions for the same class on the same day
            const dedupKey = `${entry.subject}::${dt.toISOString().slice(0, 10)}`;
            if (coachingKeys.has(dedupKey)) continue;

            items.push({
              id: `schedule-${entry.id}-${entry.day}`,
              title: entry.subject,
              type: "Class",
              date: formatDate(dt),
              time: formatTime(dt),
              sortKey: ts,
              color: "border-indigo-500",
              icon: <BookOpen className="w-4 h-4 text-indigo-500" />,
            });
          }
        }
      } catch (err) {
        console.error("UpcomingEvents: failed to fetch weekly schedule", err);
      }

      // Fetch meetings
      try {
        const res = await fetch("/backend/api/meetings/my", { headers });
        if (res.ok) {
          const data = await res.json();
          for (const m of data.meetings ?? []) {
            if (m.status === "cancelled") continue;
            const dt = new Date(m.scheduled_at);
            if (dt.getTime() >= now) {
              items.push({
                id: `meeting-${m.id}`,
                title: m.meeting_name,
                type: "Meeting",
                date: formatDate(dt),
                time: formatTime(dt),
                sortKey: dt.getTime(),
                color: "border-teal-500",
                icon: <Video className="w-4 h-4 text-teal-500" />,
              });
            }
          }
        }
      } catch (err) {
        console.error("UpcomingEvents: failed to fetch meetings", err);
      }

      // Fetch assignments (all levels) for deadlines
      try {
        const levels = [1, 2, 3, 4, 5];
        const responses = await Promise.allSettled(
          levels.map((l) =>
            fetch(`/backend/api/assignments/level/${l}`, { headers }),
          ),
        );
        for (const r of responses) {
          if (r.status !== "fulfilled" || !r.value.ok) continue;
          const assignments = await r.value.json();
          for (const a of Array.isArray(assignments) ? assignments : []) {
            if (!a.deadline) continue;
            const dt = new Date(a.deadline);
            if (dt.getTime() >= now) {
              items.push({
                id: `assignment-${a.id}`,
                title: a.title,
                type: "Deadline",
                date: formatDate(dt),
                time: formatTime(dt),
                sortKey: dt.getTime(),
                color: "border-amber-500",
                icon: <FileText className="w-4 h-4 text-amber-500" />,
              });
            }
          }
        }
      } catch (err) {
        console.error("UpcomingEvents: failed to fetch assignments", err);
      }

      items.sort((a, b) => a.sortKey - b.sortKey);
      setEvents(items.slice(0, 6));
      setLoading(false);
    }

    fetchSchedule();
  }, [session?.user?.token, status]);

  if (loading) {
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
      </div>

      {events.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-slate-400">
          <CalendarX2 className="w-8 h-8 mb-2 opacity-40" />
          <p className="font-medium text-slate-600 dark:text-slate-300 text-sm">No upcoming events</p>
          <p className="text-xs mt-1">Classes, meetings &amp; deadlines will appear here.</p>
        </div>
      ) : (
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
      )}
    </div>
  );
}
