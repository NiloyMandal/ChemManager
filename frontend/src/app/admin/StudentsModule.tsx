import React, { useState } from "react";
import {
  Users,
  Plus,
  Search,
  Download,
  Edit,
  Trash2,
  Phone,
  Mail,
} from "lucide-react";
import { Modal } from "@/components/admin/Modals";
import { Student } from "./types";

export function StudentsModule({
  students,
  setStudents,
  showToast,
}: {
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  showToast: (m: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [filterBatch, setFilterBatch] = useState("All");
  const [form, setForm] = useState({
    name: "",
    roll: "",
    batch: "JEE Advanced",
    phone: "",
    email: "",
  });

  const batches = ["All", ...Array.from(new Set(students.map((s) => s.batch)))];
  const filtered = students.filter(
    (s) =>
      (filterBatch === "All" || s.batch === filterBatch) &&
      (s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.roll.toLowerCase().includes(search.toLowerCase())),
  );

  const openAdd = () => {
    setForm({
      name: "",
      roll: "",
      batch: "JEE Advanced",
      phone: "",
      email: "",
    });
    setEditStudent(null);
    setModalOpen(true);
  };
  const openEdit = (s: Student) => {
    setForm({
      name: s.name,
      roll: s.roll,
      batch: s.batch,
      phone: s.phone,
      email: s.email,
    });
    setEditStudent(s);
    setModalOpen(true);
  };

  const handleSubmit = () => {
    if (!form.name || !form.roll) return;
    if (editStudent) {
      setStudents((prev) =>
        prev.map((s) => (s.id === editStudent.id ? { ...s, ...form } : s)),
      );
      showToast("Student updated!");
    } else {
      setStudents((prev) => [
        ...prev,
        { id: Date.now(), ...form, feeStatus: "Pending", attendance: "0%" },
      ]);
      showToast("Student added!");
    }
    setModalOpen(false);
  };

  const handleDelete = () => {
    if (deleteId) {
      setStudents((prev) => prev.filter((s) => s.id !== deleteId));
      showToast("Student deleted!");
      setDeleteId(null);
    }
  };

  const exportCSV = () => {
    const escapeCSV = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csv = [
      "Name,Roll,Batch,Phone,Email,Fee Status,Attendance",
      ...students.map(
        (s) =>
          `${escapeCSV(s.name)},${escapeCSV(s.roll)},${escapeCSV(s.batch)},${escapeCSV(s.phone)},${escapeCSV(s.email)},${escapeCSV(s.feeStatus)},${escapeCSV(s.attendance)}`,
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students.csv";
    a.click();
    showToast("Exported to CSV!");
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            Student Directory
          </h2>
          <p className="text-slate-500 text-sm">{students.length} students</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/30">
          <Plus className="w-4 h-4" /> Add Student
        </button>
      </div>

      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-xl border shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterBatch}
          onChange={(e) => setFilterBatch(e.target.value)}
          className="px-4 py-2 border rounded-lg text-sm">
          {batches.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 px-4 py-2 border rounded-lg text-sm font-medium hover:bg-slate-50">
          <Download className="w-4 h-4" /> Export
        </button>
      </div>

      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 border-b">
            <tr>
              <th className="px-6 py-4">Student</th>
              <th className="px-6 py-4">Contact</th>
              <th className="px-6 py-4">Batch</th>
              <th className="px-6 py-4">Fee</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-6 py-12 text-center text-slate-400">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p className="font-medium">No students found</p>
                  <p className="text-sm">Add a student to get started.</p>
                </td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-800">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.roll}</p>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-600">
                    <div className="flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {s.phone}
                    </div>
                    <div className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {s.email}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                      {s.batch}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-bold ${s.feeStatus === "Paid" ? "bg-green-100 text-green-700" : s.feeStatus === "Pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>
                      {s.feeStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 flex gap-2">
                    <button
                      onClick={() => openEdit(s)}
                      className="p-2 hover:bg-indigo-50 rounded-lg text-slate-400 hover:text-indigo-600">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteId(s.id)}
                      className="p-2 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editStudent ? "Edit Student" : "Add Student"}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Full Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Roll Number
            </label>
            <input
              value={form.roll}
              onChange={(e) => setForm({ ...form, roll: e.target.value })}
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
              <option>Foundation</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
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
              {editStudent ? "Update" : "Add"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Delete Student">
        <p className="text-slate-600 mb-6">
          Are you sure you want to delete this student? This action cannot be
          undone.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => setDeleteId(null)}
            className="flex-1 px-4 py-2 border rounded-lg">
            Cancel
          </button>
          <button
            onClick={handleDelete}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700">
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
