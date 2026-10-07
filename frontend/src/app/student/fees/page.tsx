"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  Loader2,
  CreditCard,
  Receipt,
  AlertCircle,
  CheckCircle,
  X,
} from "lucide-react";

interface FeeRecord {
  fee_id: number;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  due_date: string | null;
  status: string;
  is_overdue: boolean;
  created_at: string;
}

export default function StudentFeePage() {
  const { status } = useSession();
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payment modal state
  const [payingFee, setPayingFee] = useState<FeeRecord | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [payProcessing, setPayProcessing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchFees = useCallback(async () => {
    try {
      const res = await fetch("/api/backend/fees/my");
      if (!res.ok) throw new Error("Failed to load fees");
      const data = await res.json();
      setFees(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not load fee records.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    if (status !== "authenticated") {
      setIsLoading(false);
      return;
    }
    fetchFees();
  }, [status, fetchFees]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function openPayModal(fee: FeeRecord) {
    setPayingFee(fee);
    setPayAmount("");
    setPayError(null);
  }

  function closePayModal() {
    setPayingFee(null);
    setPayAmount("");
    setPayError(null);
  }

  async function submitPayment() {
    if (!payingFee) return;
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount <= 0) {
      setPayError("Enter a valid amount greater than 0.");
      return;
    }
    const remaining = payingFee.total_amount - payingFee.paid_amount;
    if (amount > remaining) {
      setPayError(`Amount exceeds remaining balance of ₹${remaining.toLocaleString()}.`);
      return;
    }

    setPayProcessing(true);
    setPayError(null);
    try {
      const res = await fetch(`/api/backend/fees/${payingFee.fee_id}/pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || "Payment failed");
      }
      setToast(`Payment of ₹${amount.toLocaleString()} recorded successfully!`);
      closePayModal();
      await fetchFees();
    } catch (err: unknown) {
      setPayError(err instanceof Error ? err.message : "Payment failed. Please try again.");
    } finally {
      setPayProcessing(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p>Loading your fee records...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">
          <p className="font-bold">Error</p>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  const totalAmount = fees.reduce((a, f) => a + f.total_amount, 0);
  const totalPaid = fees.reduce((a, f) => a + f.paid_amount, 0);
  const totalDue = totalAmount - totalPaid;
  const progressPct =
    totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0;
  const hasOverdue = fees.some((f) => f.is_overdue);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-8 font-sans">
      {/* Toast notification */}
      {toast && (
        <div className="fixed top-6 right-6 z-[100] flex items-center gap-3 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2">
          <CheckCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{toast}</span>
        </div>
      )}

      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Fee Management</h1>
        <p className="text-slate-500 mt-2">
          Track your fee payments, outstanding balances, and make payments.
        </p>
      </div>

      {hasOverdue && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl w-full">
          <AlertCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-red-800 text-lg">Payment Overdue</h3>
            <p className="text-red-600 mt-1">
              You have one or more fee records that are past their due date.
              Please make your payment as soon as possible.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl p-6 border shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-slate-50 text-slate-500 rounded-xl flex items-center justify-center">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 uppercase">
                Total Fees
              </p>
              <p className="text-2xl font-bold text-slate-800">
                ₹{totalAmount.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border shadow-sm border-emerald-100">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-emerald-600 uppercase">
                Total Paid
              </p>
              <p className="text-2xl font-bold text-slate-800">
                ₹{totalPaid.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        <div
          className={`bg-white rounded-2xl p-6 border shadow-sm ${totalDue > 0 ? "border-amber-200 shadow-amber-100" : ""}`}>
          <div className="flex items-center gap-4 mb-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${totalDue > 0 ? "bg-amber-50 text-amber-500" : "bg-slate-50 text-slate-400"}`}>
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <p
                className={`text-sm font-medium uppercase ${totalDue > 0 ? "text-amber-600" : "text-slate-500"}`}>
                Total Due
              </p>
              <p className="text-2xl font-bold text-slate-800">
                ₹{totalDue.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border shadow-sm">
        <div className="flex justify-between text-sm mb-3">
          <span className="font-bold text-slate-700">Payment Progress</span>
          <span className="font-bold text-indigo-600">{progressPct}% Paid</span>
        </div>
        <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-1000"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {fees.length === 0 ? (
        <div className="bg-white border rounded-2xl p-12 text-center text-slate-500">
          <Receipt className="w-12 h-12 mx-auto mb-4 text-slate-300" />
          <p className="text-lg font-medium">No fee records found.</p>
          <p className="mt-1">
            Records will appear here once your fees are assigned.
          </p>
        </div>
      ) : (
        <div className="bg-white border rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 border-b uppercase text-xs font-bold">
              <tr>
                <th className="px-6 py-4">Total Amount</th>
                <th className="px-6 py-4">Paid Amount</th>
                <th className="px-6 py-4">Remaining</th>
                <th className="px-6 py-4">Due Target</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fees.map((f) => {
                const isOverdue = f.is_overdue;
                const remaining = f.total_amount - f.paid_amount;
                const dt = f.due_date
                  ? new Date(f.due_date).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      timeZone: "Asia/Kolkata",
                    })
                  : "No strict due date";
                return (
                  <tr key={f.fee_id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-4 font-bold text-slate-800">
                      ₹{f.total_amount.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-emerald-600 font-medium tracking-wide">
                      ₹{f.paid_amount.toLocaleString()}
                    </td>
                    <td className={`px-6 py-4 font-medium ${remaining > 0 ? "text-amber-600" : "text-slate-400"}`}>
                      ₹{remaining.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-slate-600">{dt}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold tracking-wider uppercase ${
                          f.status === "paid"
                            ? "bg-emerald-100 text-emerald-700"
                            : f.status === "partial"
                              ? "bg-amber-100 text-amber-700"
                              : isOverdue
                                ? "bg-red-100 text-red-700"
                                : "bg-slate-100 text-slate-700"
                        }`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {f.status !== "paid" && (
                        <button
                          onClick={() => openPayModal(f)}
                          className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors">
                          Pay Now
                        </button>
                      )}
                      {f.status === "paid" && (
                        <span className="flex items-center gap-1.5 text-emerald-600 text-xs font-medium">
                          <CheckCircle className="w-4 h-4" /> Cleared
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Payment Modal */}
      {payingFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-5">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Make Payment</h2>
              <button
                onClick={closePayModal}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Total Fee</span>
                <span className="font-bold text-slate-800">₹{payingFee.total_amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Already Paid</span>
                <span className="font-medium text-emerald-600">₹{payingFee.paid_amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Remaining Balance</span>
                <span className="font-bold text-amber-600">
                  ₹{(payingFee.total_amount - payingFee.paid_amount).toLocaleString()}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Payment Amount (₹)
              </label>
              <input
                type="number"
                min="1"
                max={payingFee.total_amount - payingFee.paid_amount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-slate-800"
              />
            </div>

            {/* Quick amount buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => setPayAmount(String(payingFee.total_amount - payingFee.paid_amount))}
                className="flex-1 px-3 py-2 text-xs font-bold border border-indigo-200 text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors">
                Pay Full (₹{(payingFee.total_amount - payingFee.paid_amount).toLocaleString()})
              </button>
              <button
                onClick={() =>
                  setPayAmount(String(Math.round((payingFee.total_amount - payingFee.paid_amount) / 2)))
                }
                className="flex-1 px-3 py-2 text-xs font-bold border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors">
                Pay Half (₹{Math.round((payingFee.total_amount - payingFee.paid_amount) / 2).toLocaleString()})
              </button>
            </div>

            {payError && (
              <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 p-3 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            <button
              onClick={submitPayment}
              disabled={payProcessing || !payAmount}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
              {payProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" /> Confirm Payment
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
