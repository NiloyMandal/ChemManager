"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Send,
  Loader2,
  BookOpen,
  AlertCircle,
  MessageSquare,
} from "lucide-react";

type SourceItem = {
  type: string;
  id: number;
  title: string;
  snippet: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  sources?: SourceItem[];
  followUps?: string[];
};

const STARTER_PROMPTS = [
  "What happens when potassium reacts with water in our lab?",
  "Summarize key announcements and upcoming topics in our class.",
  "Why does HCl + NaOH release heat during neutralization?",
  "Explain the geometry and formula of Benzene from our 3D models.",
];

export default function StudentAITutorPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (question.length < 3 || loading) return;

    const history = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/backend/ai/syllabus-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? `Failed (${res.status})`);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: String(data.answer ?? ""),
          sources: Array.isArray(data.sources) ? data.sources : [],
          followUps: Array.isArray(data.follow_up_questions)
            ? data.follow_up_questions
            : [],
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reach AI tutor",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-6 text-white shadow-lg">
          <div className="flex items-center gap-2 text-violet-100 text-xs font-bold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" /> Syllabus-Grounded RAG Assistant
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold">
            AI Chemistry Tutor
          </h1>
          <p className="text-indigo-100 text-sm mt-1">
            Ask chemistry questions grounded in your class announcements, lab reactions, 3D models, assignments, and resolved doubts.
          </p>
        </div>

        {messages.length === 0 && (
          <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" /> Try asking
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="text-left p-3 rounded-xl border border-slate-200 hover:border-violet-300 hover:bg-violet-50/50 text-xs font-medium text-slate-700 transition">
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-5 border shadow-sm ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white border-indigo-600 ml-8"
                  : "bg-white text-slate-800 border-slate-200 mr-4"
              }`}>
              <p className="text-xs font-bold uppercase tracking-wide opacity-75 mb-1">
                {msg.role === "user" ? "You" : "ChemManager AI Tutor"}
              </p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {msg.content}
              </p>

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" /> Class Sources Referenced
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.sources.map((src) => (
                      <span
                        key={`${src.type}-${src.id}`}
                        title={src.snippet}
                        className="px-2.5 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-800 text-xs font-medium">
                        {src.type}: {src.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {msg.followUps && msg.followUps.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {msg.followUps.map((fq) => (
                    <button
                      key={fq}
                      type="button"
                      onClick={() => sendQuestion(fq)}
                      className="px-3 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-medium text-slate-700 transition">
                      {fq}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="bg-white border rounded-2xl p-4 flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
              Searching class materials and thinking...
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white border rounded-2xl p-3 shadow-sm flex gap-2 items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about chemistry or your class syllabus..."
            className="flex-1 px-3 py-2 text-sm focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 3}
            className="px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 disabled:opacity-50 flex items-center gap-1.5">
            <Send className="w-4 h-4" /> Ask
          </button>
        </form>
      </div>
    </div>
  );
}
