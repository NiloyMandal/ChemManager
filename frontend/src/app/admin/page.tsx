"use client";

import React, { useState, useCallback, ReactElement, useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import { AlertCircle, Loader2, Menu, X } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Calendar,
  Settings,
  LogOut,
  Bell,
  ClipboardCheck,
  Megaphone,
  MessageCircleQuestion,
  CalendarClock,
  Cuboid,
  ClipboardList,
  BookOpen,
} from "lucide-react";

import { Student, ClassItem, FeeRecord, BackendFee, Batch } from "./types";
import { Toast } from "@/components/admin/Modals";
import FeeManager from "@/components/admin/FeeManager";
import GlobalSearch from "@/components/admin/GlobalSearch";
import { OverviewModule } from "./OverviewModule";
import { StudentsModule } from "./StudentsModule";
import { ScheduleModule } from "./ScheduleModule";
import { SettingsModule } from "./SettingsModule";
import { AttendanceModule } from "./AttendanceModule";
import { AnnouncementsModule } from "./AnnouncementsModule";
import { DoubtsModule } from "./DoubtsModule";
import { MeetingsModule } from "./MeetingsModule";
import { ModelsModule } from "./ModelsModule";
import { AssignmentsModule } from "./AssignmentsModule";
import { BatchesModule } from "./CoachingModule";
import { ExperimentsModule } from "./ExperimentsModule";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

const NAV_ITEMS = [
  { icon: <LayoutDashboard />, label: "Overview" },
  { icon: <Users />, label: "Students" },
  { icon: <ClipboardList />, label: "Assignments" },
  { icon: <CalendarClock />, label: "Batches" },
  { icon: <BookOpen />, label: "Experiments" },
  { icon: <Calendar />, label: "Schedule" },
  { icon: <ClipboardCheck />, label: "Attendance" },
  { icon: <CreditCard />, label: "Fee Manager" },
  { icon: <Bell />, label: "Meetings" },
  { icon: <Cuboid />, label: "3D Models" },
  { icon: <Megaphone />, label: "Announcements" },
  { icon: <MessageCircleQuestion />, label: "Doubts" },
  { icon: <Settings />, label: "Settings" },
];

function getInitials(name?: string | null): string {
  if (!name) return "AD";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

// ─── Sidebar ────────────────────────────────────────────────────────────────
function Sidebar({
  activeTab,
  setActiveTab,
  overdueCount,
  pendingDoubts,
  onClose,
}: {
  activeTab: string;
  setActiveTab: (t: string) => void;
  overdueCount: number;
  pendingDoubts: number;
  onClose?: () => void;
}) {
  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-full">
      <div className="p-6 flex items-center justify-between">
        <div>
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
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="text-slate-400 hover:text-white md:hidden">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const badge =
            item.label === "Fee Manager"
              ? overdueCount
              : item.label === "Doubts"
                ? pendingDoubts
                : 0;
          return (
            <button
              key={item.label}
              onClick={() => {
                setActiveTab(item.label);
                onClose?.();
              }}
              className={`flex items-center gap-3 px-4 py-3 w-full rounded-xl text-sm font-medium transition-all ${
                activeTab === item.label
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}>
              {React.cloneElement(item.icon as ReactElement, {
                className: "w-5 h-5 shrink-0",
              })}
              <span className="truncate">{item.label}</span>
              {badge > 0 && (
                <span className="ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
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
  );
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
  const [batches, setBatches] = useState<Batch[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [toast, setToast] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [pendingDoubts, setPendingDoubts] = useState(0);

  const handleCloseToast = useCallback(() => setToast(""), []);
  const showToast = useCallback((msg: string) => setToast(msg), []);

  const overdueCount = fees.filter((f) => f.status === "Overdue").length;

  // Keyboard shortcuts (#10)
  useKeyboardShortcuts({
    f: () => setActiveTab("Fee Manager"),
    a: () => setActiveTab("Attendance"),
    d: () => setActiveTab("Doubts"),
    s: () => setActiveTab("Students"),
    o: () => setActiveTab("Overview"),
  });

  useEffect(() => {
    async function loadData() {
      if (status === "loading") return;
      if (status === "unauthenticated") {
        setIsLoading(false);
        return;
      }
      if (!session?.user?.token || session.user.token === "undefined") {
        // Token not populated yet — stay in loading state so the
        // effect retries on the next render when token arrives.
        return;
      }

      setIsLoading(true);
      setFetchError(null);

      try {
        const headers = { Authorization: `Bearer ${session.user.token}` };
        const res = await fetch("/backend/api/fees/all", { headers });

        if (!res.ok) {
          setFetchError(
            `Server returned ${res.status}. Data may be unavailable.`,
          );
          setIsLoading(false);
          return;
        }

        const rawFees: BackendFee[] = await res.json();

        // Fetch batches
        const batchesRes = await fetch("/backend/api/coaching/all", {
          headers,
        });
        if (batchesRes.ok) {
          const bData = await batchesRes.json();
          setBatches(bData.sessions ?? []);
        }

        // Fetch pending doubts count in parallel
        const doubtsRes = await fetch("/backend/api/doubts/pending", {
          headers,
        }).catch(() => null);
        if (doubtsRes?.ok) {
          const doubtsData = await doubtsRes.json().catch(() => ({}));
          const cnt = Array.isArray(doubtsData?.pending_doubts)
            ? doubtsData.pending_doubts.length
            : 0;
          setPendingDoubts(cnt);
        }

        const mappedFees: FeeRecord[] = rawFees.map((f) => ({
          id: f.fee_id,
          name: f.student_name,
          roll: `STU-${String(f.student_id).padStart(4, "0")}`,
          amount: f.total_amount,
          paid: f.paid_amount,
          due: f.total_amount - f.paid_amount,
          status: f.is_overdue ? "Overdue" : (f.status.charAt(0).toUpperCase() + f.status.slice(1)),
          lastPayment: new Date(f.created_at).toLocaleDateString("en-IN", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        }));
        setFees(mappedFees);

        // Fetch real students
        const studentsRes = await fetch("/backend/api/students/all", {
          headers,
        });
        if (studentsRes.ok) {
          const rawStudents = await studentsRes.json();
          setStudents(
            rawStudents.map((s: any) => ({
              ...s,
              roll: s.roll_number || `STU-${String(s.id).padStart(4, "0")}`,
              batch: s.class_name || "Unassigned",
              feeStatus:
                mappedFees.find((f) => f.name === s.name)?.status || "Pending",
              attendance: "0%", // TODO: Fetch real attendance
            })),
          );
        }
      } catch (err) {
        setFetchError(
          "Could not connect to the server. Please check that the backend is running.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [session?.user?.token, status]);

  const initials = getInitials(session?.user?.name);
  const displayName = session?.user?.name ?? "Admin";

  return (
    <>
      <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex shrink-0">
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            overdueCount={overdueCount}
            pendingDoubts={pendingDoubts}
          />
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 flex">
              <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                overdueCount={overdueCount}
                pendingDoubts={pendingDoubts}
                onClose={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="bg-white border-b h-16 flex items-center justify-between px-4 md:px-8 shrink-0 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="md:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-lg shrink-0">
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-xl font-bold text-slate-800 truncate">
                {activeTab}
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* Global Search (#9) */}
              <GlobalSearch
                students={students}
                fees={fees}
                setActiveTab={setActiveTab}
              />

              {/* Notification bell */}
              <button
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-full relative"
                aria-label={
                  overdueCount > 0
                    ? `${overdueCount} overdue fees`
                    : "No new notifications"
                }
                onClick={() => setActiveTab("Fee Manager")}>
                <Bell className="w-5 h-5" />
                {overdueCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
                )}
              </button>

              {/* Avatar */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-sm select-none">
                  {initials}
                </div>
                <span className="hidden sm:block text-sm font-medium text-slate-700">
                  {displayName}
                </span>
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
                  <OverviewModule
                    students={students}
                    fees={fees}
                    schedule={schedule}
                  />
                )}
                {activeTab === "Students" && (
                  <StudentsModule
                    students={students}
                    setStudents={setStudents}
                    showToast={showToast}
                    fees={fees}
                    batches={batches}
                    token={session?.user?.token}
                  />
                )}
                {activeTab === "Assignments" && (
                  <AssignmentsModule showToast={showToast} />
                )}
                {activeTab === "Batches" && (
                  <BatchesModule showToast={showToast} />
                )}
                {activeTab === "Experiments" && (
                  <ExperimentsModule showToast={showToast} />
                )}
                {activeTab === "Schedule" && (
                  <ScheduleModule
                    schedule={schedule}
                    setSchedule={setSchedule}
                    showToast={showToast}
                  />
                )}
                {activeTab === "Attendance" && (
                  <AttendanceModule showToast={showToast} />
                )}
                {activeTab === "Fee Manager" && (
                  <FeeManager
                    fees={fees}
                    setFees={setFees}
                    showToast={showToast}
                  />
                )}
                {activeTab === "Meetings" && (
                  <MeetingsModule showToast={showToast} />
                )}
                {activeTab === "3D Models" && (
                  <ModelsModule showToast={showToast} />
                )}
                {activeTab === "Announcements" && (
                  <AnnouncementsModule showToast={showToast} />
                )}
                {activeTab === "Doubts" && (
                  <DoubtsModule showToast={showToast} />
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
