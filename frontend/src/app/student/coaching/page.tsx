"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  Loader2,
  Calendar,
  Clock,
  Video,
  BookOpen,
  MapPin,
  Users,
  CalendarX2,
} from "lucide-react";

interface ScheduleEntry {
  id: number;
  day: string;
  time_start: string;
  time_end: string | null;
  subject: string;
  batch: string | null;
  teacher: string | null;
  room: string | null;
  meeting_link: string | null;
}

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function getTodayDay() {
  return new Date().toLocaleDateString("en-US", { weekday: "long" });
}

export default function StudentCoachingPage() {
  const { data: session, status } = useSession();
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState(getTodayDay());

  useEffect(() => {
    async function fetchSchedule() {
      if (status === "loading") return;
      if (!session?.user?.token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await fetch("/backend/api/schedule", {
          headers: { Authorization: `Bearer ${session.user.token}` },
        });

        if (!res.ok) throw new Error("Failed to load schedule");
        setEntries(await res.json());
      } catch {
        setError("Could not load weekly schedule.");
      } finally {
        setIsLoading(false);
      }
    }

    fetchSchedule();
  }, [session?.user?.token, status]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p>Loading schedule...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">
          <p className="font-bold">Error</p>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  const dayGroups = DAYS.map((day) => ({
    day,
    classes: entries
      .filter((e) => e.day === day)
      .sort((a, b) => (a.time_start ?? "").localeCompare(b.time_start ?? "")),
  }));
  const dayData = dayGroups.find((d) => d.day === selectedDay);
  const today = getTodayDay();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8 font-sans">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">
          Weekly Schedule
        </h1>
        <p className="text-slate-500 mt-2">
          Your class timetable with meeting links for live sessions.
        </p>
      </div>

      {/* Day tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {dayGroups.map((d) => (
          <button
            key={d.day}
            onClick={() => setSelectedDay(d.day)}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm whitespace-nowrap transition-all ${
              selectedDay === d.day
                ? "bg-indigo-600 text-white shadow-lg"
                : "bg-white border text-slate-600 hover:bg-slate-50"
            }`}>
            {d.day.slice(0, 3)}
            {d.day === today && selectedDay !== d.day && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            )}
            {d.classes.length > 0 && (
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                  selectedDay === d.day
                    ? "bg-white/20 text-white"
                    : "bg-indigo-100 text-indigo-700"
                }`}>
                {d.classes.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Classes for selected day */}
      {dayData?.classes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <CalendarX2 className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">
            No classes on {selectedDay}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {dayData?.classes.map((entry) => (
            <div
              key={entry.id}
              className="bg-white rounded-2xl border shadow-sm p-6 hover:shadow-lg transition-all flex flex-col h-full">
              <div className="flex-1">
                <span className="inline-block px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold mb-3">
                  {entry.time_start}
                  {entry.time_end ? ` – ${entry.time_end}` : ""}
                </span>

                <h3 className="text-lg font-bold text-slate-800 mb-3">
                  {entry.subject}
                </h3>

                <div className="space-y-2 mb-4">
                  {entry.batch && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{entry.batch}</span>
                    </div>
                  )}
                  {entry.teacher && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Users className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{entry.teacher}</span>
                    </div>
                  )}
                  {entry.room && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{entry.room}</span>
                    </div>
                  )}
                </div>
              </div>

              {entry.meeting_link && (
                <a
                  href={entry.meeting_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-200 transition-colors">
                  <Video className="w-4 h-4" />
                  Join Class
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
