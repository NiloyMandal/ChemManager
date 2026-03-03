"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Loader2, CreditCard, Receipt, AlertCircle } from "lucide-react";

interface FeeRecord {
  fee_id: number;
  total_amount: number;
  paid_amount: number;
  due_date: string | null;
  status: string;
  created_at: string;
}

export default function StudentFeePage() {
  const { data: session, status } = useSession();
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchFees() {
      if (status === "loading") return;
      if (!session?.user?.token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await fetch("/backend/api/fees/my", {
          headers: { Authorization: `Bearer ${session.user.token}` },
        });

        if (!res.ok) {
          throw new Error(`Failed to load fees: ${res.status}`);
        }

        const data = await res.json();
        setFees(Array.isArray(data) ? data : []);
      } catch (err) {
        setError("Could not load fee records.");
      } finally {
        setIsLoading(false);
      }
    }

    fetchFees();
  }, [session?.user?.token, status]);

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
  const hasOverdue = fees.some((f) => f.status === "overdue");

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-8 font-sans">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Fee Status</h1>
        <p className="text-slate-500 mt-2">
          Track your fee payments and outstanding balances.
        </p>
      </div>

      {hasOverdue && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl w-full">
          <AlertCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-red-800 text-lg">Payment Overdue</h3>
            <p className="text-red-600 mt-1">
              You have one or more fee records that are past their due date.
              Please contact administration as soon as possible.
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
                <th className="px-6 py-4">Due Target</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fees.map((f) => {
                const isOverdue = f.status === "overdue";
                const dt = f.due_date
                  ? new Date(f.due_date).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
