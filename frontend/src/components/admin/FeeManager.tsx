"use client";

import React, { useState } from "react";
import {
  Wallet,
  Clock,
  AlertCircle,
  Search,
  ArrowUpDown,
  BellRing,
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

  const openPayment = (f: FeeRecord) => {
    setSelectedFee(f);
    setPaymentAmount("");
    setModalOpen(true);
  };

  const recordPayment = async () => {
    const amount = parseInt(paymentAmount);
    if (!selectedFee || !amount || amount <= 0) return;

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

  const SortIcon = ({ col }: { col: SortKey }) => (
    <ArrowUpDown
      className={`w-3 h-3 inline ml-1 ${sortKey === col ? "text-indigo-600" : "text-slate-300"}`}
    />
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-2xl font-bold text-slate-800">Fee Management</h2>
        {overdueStudents.length > 0 && (
          <button
            onClick={() => setRemindModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-bold hover:bg-red-100 transition-colors">
            <BellRing className="w-4 h-4" />
            Remind All Overdue ({overdueStudents.length})
          </button>
        )}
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
