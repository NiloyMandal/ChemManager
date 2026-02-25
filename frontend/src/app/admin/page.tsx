"use client";

import React, { useState, useCallback, ReactElement, useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import { AlertCircle, Loader2 } from "lucide-react";

import {
  LayoutDashboard,
  Users,
  CreditCard,
  Calendar,
  Settings,
  LogOut,
  Bell,
} from "lucide-react";

// Shared Types
import { Student, ClassItem, FeeRecord, BackendFee } from "./types";

// Extracted Modules
import { Toast } from "@/components/admin/Modals";
import FeeManager from "@/components/admin/FeeManager";
import { OverviewModule } from "./OverviewModule";
import { StudentsModule } from "./StudentsModule";
import { ScheduleModule } from "./ScheduleModule";
import { SettingsModule } from "./SettingsModule";

// ============================================
// MAIN DASHBOARD
// ============================================

export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState("Overview");
  const [students, setStudents] = useState<Student[]>([]);
  const [schedule, setSchedule] = useState<
    { id: number; day: string; classes: ClassItem[] }[]
  >([
    { id: 1, day: "Monday", classes: [] },
    { id: 2, day: "Tuesday", classes: [] },
    { id: 3, day: "Wednesday", classes: [] },
    { id: 4, day: "Thursday", classes: [] },
    { id: 5, day: "Friday", classes: [] },
    { id: 6, day: "Saturday", classes: [] },
  ]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [toast, setToast] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const handleCloseToast = useCallback(() => setToast(""), []);
  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    async function loadData() {
      if (status === "loading") return;
      if (!session?.user?.token) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setFetchError(null);

      try {
        const res = await fetch("/backend/api/fees/all", {
          headers: { Authorization: `Bearer ${session.user.token}` },
        });

        if (!res.ok) {
          setFetchError(
            `Server returned ${res.status}. Data may be unavailable.`,
          );
          setIsLoading(false);
          return;
        }

        const rawFees: BackendFee[] = await res.json();

        // Map backend fees to frontend shape
        const mappedFees: FeeRecord[] = rawFees.map((f) => ({
          id: f.fee_id,
          name: f.student_name,
          roll: `STU-00${f.student_id}`, // Mock roll
          amount: f.total_amount,
          paid: f.paid_amount,
          due: f.total_amount - f.paid_amount,
          status: f.status.charAt(0).toUpperCase() + f.status.slice(1),
          lastPayment: new Date(f.created_at).toLocaleDateString(),
        }));

        setFees(mappedFees);

        // Derive unique students from fees
        const uniqueStudents = new Map<number, Student>();
        rawFees.forEach((f) => {
          if (!uniqueStudents.has(f.student_id)) {
            uniqueStudents.set(f.student_id, {
              id: f.student_id,
              name: f.student_name,
              roll: `STU-00${f.student_id}`,
              batch: "Batch 2026",
              phone: "N/A",
              email: "N/A",
              feeStatus: f.status.charAt(0).toUpperCase() + f.status.slice(1),
              attendance: "N/A",
            });
          }
        });
        setStudents(Array.from(uniqueStudents.values()));
      } catch (err) {
        console.error("Failed to load backend data", err);
        setFetchError(
          "Could not connect to the server. Please check that the backend is running.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [session?.user?.token, status]);

  return (
    <>
      <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-slate-900 text-slate-300 flex-col hidden md:flex shrink-0">
          <div className="p-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
                C
              </span>
              ChemMastery
            </h2>
            <p className="text-xs text-slate-500 uppercase mt-1 pl-10">
              Admin Console
            </p>
          </div>
          <nav className="flex-1 px-4 space-y-2">
            {[
              { icon: <LayoutDashboard />, label: "Overview" },
              { icon: <Users />, label: "Students" },
              { icon: <Calendar />, label: "Schedule" },
              { icon: <CreditCard />, label: "Fee Manager" },
              { icon: <Settings />, label: "Settings" },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => setActiveTab(item.label)}
                className={`flex items-center gap-3 px-4 py-3 w-full rounded-xl text-sm font-medium transition-all ${activeTab === item.label ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
                {React.cloneElement(item.icon as ReactElement, {
                  className: "w-5 h-5",
                })}{" "}
                {item.label}
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-slate-800">
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              aria-label="Sign Out"
              className="flex items-center gap-3 px-4 py-2 text-sm text-red-400 hover:text-red-300 w-full">
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="bg-white border-b h-16 flex items-center justify-between px-8 shrink-0">
            <h1 className="text-xl font-bold text-slate-800">{activeTab}</h1>
            <div className="flex items-center gap-4">
              <button
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-full relative"
                aria-label="Notifications">
                <Bell className="w-5 h-5" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
              </button>
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-sm">
                AD
              </div>
            </div>
          </header>
          <div className="flex-1 overflow-auto p-4 md:p-8">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="text-sm font-medium">Loading dashboard data…</p>
              </div>
            ) : fetchError ? (
              <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{fetchError}</p>
              </div>
            ) : (
              <>
                {activeTab === "Overview" && (
                  <OverviewModule students={students} fees={fees} />
                )}
                {activeTab === "Students" && (
                  <StudentsModule
                    students={students}
                    setStudents={setStudents}
                    showToast={showToast}
                  />
                )}
                {activeTab === "Schedule" && (
                  <ScheduleModule
                    schedule={schedule}
                    setSchedule={setSchedule}
                    showToast={showToast}
                  />
                )}
                {activeTab === "Fee Manager" && (
                  <FeeManager
                    fees={fees}
                    setFees={setFees}
                    showToast={showToast}
                  />
                )}
                {activeTab === "Settings" && (
                  <SettingsModule showToast={showToast} />
                )}
              </>
            )}
          </div>
        </main>
        {toast && <Toast message={toast} onClose={handleCloseToast} />}
      </div>
    </>
  );
}
