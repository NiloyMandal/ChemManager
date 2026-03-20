"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  Loader2,
  XCircle,
  Calendar,
  Clock,
  VideoIcon,
  CheckCircle2,
  MessageSquare,
  CalendarPlus,
} from "lucide-react";

type Meeting = {
  id: number;
  meeting_name: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  meeting_link: string | null;
  notes: string;
  organizer_name: string;
  participant_name: string;
};

type AvailabilitySlot = {
  id: number;
  tutor_id: number;
  tutor_name: string;
  available_from: string;
  available_to: string;
};

export default function StudentMeetingsPage() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingSlotId, setBookingSlotId] = useState<number | null>(null);
  const [bookingName, setBookingName] = useState("");
  const [bookingSaving, setBookingSaving] = useState(false);

  const headers = useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token],
  );

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [meetRes, slotRes] = await Promise.all([
        fetch("/backend/api/meetings/my", { headers }),
        fetch("/backend/api/meetings/availability/list", { headers }),
      ]);
      if (!meetRes.ok) throw new Error(`Failed (${meetRes.status})`);
      const meetData = await meetRes.json();
      const slotData = slotRes.ok ? await slotRes.json() : { available_slots: [] };
      setMeetings(Array.isArray(meetData?.meetings) ? meetData.meetings : []);
      setSlots(slotData.available_slots ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load meetings");
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cancelMeeting = async (id: number) => {
    if (!token) return;
    if (!window.confirm("Are you sure you want to cancel this meeting?")) return;
    try {
      const res = await fetch(`/backend/api/meetings/${id}/cancel`, {
        method: "PUT",
        headers,
      });
      if (!res.ok) throw new Error("Failed to cancel");
      setMeetings((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: "cancelled" } : m)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel meeting");
    }
  };

  const bookSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !bookingSlotId || !bookingName.trim()) return;
    setBookingSaving(true);
    try {
      const res = await fetch("/backend/api/meetings/book", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          slot_id: bookingSlotId,
          meeting_name: bookingName.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to book");
      }
      setBookingSlotId(null);
      setBookingName("");
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to book slot");
    } finally {
      setBookingSaving(false);
    }
  };

  const statusColor: Record<string, string> = {
    scheduled: "bg-blue-100 text-blue-700",
    cancelled: "bg-red-100 text-red-600",
    completed: "bg-green-100 text-green-700",
  };

  // Upcoming meeting countdown
  const nextMeeting = meetings
    .filter((m) => m.status === "scheduled" && new Date(m.scheduled_at) > new Date())
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Meetings</h1>
          <p className="text-sm text-slate-500">
            View meetings, book teacher slots, and manage your schedule.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
            <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Upcoming meeting banner */}
        {nextMeeting && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 flex items-center gap-4 flex-wrap">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-indigo-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-indigo-800">Next Meeting</p>
              <p className="text-sm text-indigo-600 truncate">{nextMeeting.meeting_name}</p>
              <p className="text-xs text-indigo-500">
                {new Date(nextMeeting.scheduled_at).toLocaleString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · {nextMeeting.duration_minutes} min
                · with {nextMeeting.organizer_name}
              </p>
            </div>
            {nextMeeting.meeting_link && (
              <a
                href={nextMeeting.meeting_link}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 inline-flex items-center gap-2 shrink-0">
                <VideoIcon className="w-4 h-4" /> Join
              </a>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="text-sm">Loading…</span>
          </div>
        ) : (
          <>
            {/* Available Slots for Booking */}
            {slots.length > 0 && (
              <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
                <h3 className="font-bold text-slate-700 flex items-center gap-2">
                  <CalendarPlus className="w-5 h-5 text-indigo-500" />
                  Available Teacher Slots
                </h3>
                <p className="text-xs text-slate-500">
                  Click a slot to book a meeting with your teacher.
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {slots.map((s) => {
                    const from = new Date(s.available_from);
                    const to = new Date(s.available_to);
                    const isSelected = bookingSlotId === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => {
                          setBookingSlotId(isSelected ? null : s.id);
                          setBookingName("");
                        }}
                        className={`text-left rounded-xl p-4 border-2 transition-all ${
                          isSelected
                            ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200"
                            : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50"
                        }`}>
                        <p className="font-bold text-slate-800 text-sm">
                          {from.toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {from.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          –{" "}
                          {to.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                        <p className="text-xs text-indigo-600 mt-1 font-medium">
                          {s.tutor_name}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Booking form */}
                {bookingSlotId && (
                  <form onSubmit={bookSlot} className="flex items-end gap-3 pt-2 border-t">
                    <div className="flex-1">
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Meeting Topic
                      </label>
                      <input
                        required
                        value={bookingName}
                        onChange={(e) => setBookingName(e.target.value)}
                        placeholder="e.g. Doubt in Organic Chemistry"
                        className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={bookingSaving || !bookingName.trim()}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 inline-flex items-center gap-2 shrink-0">
                      {bookingSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Book Slot
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookingSlotId(null)}
                      className="px-3 py-2 border rounded-lg text-sm text-slate-500 hover:bg-slate-50">
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Meetings list */}
            <div className="bg-white border rounded-2xl shadow-sm overflow-hidden">
              {meetings.length === 0 ? (
                <div className="p-12 text-center text-slate-400">
                  <Calendar className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  <p className="font-medium text-slate-700">No meetings yet</p>
                  <p className="text-sm mt-1">
                    Book an available slot above or wait for your teacher to schedule one.
                  </p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b text-slate-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Meeting</th>
                      <th className="px-4 py-3 text-left">When</th>
                      <th className="px-4 py-3 text-left">Duration</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3 text-left">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {meetings.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">{m.meeting_name}</p>
                          <p className="text-xs text-slate-400">
                            with {m.organizer_name}
                          </p>
                          {m.meeting_link && (
                            <a
                              className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1"
                              href={m.meeting_link}
                              target="_blank"
                              rel="noreferrer">
                              <VideoIcon className="w-3 h-3" /> Join link
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {new Date(m.scheduled_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                          <br />
                          <span className="text-xs text-slate-400">
                            {new Date(m.scheduled_at).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{m.duration_minutes} min</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-bold ${statusColor[m.status] ?? "bg-slate-100 text-slate-600"}`}>
                            {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                          </span>
                        </td>
                        <td className="px-4 py-3 space-x-1">
                          {m.status === "scheduled" && (
                            <button
                              onClick={() => cancelMeeting(m.id)}
                              className="px-2.5 py-1.5 bg-red-50 text-red-600 rounded text-xs font-bold hover:bg-red-100 inline-flex items-center gap-1.5">
                              <XCircle className="w-3.5 h-3.5" /> Cancel
                            </button>
                          )}
                          {m.status === "completed" && (
                            <CheckCircle2 className="w-4 h-4 text-green-500 inline" />
                          )}
                          {m.notes && (
                            <span
                              title={m.notes}
                              className="inline-flex items-center gap-1 text-xs text-slate-400 cursor-help">
                              <MessageSquare className="w-3 h-3" /> Notes
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
