"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Search, X, Users, CreditCard, MessageCircle } from "lucide-react";
import { Student, FeeRecord } from "@/app/admin/types";

type ResultGroup = {
  type: "student" | "fee" | "doubt";
  label: string;
  sub: string;
  tab: string;
};

export default function GlobalSearch({
  students,
  fees,
  setActiveTab,
}: {
  students: Student[];
  fees: FeeRecord[];
  setActiveTab: (tab: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // `/` key to focus
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const results: ResultGroup[] = [];

  if (query.trim().length >= 2) {
    const q = query.toLowerCase();

    students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.roll.toLowerCase().includes(q),
      )
      .slice(0, 4)
      .forEach((s) =>
        results.push({
          type: "student",
          label: s.name,
          sub: `${s.roll} · ${s.batch}`,
          tab: "Students",
        }),
      );

    fees
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.status.toLowerCase().includes(q),
      )
      .slice(0, 3)
      .forEach((f) =>
        results.push({
          type: "fee",
          label: f.name,
          sub: `₹${f.due.toLocaleString()} due · ${f.status}`,
          tab: "Fee Manager",
        }),
      );
  }

  const handleSelect = useCallback(
    (tab: string) => {
      setActiveTab(tab);
      setOpen(false);
      setQuery("");
    },
    [setActiveTab],
  );

  const iconMap: Record<ResultGroup["type"], React.ReactNode> = {
    student: <Users className="w-4 h-4 text-blue-500" />,
    fee: <CreditCard className="w-4 h-4 text-purple-500" />,
    doubt: <MessageCircle className="w-4 h-4 text-amber-500" />,
  };

  return (
    <>
      {/* Trigger button in header */}
      <button
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
        aria-label="Open global search (press /)"
        className="flex items-center gap-2 px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-400 hover:bg-slate-50 transition-colors">
        <Search className="w-4 h-4" />
        <span className="hidden sm:inline">Search…</span>
        <kbd className="hidden sm:inline text-xs bg-slate-100 px-1 rounded font-mono">
          /
        </kbd>
      </button>

      {/* Modal overlay */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => {
              setOpen(false);
              setQuery("");
            }}
          />
          {/* Panel */}
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center gap-3 px-4 py-3 border-b">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students, fees…"
                className="flex-1 text-sm outline-none placeholder:text-slate-400"
              />
              <button
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                }}
                className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {query.length >= 2 && (
              <div className="max-h-72 overflow-y-auto">
                {results.length === 0 ? (
                  <p className="px-5 py-8 text-sm text-slate-400 text-center">
                    No results for &quot;{query}&quot;
                  </p>
                ) : (
                  <ul className="divide-y">
                    {results.map((r, i) => (
                      <li key={i}>
                        <button
                          className="w-full flex items-center gap-3 px-5 py-3 hover:bg-slate-50 text-left transition-colors"
                          onClick={() => handleSelect(r.tab)}>
                          {iconMap[r.type]}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 truncate">
                              {r.label}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {r.sub}
                            </p>
                          </div>
                          <span className="ml-auto text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-medium shrink-0">
                            {r.tab}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {query.length < 2 && (
              <p className="px-5 py-6 text-sm text-slate-400 text-center">
                Type at least 2 characters to search…
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
