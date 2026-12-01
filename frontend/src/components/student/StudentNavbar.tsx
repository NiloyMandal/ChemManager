"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Sparkles,
  ChevronDown,
  LogOut,
  Hexagon,
  Cuboid,
  FlaskConical,
  TestTube,
  User,
  BookOpen,
  CalendarDays,
  MessageSquare,
  Video,
  Bell,
  Megaphone,
  CheckCheck,
  Check,
  CreditCard,
  Search,
} from "lucide-react";
import CommandPalette from "@/components/CommandPalette";
import { ThemeToggleButton } from "@/components/providers/ThemeProvider";

const READ_IDS_KEY = "chemmastery_read_announcements";
import { motion, AnimatePresence } from "framer-motion";
import { handleLogout } from "@/app/student/actions";

type Announcement = {
  id: number;
  title: string;
  body: string;
  batch_name: string | null;
  author_name: string;
  created_at: string;
};

const INTERACTIVE_TOOLS = [
  {
    icon: <TestTube className="w-4 h-4" />,
    label: "Virtual Lab",
    href: "/student/tools/chemistry-lab",
  },
  {
    icon: <FlaskConical className="w-4 h-4" />,
    label: "Periodic Table",
    href: "/student/tools/periodic-table",
  },
  {
    icon: <Hexagon className="w-4 h-4" />,
    label: "Organic Canvas",
    href: "/student/tools/organic-canvas",
  },
  {
    icon: <Cuboid className="w-4 h-4" />,
    label: "3D Models",
    href: "/student/models",
  },
];

const LEARNING_MODULES = [
  {
    icon: <BookOpen className="w-4 h-4" />,
    label: "Assignments",
    href: "/student/assignments",
  },
  {
    icon: <FlaskConical className="w-4 h-4" />,
    label: "Experiments",
    href: "/student/experiments",
  },
  {
    icon: <MessageSquare className="w-4 h-4" />,
    label: "Doubts Forum",
    href: "/student/forum",
  },
  {
    icon: <Video className="w-4 h-4" />,
    label: "Meetings",
    href: "/student/meetings",
  },
  {
    icon: <CalendarDays className="w-4 h-4" />,
    label: "Study Planner",
    href: "/student/study-planner",
  },
  {
    icon: <Sparkles className="w-4 h-4" />,
    label: "AI Tutor",
    href: "/student/ai-tutor",
  },
  {
    icon: <CreditCard className="w-4 h-4" />,
    label: "Fees",
    href: "/student/fees",
  },
];

export default function StudentNavbar({ userName }: { userName: string }) {
  const pathname = usePathname();
  const { status } = useSession();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [learningOpen, setLearningOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [readIds, setReadIds] = useState<Set<number>>(new Set());
  const bellRef = useRef<HTMLDivElement>(null);

  // Load read IDs from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(READ_IDS_KEY);
      if (saved) setReadIds(new Set(JSON.parse(saved)));
    } catch {}
  }, []);

  const persistReadIds = useCallback((ids: Set<number>) => {
    setReadIds(ids);
    localStorage.setItem(READ_IDS_KEY, JSON.stringify(Array.from(ids)));
  }, []);

  const markAsRead = useCallback((id: number) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem(READ_IDS_KEY, JSON.stringify(Array.from(next)));
      return next;
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    const allIds = new Set(announcements.map((a) => a.id));
    persistReadIds(allIds);
  }, [announcements, persistReadIds]);

  const unreadCount = announcements.filter((a) => !readIds.has(a.id)).length;

  // Fetch announcements
  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/backend/announcements")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setAnnouncements(Array.isArray(d) ? d : []))
      .catch(() => setAnnouncements([]));
  }, [status]);

  // Close bell dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <nav className="sticky top-0 z-50 w-full bg-slate-900 border-b border-slate-800 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo Section */}
          <div className="flex items-center gap-8">
            <Link href="/student" className="flex items-center gap-2 group">
              <span className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Sparkles className="w-5 h-5 text-white" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight leading-none">
                  ChemManager
                </h1>
                <p className="text-[10px] text-indigo-400 font-medium uppercase tracking-wider mx-0.5 mt-0.5 leading-none">
                  Student Portal
                </p>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center gap-1">
              {/* <Link
                href="/student"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname === "/student" ||
                  pathname.startsWith("/student/modules")
                    ? "bg-indigo-500/10 text-indigo-400"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}>
                Dashboard
              </Link> */}
              <Link
                href="/student/coaching"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname.startsWith("/student/coaching")
                    ? "bg-indigo-500/10 text-indigo-400"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}>
                Coaching
              </Link>

              {/* Tools Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setToolsOpen(true)}
                onMouseLeave={() => setToolsOpen(false)}>
                <button
                  className={`flex items-center gap-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    pathname.startsWith("/student/tools") ||
                    pathname.startsWith("/student/models")
                      ? "bg-indigo-500/10 text-indigo-400"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}>
                  Tools
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${toolsOpen ? "rotate-180" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {toolsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-0 w-56 mt-1 bg-white rounded-xl shadow-xl border border-slate-100 py-2 origin-top-left">
                      {INTERACTIVE_TOOLS.map((tool) => (
                        <Link
                          key={tool.href}
                          href={tool.href}
                          className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors">
                          <span className="text-slate-400">{tool.icon}</span>
                          {tool.label}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Learning Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setLearningOpen(true)}
                onMouseLeave={() => setLearningOpen(false)}>
                <button
                  className={`flex items-center gap-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    pathname.startsWith("/student/assignments") ||
                    pathname.startsWith("/student/experiments") ||
                    pathname.startsWith("/student/forum") ||
                    pathname.startsWith("/student/meetings") ||
                    pathname.startsWith("/student/study-planner") ||
                    pathname.startsWith("/student/ai-tutor")
                      ? "bg-indigo-500/10 text-indigo-400"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}>
                  Learning
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${learningOpen ? "rotate-180" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {learningOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-0 w-56 mt-1 bg-white rounded-xl shadow-xl border border-slate-100 py-2 origin-top-left">
                      {LEARNING_MODULES.map((mod) => (
                        <Link
                          key={mod.href}
                          href={mod.href}
                          className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors">
                          <span className="text-slate-400">{mod.icon}</span>
                          {mod.label}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Right Section (Search, Theme, Profile & Mobile Toggle) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs transition-colors"
              title="Open Quick Search (Ctrl+K)">
              <Search className="w-3.5 h-3.5 text-indigo-400" />
              <span>Quick Jump</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-400 border border-slate-700">
                ⌘K
              </kbd>
            </button>

            <ThemeToggleButton />

            {/* Notification Bell */}
            <div className="relative" ref={bellRef}>
              <button
                onClick={() => setBellOpen(!bellOpen)}
                className="relative p-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {bellOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-80 max-h-96 overflow-y-auto bg-white rounded-xl shadow-xl border border-slate-100 z-50">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="font-bold text-slate-800 text-sm">Announcements</h3>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllAsRead}
                          className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium transition-colors">
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    {announcements.length === 0 ? (
                      <div className="px-4 py-8 text-center text-slate-400 text-sm">
                        No announcements yet
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {announcements.map((a) => {
                          const isRead = readIds.has(a.id);
                          return (
                          <div key={a.id} className={`px-4 py-3 hover:bg-slate-50 transition-colors ${isRead ? "bg-white" : "bg-indigo-50/40"}`}>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <div className="flex items-center gap-2 min-w-0">
                                <Megaphone className={`w-3.5 h-3.5 shrink-0 ${isRead ? "text-slate-400" : "text-indigo-500"}`} />
                                <p className={`text-sm truncate ${isRead ? "font-medium text-slate-600" : "font-semibold text-slate-800"}`}>{a.title}</p>
                              </div>
                              {!isRead && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); markAsRead(a.id); }}
                                  title="Mark as read"
                                  className="shrink-0 p-1 rounded-md text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors">
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {a.body && (
                              <p className="text-xs text-slate-600 line-clamp-2 ml-5.5">{a.body}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1.5 ml-5.5">
                              {a.batch_name && (
                                <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-full">
                                  {a.batch_name}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400">
                                {a.author_name} &middot;{" "}
                                {new Date(a.created_at).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  timeZone: "Asia/Kolkata",
                                })}
                              </span>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden md:flex items-center gap-4 pl-2">
              <Link
                href="/student/profile"
                className="flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors font-medium">
                <User className="w-4 h-4" />
                {userName}
              </Link>
              <div className="w-px h-6 bg-slate-700 mx-2" />
              <button
                onClick={async () => await handleLogout()}
                className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors">
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="text-slate-400 hover:text-white focus:outline-none p-2 rounded-md hover:bg-slate-800">
                <svg
                  className="h-6 w-6"
                  stroke="currentColor"
                  fill="none"
                  viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  ) : (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M4 6h16M4 12h16M4 18h16"
                    />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden bg-slate-800 border-t border-slate-700 overflow-hidden">
            <div className="px-4 py-3 space-y-1">
              <Link
                href="/student"
                className="block px-3 py-2 rounded-md text-base font-medium text-white hover:bg-slate-700">
                Dashboard
              </Link>
              <Link
                href="/student/coaching"
                className="block px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:text-white hover:bg-slate-700">
                Live Coaching
              </Link>

              <div className="pt-2 pb-1 border-t border-slate-700 mt-2">
                <p className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Interactive Tools
                </p>
                {INTERACTIVE_TOOLS.map((tool) => (
                  <Link
                    key={tool.href}
                    href={tool.href}
                    className="flex items-center gap-3 px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:text-white hover:bg-slate-700">
                    {tool.icon}
                    {tool.label}
                  </Link>
                ))}
              </div>

              <div className="pt-2 pb-1 border-t border-slate-700 mt-2">
                <p className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Learning
                </p>
                {LEARNING_MODULES.map((mod) => (
                  <Link
                    key={mod.href}
                    href={mod.href}
                    className="flex items-center gap-3 px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:text-white hover:bg-slate-700">
                    {mod.icon}
                    {mod.label}
                  </Link>
                ))}
              </div>

              <div className="pt-4 pb-2 border-t border-slate-700 mt-2">
                <Link
                  href="/student/profile"
                  className="flex items-center gap-2 px-3 py-2 rounded-md text-base font-medium text-white hover:bg-slate-700">
                  <User className="w-4 h-4" />
                  {userName}
                </Link>
                <button
                  onClick={async () => await handleLogout()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-base font-medium text-slate-400 hover:text-white hover:bg-slate-700">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </nav>
  );
}
