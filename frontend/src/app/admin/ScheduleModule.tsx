import React, { useState } from "react";
import {
  Plus,
  Edit,
  Trash2,
  GraduationCap,
  Users,
  MapPin,
  CalendarX2,
} from "lucide-react";
import { Modal, ConfirmDialog } from "@/components/admin/Modals";
import { ClassItem } from "./types";
import { BATCH_OPTIONS } from "./config";

/** Format two HH:MM strings into a display label like "09:00 – 10:30" */
function formatTimeRange(start: string, end: string): string {
  if (!start && !end) return "";
  if (!end) return start;
  return `${start} – ${end}`;
}

export function ScheduleModule({
  schedule,
  setSchedule,
  showToast,
}: {
  schedule: { id: number; day: string; classes: ClassItem[] }[];
  setSchedule: React.Dispatch<
    React.SetStateAction<{ id: number; day: string; classes: ClassItem[] }[]>
  >;
  showToast: (m: string) => void;
}) {
  const [selectedDay, setSelectedDay] = useState("Monday");
  const [modalOpen, setModalOpen] = useState(false);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);
  const [form, setForm] = useState<{
    timeStart: string;
    timeEnd: string;
    subject: string;
    batch: string;
    teacher: string;
    room: string;
  }>({
    timeStart: "",
    timeEnd: "",
    subject: "",
    batch: BATCH_OPTIONS[0] as string,
    teacher: "",
    room: "",
  });

  const dayData = schedule.find((d) => d.day === selectedDay);

  const openAdd = () => {
    setForm({
      timeStart: "",
      timeEnd: "",
      subject: "",
      batch: BATCH_OPTIONS[0] as string,
      teacher: "",
      room: "",
    });
    setEditIdx(null);
    setModalOpen(true);
  };

  const openEdit = (idx: number, cls: ClassItem) => {
    // Parse existing time — support "09:00 – 10:30" or "09:00 - 10:30"
    const parts = cls.time.split(/\s*[–-]\s*/);
    setForm({
      timeStart: parts[0]?.trim() ?? "",
      timeEnd: parts[1]?.trim() ?? "",
      subject: cls.subject,
      batch: cls.batch,
      teacher: cls.teacher,
      room: cls.room,
    });
    setEditIdx(idx);
    setModalOpen(true);
  };

  const handleSubmit = () => {
    if (!form.subject || !form.timeStart) return;
    const classItem: ClassItem = {
      time: formatTimeRange(form.timeStart, form.timeEnd),
      subject: form.subject,
      batch: form.batch,
      teacher: form.teacher,
      room: form.room,
    };
    setSchedule((prev) =>
      prev.map((d) =>
        d.day === selectedDay
          ? {
              ...d,
              classes:
                editIdx !== null
                  ? d.classes.map((c, i) => (i === editIdx ? classItem : c))
                  : [...d.classes, classItem],
            }
          : d,
      ),
    );
    showToast(editIdx !== null ? "Class updated!" : "Class added!");
    setModalOpen(false);
  };

  const handleDelete = (idx: number) => {
    setDeleteIdx(idx);
  };

  const confirmDelete = () => {
    if (deleteIdx === null) return;
    setSchedule((prev) =>
      prev.map((d) =>
        d.day === selectedDay
          ? { ...d, classes: d.classes.filter((_, i) => i !== deleteIdx) }
          : d,
      ),
    );
    showToast("Class deleted!");
    setDeleteIdx(null);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Weekly Schedule</h2>
          <p className="text-slate-500 text-sm">
            {schedule.reduce((n, d) => n + d.classes.length, 0)} classes across{" "}
            {schedule.filter((d) => d.classes.length > 0).length} days
          </p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/30">
          <Plus className="w-4 h-4" /> Add Class
        </button>
      </div>

      {/* Day tabs with class-count badges */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {schedule.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelectedDay(d.day)}
            aria-label={`${d.day}, ${d.classes.length} class${d.classes.length !== 1 ? "es" : ""}`}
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

      {/* Class cards grid */}
      {dayData?.classes.length === 0 ? (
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
          {dayData?.classes.map((cls, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border shadow-sm p-6 group hover:shadow-lg transition-all">
              <div className="flex justify-between mb-4">
                <span className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                  {cls.time}
                </span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEdit(idx, cls)}
                    aria-label="Edit class"
                    className="p-1.5 hover:bg-indigo-50 rounded text-slate-400 hover:text-indigo-600">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(idx)}
                    aria-label="Delete class"
                    className="p-1.5 hover:bg-red-50 rounded text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-3">
                {cls.subject}
              </h3>
              <div className="space-y-1.5 text-sm text-slate-500">
                <p className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  {cls.batch}
                </p>
                <p className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 shrink-0" />
                  {cls.teacher || "—"}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 shrink-0" />
                  {cls.room || "—"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editIdx !== null ? "Edit Class" : "Add Class"}>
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
              {[...BATCH_OPTIONS, "All Batches"].map((b) => (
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
          <div className="flex gap-3 pt-4">
            <button
              onClick={() => setModalOpen(false)}
              className="flex-1 px-4 py-2 border rounded-lg font-medium">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700">
              {editIdx !== null ? "Update" : "Add"}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={deleteIdx !== null}
        onClose={() => setDeleteIdx(null)}
        onConfirm={confirmDelete}
        title="Delete Class"
        message="Are you sure you want to delete this class from the schedule?"
        confirmText="Delete"
        danger
      />
    </div>
  );
}
