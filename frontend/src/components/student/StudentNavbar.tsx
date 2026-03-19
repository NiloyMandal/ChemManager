"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  MessageSquare,
  Video,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { handleLogout } from "@/app/student/actions";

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
];

export default function StudentNavbar({ userName }: { userName: string }) {
  const pathname = usePathname();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [learningOpen, setLearningOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
              <Link
                href="/student"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname === "/student" ||
                  pathname.startsWith("/student/modules")
                    ? "bg-indigo-500/10 text-indigo-400"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}>
                Dashboard
              </Link>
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
                    pathname.startsWith("/student/meetings")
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

          {/* Right Section (Profile & Mobile Toggle) */}
          <div className="flex items-center gap-4">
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
    </nav>
  );
}
