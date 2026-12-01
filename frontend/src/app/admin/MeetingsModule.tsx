"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  Clock,
  Plus,
  XCircle,
  CheckCircle2,
  Loader2,
  Users,
  VideoIcon,
  MessageSquare,
  Filter,
  CalendarClock,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/admin/Modals";
import { userPickedDatetimeToIST } from "@/lib/dateUtils";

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
  counterpart_name?: string;
};

type AvailabilitySlot = {
  id: number;
  tutor_id: number;
  tutor_name: string;
  available_from: string;
  available_to: string;
};

export function MeetingsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [slotFrom, setSlotFrom] = useState("");
  const [slotTo, setSlotTo] = useState("");
  const [meetingName, setMeetingName] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [participantId, setParticipantId] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [duration, setDuration] = useState(15);
  const [saving, setSaving] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Reschedule
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState("");
  const [rescheduleDuration, setRescheduleDuration] = useState(15);

  // Notes
  const [notesId, setNotesId] = useState<number | null>(null);
  const [notesText, setNotesText] = useState("");
  const [draftingNotes, setDraftingNotes] = useState(false);

  const handleDraftNotesWithAi = async () => {
    if (!notesId) return;
    setDraftingNotes(true);
    try {
      const res = await fetch(`/api/backend/meetings/${notesId}/ai-draft-notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bullets: notesText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "Failed to draft notes");
      const actions = Array.isArray(data.action_items) && data.action_items.length > 0
        ? `\n\nAction Items:\n- ${data.action_items.join("\n- ")}`
        : "";
      setNotesText(`${data.notes || ""}${actions}`.trim());
      showToast("✨ PTM notes drafted with AI");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to draft PTM notes");
    } finally {
      setDraftingNotes(false);
    }
  };

  // Participant options for the dropdown
  const [participantOptions, setParticipantOptions] = useState<
    { id: number; name: string; email: string; role: string }[]
  >([]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [meetRes, slotRes] = await Promise.all([
        fetch("/api/backend/meetings/my"),
        fetch("/api/backend/meetings/availability/list"),
      ]);
      const meetData = meetRes.ok ? await meetRes.json() : { meetings: [] };
      const slotData = slotRes.ok
        ? await slotRes.json()
        : { available_slots: [] };
      setMeetings(meetData.meetings ?? []);
      setSlots(slotData.available_slots ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch students + parents for participant dropdown
  useEffect(() => {
    Promise.all([
      fetch("/api/backend/students/all").then((r) =>
        r.ok ? r.json() : [],
      ),
      fetch("/api/backend/students/parents").then((r) =>
        r.ok ? r.json() : [],
      ),
    ]).then(([students, parents]) => {
      const opts = [
        ...(Array.isArray(students)
          ? students.map((s: { id: number; name: string; email: string }) => ({
              id: s.id,
              name: s.name,
              email: s.email,
              role: "Student",
            }))
          : []),
        ...(Array.isArray(parents)
          ? parents.map((p: { id: number; name: string; email: string }) => ({
              id: p.id,
              name: p.name,
              email: p.email,
              role: "Parent",
            }))
          : []),
      ];
      setParticipantOptions(opts);
    });
  }, []);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();

    const fromTime = new Date(slotFrom);
    const toTime = new Date(slotTo);

    if (
      Number.isNaN(fromTime.getTime()) ||
      Number.isNaN(toTime.getTime())
    ) {
      showToast("Please enter valid start and end date/time.");
      return;
    }

    if (fromTime >= toTime) {
      showToast("Available from must be earlier than available to.");
      return;
    }

    setSaving(true);
    try {
      // Convert user-picked datetimes to IST UTC for backend
      const availableFromUTC = userPickedDatetimeToIST(slotFrom);
      const availableToUTC = userPickedDatetimeToIST(slotTo);

      const res = await fetch("/api/backend/meetings/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          available_from: availableFromUTC,
          available_to: availableToUTC,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create slot");
      }
      setSlotModalOpen(false);
      setSlotFrom("");
      setSlotTo("");
      showToast("Availability slot added");
      fetchData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add slot");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Convert user-picked datetime to IST UTC for backend
      const scheduledAtUTC = userPickedDatetimeToIST(scheduledAt);

      const res = await fetch("/api/backend/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meeting_name: meetingName,
          scheduled_at: scheduledAtUTC,
          participant_id: parseInt(participantId),
          meeting_link: meetingLink || null,
          duration_minutes: duration,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed");
      }
      setMeetingModalOpen(false);
      setMeetingName("");
      setScheduledAt("");
      setParticipantId("");
      setMeetingLink("");
      showToast("Meeting created");
      fetchData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create meeting");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id: number) => {
    if (!window.confirm("Cancel this meeting?")) return;
    try {
      const res = await fetch(`/api/backend/meetings/${id}/cancel`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error("Failed");
      setMeetings((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: "cancelled" } : m)),
      );
      showToast("Meeting cancelled");
    } catch {
      showToast("Failed to cancel");
    }
  };

  const handleComplete = async (id: number) => {
    try {
      const res = await fetch(`/api/backend/meetings/${id}/complete`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error("Failed");
      setMeetings((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: "completed" } : m)),
      );
      showToast("Meeting marked as completed");
    } catch {
      showToast("Failed to mark complete");
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleId || !rescheduleAt) return;
    setSaving(true);
    try {
      // Convert user-picked datetime to IST UTC for backend
      const rescheduleAtUTC = userPickedDatetimeToIST(rescheduleAt);

      const res = await fetch(`/api/backend/meetings/${rescheduleId}/reschedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_at: rescheduleAtUTC,
          duration_minutes: rescheduleDuration,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setRescheduleId(null);
      setRescheduleAt("");
      showToast("Meeting rescheduled");
      fetchData();
    } catch {
      showToast("Failed to reschedule");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notesId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/meetings/${notesId}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: notesText }),
      });
      if (!res.ok) throw new Error("Failed");
      setMeetings((prev) =>
        prev.map((m) => (m.id === notesId ? { ...m, notes: notesText } : m)),
      );
      setNotesId(null);
      setNotesText("");
      showToast("Notes saved");
    } catch {
      showToast("Failed to save notes");
    } finally {
      setSaving(false);
    }
  };

  // Filtered meetings
  const filteredMeetings = meetings.filter((m) => {
    if (statusFilter !== "all" && m.status !== statusFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        m.meeting_name.toLowerCase().includes(q) ||
        (m.counterpart_name || m.participant_name).toLowerCase().includes(q)
      );
    }
    return true;
  });

  const statusColor: Record<string, string> = {
    scheduled: "bg-blue-100 text-blue-700",
    cancelled: "bg-red-100 text-red-600",
    completed: "bg-green-100 text-green-700",
  };

  const counts = {
    all: meetings.length,
    scheduled: meetings.filter((m) => m.status === "scheduled").length,
    completed: meetings.filter((m) => m.status === "completed").length,
    cancelled: meetings.filter((m) => m.status === "cancelled").length,
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-2xl font-bold text-slate-800">Meetings</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setSlotModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 border border-indigo-300 text-indigo-700 rounded-xl text-sm font-bold hover:bg-indigo-50">
            <Clock className="w-4 h-4" /> Add Availability
          </button>
          <button
            onClick={() => setMeetingModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700">
            <Plus className="w-4 h-4" /> Schedule Meeting
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm">Loading meetings…</span>
        </div>
      ) : (
        <>
          {/* Open Availability Slots */}
          {slots.length > 0 && (
            <div className="bg-indigo-50 rounded-2xl border border-indigo-100 p-5">
              <h3 className="font-bold text-indigo-800 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4" /> Your Open Availability Slots
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {slots.map((s) => {
                  const from = new Date(s.available_from);
                  const to = new Date(s.available_to);
                  return (
                    <div
                      key={s.id}
                      className="bg-white rounded-xl p-3 border border-indigo-200 text-sm flex justify-between items-center">
                      <div>
                        <p className="font-bold text-slate-800">
                          {from.toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            timeZone: "Asia/Kolkata",
                          })}
                        </p>
                        <p className="text-xs text-slate-500">
                          {from.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Kolkata",
                          })}{" "}
                          –{" "}
                          {to.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Kolkata",
                          })}
                        </p>
                      </div>
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">
                        Open
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 text-sm">
              <Filter className="w-4 h-4 text-slate-400" />
              {(["all", "scheduled", "completed", "cancelled"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    statusFilter === s
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}>
                  {s.charAt(0).toUpperCase() + s.slice(1)} ({counts[s]})
                </button>
              ))}
            </div>
            <input
              placeholder="Search by name or participant…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ml-auto px-3 py-1.5 border rounded-lg text-sm w-56 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Meetings table */}
          {filteredMeetings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
              <Users className="w-10 h-10 mb-3 opacity-40" />
              <p className="font-medium text-slate-700">
                {meetings.length === 0 ? "No meetings yet" : "No meetings match filters"}
              </p>
              <p className="text-sm mt-1">
                {meetings.length === 0
                  ? "Create a meeting or a student will book a slot."
                  : "Try changing your filter or search."}
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 border-b text-xs uppercase">
                  <tr>
                    <th className="px-5 py-3">Meeting</th>
                    <th className="px-5 py-3">Participant</th>
                    <th className="px-5 py-3">Scheduled</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredMeetings.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 transition">
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-800">
                          {m.meeting_name}
                        </p>
                        {m.meeting_link && (
                          <a
                            href={m.meeting_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-indigo-600 flex items-center gap-1 hover:underline">
                            <VideoIcon className="w-3 h-3" /> Join Link
                          </a>
                        )}
                        {m.notes && (
                          <p className="text-xs text-slate-400 mt-1 truncate max-w-[200px]" title={m.notes}>
                            <MessageSquare className="w-3 h-3 inline mr-1" />
                            {m.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-slate-600 text-sm">
                        {m.counterpart_name || m.participant_name}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {new Date(m.scheduled_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Kolkata",
                        })}
                        <br />
                        <span className="text-xs text-slate-400">
                          {new Date(m.scheduled_at).toLocaleTimeString(
                            "en-IN",
                            { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" },
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {m.duration_minutes} min
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-bold ${statusColor[m.status] ?? "bg-slate-100 text-slate-600"}`}>
                          {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1">
                          {m.status === "scheduled" && (
                            <>
                              <button
                                onClick={() => handleComplete(m.id)}
                                title="Mark complete"
                                className="p-1.5 text-green-500 hover:text-green-700 hover:bg-green-50 rounded-lg transition">
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setRescheduleId(m.id);
                                  setRescheduleAt("");
                                  setRescheduleDuration(m.duration_minutes);
                                }}
                                title="Reschedule"
                                className="p-1.5 text-amber-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition">
                                <CalendarClock className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleCancel(m.id)}
                                title="Cancel"
                                className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => {
                              setNotesId(m.id);
                              setNotesText(m.notes || "");
                            }}
                            title="Add/Edit notes"
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition">
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Add Availability Slot Modal */}
      <Modal
        isOpen={slotModalOpen}
        onClose={() => setSlotModalOpen(false)}
        title="Add Availability Slot">
        <form onSubmit={handleAddSlot} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Available From
            </label>
            <input
              type="datetime-local"
              required
              value={slotFrom}
              onChange={(e) => setSlotFrom(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Available To
            </label>
            <input
              type="datetime-local"
              required
              value={slotTo}
              onChange={(e) => setSlotTo(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSlotModalOpen(false)}
              className="flex-1 px-4 py-2 border rounded-lg text-sm text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Add Slot
            </button>
          </div>
        </form>
      </Modal>

      {/* Schedule Meeting Modal */}
      <Modal
        isOpen={meetingModalOpen}
        onClose={() => setMeetingModalOpen(false)}
        title="Schedule Meeting">
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Meeting Title
            </label>
            <input
              type="text"
              required
              value={meetingName}
              onChange={(e) => setMeetingName(e.target.value)}
              placeholder="e.g. Q3 Progress Review"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Scheduled At
            </label>
            <input
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Participant
            </label>
            <select
              required
              value={participantId}
              onChange={(e) => setParticipantId(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              <option value="">— Select participant —</option>
              {participantOptions.filter((p) => p.role === "Student").length > 0 && (
                <optgroup label="Students">
                  {participantOptions
                    .filter((p) => p.role === "Student")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email})
                      </option>
                    ))}
                </optgroup>
              )}
              {participantOptions.filter((p) => p.role === "Parent").length > 0 && (
                <optgroup label="Parents">
                  {participantOptions
                    .filter((p) => p.role === "Parent")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email})
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Meeting Link (optional)
            </label>
            <input
              type="url"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Duration (minutes)
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              {[15, 30, 45, 60].map((d) => (
                <option key={d} value={d}>
                  {d} min
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMeetingModalOpen(false)}
              className="flex-1 px-4 py-2 border rounded-lg text-sm text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Schedule
            </button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        isOpen={rescheduleId !== null}
        onClose={() => setRescheduleId(null)}
        title="Reschedule Meeting">
        <form onSubmit={handleReschedule} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              New Date & Time
            </label>
            <input
              type="datetime-local"
              required
              value={rescheduleAt}
              onChange={(e) => setRescheduleAt(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Duration (minutes)
            </label>
            <select
              value={rescheduleDuration}
              onChange={(e) => setRescheduleDuration(Number(e.target.value))}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              {[15, 30, 45, 60].map((d) => (
                <option key={d} value={d}>
                  {d} min
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRescheduleId(null)}
              className="flex-1 px-4 py-2 border rounded-lg text-sm text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-amber-500 text-white rounded-lg font-bold text-sm hover:bg-amber-600 disabled:opacity-60 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Reschedule
            </button>
          </div>
        </form>
      </Modal>

      {/* Notes Modal */}
      <Modal
        isOpen={notesId !== null}
        onClose={() => setNotesId(null)}
        title="Meeting Notes">
        <form onSubmit={handleSaveNotes} className="space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-sm font-medium text-slate-700">
                Notes / Summary
              </label>
              <button
                type="button"
                onClick={handleDraftNotesWithAi}
                disabled={draftingNotes || saving}
                className="px-2.5 py-1 bg-violet-50 text-violet-700 border border-violet-200 rounded-lg text-xs font-bold hover:bg-violet-100 disabled:opacity-60 flex items-center gap-1">
                {draftingNotes ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                {draftingNotes ? "Drafting..." : "Draft PTM Notes with AI"}
              </button>
            </div>
            <textarea
              rows={5}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="e.g. Discussed organic chemistry doubts, assigned extra practice problems…"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setNotesId(null)}
              className="flex-1 px-4 py-2 border rounded-lg text-sm text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Notes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
