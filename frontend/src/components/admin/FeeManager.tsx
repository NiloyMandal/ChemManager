"use client";

import React, { useCallback, useState } from "react";
import {
  Wallet,
  Clock,
  AlertCircle,
  Search,
  ArrowUpDown,
  BellRing,
  PlusCircle,
  FileText,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { Modal } from "./Modals";
import { FeeRecord } from "@/app/admin/types";

type SortKey = "name" | "due" | "status" | "lastPayment";
type SortDir = "asc" | "desc";

function sortFees(fees: FeeRecord[], key: SortKey, dir: SortDir): FeeRecord[] {
  return [...fees].sort((a, b) => {
    let av: string | number = a[key];
    let bv: string | number = b[key];
    if (key === "due" || key === "lastPayment") {
      av = key === "due" ? a.due : new Date(a.lastPayment).getTime();
      bv = key === "due" ? b.due : new Date(b.lastPayment).getTime();
    }
    if (av < bv) return dir === "asc" ? -1 : 1;
    if (av > bv) return dir === "asc" ? 1 : -1;
    return 0;
  });
}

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
  const [modalOpen, setModalOpen] = useState(false);
  const [remindModalOpen, setRemindModalOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<FeeRecord | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [createFeeForm, setCreateFeeForm] = useState({
    studentId: "",
    totalAmount: "",
    dueDate: "",
  });
  const [feeSummary, setFeeSummary] = useState<{
    total_assigned: number;
    total_collected: number;
    total_outstanding: number;
    paid_count: number;
    partial_count: number;
    unpaid_count: number;
  } | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [feeDetail, setFeeDetail] = useState<{
    fee_id?: number;
    total_amount?: number;
    paid_amount?: number;
    status?: string;
    due_date?: string;
    payments?: Array<{
      payment_id: number;
      amount: number;
      paid_at: string;
      recorded_by: number;
    }>;
  } | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const filtered = sortFees(
    fees.filter(
      (f) =>
        (filter === "All" || f.status === filter) &&
        f.name.toLowerCase().includes(search.toLowerCase()),
    ),
    sortKey,
    sortDir,
  );

  const totalCollected = fees.reduce((a, f) => a + f.paid, 0);
  const totalDue = fees.reduce((a, f) => a + f.due, 0);
  const overdueCount = fees.filter((f) => f.status === "Overdue").length;

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const res = await fetch("/backend/api/fees/summary", {
        headers: {
          Authorization: `Bearer ${session?.user?.token}`,
        },
      });

      if (res.ok) {
        setFeeSummary(await res.json());
        setSummaryLoading(false);
        return;
      }
    } catch {}

    const paidCount = fees.filter((f) => f.status === "Paid").length;
    const partialCount = fees.filter((f) => f.status === "Pending").length;
    const unpaidCount = fees.filter((f) => f.status === "Overdue").length;
    setFeeSummary({
      total_assigned: fees.reduce((a, f) => a + f.amount, 0),
      total_collected: totalCollected,
      total_outstanding: totalDue,
      paid_count: paidCount,
      partial_count: partialCount,
      unpaid_count: unpaidCount,
    });
    setSummaryLoading(false);
  }, [session?.user?.token, fees, totalCollected, totalDue]);

  const createFeeRecord = async () => {
    const studentId = Number(createFeeForm.studentId);
    const totalAmount = Number(createFeeForm.totalAmount);

    if (!studentId || !totalAmount) return;

    setCreateLoading(true);
    try {
      const res = await fetch("/backend/api/fees", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.user?.token}`,
        },
        body: JSON.stringify({
          student_id: studentId,
          total_amount: totalAmount,
          due_date: createFeeForm.dueDate || null,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(`Error: ${err.message ?? res.status}`);
        setCreateLoading(false);
        return;
      }

      const createdDate = new Date().toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      setFees((prev) => [
        {
          id: Date.now(),
          name: `Student #${studentId}`,
          roll: `STU-${String(studentId).padStart(4, "0")}`,
          amount: totalAmount,
          paid: 0,
          due: totalAmount,
          status: "Overdue",
          lastPayment: createdDate,
        },
        ...prev,
      ]);

      setCreateFeeForm({ studentId: "", totalAmount: "", dueDate: "" });
      showToast("✅ Fee record created");
      loadSummary();
    } catch {
      showToast("Network error — could not create fee record.");
    } finally {
      setCreateLoading(false);
    }
  };

  const viewFeeDetails = async (fee: FeeRecord) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setFeeDetail(null);

    try {
      const res = await fetch(`/backend/api/fees/${fee.id}`, {
        headers: { Authorization: `Bearer ${session?.user?.token}` },
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(`Error: ${err.message ?? res.status}`);
        return;
      }

      setFeeDetail(await res.json());
    } catch {
      showToast("Failed to fetch fee details");
    } finally {
      setDetailLoading(false);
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
        setPaymentLoading(false);
        return;
      }

      const data = await res.json();
      // Update local state from backend response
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
                      ? "Pending"
                      : "Overdue",
                lastPayment: new Date().toLocaleDateString("en-IN", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }),
              }
            : f,
        ),
      );
      showToast(`✅ Payment of ₹${amount.toLocaleString()} saved to server!`);
      setModalOpen(false);
    } catch {
      showToast("Network error — could not record payment.");
    } finally {
      setPaymentLoading(false);
    }
  };

  const overdueStudents = fees.filter((f) => f.status === "Overdue");

  React.useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const SortIcon = ({ col }: { col: SortKey }) => (
    <ArrowUpDown
      className={`w-3 h-3 inline ml-1 ${sortKey === col ? "text-indigo-600" : "text-slate-300"}`}
    />
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-2xl font-bold text-slate-800">Fee Management</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {overdueStudents.length > 0 && (
            <button
              onClick={() => setRemindModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-bold hover:bg-red-100 transition-colors">
              <BellRing className="w-4 h-4" />
              Remind All Overdue ({overdueStudents.length})
            </button>
          )}
          <button
            onClick={createFeeRecord}
            disabled={
              createLoading ||
              !createFeeForm.studentId ||
              !createFeeForm.totalAmount
            }
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border border-indigo-600 rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors">
            <PlusCircle className="w-4 h-4" />
            {createLoading ? "Creating..." : "Create Fee"}
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border shadow-sm grid md:grid-cols-3 gap-3">
        <input
          type="number"
          value={createFeeForm.studentId}
          onChange={(e) =>
            setCreateFeeForm((f) => ({ ...f, studentId: e.target.value }))
          }
          placeholder="Student ID"
          className="px-3 py-2 border rounded-lg text-sm"
        />
        <input
          type="number"
          value={createFeeForm.totalAmount}
          onChange={(e) =>
            setCreateFeeForm((f) => ({ ...f, totalAmount: e.target.value }))
          }
          placeholder="Total Amount"
          className="px-3 py-2 border rounded-lg text-sm"
        />
        <input
          type="date"
          value={createFeeForm.dueDate}
          onChange={(e) =>
            setCreateFeeForm((f) => ({ ...f, dueDate: e.target.value }))
          }
          className="px-3 py-2 border rounded-lg text-sm"
        />
      </div>

      <div className="bg-white p-4 rounded-xl border shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-slate-800">Financial Summary</h3>
          {summaryLoading && (
            <span className="text-xs text-slate-400">Updating...</span>
          )}
        </div>
        <div className="grid md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-slate-500">Assigned</p>
            <p className="font-bold text-slate-800">
              ₹ {(feeSummary?.total_assigned ?? 0).toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Collected</p>
            <p className="font-bold text-emerald-700">
              ₹ {(feeSummary?.total_collected ?? 0).toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Outstanding</p>
            <p className="font-bold text-red-700">
              ₹ {(feeSummary?.total_outstanding ?? 0).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-4 text-xs text-slate-500 mt-3">
          <p>Paid: {feeSummary?.paid_count ?? 0}</p>
          <p>Partial: {feeSummary?.partial_count ?? 0}</p>
          <p>Unpaid: {feeSummary?.unpaid_count ?? 0}</p>
        </div>
      </div>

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
            ₹ {(totalCollected / 1000).toFixed(0)}K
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
            ₹ {(totalDue / 1000).toFixed(0)}K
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

      {/* Search + Filter row */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search student name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex gap-2">
          {["All", "Paid", "Pending", "Overdue"].map((f) => (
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
              <th
                className="px-6 py-4 cursor-pointer hover:text-slate-700 select-none"
                onClick={() => handleSort("name")}>
                Student <SortIcon col="name" />
              </th>
              <th className="px-6 py-4">Total</th>
              <th className="px-6 py-4">Paid</th>
              <th
                className="px-6 py-4 cursor-pointer hover:text-slate-700 select-none"
                onClick={() => handleSort("due")}>
                Due <SortIcon col="due" />
              </th>
              <th
                className="px-6 py-4 cursor-pointer hover:text-slate-700 select-none"
                onClick={() => handleSort("status")}>
                Status <SortIcon col="status" />
              </th>
              <th
                className="px-6 py-4 cursor-pointer hover:text-slate-700 select-none"
                onClick={() => handleSort("lastPayment")}>
                Last Payment <SortIcon col="lastPayment" />
              </th>
              <th className="px-6 py-4">Action</th>
              <th className="px-6 py-4">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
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
                  <td className="px-6 py-4">
                    <button
                      onClick={() => viewFeeDetails(f)}
                      className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-200 inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      View
                    </button>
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
              <label className="block text-sm font-medium mb-1">
                Payment Amount (₹)
              </label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="Enter amount"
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
                onClick={recordPayment}
                disabled={paymentLoading}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed">
                {paymentLoading ? "Saving…" : "Record Payment"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Fee Details">
        {detailLoading ? (
          <div className="py-6 text-sm text-slate-400">Loading details...</div>
        ) : !feeDetail ? (
          <div className="py-6 text-sm text-slate-500">
            No details available.
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 text-slate-600">
              <p>
                <span className="font-semibold text-slate-800">Fee ID:</span>{" "}
                {feeDetail.fee_id ?? "-"}
              </p>
              <p>
                <span className="font-semibold text-slate-800">Status:</span>{" "}
                {feeDetail.status ?? "-"}
              </p>
              <p>
                <span className="font-semibold text-slate-800">Total:</span> ₹
                {(feeDetail.total_amount ?? 0).toLocaleString()}
              </p>
              <p>
                <span className="font-semibold text-slate-800">Paid:</span> ₹
                {(feeDetail.paid_amount ?? 0).toLocaleString()}
              </p>
            </div>

            <div>
              <p className="font-semibold text-slate-800 mb-2">
                Payment History
              </p>
              {!feeDetail.payments || feeDetail.payments.length === 0 ? (
                <p className="text-slate-500">No payments recorded yet.</p>
              ) : (
                <ul className="divide-y border rounded-lg max-h-48 overflow-auto">
                  {feeDetail.payments.map((payment) => (
                    <li
                      key={payment.payment_id}
                      className="px-3 py-2 flex justify-between items-center">
                      <span>
                        ₹{payment.amount.toLocaleString()} · by #
                        {payment.recorded_by}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(payment.paid_at).toLocaleString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Remind All Overdue Modal */}
      <Modal
        isOpen={remindModalOpen}
        onClose={() => setRemindModalOpen(false)}
        title="Send Fee Reminders">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            The following{" "}
            <span className="font-bold text-red-600">
              {overdueStudents.length}
            </span>{" "}
            student(s) have overdue fees. A reminder will be sent to each:
          </p>
          <ul className="max-h-48 overflow-y-auto divide-y border rounded-lg">
            {overdueStudents.map((f) => (
              <li
                key={f.id}
                className="flex justify-between items-center px-4 py-2.5 text-sm">
                <span className="font-medium text-slate-800">{f.name}</span>
                <span className="text-red-600 font-bold">
                  ₹{f.due.toLocaleString()} due
                </span>
              </li>
            ))}
          </ul>
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setRemindModalOpen(false)}
              className="flex-1 px-4 py-2 border rounded-lg font-medium">
              Cancel
            </button>
            <button
              onClick={() => {
                setRemindModalOpen(false);
                showToast(
                  `📣 Reminders queued for ${overdueStudents.length} student(s)!`,
                );
              }}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700">
              Send Reminders
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
