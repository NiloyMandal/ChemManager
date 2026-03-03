"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Loader2, Calendar, Clock, Video } from "lucide-react";

interface CoachingSession {
  id: number;
  class_name: string;
  scheduled_datetime: string;
  session_link: string;
}

export default function StudentCoachingPage() {
  const { data: session, status } = useSession();
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSessions() {
      if (status === "loading") return;
      if (!session?.user?.token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await fetch("/backend/api/coaching/all", {
          headers: { Authorization: `Bearer ${session.user.token}` },
        });

        if (!res.ok) {
          throw new Error("Failed to load coaching sessions");
        }

        const data = await res.json();
        setSessions(data.sessions || []);
      } catch (err) {
        setError("Could not load coaching sessions.");
      } finally {
        setIsLoading(false);
      }
    }

    fetchSessions();
  }, [session?.user?.token, status]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p>Loading coaching sessions...</p>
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

  const now = new Date();

  // Sort sessions: upcoming first, then past
  const sortedSessions = [...sessions].sort((a, b) => {
    return (
      new Date(a.scheduled_datetime).getTime() -
      new Date(b.scheduled_datetime).getTime()
    );
  });

  const upcomingSessions = sortedSessions.filter(
    (s) => new Date(s.scheduled_datetime) >= now,
  );
  const pastSessions = sortedSessions.filter(
    (s) => new Date(s.scheduled_datetime) < now,
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8 font-sans">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">
          Coaching Sessions
        </h1>
        <p className="text-slate-500 mt-2">
          Join live remote classes scheduled by your teachers.
        </p>
      </div>

      <section>
        <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
          Upcoming Classes
        </h2>

        {upcomingSessions.length === 0 ? (
          <div className="bg-white border rounded-2xl p-8 text-center flex flex-col items-center justify-center">
            <Calendar className="w-12 h-12 text-slate-300 mb-3" />
            <p className="text-slate-500 font-medium">
              No upcoming classes scheduled.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingSessions.map((s) => (
              <SessionCard key={s.id} session={s} isPast={false} />
            ))}
          </div>
        )}
      </section>

      {pastSessions.length > 0 && (
        <section className="pt-8 border-t border-slate-200">
          <h2 className="text-xl font-bold text-slate-400 mb-4">
            Past Classes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-75">
            {pastSessions.map((s) => (
              <SessionCard key={s.id} session={s} isPast={true} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SessionCard({
  session,
  isPast,
}: {
  session: CoachingSession;
  isPast: boolean;
}) {
  const dt = new Date(session.scheduled_datetime);

  return (
    <div
      className={`bg-white rounded-2xl border p-5 transition-shadow hover:shadow-lg flex flex-col h-full ${isPast ? "bg-slate-50" : ""}`}>
      <div className="flex-1">
        <h3 className="font-bold text-lg text-slate-800 mb-3 line-clamp-2">
          {session.class_name}
        </h3>

        <div className="space-y-2 mb-6">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {dt.toLocaleDateString("en-IN", {
                weekday: "short",
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {dt.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        </div>
      </div>

      <a
        href={session.session_link}
        target="_blank"
        rel="noopener noreferrer"
        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm transition-colors ${
          isPast
            ? "bg-slate-200 text-slate-600 hover:bg-slate-300"
            : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-200"
        }`}>
        <Video className="w-4 h-4" />
        {isPast ? "Meeting Link" : "Join Class"}
      </a>
    </div>
  );
}
