"use client";

import React, { useState, useEffect } from "react";
import { Megaphone, Plus, Trash2, Calendar, Loader2, Sparkles } from "lucide-react";

type Announcement = {
  id: number;
  title: string;
  body: string;
  batch_id: number | null;
  batch_name: string | null;
  author_name: string;
  created_at: string;
};

type Batch = {
  id: number;
  class_name: string;
};

export function AnnouncementsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [batchId, setBatchId] = useState<number | null>(null);
  const [composing, setComposing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [aiBullets, setAiBullets] = useState("");
  const [aiTone, setAiTone] = useState<"formal" | "friendly" | "urgent">("formal");
  const [aiDrafting, setAiDrafting] = useState(false);

  const handleAiDraft = async () => {
    if (aiBullets.trim().length < 3) {
      showToast("Enter a few bullet points or key notes first.");
      return;
    }
    setAiDrafting(true);
    try {
      const res = await fetch("/api/backend/announcements/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bullets: aiBullets.trim(),
          tone: aiTone,
          batch_id: batchId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "Failed to draft announcement");
      setTitle(String(data.title ?? ""));
      setBody(String(data.body ?? ""));
      showToast("✨ AI draft ready — review before posting!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to draft announcement.");
    } finally {
      setAiDrafting(false);
    }
  };

  // Fetch announcements and batches
  useEffect(() => {
    Promise.all([
      fetch("/api/backend/announcements").then((r) =>
        r.ok ? r.json() : []
      ),
      fetch("/api/backend/coaching/all").then((r) =>
        r.ok ? r.json() : { sessions: [] }
      ),
    ])
      .then(([anns, batchData]) => {
        setAnnouncements(Array.isArray(anns) ? anns : []);
        setBatches(batchData.sessions ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const post = async () => {
    if (!title.trim()) return;
    setPosting(true);
    try {
      const res = await fetch("/api/backend/announcements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          batch_id: batchId,
        }),
      });
      if (!res.ok) throw new Error("Failed to post");
      const created = await res.json();
      setAnnouncements([created, ...announcements]);
      setTitle("");
      setBody("");
      setBatchId(null);
      setComposing(false);
      showToast("📢 Announcement posted!");
    } catch {
      showToast("Failed to post announcement.");
    } finally {
      setPosting(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await fetch(`/api/backend/announcements/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setAnnouncements(announcements.filter((a) => a.id !== id));
      showToast("Announcement deleted.");
    } catch {
      showToast("Failed to delete announcement.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Announcements</h2>
          <p className="text-slate-500 text-sm">
            Post notices visible to students and parents.
          </p>
        </div>
        {!composing && (
          <button
            onClick={() => setComposing(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/30">
            <Plus className="w-4 h-4" /> New Announcement
          </button>
        )}
      </div>

      {/* Compose form */}
      {composing && (
        <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-slate-800">New Announcement</h3>
          <div className="p-3 bg-violet-50 border border-violet-200 rounded-xl space-y-2">
            <label className="block text-xs font-bold text-violet-800 uppercase tracking-wide">
              Draft with AI
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={aiBullets}
                onChange={(e) => setAiBullets(e.target.value)}
                placeholder="e.g. Lab test Friday 10am, bring lab coat & calculator..."
                className="flex-1 px-3 py-1.5 bg-white border border-violet-200 rounded-lg text-sm focus:ring-2 focus:ring-violet-500"
              />
              <select
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value as "formal" | "friendly" | "urgent")}
                className="px-3 py-1.5 bg-white border border-violet-200 rounded-lg text-xs">
                <option value="formal">Formal</option>
                <option value="friendly">Friendly</option>
                <option value="urgent">Urgent</option>
              </select>
              <button
                type="button"
                onClick={handleAiDraft}
                disabled={aiDrafting}
                className="px-3 py-1.5 bg-violet-600 text-white rounded-lg text-xs font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center justify-center gap-1.5 shrink-0">
                {aiDrafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {aiDrafting ? "Drafting..." : "Draft with AI"}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Title *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="E.g. Holiday Schedule, Test Reminder…"
              className="w-full px-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Body (optional)
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              placeholder="Additional details…"
              className="w-full px-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Target Batch (optional)
            </label>
            <select
              value={batchId ?? ""}
              onChange={(e) =>
                setBatchId(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full px-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500">
              <option value="">All Students (Global)</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.class_name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setComposing(false)}
              className="flex-1 px-4 py-2 border rounded-lg font-medium text-sm">
              Cancel
            </button>
            <button
              onClick={post}
              disabled={!title.trim() || posting}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 disabled:opacity-50">
              {posting ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {announcements.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400 bg-white rounded-2xl border">
          <Megaphone className="w-10 h-10 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">No announcements yet</p>
          <p className="text-sm mt-1">
            Click &quot;New Announcement&quot; to post one.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="bg-white rounded-2xl border shadow-sm p-6 group">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Megaphone className="w-4 h-4 text-indigo-500 shrink-0" />
                    <h4 className="font-bold text-slate-800 truncate">
                      {a.title}
                    </h4>
                    {a.batch_name && (
                      <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-medium shrink-0">
                        {a.batch_name}
                      </span>
                    )}
                  </div>
                  {a.body && (
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed whitespace-pre-wrap">
                      {a.body}
                    </p>
                  )}
                  <p className="text-xs text-slate-400 mt-3 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(a.created_at).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Kolkata",
                    })}
                  </p>
                </div>
                <button
                  onClick={() => remove(a.id)}
                  aria-label="Delete announcement"
                  className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
