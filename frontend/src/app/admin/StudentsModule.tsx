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
  Eye,
  X,
  GraduationCap,
  CheckCircle2,
  Clock,
  UserCircle,
} from "lucide-react";
import { Modal } from "@/components/admin/Modals";
import { Student, FeeRecord } from "./types";

type ParentOption = {
  id: number;
  name: string;
  email: string;
  phone: string;
};

export function StudentsModule({
  students,
  setStudents,
  showToast,
  fees = [],
  batches = [],
  token,
}: {
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  showToast: (m: string) => void;
  fees?: FeeRecord[];
  batches?: any[];
  token?: string;
}) {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [filterBatch, setFilterBatch] = useState("All");
  const [parentsList, setParentsList] = useState<ParentOption[]>([]);
  const [form, setForm] = useState({
    name: "",
    roll: "",
    batch: "",
    class_id: "" as number | string,
    phone: "",
    email: "",
    parent_id: "" as number | string,
  });

  // Fetch parents list on mount
  React.useEffect(() => {
    if (!token) return;
    fetch("/backend/api/students/parents", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setParentsList(Array.isArray(d) ? d : []))
      .catch(() => setParentsList([]));
  }, [token]);

  const batchList = ["All", ...(batches?.map((b) => b.class_name) ?? [])];
  const filtered = students.filter(
    (s) =>
      (filterBatch === "All" || s.batch === filterBatch) &&
      (s.name.toLowerCase().includes(search.toLowerCase()) ||
        (s.roll && s.roll.toLowerCase().includes(search.toLowerCase()))),
  );

  const openAdd = () => {
    setForm({
      name: "",
      roll: "",
      batch: "",
      class_id: "",
      phone: "",
      email: "",
      parent_id: "",
    });
    setEditStudent(null);
    setModalOpen(true);
  };
  const openEdit = (s: Student) => {
    setForm({
      name: s.name ?? "",
      roll: s.roll ?? "",
      batch: s.batch ?? "",
      class_id: s.class_id ?? "",
      phone: s.phone ?? "",
      email: s.email ?? "",
      parent_id: s.parent_id ?? "",
    });
    setEditStudent(s);
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.name) return;
    if (editStudent) {
      // API call to update student
      if (token) {
        try {
          const res = await fetch(`/backend/api/students/${editStudent.id}`, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name: form.name,
              roll_number: form.roll,
              phone: form.phone,
              class_id: form.class_id === "" ? null : Number(form.class_id),
              parent_id: form.parent_id === "" ? null : Number(form.parent_id),
            }),
          });
          if (res.ok) {
            // Re-fetch the updated student to get parent details
            const detailRes = await fetch(`/backend/api/students/${editStudent.id}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const updated = detailRes.ok ? await detailRes.json() : null;
            if (updated) {
              setStudents((prev) =>
                prev.map((s) =>
                  s.id === editStudent.id
                    ? {
                        ...s,
                        name: updated.name,
                        roll: updated.roll_number || s.roll,
                        roll_number: updated.roll_number,
                        phone: updated.phone,
                        class_id: updated.class_id,
                        batch: updated.class_name || "Unassigned",
                        parent_id: updated.parent_id,
                        parent_name: updated.parent_name,
                        parent_email: updated.parent_email,
                        parent_phone: updated.parent_phone,
                      }
                    : s,
                ),
              );
            }
            showToast("Student updated!");
          } else {
            showToast("Failed to update student");
          }
        } catch (err) {
          showToast("Error updating student");
        }
      }
    } else {
      // Add student logic (currently not implemented in backend, but keep frontend status)
      setStudents((prev) => [
        ...prev,
        {
          id: Date.now(),
          ...form,
          feeStatus: "Pending",
          attendance: "0%",
          class_id: null,
          class_name: null,
          roll_number: form.roll,
          parent_id: null,
          parent_name: null,
          parent_email: null,
          parent_phone: null,
        },
      ]);
      showToast("Student added (Local only)!");
    }
    setModalOpen(false);
  };

  const handleDelete = () => {
    // Use !== null to correctly handle id === 0
    if (deleteId !== null) {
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
    URL.revokeObjectURL(url);
    showToast("Exported to CSV!");
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            Student Directory
          </h2>
          <p className="text-slate-500 text-sm">
            {students.length} students enrolled
          </p>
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
            placeholder="Search by name or roll..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterBatch}
          onChange={(e) => setFilterBatch(e.target.value)}
          aria-label="Filter by batch"
          className="px-4 py-2 border rounded-lg text-sm">
          {batchList.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 px-4 py-2 border rounded-lg text-sm font-medium hover:bg-slate-50">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 border-b">
            <tr>
              <th className="px-6 py-4">Student</th>
              <th className="px-6 py-4">Contact</th>
              <th className="px-6 py-4">Batch</th>
              <th className="px-6 py-4">Parent</th>
              <th className="px-6 py-4">Attendance</th>
              <th className="px-6 py-4">Fee</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-6 py-12 text-center text-slate-400">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p className="font-medium">No students found</p>
                  <p className="text-sm">
                    {search || filterBatch !== "All"
                      ? "Try adjusting your filters."
                      : "Add a student to get started."}
                  </p>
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
                      {s.phone || "—"}
                    </div>
                    <div className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {s.email || "—"}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                      {s.batch}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {s.parent_name ? (
                      <div>
                        <p className="font-medium text-slate-700 text-xs">{s.parent_name}</p>
                        <p className="text-xs text-slate-400">{s.parent_phone || s.parent_email || ""}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-bold ${
                        s.attendance === "N/A" || s.attendance === "0%"
                          ? "bg-slate-100 text-slate-500"
                          : parseInt(s.attendance) >= 75
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                      }`}>
                      {s.attendance}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-bold ${
                        s.feeStatus === "Paid"
                          ? "bg-green-100 text-green-700"
                          : s.feeStatus === "Pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                      }`}>
                      {s.feeStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 flex gap-2">
                    <button
                      onClick={() => setProfileStudent(s)}
                      aria-label={`View profile of ${s.name}`}
                      className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEdit(s)}
                      aria-label={`Edit ${s.name}`}
                      className="p-2 hover:bg-indigo-50 rounded-lg text-slate-400 hover:text-indigo-600">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteId(s.id)}
                      aria-label={`Delete ${s.name}`}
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

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editStudent ? "Edit Student" : "Add Student"}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Full Name</label>
            <input
              id="studentName"
              name="studentName"
              value={form.name || ""}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Roll Number
            </label>
            <input
              id="rollNumber"
              name="rollNumber"
              value={form.roll || ""}
              onChange={(e) => setForm({ ...form, roll: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Batch</label>
            <select
              id="batchId"
              name="batchId"
              value={form.class_id || ""}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg">
              <option value="">Unassigned</option>
              {batches?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.class_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input
              id="phone"
              name="phone"
              value={form.phone || ""}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              id="studentEmail"
              name="studentEmail"
              value={form.email || ""}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Parent</label>
            <select
              id="parentId"
              name="parentId"
              value={form.parent_id ?? ""}
              onChange={(e) => setForm({ ...form, parent_id: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg">
              <option value="">— No parent —</option>
              {parentsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.email})
                </option>
              ))}
            </select>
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

      {/* Delete Confirm Modal */}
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

      {/* Student Profile Slide-In Panel */}
      {profileStudent && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="absolute inset-0 bg-black/30"
            onClick={() => setProfileStudent(null)}
          />
          <div className="relative z-50 w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="text-lg font-bold text-slate-800">
                Student Profile
              </h3>
              <button
                onClick={() => setProfileStudent(null)}
                className="p-2 hover:bg-slate-100 rounded-lg text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Avatar + Name */}
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-white flex items-center justify-center font-bold text-xl">
                  {profileStudent.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-xl font-bold text-slate-800">
                    {profileStudent.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {profileStudent.roll}
                  </p>
                </div>
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                    <GraduationCap className="w-3 h-3" /> Batch
                  </p>
                  <p className="font-bold text-slate-800 text-sm">
                    {profileStudent.batch}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-xs text-slate-400 mb-1">Attendance</p>
                  <p
                    className={`font-bold text-sm ${
                      profileStudent.attendance === "N/A" ||
                      profileStudent.attendance === "0%"
                        ? "text-slate-400"
                        : parseInt(profileStudent.attendance) >= 75
                          ? "text-green-600"
                          : "text-red-600"
                    }`}>
                    {profileStudent.attendance}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                    <Mail className="w-3 h-3" /> Email
                  </p>
                  <p className="font-medium text-slate-700 text-sm break-all">
                    {profileStudent.email || "—"}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Phone
                  </p>
                  <p className="font-medium text-slate-700 text-sm">
                    {profileStudent.phone || "—"}
                  </p>
                </div>
              </div>

              {/* Fee history */}
              <div>
                <h4 className="font-bold text-slate-700 mb-3">Parent / Guardian</h4>
                {profileStudent.parent_name ? (
                  <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <UserCircle className="w-4 h-4 text-indigo-500" />
                      <span className="font-medium text-slate-800 text-sm">{profileStudent.parent_name}</span>
                    </div>
                    {profileStudent.parent_email && (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Mail className="w-3 h-3" />
                        {profileStudent.parent_email}
                      </div>
                    )}
                    {profileStudent.parent_phone && (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Phone className="w-3 h-3" />
                        {profileStudent.parent_phone}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 italic">No parent linked.</p>
                )}
              </div>

              {/* Fee history */}
              <div>
                <h4 className="font-bold text-slate-700 mb-3">Fee Records</h4>
                {fees.filter((f) => f.name === profileStudent.name).length ===
                0 ? (
                  <p className="text-sm text-slate-400 italic">
                    No fee records found.
                  </p>
                ) : (
                  <ul className="divide-y border rounded-xl overflow-hidden">
                    {fees
                      .filter((f) => f.name === profileStudent.name)
                      .map((f) => (
                        <li
                          key={f.id}
                          className="px-4 py-3 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-medium text-slate-800">
                              ₹{f.amount.toLocaleString()}
                            </p>
                            <p className="text-xs text-slate-400">
                              Paid: ₹{f.paid.toLocaleString()} · Due: ₹
                              {f.due.toLocaleString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {f.status === "Paid" ? (
                              <CheckCircle2 className="w-4 h-4 text-green-500" />
                            ) : (
                              <Clock className="w-4 h-4 text-amber-500" />
                            )}
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                                f.status === "Paid"
                                  ? "bg-green-100 text-green-700"
                                  : f.status === "Pending"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-red-100 text-red-700"
                              }`}>
                              {f.status}
                            </span>
                          </div>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
