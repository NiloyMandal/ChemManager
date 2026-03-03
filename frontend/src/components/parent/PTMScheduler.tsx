"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  Calendar,
  Clock,
  CheckCircle2,
  Loader2,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/ui";

type Slot = {
  id: number;
  tutor_id: number;
  available_from: string;
  available_to: string;
};

type Booking = {
  slot: Slot;
  reason: string;
  bookedAt: string;
};

const STORAGE_KEY = "chemmastery_ptm_booking";

export default function PTMScheduler() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [reason, setReason] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [booking_loading, setBookingLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load any existing persisted booking
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setBooking(JSON.parse(saved));
    } catch {}
  }, []);

  // Fetch available slots from backend
  useEffect(() => {
    if (!token) return;
    fetch("/backend/api/meetings/availability/list", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : { available_slots: [] }))
      .then((d) => setSlots(d.available_slots ?? []))
      .catch(() => setSlots([]))
      .finally(() => setLoading(false));
  }, [token]);

  const formatSlot = (slot: Slot) => {
    const from = new Date(slot.available_from);
    const to = new Date(slot.available_to);
    const dateLabel = from.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const fromTime = from.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const toTime = to.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return { dateLabel, fromTime, toTime };
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || !token) return;
    setBookingLoading(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/meetings/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slot_id: selectedSlot.id,
          meeting_name: reason.trim() || "Parent-Teacher Meeting",
          meeting_link: "",
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message ?? "Booking failed");
      }
      const b: Booking = {
        slot: selectedSlot,
        reason: reason.trim(),
        bookedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(b));
      setBooking(b);
      // Remove booked slot from list
      setSlots((prev) => prev.filter((s) => s.id !== selectedSlot.id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to book meeting");
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm("Are you sure you want to cancel this meeting?")) return;
    if (token && booking) {
      try {
        // Find the meeting ID from the backend and cancel it
        const listRes = await fetch("/backend/api/meetings/my", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (listRes.ok) {
          const data = await listRes.json();
          const meetings = data.meetings ?? [];
          const match = meetings.find(
            (m: { slot_id?: number }) => m.slot_id === booking.slot.id,
          );
          if (match) {
            await fetch(`/backend/api/meetings/${match.id}/cancel`, {
              method: "PUT",
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        }
      } catch {
        // Best-effort cancel on backend
      }
    }
    localStorage.removeItem(STORAGE_KEY);
    setBooking(null);
    setSelectedSlot(null);
    setReason("");
  };

  if (booking) {
    const { dateLabel, fromTime, toTime } = formatSlot(booking.slot);
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 h-full flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-800 mb-1">
          Meeting Confirmed!
        </h2>
        <p className="text-slate-500 text-sm mb-1">
          <span className="font-bold text-slate-700">
            {fromTime} – {toTime}
          </span>{" "}
          on {dateLabel}
        </p>
        {booking.reason && (
          <p className="text-xs text-slate-400 mb-5 max-w-xs">
            Agenda: {booking.reason}
          </p>
        )}
        <button
          onClick={handleCancel}
          className="flex items-center gap-2 text-red-500 hover:text-red-600 text-sm font-medium">
          <Trash2 className="w-4 h-4" /> Cancel Booking
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-full flex flex-col">
      <div className="p-6 border-b border-slate-100 bg-indigo-50/50">
        <h2 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-600" />
          Book Teacher Meeting
        </h2>
        <p className="text-sm text-indigo-600/70">
          Pick an available slot below
        </p>
      </div>

      <div className="p-6 flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading available slots…</span>
          </div>
        ) : slots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Calendar className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-sm font-medium text-slate-600">
              No slots available
            </p>
            <p className="text-xs mt-1">
              The teacher hasn&apos;t published any open slots yet.
            </p>
          </div>
        ) : (
          <form onSubmit={handleBook} className="space-y-6">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" /> Select Time Slot
              </label>
              <div className="space-y-2">
                {slots.map((slot) => {
                  const { dateLabel, fromTime, toTime } = formatSlot(slot);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={cn(
                        "w-full px-4 py-3 rounded-xl border text-sm text-left transition-all",
                        selectedSlot?.id === slot.id
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                          : "bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50",
                      )}>
                      <span className="font-bold">
                        {fromTime} – {toTime}
                      </span>
                      <span
                        className={`ml-2 text-xs ${selectedSlot?.id === slot.id ? "text-indigo-200" : "text-slate-400"}`}>
                        {dateLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="reason"
                className="block text-sm font-medium text-slate-700 mb-2">
                Meeting Agenda{" "}
                <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Discuss recent chemistry test performance..."
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={!selectedSlot || booking_loading}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2">
              {booking_loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Confirm Booking
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
