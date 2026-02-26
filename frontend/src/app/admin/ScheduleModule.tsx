import React, { useState } from "react";
import {
  Plus,
  Edit,
  Trash2,
  GraduationCap,
  Users,
  Calendar,
} from "lucide-react";
import { Modal } from "@/components/admin/Modals";
import { ClassItem } from "./types";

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
  const [form, setForm] = useState({
    time: "",
    subject: "",
    batch: "JEE Advanced",
    teacher: "",
    room: "",
  });

  const dayData = schedule.find((d) => d.day === selectedDay);

  const openAdd = () => {
    setForm({
      time: "",
      subject: "",
      batch: "JEE Advanced",
      teacher: "",
      room: "",
    });
    setEditIdx(null);
    setModalOpen(true);
  };
  const openEdit = (idx: number, cls: ClassItem) => {
    setForm(cls);
    setEditIdx(idx);
    setModalOpen(true);
  };

  const handleSubmit = () => {
    if (!form.subject || !form.time) return;
    setSchedule((prev) =>
      prev.map((d) =>
        d.day === selectedDay
          ? {
              ...d,
              classes:
                editIdx !== null
                  ? d.classes.map((c, i) => (i === editIdx ? form : c))
                  : [...d.classes, form],
            }
          : d,
      ),
    );
    showToast(editIdx !== null ? "Class updated!" : "Class added!");
    setModalOpen(false);
  };

  const handleDelete = (idx: number) => {
    setSchedule((prev) =>
      prev.map((d) =>
        d.day === selectedDay
          ? { ...d, classes: d.classes.filter((_, i) => i !== idx) }
          : d,
      ),
    );
    showToast("Class deleted!");
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Weekly Schedule</h2>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/30">
          <Plus className="w-4 h-4" /> Add Class
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {schedule.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelectedDay(d.day)}
            className={`px-6 py-3 rounded-xl font-bold text-sm whitespace-nowrap ${selectedDay === d.day ? "bg-indigo-600 text-white shadow-lg" : "bg-white border text-slate-600 hover:bg-slate-50"}`}>
            {d.day}
          </button>
        ))}
      </div>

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
                  className="p-1.5 hover:bg-indigo-50 rounded text-slate-400 hover:text-indigo-600">
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(idx)}
                  className="p-1.5 hover:bg-red-50 rounded text-slate-400 hover:text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">
              {cls.subject}
            </h3>
            <p className="text-sm text-slate-500">
              <GraduationCap className="w-4 h-4 inline mr-1" />
              {cls.batch}
            </p>
            <p className="text-sm text-slate-500">
              <Users className="w-4 h-4 inline mr-1" />
              {cls.teacher}
            </p>
            <p className="text-sm text-slate-500">
              <Calendar className="w-4 h-4 inline mr-1" />
              {cls.room}
            </p>
          </div>
        ))}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editIdx !== null ? "Edit Class" : "Add Class"}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Time Slot</label>
            <input
              placeholder="09:00 - 10:30"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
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
              <option>JEE Advanced</option>
              <option>JEE Mains</option>
              <option>NEET</option>
              <option>All Batches</option>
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
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold">
              {editIdx !== null ? "Update" : "Add"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
