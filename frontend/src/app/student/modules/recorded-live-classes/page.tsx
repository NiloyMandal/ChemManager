"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Play,
  Calendar,
  Clock,
  Users,
  Download,
  MessageSquare,
  Search,
  Filter,
  Zap,
  Eye,
  BookOpen,
  CheckCircle,
} from "lucide-react";
import { motion } from "framer-motion";

interface ClassSession {
  id: string;
  title: string;
  subject: string;
  tutor: string;
  type: "recorded" | "live";
  date: string;
  time: string;
  duration: string;
  thumbnail?: string;
  views?: number;
  watched?: boolean;
  progress?: number;
  description: string;
  materials?: string[];
  hasQA?: boolean;
}

/** Format a date `offsetDays` from today as e.g. "Oct 07, 2026". */
const relativeDate = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const RECORDED_CLASSES: ClassSession[] = [
  {
    id: "rec-1",
    title: "Introduction to Organic Chemistry",
    subject: "Organic Chemistry",
    tutor: "Dr. Sharma",
    type: "recorded",
    date: relativeDate(-3),
    time: "14:00",
    duration: "1h 30m",
    views: 234,
    watched: true,
    progress: 100,
    description:
      "Basic concepts of organic chemistry, nomenclature, and functional groups.",
    materials: [
      "Lecture Notes.pdf",
      "Nomenclature Guide.pdf",
      "Practice Problems.docx",
    ],
    hasQA: true,
  },
  {
    id: "rec-2",
    title: "Redox Reactions & Balancing",
    subject: "Inorganic Chemistry",
    tutor: "Mr. Patel",
    type: "recorded",
    date: relativeDate(-4),
    time: "15:30",
    duration: "1h 15m",
    views: 156,
    watched: true,
    progress: 75,
    description:
      "Master the technique of balancing redox reactions in acidic and basic solutions.",
    materials: ["Balancing Guide.pdf", "Examples.xlsx"],
    hasQA: true,
  },
  {
    id: "rec-3",
    title: "Periodic Trends Explained",
    subject: "General Chemistry",
    tutor: "Dr. Sharma",
    type: "recorded",
    date: relativeDate(-5),
    time: "10:00",
    duration: "1h",
    views: 312,
    watched: false,
    progress: 0,
    description:
      "Understanding periodic trends, atomic radius, ionization energy, and electronegativity.",
    materials: ["Periodic Table Trends.pdf"],
    hasQA: true,
  },
  {
    id: "rec-4",
    title: "Chemical Bonding Deep Dive",
    subject: "Physical Chemistry",
    tutor: "Ms. Gupta",
    type: "recorded",
    date: relativeDate(-6),
    time: "16:00",
    duration: "1h 45m",
    views: 189,
    watched: false,
    progress: 0,
    description:
      "Covalent, ionic, and metallic bonding with molecular orbital theory.",
    materials: ["MO Theory.pdf", "Bonding Examples.pdf"],
    hasQA: true,
  },
];

const LIVE_CLASSES: ClassSession[] = [
  {
    id: "live-1",
    title: "Live: Equilibrium & Le Chatelier's Principle",
    subject: "Physical Chemistry",
    tutor: "Dr. Sharma",
    type: "live",
    date: relativeDate(2),
    time: "14:00",
    duration: "1h 30m",
    description:
      "Interactive session on chemical equilibrium with live problem-solving.",
    materials: ["Session Notes.pdf"],
    hasQA: true,
  },
  {
    id: "live-2",
    title: "Live Q&A: Acid-Base Chemistry",
    subject: "General Chemistry",
    tutor: "Mr. Patel",
    type: "live",
    date: relativeDate(4),
    time: "15:00",
    duration: "1h",
    description:
      "Interactive question and answer session on acid-base chemistry.",
    hasQA: true,
  },
  {
    id: "live-3",
    title: "Live: Lab Techniques & Safety",
    subject: "Experimental Chemistry",
    tutor: "Ms. Gupta",
    type: "live",
    date: relativeDate(5),
    time: "16:30",
    duration: "1h 20m",
    description:
      "Comprehensive lab safety and essential techniques for chemistry experiments.",
    materials: ["Safety Guidelines.pdf"],
    hasQA: true,
  },
];

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

export default function RecordedLiveClassesModule() {
  const [activeTab, setActiveTab] = useState<"recorded" | "live">("recorded");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const allClasses = activeTab === "recorded" ? RECORDED_CLASSES : LIVE_CLASSES;

  const filteredClasses = allClasses.filter((cls) => {
    const matchesSearch =
      cls.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cls.tutor.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = !selectedSubject || cls.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  const subjects = Array.from(
    new Set([...RECORDED_CLASSES, ...LIVE_CLASSES].map((c) => c.subject)),
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6 font-sans text-slate-900">
      <div className="max-w-6xl mx-auto">
        {/* Back Button */}
        <Link
          href="/student"
          className="inline-flex items-center text-slate-500 hover:text-blue-600 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Link>

        {/* Header */}
        <motion.header
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          className="mb-8 p-8 bg-white rounded-3xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-4 mb-4">
            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold uppercase tracking-wide">
              📚 Learning Hub
            </span>
            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold uppercase tracking-wide">
              Active
            </span>
          </div>
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            Integrated Recorded & Live Classes
          </h1>
          <p className="text-lg text-slate-600">
            Access recorded lectures anytime and join live interactive sessions
            with expert tutors.
          </p>
        </motion.header>

        {/* Tab Navigation */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          className="flex gap-4 mb-8">
          <button
            onClick={() => setActiveTab("recorded")}
            className={`px-6 py-3 rounded-xl font-bold transition-all flex items-center gap-2 ${
              activeTab === "recorded"
                ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
                : "bg-white text-slate-700 border border-slate-200 hover:border-blue-300"
            }`}>
            <Play className="w-5 h-5" /> Recorded Classes (
            {RECORDED_CLASSES.length})
          </button>
          <button
            onClick={() => setActiveTab("live")}
            className={`px-6 py-3 rounded-xl font-bold transition-all flex items-center gap-2 ${
              activeTab === "live"
                ? "bg-red-600 text-white shadow-lg shadow-red-500/30"
                : "bg-white text-slate-700 border border-slate-200 hover:border-red-300"
            }`}>
            <Zap className="w-5 h-5" /> Live Classes ({LIVE_CLASSES.length})
          </button>
        </motion.div>

        {/* Filters & Search */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search classes, tutors..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none shadow-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-slate-400" />
            <select
              value={selectedSubject || ""}
              onChange={(e) => setSelectedSubject(e.target.value || null)}
              className="flex-1 px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none bg-white cursor-pointer">
              <option value="">All Subjects</option>
              {subjects.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>
        </motion.div>

        {/* Classes Grid */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredClasses.length === 0 ? (
            <div className="col-span-full text-center py-16">
              <BookOpen className="w-16 h-16 mx-auto text-slate-300 mb-4" />
              <p className="text-slate-500 text-lg font-medium">
                No classes found
              </p>
            </div>
          ) : (
            filteredClasses.map((cls) => (
              <ClassCard key={cls.id} classSession={cls} />
            ))
          )}
        </motion.div>
      </div>
    </div>
  );
}

function ClassCard({ classSession }: { classSession: ClassSession }) {
  const isRecorded = classSession.type === "recorded";
  const isWatched = isRecorded && classSession.watched;
  const hasProgress = isRecorded && classSession.progress !== null;

  return (
    <motion.div
      variants={fadeInUp}
      whileHover={{ y: -4 }}
      className={`rounded-2xl overflow-hidden border transition-all ${
        isRecorded
          ? "bg-white border-slate-100 hover:shadow-lg hover:border-blue-200"
          : "bg-gradient-to-br from-red-50 to-orange-50 border-red-100 hover:shadow-lg hover:border-red-200"
      }`}>
      {/* Thumbnail / Header */}
      <div className="relative h-40 bg-gradient-to-br from-blue-400 to-purple-500 overflow-hidden group">
        <div className="absolute inset-0 flex items-center justify-center">
          {isRecorded ? (
            <Play
              className="w-12 h-12 text-white opacity-0 group-hover:opacity-100 transition-opacity"
              fill="white"
            />
          ) : (
            <Zap className="w-12 h-12 text-white animate-pulse" />
          )}
        </div>
        {isRecorded && (
          <span className="absolute top-2 right-2 px-2 py-1 bg-black/50 text-white text-xs font-bold rounded">
            {classSession.duration}
          </span>
        )}
        {isRecorded && isWatched && (
          <span className="absolute top-2 left-2 px-2 py-1 bg-green-500 text-white text-xs font-bold rounded flex items-center gap-1">
            <CheckCircle className="w-3 h-3" /> Watched
          </span>
        )}
        {!isRecorded && (
          <span className="absolute top-2 left-2 px-2 py-1 bg-red-500 text-white text-xs font-bold rounded animate-pulse">
            LIVE
          </span>
        )}
      </div>

      {/* Content */}
      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">
              {classSession.subject}
            </span>
            <h3 className="font-bold text-lg text-slate-800 mt-1 line-clamp-2">
              {classSession.title}
            </h3>
          </div>
        </div>

        <p className="text-sm text-slate-600 mb-4 line-clamp-2">
          {classSession.description}
        </p>

        {/* Metadata */}
        <div className="space-y-2 mb-4 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            {classSession.tutor}
          </div>
          <div className="flex items-center gap-2" suppressHydrationWarning>
            <Calendar className="w-4 h-4" />
            {classSession.date}
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            {classSession.time}
          </div>
          {isRecorded && classSession.views && (
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              {classSession.views} views
            </div>
          )}
        </div>

        {/* Progress Bar (for watched sessions) */}
        {hasProgress && classSession.progress! > 0 && (
          <div className="mb-4">
            <div className="w-full bg-slate-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full"
                style={{ width: `${classSession.progress}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {classSession.progress}% watched
            </p>
          </div>
        )}

        {/* Materials & Actions */}
        <div className="space-y-3">
          {classSession.materials && classSession.materials.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {classSession.materials.map((material, idx) => (
                <button
                  key={idx}
                  className="text-xs px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded flex items-center gap-1 transition-colors">
                  <Download className="w-3 h-3" /> {material}
                </button>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`flex-1 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                isRecorded
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-red-600 text-white hover:bg-red-700"
              }`}>
              {isRecorded ? (
                <>
                  <Play className="w-4 h-4" /> Watch
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" /> Join Live
                </>
              )}
            </motion.button>
            {classSession.hasQA && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex-1 py-2 rounded-lg font-bold text-sm bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all flex items-center justify-center gap-2">
                <MessageSquare className="w-4 h-4" /> Q&A
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
