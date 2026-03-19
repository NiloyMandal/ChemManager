import React, { useState, useCallback, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
  Plus,
  Edit,
  Trash2,
  GraduationCap,
  Users,
  MapPin,
  CalendarX2,
  Link2,
  Loader2,
} from "lucide-react";
import { Modal, ConfirmDialog } from "@/components/admin/Modals";
import { ClassItem, Batch } from "./types";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

type ScheduleEntry = {
  id: number;
  day: string;
  time_start: string;
  time_end: string | null;
  subject: string;
  batch: string | null;
  teacher: string | null;
  room: string | null;
  meeting_link: string | null;
};

/** Format two HH:MM strings into a display label like "09:00 – 10:30" */
function formatTimeRange(start: string, end: string): string {
  if (!start && !end) return "";
  if (!end) return start;
  return `${start} – ${end}`;
}

export function ScheduleModule({
  showToast,
  batches,
}: {
  showToast: (m: string) => void;
  batches: Batch[];
}) {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const batchNames =
    batches.length > 0 ? batches.map((b) => b.class_name) : ["No batches"];

  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState("Monday");
  const [modalOpen, setModalOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<ScheduleEntry | null>(null);
  const [deleteEntry, setDeleteEntry] = useState<ScheduleEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    timeStart: "",
    timeEnd: "",
    subject: "",
    batch: batchNames[0],
    teacher: "",
    room: "",
    meeting_link: "",
  });

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadSchedule = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch("/backend/api/schedule", { headers });
      if (res.ok) setEntries(await res.json());
    } catch {}
    setLoading(false);
  }, [token, headers]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  // Group entries by day
  const dayGroups = DAYS.map((day) => ({
    day,
    classes: entries.filter((e) => e.day === day),
  }));
  const dayData = dayGroups.find((d) => d.day === selectedDay);
  const totalClasses = entries.length;
  const activeDays = dayGroups.filter((d) => d.classes.length > 0).length;

  const openAdd = () => {
    setForm({
      timeStart: "",
      timeEnd: "",
      subject: "",
      batch: batchNames[0],
      teacher: "",
      room: "",
      meeting_link: "",
    });
    setEditEntry(null);
    setModalOpen(true);
  };

  const openEdit = (entry: ScheduleEntry) => {
    setForm({
      timeStart: entry.time_start || "",
      timeEnd: entry.time_end || "",
      subject: entry.subject,
      batch: entry.batch || batchNames[0],
      teacher: entry.teacher || "",
      room: entry.room || "",
      meeting_link: entry.meeting_link || "",
    });
    setEditEntry(entry);
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.subject || !form.timeStart || !token) return;
    setSaving(true);

    const body = {
      day: selectedDay,
      time_start: form.timeStart,
      time_end: form.timeEnd || null,
      subject: form.subject,
      batch: form.batch,
      teacher: form.teacher || null,
      room: form.room || null,
      meeting_link: form.meeting_link || null,
    };

    try {
      if (editEntry) {
        const res = await fetch(`/backend/api/schedule/${editEntry.id}`, {
          method: "PUT",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error();
        showToast("Class updated!");
      } else {
        const res = await fetch("/backend/api/schedule", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error();
        showToast("Class added!");
      }
      setModalOpen(false);
      await loadSchedule();
    } catch {
      showToast("Failed to save class");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteEntry || !token) return;
    try {
      const res = await fetch(`/backend/api/schedule/${deleteEntry.id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) throw new Error();
      showToast("Class deleted!");
      await loadSchedule();
    } catch {
      showToast("Failed to delete class");
    }
    setDeleteEntry(null);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Weekly Schedule</h2>
          <p className="text-slate-500 text-sm">
            {totalClasses} classes across {activeDays} days
          </p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/30">
          <Plus className="w-4 h-4" /> Add Class
        </button>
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

      {/* Class cards */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading schedule...
        </div>
      ) : dayData?.classes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <CalendarX2 className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">
            No classes on {selectedDay}
          </p>
          <p className="text-sm mt-1">
            Click &quot;Add Class&quot; to schedule one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {dayData?.classes.map((entry) => (
            <div
              key={entry.id}
              className="bg-white rounded-2xl border shadow-sm p-6 group hover:shadow-lg transition-all">
              <div className="flex justify-between mb-4">
                <span className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                  {formatTimeRange(entry.time_start, entry.time_end || "")}
                </span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEdit(entry)}
                    aria-label="Edit class"
                    className="p-1.5 hover:bg-indigo-50 rounded text-slate-400 hover:text-indigo-600">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteEntry(entry)}
                    aria-label="Delete class"
                    className="p-1.5 hover:bg-red-50 rounded text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-3">
                {entry.subject}
              </h3>
              <div className="space-y-1.5 text-sm text-slate-500">
                <p className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  {entry.batch || "All Batches"}
                </p>
                <p className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 shrink-0" />
                  {entry.teacher || "—"}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 shrink-0" />
                  {entry.room || "—"}
                </p>
                {entry.meeting_link && (
                  <a
                    href={entry.meeting_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-indigo-600 hover:underline">
                    <Link2 className="w-4 h-4 shrink-0" />
                    Meeting Link
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editEntry ? "Edit Class" : "Add Class"}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={form.timeStart}
                onChange={(e) =>
                  setForm({ ...form, timeStart: e.target.value })
                }
                className="w-full px-4 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">End Time</label>
              <input
                type="time"
                value={form.timeEnd}
                onChange={(e) => setForm({ ...form, timeEnd: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Subject</label>
            <input
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Batch</label>
            <select
              value={form.batch}
              onChange={(e) => setForm({ ...form, batch: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg">
              {[...batchNames, "All Batches"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Teacher</label>
            <input
              value={form.teacher}
              onChange={(e) => setForm({ ...form, teacher: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Room</label>
            <input
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Meeting Link
            </label>
            <input
              type="url"
              value={form.meeting_link}
              onChange={(e) =>
                setForm({ ...form, meeting_link: e.target.value })
              }
              placeholder="https://meet.google.com/..."
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div className="flex gap-3 pt-4">
            <button
              onClick={() => setModalOpen(false)}
              className="flex-1 px-4 py-2 border rounded-lg font-medium">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-60">
              {saving ? "Saving..." : editEntry ? "Update" : "Add"}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={deleteEntry !== null}
        onClose={() => setDeleteEntry(null)}
        onConfirm={confirmDelete}
        title="Delete Class"
        message="Are you sure you want to delete this class from the schedule?"
        confirmText="Delete"
        danger
      />
    </div>
  );
}
