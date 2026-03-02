"use client";

import React, { useState } from "react";
import {
  MessageCircleQuestion,
  CheckCircle2,
  Clock,
  Send,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

type Doubt = {
  id: number;
  studentName: string;
  question: string;
  askedAt: string;
  status: "pending" | "resolved";
  reply: string;
};

// Sample seed data — in a real setup this would come from the backend
const SEED_DOUBTS: Doubt[] = [
  {
    id: 1,
    studentName: "Priya Sharma",
    question:
      "Can you explain why HCl is a stronger acid than HF even though fluorine is more electronegative?",
    askedAt: "2026-02-27T14:30:00Z",
    status: "pending",
    reply: "",
  },
  {
    id: 2,
    studentName: "Arjun Mehta",
    question:
      "What is the difference between SN1 and SN2 reactions? When does each mechanism dominate?",
    askedAt: "2026-02-27T11:15:00Z",
    status: "pending",
    reply: "",
  },
  {
    id: 3,
    studentName: "Kavya Reddy",
    question: "Why does benzene not undergo addition reactions like alkenes?",
    askedAt: "2026-02-26T16:00:00Z",
    status: "resolved",
    reply:
      "Benzene has a delocalized π electron system that provides extra stability (aromaticity). Addition reactions would disrupt this resonance stabilization, making aromatic substitution thermodynamically preferred over addition.",
  },
];

export function DoubtsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [doubts, setDoubts] = useState<Doubt[]>(SEED_DOUBTS);
  const [filter, setFilter] = useState<"All" | "pending" | "resolved">("All");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});

  const filtered =
    filter === "All" ? doubts : doubts.filter((d) => d.status === filter);

  const pendingCount = doubts.filter((d) => d.status === "pending").length;

  const resolveDoubt = (id: number) => {
    const reply = replies[id]?.trim();
    if (!reply) return;
    setDoubts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: "resolved", reply } : d)),
    );
    setExpandedId(null);
    showToast("✅ Doubt resolved!");
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Doubt Forum</h2>
        <p className="text-slate-500 text-sm">
          {pendingCount > 0
            ? `${pendingCount} doubt${pendingCount !== 1 ? "s" : ""} waiting for your reply.`
            : "All doubts resolved! Great work."}
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {(["All", "pending", "resolved"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-colors ${
              filter === f
                ? "bg-indigo-600 text-white"
                : "bg-white border text-slate-600 hover:bg-slate-50"
            }`}>
            {f === "All" ? "All" : f === "pending" ? "Pending" : "Resolved"}
            {f === "pending" && pendingCount > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <MessageCircleQuestion className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">No doubts here</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((d) => {
            const isExpanded = expandedId === d.id;
            return (
              <div
                key={d.id}
                className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${
                  d.status === "pending"
                    ? "border-amber-200"
                    : "border-slate-200"
                }`}>
                {/* Header */}
                <button
                  className="w-full text-left p-5 flex items-start gap-4"
                  onClick={() => setExpandedId(isExpanded ? null : d.id)}>
                  <div
                    className={`mt-0.5 p-2 rounded-lg shrink-0 ${
                      d.status === "pending" ? "bg-amber-50" : "bg-green-50"
                    }`}>
                    {d.status === "pending" ? (
                      <Clock className="w-4 h-4 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-slate-800 text-sm">
                        {d.studentName}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                          d.status === "pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-green-100 text-green-700"
                        }`}>
                        {d.status === "pending" ? "Pending" : "Resolved"}
                      </span>
                      <span className="ml-auto text-xs text-slate-400">
                        {new Date(d.askedAt).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {d.question}
                    </p>
                  </div>
                  <div className="shrink-0 ml-2 text-slate-400">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {/* Expanded body */}
                {isExpanded && (
                  <div className="px-5 pb-5 space-y-4 border-t pt-4">
                    <div className="bg-slate-50 rounded-xl p-4">
                      <p className="text-xs text-slate-400 mb-1 font-medium uppercase tracking-wide">
                        Question
                      </p>
                      <p className="text-sm text-slate-700">{d.question}</p>
                    </div>

                    {d.status === "resolved" && d.reply ? (
                      <div className="bg-green-50 rounded-xl p-4 border border-green-200">
                        <p className="text-xs text-green-600 mb-1 font-medium uppercase tracking-wide">
                          Your Reply
                        </p>
                        <p className="text-sm text-slate-700">{d.reply}</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <textarea
                          rows={3}
                          placeholder="Type your reply…"
                          value={replies[d.id] ?? ""}
                          onChange={(e) =>
                            setReplies((r) => ({
                              ...r,
                              [d.id]: e.target.value,
                            }))
                          }
                          className="w-full px-4 py-3 border rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 resize-none"
                        />
                        <button
                          onClick={() => resolveDoubt(d.id)}
                          disabled={!replies[d.id]?.trim()}
                          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50">
                          <Send className="w-4 h-4" />
                          Reply & Mark Resolved
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
