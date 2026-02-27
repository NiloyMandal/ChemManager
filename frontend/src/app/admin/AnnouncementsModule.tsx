"use client";

import React, { useState, useEffect } from "react";
import { Megaphone, Plus, Trash2, Calendar } from "lucide-react";

type Announcement = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
};

const STORAGE_KEY = "chemmastery_announcements";

function loadAnnouncements(): Announcement[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveAnnouncements(items: Announcement[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function AnnouncementsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    setAnnouncements(loadAnnouncements());
  }, []);

  const post = () => {
    if (!title.trim()) return;
    const next: Announcement = {
      id: Date.now().toString(),
      title: title.trim(),
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    const updated = [next, ...announcements];
    setAnnouncements(updated);
    saveAnnouncements(updated);
    setTitle("");
    setBody("");
    setComposing(false);
    showToast("📢 Announcement posted!");
  };

  const remove = (id: string) => {
    const updated = announcements.filter((a) => a.id !== id);
    setAnnouncements(updated);
    saveAnnouncements(updated);
    showToast("Announcement deleted.");
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Announcements</h2>
          <p className="text-slate-500 text-sm">
            Post notices visible on the student dashboard.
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
          <div className="flex gap-3">
            <button
              onClick={() => setComposing(false)}
              className="flex-1 px-4 py-2 border rounded-lg font-medium text-sm">
              Cancel
            </button>
            <button
              onClick={post}
              disabled={!title.trim()}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 disabled:opacity-50">
              Post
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
                  </div>
                  {a.body && (
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed whitespace-pre-wrap">
                      {a.body}
                    </p>
                  )}
                  <p className="text-xs text-slate-400 mt-3 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(a.createdAt).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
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
