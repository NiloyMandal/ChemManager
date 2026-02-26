"use client";

import React, { useState } from "react";
import { Wallet, Clock, AlertCircle } from "lucide-react";
import { Modal } from "./Modals";
import { FeeRecord } from "@/app/admin/types";

export default function FeeManager({
  fees,
  setFees,
  showToast,
}: {
  fees: FeeRecord[];
  setFees: React.Dispatch<React.SetStateAction<FeeRecord[]>>;
  showToast: (m: string) => void;
}) {
  const [filter, setFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<FeeRecord | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");

  const filtered =
    filter === "All" ? fees : fees.filter((f) => f.status === filter);
  const totalCollected = fees.reduce((a, f) => a + f.paid, 0);
  const totalDue = fees.reduce((a, f) => a + f.due, 0);

  const openPayment = (f: FeeRecord) => {
    setSelectedFee(f);
    setPaymentAmount("");
    setModalOpen(true);
  };

  const recordPayment = () => {
    const amount = parseInt(paymentAmount);
    if (!selectedFee || !amount || amount <= 0) return;
    setFees((prev) =>
      prev.map((f) =>
        f.id === selectedFee.id
          ? {
              ...f,
              paid: f.paid + amount,
              due: Math.max(0, f.due - amount),
              status: f.due - amount <= 0 ? "Paid" : "Pending",
              lastPayment: new Date().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
            }
          : f,
      ),
    );
    showToast(`Payment of ₹${amount.toLocaleString()} recorded!`);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">Fee Management</h2>
      </div>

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
            {fees.filter((f) => f.status === "Overdue").length}
          </h3>
        </div>
      </div>

      <div className="flex gap-2">
        {["All", "Paid", "Pending", "Overdue"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-bold ${filter === f ? "bg-indigo-600 text-white" : "bg-white border text-slate-600 hover:bg-slate-50"}`}>
            {f}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 border-b">
            <tr>
              <th className="px-6 py-4">Student</th>
              <th className="px-6 py-4">Total</th>
              <th className="px-6 py-4">Paid</th>
              <th className="px-6 py-4">Due</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((f) => (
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
                    className={`px-2 py-1 rounded-full text-xs font-bold ${f.status === "Paid" ? "bg-green-100 text-green-700" : f.status === "Pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>
                    {f.status}
                  </span>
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
            ))}
          </tbody>
        </table>
      </div>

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
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold">
                Record Payment
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
