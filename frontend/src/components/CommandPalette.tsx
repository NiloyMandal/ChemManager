"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  FlaskConical,
  Box,
  Atom,
  BookOpen,
  Sparkles,
  Hexagon,
  X,
} from "lucide-react";
import { MOLECULES } from "@/components/molecularData";
import { ELEMENTS } from "@/data/periodic-table-data";

interface CommandItem {
  id: string;
  label: string;
  sublabel: string;
  category: "Tool" | "3D Molecule" | "Element" | "Learning";
  href: string;
  keywords: string;
}

const STATIC_ITEMS: CommandItem[] = [
  {
    id: "tool-lab",
    label: "Virtual Chemistry Lab",
    sublabel: "Sandbox bench, titration, Bunsen burner & qualitative tests",
    category: "Tool",
    href: "/student/tools/chemistry-lab",
    keywords: "virtual lab beaker titration ph acid base flame litmus",
  },
  {
    id: "tool-periodic",
    label: "Smart Periodic Table",
    sublabel: "118 elements, Bohr orbits, trends, compare & quiz",
    category: "Tool",
    href: "/student/tools/periodic-table",
    keywords: "periodic table elements orbitals bohr trends quiz",
  },
  {
    id: "tool-canvas",
    label: "Organic Structure Canvas",
    sublabel: "Draw molecules, skeletal bonds, live SMILES, IHD & 3D export",
    category: "Tool",
    href: "/student/tools/organic-canvas",
    keywords: "organic canvas draw structure smiles benzene mechanism",
  },
  {
    id: "tool-3d",
    label: "3D Molecule Studio",
    sublabel: "Interactive VSEPR, lone pairs, dipoles, ESP & dihedral conformers",
    category: "Tool",
    href: "/student/tools/molecule-viewer",
    keywords: "3d molecule viewer lattice dipoles vsepr xyz mol",
  },
  {
    id: "tool-ai-tutor",
    label: "Syllabus AI Chemistry Tutor",
    sublabel: "Ask chemistry questions grounded in your coursework",
    category: "Learning",
    href: "/student/ai-tutor",
    keywords: "ai tutor rag syllabus help chat",
  },
  {
    id: "learn-experiments",
    label: "Graded Virtual Experiments",
    sublabel: "Complete practice and exam experiment assignments",
    category: "Learning",
    href: "/student/experiments",
    keywords: "experiments graded practical attempts",
  },
  {
    id: "learn-assignments",
    label: "Assignments & Quizzes",
    sublabel: "Socratic hints and practice questions",
    category: "Learning",
    href: "/student/assignments",
    keywords: "assignments quizzes homework",
  },
  {
    id: "learn-planner",
    label: "Weekly Study Planner",
    sublabel: "Generate balanced AI study schedules",
    category: "Learning",
    href: "/student/study-planner",
    keywords: "study planner schedule weekly",
  },
  {
    id: "learn-forum",
    label: "Doubt Forum",
    sublabel: "Ask questions and get instant AI hints",
    category: "Learning",
    href: "/student/forum",
    keywords: "doubts forum questions",
  },
];

export default function CommandPalette({
  open: controlledOpen,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = useMemo(
    () => onOpenChange ?? setInternalOpen,
    [onOpenChange],
  );

  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const allItems = useMemo<CommandItem[]>(() => {
    const moleculeItems: CommandItem[] = Object.entries(MOLECULES).map(
      ([key, mol]) => ({
        id: `mol-${key}`,
        label: `${mol.name} (${mol.formula})`,
        sublabel: mol.description || "Open in 3D Molecule Studio",
        category: "3D Molecule",
        href: `/student/tools/molecule-viewer?molecule=${encodeURIComponent(key)}`,
        keywords: `${mol.name} ${mol.formula} 3d molecule`,
      }),
    );
    const elementItems: CommandItem[] = ELEMENTS.map((el) => ({
      id: `el-${el.number}`,
      label: `${el.name} (${el.symbol}) — #${el.number}`,
      sublabel: `${el.category} · ${el.electronConfig}`,
      category: "Element",
      href: `/student/tools/chemistry-lab?element=${encodeURIComponent(el.symbol)}`,
      keywords: `${el.name} ${el.symbol} ${el.number} ${el.category}`,
    }));
    return [...STATIC_ITEMS, ...moleculeItems, ...elementItems];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.sublabel.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [query, allItems]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, setOpen]);

  const navigateItem = (item: CommandItem) => {
    setOpen(false);
    setQuery("");
    router.push(item.href);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chemistry Studio Command Palette"
      onClick={() => setOpen(false)}>
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && filtered[activeIdx]) {
                e.preventDefault();
                navigateItem(filtered[activeIdx]);
              }
            }}
            placeholder="Jump to tools, elements (Na, Cu), or 3D molecules (Benzene)..."
            className="flex-1 bg-transparent text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No matching chemistry tools, molecules, or elements.
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateItem(item)}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                  idx === activeIdx
                    ? "bg-indigo-50 dark:bg-indigo-500/20"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                }`}>
                <div className="flex items-center gap-3 min-w-0">
                  <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shrink-0">
                    {item.category === "3D Molecule" ? (
                      <Box className="w-4 h-4" />
                    ) : item.category === "Element" ? (
                      <Atom className="w-4 h-4" />
                    ) : item.id.includes("canvas") ? (
                      <Hexagon className="w-4 h-4" />
                    ) : item.id.includes("ai") ? (
                      <Sparkles className="w-4 h-4" />
                    ) : item.category === "Tool" ? (
                      <FlaskConical className="w-4 h-4" />
                    ) : (
                      <BookOpen className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.sublabel}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span>↑↓ Navigate · Enter Open</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
