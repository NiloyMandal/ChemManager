"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Wallet, Clock, AlertCircle, Search, PlusCircle } from "lucide-react";
import { useSession } from "next-auth/react";
import { Modal } from "./Modals";
import { FeeRecord } from "@/app/admin/types";

type StudentOption = { id: number; name: string; email: string };

export default function FeeManager({
  fees,
  setFees,
  showToast,
}: {
  fees: FeeRecord[];
  setFees: React.Dispatch<React.SetStateAction<FeeRecord[]>>;
  showToast: (m: string) => void;
}) {
  const { data: session } = useSession();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  // Student search for create-fee form
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(
    null,
  );
  const [showDropdown, setShowDropdown] = useState(false);

  // Create fee form
  const [totalAmount, setTotalAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [createLoading, setCreateLoading] = useState(false);

  // Payment modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<FeeRecord | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);

  const totalCollected = fees.reduce((a, f) => a + f.paid, 0);
  const totalDue = fees.reduce((a, f) => a + f.due, 0);
  const overdueCount = fees.filter((f) => f.status === "Overdue").length;

  // Load students for the dropdown
  useEffect(() => {
    if (!session?.user?.token) return;
    fetch("/backend/api/fees/students", {
      headers: { Authorization: `Bearer ${session.user.token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setStudents(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [session?.user?.token]);

  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(studentSearch.toLowerCase()),
  );

  const filtered = fees.filter(
    (f) =>
      (filter === "All" || f.status === filter) &&
      f.name.toLowerCase().includes(search.toLowerCase()),
  );

  const createFeeRecord = async () => {
    if (!selectedStudent || !totalAmount) return;
    setCreateLoading(true);
    try {
      const res = await fetch("/backend/api/fees", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.user?.token}`,
        },
        body: JSON.stringify({
          student_id: selectedStudent.id,
          total_amount: Number(totalAmount),
          due_date: dueDate || null,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(`Error: ${err.message ?? res.status}`);
        return;
      }

      const created = await res.json();

      setFees((prev) => [
        {
          id: created.fee_id,
          name: selectedStudent.name,
          roll: `STU-${String(selectedStudent.id).padStart(4, "0")}`,
          amount: Number(totalAmount),
          paid: 0,
          due: Number(totalAmount),
          status: "Unpaid",
          lastPayment: new Date().toLocaleDateString("en-IN", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        },
        ...prev,
      ]);

      setSelectedStudent(null);
      setStudentSearch("");
      setTotalAmount("");
      setDueDate("");
      showToast("✅ Fee record created");
    } catch {
      showToast("Network error — could not create fee record.");
    } finally {
      setCreateLoading(false);
    }
  };

  const openPayment = (f: FeeRecord) => {
    setSelectedFee(f);
    setPaymentAmount("");
    setModalOpen(true);
  };

  const recordPayment = async () => {
    const amount = Number(paymentAmount);
    if (!selectedFee || !Number.isFinite(amount) || amount <= 0) return;
    if (amount > selectedFee.due) {
      showToast("Amount exceeds outstanding balance");
      return;
    }

    setPaymentLoading(true);
    try {
      const res = await fetch(`/backend/api/fees/${selectedFee.id}/pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.user?.token}`,
        },
        body: JSON.stringify({ amount }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(`Error: ${err.message ?? res.status}`);
        return;
      }

      const data = await res.json();
      setFees((prev) =>
        prev.map((f) =>
          f.id === selectedFee.id
            ? {
                ...f,
                paid: data.total_paid ?? f.paid + amount,
                due: Math.max(
                  0,
                  f.amount - (data.total_paid ?? f.paid + amount),
                ),
                status:
                  data.status === "paid"
                    ? "Paid"
                    : data.status === "partial"
                      ? "Partial"
                      : "Unpaid",
                lastPayment: new Date().toLocaleDateString("en-IN", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }),
              }
            : f,
        ),
      );
      showToast(`✅ Payment of ₹${amount.toLocaleString()} recorded`);
      setModalOpen(false);
    } catch {
      showToast("Network error — could not record payment.");
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800">Fee Management</h2>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 bg-emerald-50 rounded-xl">
              <Wallet className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-sm text-slate-500">Total Collected</p>
          </div>
          <h3 className="text-3xl font-extrabold text-slate-800">
            ₹ {totalCollected.toLocaleString()}
          </h3>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 bg-amber-50 rounded-xl">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-sm text-slate-500">Pending Dues</p>
          </div>
          <h3 className="text-3xl font-extrabold text-slate-800">
            ₹ {totalDue.toLocaleString()}
          </h3>
        </div>
        <div className="bg-white p-6 rounded-2xl border shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 bg-red-50 rounded-xl">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-sm text-slate-500">Overdue</p>
          </div>
          <h3 className="text-3xl font-extrabold text-slate-800">
            {overdueCount}
          </h3>
        </div>
      </div>

      {/* Create Fee */}
      <div className="bg-white p-5 rounded-xl border shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-indigo-500" />
          Create Fee Record
        </h3>
        <div className="grid md:grid-cols-4 gap-3 items-end">
          {/* Student search dropdown */}
          <div className="relative">
            <label
              htmlFor="fee-student-search"
              className="block text-xs font-medium text-slate-500 mb-1">
              Student
            </label>
            <input
              id="fee-student-search"
              name="fee-student-search"
              type="text"
              placeholder="Search by name..."
              value={selectedStudent ? selectedStudent.name : studentSearch}
              onChange={(e) => {
                setStudentSearch(e.target.value);
                setSelectedStudent(null);
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            {showDropdown && !selectedStudent && studentSearch && (
              <ul className="absolute z-20 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-48 overflow-auto">
                {filteredStudents.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-slate-400">
                    No students found
                  </li>
                ) : (
                  filteredStudents.map((s) => (
                    <li
                      key={s.id}
                      onClick={() => {
                        setSelectedStudent(s);
                        setStudentSearch(s.name);
                        setShowDropdown(false);
                      }}
                      className="px-3 py-2 text-sm cursor-pointer hover:bg-indigo-50 flex justify-between items-center">
                      <span className="font-medium text-slate-800">
                        {s.name}
                      </span>
                      <span className="text-xs text-slate-400">{s.email}</span>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>

          <div>
            <label
              htmlFor="fee-total-amount"
              className="block text-xs font-medium text-slate-500 mb-1">
              Amount (₹)
            </label>
            <input
              id="fee-total-amount"
              name="fee-total-amount"
              type="number"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder="15000"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="fee-due-date"
              className="block text-xs font-medium text-slate-500 mb-1">
              Due Date
            </label>
            <input
              id="fee-due-date"
              name="fee-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <button
            onClick={createFeeRecord}
            disabled={createLoading || !selectedStudent || !totalAmount}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors">
            {createLoading ? "Creating..." : "Create"}
          </button>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            id="fee-search"
            name="fee-search"
            type="text"
            placeholder="Search student name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search fee records"
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div className="flex gap-2">
          {["All", "Paid", "Partial", "Unpaid", "Overdue"].map((f) => (
            <button
              key={f}
              aria-label={`Filter ${f}`}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
                filter === f
                  ? "bg-indigo-600 text-white"
                  : "bg-white border text-slate-600 hover:bg-slate-50"
              }`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 border-b">
            <tr>
              <th className="px-6 py-4">Student</th>
              <th className="px-6 py-4">Total</th>
              <th className="px-6 py-4">Paid</th>
              <th className="px-6 py-4">Due</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Last Payment</th>
              <th className="px-6 py-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-6 py-12 text-center text-slate-400">
                  <Wallet className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="font-medium">No records found</p>
                </td>
              </tr>
            ) : (
              filtered.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/50">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-800">{f.name}</p>
                    <p className="text-xs text-slate-500">{f.roll}</p>
                  </td>
                  <td className="px-6 py-4 font-bold">
                    ₹ {f.amount.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-emerald-600 font-bold">
                    ₹ {f.paid.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-red-600 font-bold">
                    ₹ {f.due.toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-bold ${
                        f.status === "Paid"
                          ? "bg-green-100 text-green-700"
                          : f.status === "Pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                      }`}>
                      {f.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-xs">
                    {f.lastPayment || "—"}
                  </td>
                  <td className="px-6 py-4">
                    {f.due > 0 && (
                      <button
                        onClick={() => openPayment(f)}
                        className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100">
                        Record Payment
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Payment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Payment">
        {selectedFee && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="font-bold text-slate-800">{selectedFee.name}</p>
              <p className="text-sm text-slate-500">
                Outstanding: ₹ {selectedFee.due.toLocaleString()}
              </p>
            </div>
            <div>
              <label
                htmlFor="payment-amount"
                className="block text-sm font-medium mb-1">
                Payment Amount (₹)
              </label>
              <input
                id="payment-amount"
                name="payment-amount"
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="flex gap-3 pt-4">
              <button
                onClick={() => setModalOpen(false)}
                className="flex-1 px-4 py-2 border rounded-lg font-medium">
                Cancel
              </button>
              <button
                onClick={recordPayment}
                disabled={paymentLoading}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed">
                {paymentLoading ? "Saving…" : "Record Payment"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
