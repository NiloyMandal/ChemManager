"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  MessageSquare,
  Tag,
  Search,
  PlusCircle,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AIHint {
  hint: string;
  key_concepts: string[];
  disclaimer: string;
}

interface Post {
  id: number;
  title: string;
  author: string;
  content: string;
  tag: string;
  status: "pending" | "resolved";
  reply?: string;
  askedAt: string;
}

function formatTimestamp(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
}

export default function DoubtForum() {
  const { data: session } = useSession();

  const [posts, setPosts] = useState<Post[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiHints, setAiHints] = useState<Record<number, AIHint>>({});
  const [aiLoadingId, setAiLoadingId] = useState<number | null>(null);
  const [aiErrors, setAiErrors] = useState<Record<number, string>>({});

  const requestAiHint = async (doubtId: number) => {
    setAiLoadingId(doubtId);
    setAiErrors((prev) => {
      const next = { ...prev };
      delete next[doubtId];
      return next;
    });
    try {
      const res = await fetch(`/api/backend/doubts/${doubtId}/ai-hint`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? `Failed with ${res.status}`);
      }
      setAiHints((prev) => ({
        ...prev,
        [doubtId]: {
          hint: String(data.hint ?? ""),
          key_concepts: Array.isArray(data.key_concepts)
            ? data.key_concepts.map(String)
            : [],
          disclaimer: String(
            data.disclaimer ??
              "AI preliminary explanation — pending teacher verification.",
          ),
        },
      }));
    } catch (err) {
      setAiErrors((prev) => ({
        ...prev,
        [doubtId]:
          err instanceof Error ? err.message : "Failed to generate AI hint",
      }));
    } finally {
      setAiLoadingId(null);
    }
  };

  const loadMyDoubts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/backend/doubts/my");

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed with ${res.status}`);
      }

      const data = await res.json();
      const doubts = Array.isArray(data?.my_doubts) ? data.my_doubts : [];

      const mapped: Post[] = doubts.map((d: Record<string, unknown>) => ({
        id: Number(d.id),
        title: String(d.question_text ?? "Untitled doubt"),
        author: String(d.student_name ?? session?.user?.name ?? "Me"),
        content: String(d.question_text ?? ""),
        tag: String(d.tag ?? "General"),
        status:
          String(d.status ?? "pending") === "resolved" ? "resolved" : "pending",
        reply: d.tutor_reply ? String(d.tutor_reply) : undefined,
        askedAt: String(d.created_at ?? new Date().toISOString()),
      }));

      setPosts(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load doubts");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.name]);

  useEffect(() => {
    loadMyDoubts();
  }, [loadMyDoubts]);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    fetch("/api/backend/doubts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question_text:
          newTitle && newContent
            ? `${newTitle}\n\n${newContent}`
            : newContent || newTitle,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message ?? "Failed to post doubt");
        }
        return res.json().catch(() => ({}));
      })
      .then(async () => {
        setIsPosting(false);
        setNewTitle("");
        setNewContent("");
        await loadMyDoubts();
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to post doubt");
      })
      .finally(() => {
        setSubmitting(false);
      });
  };

  const filteredPosts = useMemo(
    () =>
      posts.filter(
        (post) =>
          post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          post.tag.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [posts, searchTerm],
  );

  return (
    <div className="max-w-4xl mx-auto p-6 bg-slate-50 min-h-screen">
      {/* Header / Actions */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Doubt Forum</h1>
          <p className="text-slate-500">
            Ask questions, get answers from peers and teachers.
          </p>
        </div>
        <button
          onClick={() => setIsPosting(true)}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-full font-bold hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-500/30">
          <PlusCircle className="w-5 h-5" /> Post a Doubt
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-8">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
        <input
          id="doubt-search"
          name="doubt-search"
          type="text"
          placeholder="Search for topics, tags, or keywords..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Search doubts"
          className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none shadow-sm transition-all"
        />
      </div>

      {/* New Post Modal (Inline for simplicity) */}
      <AnimatePresence>
        {isPosting && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-8 overflow-hidden">
            <form
              onSubmit={handlePost}
              className="bg-white p-6 rounded-2xl shadow-xl border border-indigo-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4">
                Post your Question
              </h3>
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="doubt-title"
                    className="block text-sm font-medium text-slate-700 mb-1">
                    Title
                  </label>
                  <input
                    id="doubt-title"
                    name="doubt-title"
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g., Question about Periodic Trends"
                  />
                </div>
                <div>
                  <label
                    htmlFor="doubt-details"
                    className="block text-sm font-medium text-slate-700 mb-1">
                    Details
                  </label>
                  <textarea
                    id="doubt-details"
                    name="doubt-details"
                    required
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    rows={4}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="Describe your doubt in detail..."
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsPosting(false)}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700">
                    {submitting ? "Posting..." : "Post Question"}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feed */}
      <div className="space-y-4">
        {loading && (
          <div className="text-center py-12 text-slate-400">
            <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin" />
            <p className="text-sm">Loading doubts...</p>
          </div>
        )}
        {!loading && filteredPosts.length === 0 && (
          <div className="text-center py-16 text-slate-400">
            <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="font-bold text-lg">No questions yet</p>
            <p className="text-sm">Be the first to post a doubt!</p>
          </div>
        )}
        {!loading &&
          filteredPosts.map((post) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all cursor-pointer group">
              <div className="flex gap-4">
                <div className="flex flex-col items-center gap-1 text-slate-500">
                  {post.status === "resolved" ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  ) : (
                    <Clock className="w-5 h-5 text-amber-600" />
                  )}
                </div>

                {/* Content Column */}
                <div className="flex-1">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="text-xl font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                        {post.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                        <span>
                          Posted by{" "}
                          <span className="font-medium text-slate-700">
                            {post.author}
                          </span>
                        </span>
                        <span>•</span>
                        <span>{formatTimestamp(post.askedAt)}</span>
                      </div>
                    </div>
                    {post.status === "resolved" && (
                      <div className="flex items-center gap-1 text-green-600 bg-green-50 px-2 py-1 rounded-full text-xs font-bold border border-green-100">
                        <CheckCircle2 className="w-3 h-3" /> Resolved
                      </div>
                    )}
                  </div>

                  <p className="text-slate-600 mb-4 line-clamp-2">
                    {post.content}
                  </p>

                  {post.reply && (
                    <div className="mb-4 text-sm bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-emerald-800">
                      <span className="font-semibold">Tutor reply:</span>{" "}
                      {post.reply}
                    </div>
                  )}

                  {aiHints[post.id] && (
                    <div className="mb-4 text-sm bg-violet-50 border border-violet-200 rounded-xl p-4 text-violet-950 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-700">
                        <Sparkles className="w-3.5 h-3.5" />
                        {aiHints[post.id].disclaimer}
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap">
                        {aiHints[post.id].hint}
                      </p>
                      {aiHints[post.id].key_concepts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {aiHints[post.id].key_concepts.map((concept) => (
                            <span
                              key={concept}
                              className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-xs font-medium">
                              {concept}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {aiErrors[post.id] && (
                    <div className="mb-4 text-xs bg-red-50 border border-red-200 rounded-lg p-2.5 text-red-700">
                      {aiErrors[post.id]}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 rounded text-xs text-slate-600 font-medium">
                      <Tag className="w-3 h-3" /> {post.tag}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        requestAiHint(post.id);
                      }}
                      disabled={aiLoadingId === post.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100 text-xs font-bold transition-colors disabled:opacity-60">
                      {aiLoadingId === post.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {aiLoadingId === post.id
                        ? "Thinking..."
                        : aiHints[post.id]
                          ? "Refresh AI Hint"
                          : "Ask AI Hint"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
      </div>
    </div>
  );
}
