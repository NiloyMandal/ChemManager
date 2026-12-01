"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import {
  Pencil,
  Eraser,
  Undo,
  Redo,
  Trash2,
  Hexagon,
  Save,
  Type,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Loader2,
  X,
  Image as ImageIcon,
  GitBranch,
  Copy,
  Check,
  AlertTriangle,
  Box,
  Target,
  Zap,
  ArrowRight,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/ui";
import {
  analyzeOrganicGraph,
  generateRingBonds,
  generateFunctionalGroupStamp,
  generateZigZagChain,
  ORGANIC_CHALLENGES,
  verifyOrganicChallenge,
  type CanvasPoint,
  type CanvasBondKind,
  type CanvasBond,
  type CanvasAtomLabel,
  type FormalCharge,
  type MechanismArrow,
  type MechanismArrowKind,
  type RingTemplateKind,
  type FunctionalGroupKind,
} from "@/lib/chemistry/organicEngine";
import {
  convert2DCanvasTo3DMolecule,
  saveStudio3DMolecule,
  type APIMolecule,
} from "@/lib/chemistry/molecule3dEngine";
import MoleculePreviewModal from "@/components/lab/MoleculePreviewModal";

type Point = CanvasPoint;
type BondKind = CanvasBondKind;
type Bond = CanvasBond;
type AtomLabel = CanvasAtomLabel;

interface CanvasState {
  bonds: Bond[];
  atomLabels: AtomLabel[];
  charges: FormalCharge[];
  arrows: MechanismArrow[];
}

interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

type ToolKind =
  | "bond"
  | "chain"
  | "template"
  | "label"
  | "charge"
  | "arrow"
  | "eraser";

const BOND_LENGTH = 50;
const SNAP_THRESHOLD = 15;
const ATOM_LABELS = ["C", "H", "O", "N", "S", "P", "Cl", "Br", "F", "I"];
const CHARGE_SYMBOLS: Array<FormalCharge["symbol"]> = ["+", "-", "•", ":"];

const ATOM_COLORS: Record<string, string> = {
  C: "#374151",
  H: "#9ca3af",
  O: "#dc2626",
  N: "#2563eb",
  S: "#ca8a04",
  P: "#ea580c",
  Cl: "#16a34a",
  Br: "#92400e",
  F: "#059669",
  I: "#7c3aed",
};

const ATOM_BG_COLORS: Record<string, string> = {
  C: "#f3f4f6",
  H: "#f9fafb",
  O: "#fef2f2",
  N: "#eff6ff",
  S: "#fefce8",
  P: "#fff7ed",
  Cl: "#f0fdf4",
  Br: "#fffbeb",
  F: "#ecfdf5",
  I: "#f5f3ff",
};

const DEFAULT_VIEWBOX: ViewBox = { x: 0, y: 0, width: 800, height: 600 };
const MIN_ZOOM = 200;
const MAX_ZOOM = 3000;

function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function findNearestVertex(
  pos: Point,
  bonds: Bond[],
  threshold: number,
): Point | null {
  let nearest: Point | null = null;
  let minDist = threshold;
  for (const bond of bonds) {
    for (const pt of [bond.start, bond.end]) {
      const d = Math.hypot(pt.x - pos.x, pt.y - pos.y);
      if (d < minDist) {
        minDist = d;
        nearest = pt;
      }
    }
  }
  return nearest;
}

const SKELETAL_VALENCE: Record<string, number> = {
  C: 4,
  O: 2,
  N: 3,
  S: 2,
  P: 3,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
  H: 1,
};

const SUBSCRIPT_CH: Record<number, string> = {
  2: "₂",
  3: "₃",
  4: "₄",
};

function formatSkeletalLabel(
  pos: Point,
  label: string,
  bonds: Bond[],
): string {
  const maxV = SKELETAL_VALENCE[label];
  if (!maxV || label === "C" || label === "H") return label;
  let orderSum = 0;
  let neighborSumX = 0;
  let neighborCount = 0;

  for (const b of bonds) {
    const order = b.type === "double" ? 2 : b.type === "triple" ? 3 : 1;
    if (Math.hypot(b.start.x - pos.x, b.start.y - pos.y) <= SNAP_THRESHOLD) {
      orderSum += order;
      neighborSumX += b.end.x;
      neighborCount += 1;
    } else if (Math.hypot(b.end.x - pos.x, b.end.y - pos.y) <= SNAP_THRESHOLD) {
      orderSum += order;
      neighborSumX += b.start.x;
      neighborCount += 1;
    }
  }

  const hCount = Math.max(0, maxV - orderSum);
  if (hCount === 0) return label;
  const hPart = hCount === 1 ? "H" : `H${SUBSCRIPT_CH[hCount] ?? hCount}`;
  const avgNeighborX = neighborCount > 0 ? neighborSumX / neighborCount : pos.x - 1;
  // Flip left when neighbors extend to the right so bond never crosses the 'H'
  return avgNeighborX > pos.x + 2 ? `${hPart}${label}` : `${label}${hPart}`;
}

function detectAromaticCircles(bonds: Bond[]): {
  circles: Array<{ cx: number; cy: number; r: number }>;
  ringBondIndices: Set<number>;
} {
  if (bonds.length < 6) return { circles: [], ringBondIndices: new Set() };
  const pts: Point[] = [];
  const getV = (p: Point): number => {
    for (let i = 0; i < pts.length; i++) {
      if (Math.hypot(pts[i].x - p.x, pts[i].y - p.y) <= SNAP_THRESHOLD) return i;
    }
    pts.push(p);
    return pts.length - 1;
  };
  const adj: Array<Array<{ to: number; bondIdx: number; isDouble: boolean }>> = [];
  bonds.forEach((b, idx) => {
    const u = getV(b.start);
    const v = getV(b.end);
    while (adj.length < pts.length) adj.push([]);
    if (u === v) return;
    const isDouble = b.type === "double";
    adj[u].push({ to: v, bondIdx: idx, isDouble });
    adj[v].push({ to: u, bondIdx: idx, isDouble });
  });

  const circles: Array<{ cx: number; cy: number; r: number }> = [];
  const ringBondIndices = new Set<number>();
  const seenCycles = new Set<string>();

  for (let start = 0; start < pts.length; start++) {
    const dfs = (cur: number, path: number[], edgeList: Array<{ idx: number; dbl: boolean }>) => {
      if (path.length === 6) {
        const closing = adj[cur].find((e) => e.to === start);
        if (!closing) return;
        const allEdges = [...edgeList, { idx: closing.bondIdx, dbl: closing.isDouble }];
        const doubles = allEdges.filter((e) => e.dbl).length;
        if (doubles < 2) return;
        const sig = path.slice().sort((a, b) => a - b).join("-");
        if (seenCycles.has(sig)) return;
        seenCycles.add(sig);
        const cx = path.reduce((s, id) => s + pts[id].x, 0) / 6;
        const cy = path.reduce((s, id) => s + pts[id].y, 0) / 6;
        const avgDist =
          path.reduce((s, id) => s + Math.hypot(pts[id].x - cx, pts[id].y - cy), 0) / 6;
        circles.push({ cx, cy, r: Math.max(18, avgDist * 0.62) });
        allEdges.forEach((e) => ringBondIndices.add(e.idx));
        return;
      }
      for (const edge of adj[cur]) {
        if (edge.to <= start || path.includes(edge.to)) continue;
        dfs(edge.to, [...path, edge.to], [
          ...edgeList,
          { idx: edge.bondIdx, dbl: edge.isDouble },
        ]);
      }
    };
    dfs(start, [start], []);
  }

  return { circles, ringBondIndices };
}

const EMPTY_STATE: CanvasState = {
  bonds: [],
  atomLabels: [],
  charges: [],
  arrows: [],
};

export default function OrganicCanvas() {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [state, setState] = useState<CanvasState>(EMPTY_STATE);
  const [history, setHistory] = useState<CanvasState[]>([]);
  const [future, setFuture] = useState<CanvasState[]>([]);

  const [currentStart, setCurrentStart] = useState<Point | null>(null);
  const [mousePos, setMousePos] = useState<Point>({ x: 0, y: 0 });

  // Tool & sub-tool state
  const [tool, setTool] = useState<ToolKind>("bond");
  const [bondType, setBondType] = useState<BondKind>("single");
  const [selectedLabel, setSelectedLabel] = useState("O");
  const [selectedCharge, setSelectedCharge] =
    useState<FormalCharge["symbol"]>("+");
  const [selectedArrowKind, setSelectedArrowKind] =
    useState<MechanismArrowKind>("curved_full");
  const [selectedTemplate, setSelectedTemplate] = useState<
    | { kind: "ring"; value: RingTemplateKind }
    | { kind: "group"; value: FunctionalGroupKind }
  >({ kind: "ring", value: "benzene" });

  // View transform
  const [viewBox, setViewBox] = useState<ViewBox>(DEFAULT_VIEWBOX);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{
    x: number;
    y: number;
    vx: number;
    vy: number;
  } | null>(null);

  // Practice challenge state
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [challengeResult, setChallengeResult] = useState<{
    passed: boolean;
    feedback: string;
  } | null>(null);

  // Clipboard & 3D modal state
  const [copiedSmiles, setCopiedSmiles] = useState(false);
  const [preview3DMolecule, setPreview3DMolecule] =
    useState<APIMolecule | null>(null);
  const [visualStyle, setVisualStyle] = useState<"color" | "skeletal">("color");
  const [aromaticCircle, setAromaticCircle] = useState(false);
  const [surfaceTheme, setSurfaceTheme] = useState<
    "dots" | "grid" | "clean" | "blueprint"
  >("dots");

  // AI structure analysis state
  const [aiAnalysis, setAiAnalysis] = useState<{
    iupac_name: string;
    common_name?: string;
    molecular_formula?: string;
    functional_groups?: string[];
    hybridization_summary?: string;
    explanation?: string;
    confidence?: string;
  } | null>(null);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Live zero-latency chemistry analysis
  const graphAnalysis = useMemo(
    () =>
      analyzeOrganicGraph(state.bonds, state.atomLabels, state.charges, SNAP_THRESHOLD),
    [state.bonds, state.atomLabels, state.charges],
  );

  const zoomPercent = Math.round((DEFAULT_VIEWBOX.width / viewBox.width) * 100);
  const hasAnyContent =
    state.bonds.length > 0 ||
    state.atomLabels.length > 0 ||
    state.charges.length > 0 ||
    state.arrows.length > 0;

  const pushState = useCallback(
    (newState: CanvasState) => {
      setHistory((prev) => [...prev.slice(-49), state]);
      setFuture([]);
      setState(newState);
      setChallengeResult(null);
    },
    [state],
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [...f, state]);
    setState(prev);
    setHistory((h) => h.slice(0, -1));
    setCurrentStart(null);
  }, [history, state]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[future.length - 1];
    setHistory((h) => [...h, state]);
    setState(next);
    setFuture((f) => f.slice(0, -1));
    setCurrentStart(null);
  }, [future, state]);

  const clear = useCallback(() => {
    if (!hasAnyContent) return;
    pushState(EMPTY_STATE);
    setCurrentStart(null);
  }, [hasAnyContent, pushState]);

  const handleAnalyzeWithAi = useCallback(async () => {
    if (state.bonds.length === 0 && state.atomLabels.length === 0) return;
    setAiAnalyzing(true);
    setAiError(null);
    try {
      const res = await fetch("/api/backend/ai/analyze-structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bonds: state.bonds,
          atom_labels: state.atomLabels,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? "Failed to analyze structure");
      }
      setAiAnalysis(data);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to analyze structure",
      );
    } finally {
      setAiAnalyzing(false);
    }
  }, [state.bonds, state.atomLabels]);

  const handleOpenIn3DModal = () => {
    if (!hasAnyContent) return;
    const title = aiAnalysis?.iupac_name || graphAnalysis.formula || "Canvas Structure";
    const mol3d = convert2DCanvasTo3DMolecule(state.bonds, state.atomLabels, title);
    setPreview3DMolecule(mol3d);
  };

  const handleSendToFull3DStudio = () => {
    if (!preview3DMolecule) return;
    saveStudio3DMolecule(preview3DMolecule);
    setPreview3DMolecule(null);
    router.push("/student/tools/molecule-viewer");
  };

  const handleCopySmiles = async () => {
    if (!graphAnalysis.smiles) return;
    try {
      await navigator.clipboard.writeText(graphAnalysis.smiles);
      setCopiedSmiles(true);
      setTimeout(() => setCopiedSmiles(false), 1800);
    } catch {
      // Clipboard API unavailable in non-HTTPS test contexts
    }
  };

  const handleCheckChallenge = () => {
    const ch = ORGANIC_CHALLENGES[challengeIdx];
    const outcome = verifyOrganicChallenge(ch, graphAnalysis);
    setChallengeResult(outcome);
    if (outcome.passed) {
      try {
        confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
      } catch {
        // Ignore confetti failures in jsdom
      }
    }
  };

  // SVG Coordinate Conversion
  const getSvgCoordinates = useCallback((clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const CTM = svgRef.current.getScreenCTM();
    if (!CTM) return { x: 0, y: 0 };
    return {
      x: (clientX - CTM.e) / CTM.a,
      y: (clientY - CTM.f) / CTM.d,
    };
  }, []);

  const getSnapPos = useCallback(
    (mouse: Point, start: Point): Point => {
      const nearestToMouse = findNearestVertex(
        mouse,
        state.bonds,
        SNAP_THRESHOLD,
      );
      if (
        nearestToMouse &&
        (nearestToMouse.x !== start.x || nearestToMouse.y !== start.y)
      ) {
        return nearestToMouse;
      }
      const dx = mouse.x - start.x;
      const dy = mouse.y - start.y;
      const angle = Math.atan2(dy, dx);
      const snapAngle = Math.round(angle / (Math.PI / 6)) * (Math.PI / 6);
      return {
        x: start.x + Math.cos(snapAngle) * BOND_LENGTH,
        y: start.y + Math.sin(snapAngle) * BOND_LENGTH,
      };
    },
    [state.bonds],
  );

  const snappedPos = useMemo(() => {
    if (!currentStart || tool !== "bond") return null;
    return getSnapPos(mousePos, currentStart);
  }, [mousePos, currentStart, tool, getSnapPos]);

  const chainPreview = useMemo(() => {
    if (!currentStart || tool !== "chain") return null;
    return generateZigZagChain(currentStart, mousePos, BOND_LENGTH);
  }, [currentStart, tool, mousePos]);

  const { hoveredBondIdx, hoveredLabelIdx, hoveredChargeIdx, hoveredArrowIdx } =
    useMemo(() => {
      if (tool !== "eraser") {
        return {
          hoveredBondIdx: -1,
          hoveredLabelIdx: -1,
          hoveredChargeIdx: -1,
          hoveredArrowIdx: -1,
        };
      }
      let closestBond = -1;
      let closestBondDist = SNAP_THRESHOLD;
      state.bonds.forEach((bond, idx) => {
        const d = pointToSegmentDist(mousePos, bond.start, bond.end);
        if (d < closestBondDist) {
          closestBondDist = d;
          closestBond = idx;
        }
      });

      let closestLabel = -1;
      let closestLabelDist = SNAP_THRESHOLD;
      state.atomLabels.forEach((label, idx) => {
        const d = Math.hypot(
          label.position.x - mousePos.x,
          label.position.y - mousePos.y,
        );
        if (d < closestLabelDist) {
          closestLabelDist = d;
          closestLabel = idx;
        }
      });

      let closestCharge = -1;
      let closestChargeDist = SNAP_THRESHOLD;
      state.charges.forEach((ch, idx) => {
        const d = Math.hypot(
          ch.position.x - mousePos.x,
          ch.position.y - mousePos.y,
        );
        if (d < closestChargeDist) {
          closestChargeDist = d;
          closestCharge = idx;
        }
      });

      let closestArrow = -1;
      let closestArrowDist = SNAP_THRESHOLD;
      state.arrows.forEach((ar, idx) => {
        const d = pointToSegmentDist(mousePos, ar.start, ar.end);
        if (d < closestArrowDist) {
          closestArrowDist = d;
          closestArrow = idx;
        }
      });

      return {
        hoveredBondIdx: closestBond,
        hoveredLabelIdx: closestLabel,
        hoveredChargeIdx: closestCharge,
        hoveredArrowIdx: closestArrow,
      };
    }, [mousePos, tool, state.bonds, state.atomLabels, state.charges, state.arrows]);

  const nearestVertex = useMemo(() => {
    if (
      (tool !== "bond" && tool !== "chain" && tool !== "template") ||
      currentStart
    )
      return null;
    return findNearestVertex(mousePos, state.bonds, SNAP_THRESHOLD);
  }, [mousePos, tool, currentStart, state.bonds]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.isContentEditable
      )
        return;

      if (e.key === "Escape") {
        setCurrentStart(null);
        return;
      }
      if (e.key === "Delete") {
        clear();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && e.shiftKey) {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") {
        e.preventDefault();
        redo();
        return;
      }

      if (!e.ctrlKey && !e.metaKey) {
        const bondMap: Record<string, BondKind> = {
          "1": "single",
          "2": "double",
          "3": "triple",
          "4": "wedge",
          "5": "dash",
        };
        if (bondMap[e.key]) {
          setTool("bond");
          setBondType(bondMap[e.key]);
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo, clear]);

  // Pointer handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY, vx: viewBox.x, vy: viewBox.y });
      return;
    }
    if (e.button !== 0) return;

    const targetEl = e.target as Element;
    if (typeof targetEl.setPointerCapture === "function") {
      try {
        targetEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in jsdom
      }
    }

    const coords = getSvgCoordinates(e.clientX, e.clientY);

    if (tool === "bond" || tool === "chain") {
      if (!currentStart) {
        const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
        setCurrentStart(vertex ?? coords);
      }
    } else if (tool === "arrow") {
      if (!currentStart) {
        setCurrentStart(coords);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const targetEl = e.target as Element;
    if (typeof targetEl.releasePointerCapture === "function") {
      try {
        targetEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (e.button === 1 || isPanning) {
      setIsPanning(false);
      setPanStart(null);
      return;
    }
    if (e.button !== 0) return;

    const coords = getSvgCoordinates(e.clientX, e.clientY);

    if (tool === "eraser") {
      let eraseLabelIdx = -1;
      let eraseLabelDist = SNAP_THRESHOLD;
      state.atomLabels.forEach((label, idx) => {
        const d = Math.hypot(
          label.position.x - coords.x,
          label.position.y - coords.y,
        );
        if (d < eraseLabelDist) {
          eraseLabelDist = d;
          eraseLabelIdx = idx;
        }
      });

      let eraseChargeIdx = -1;
      let eraseChargeDist = SNAP_THRESHOLD;
      state.charges.forEach((ch, idx) => {
        const d = Math.hypot(ch.position.x - coords.x, ch.position.y - coords.y);
        if (d < eraseChargeDist) {
          eraseChargeDist = d;
          eraseChargeIdx = idx;
        }
      });

      let eraseArrowIdx = -1;
      let eraseArrowDist = SNAP_THRESHOLD;
      state.arrows.forEach((ar, idx) => {
        const d = pointToSegmentDist(coords, ar.start, ar.end);
        if (d < eraseArrowDist) {
          eraseArrowDist = d;
          eraseArrowIdx = idx;
        }
      });

      let eraseBondIdx = -1;
      let eraseBondDist = SNAP_THRESHOLD;
      state.bonds.forEach((bond, idx) => {
        const d = pointToSegmentDist(coords, bond.start, bond.end);
        if (d < eraseBondDist) {
          eraseBondDist = d;
          eraseBondIdx = idx;
        }
      });

      if (eraseChargeIdx >= 0) {
        pushState({
          ...state,
          charges: state.charges.filter((_, i) => i !== eraseChargeIdx),
        });
      } else if (eraseLabelIdx >= 0) {
        pushState({
          ...state,
          atomLabels: state.atomLabels.filter((_, i) => i !== eraseLabelIdx),
        });
      } else if (eraseArrowIdx >= 0) {
        pushState({
          ...state,
          arrows: state.arrows.filter((_, i) => i !== eraseArrowIdx),
        });
      } else if (eraseBondIdx >= 0) {
        pushState({
          ...state,
          bonds: state.bonds.filter((_, i) => i !== eraseBondIdx),
        });
      }
      return;
    }

    if (tool === "label") {
      const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
      const pos = vertex ?? coords;
      const filtered = state.atomLabels.filter(
        (l) => Math.hypot(l.position.x - pos.x, l.position.y - pos.y) > 8,
      );
      pushState({
        ...state,
        atomLabels: [...filtered, { position: pos, label: selectedLabel }],
      });
      return;
    }

    if (tool === "charge") {
      const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
      const pos = vertex ?? coords;
      pushState({
        ...state,
        charges: [...state.charges, { position: pos, symbol: selectedCharge }],
      });
      return;
    }

    if (tool === "bond" && currentStart) {
      const snap = getSnapPos(coords, currentStart);
      pushState({
        ...state,
        bonds: [
          ...state.bonds,
          { start: currentStart, end: snap, type: bondType },
        ],
      });
      setCurrentStart(null);
      return;
    }

    if (tool === "chain" && currentStart) {
      const { bonds: newBonds } = generateZigZagChain(
        currentStart,
        coords,
        BOND_LENGTH,
      );
      pushState({
        ...state,
        bonds: [...state.bonds, ...newBonds],
      });
      setCurrentStart(null);
      return;
    }

    if (tool === "arrow" && currentStart) {
      if (Math.hypot(coords.x - currentStart.x, coords.y - currentStart.y) > 8) {
        pushState({
          ...state,
          arrows: [
            ...state.arrows,
            { start: currentStart, end: coords, kind: selectedArrowKind },
          ],
        });
      }
      setCurrentStart(null);
      return;
    }

    if (tool === "template") {
      const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
      if (selectedTemplate.kind === "ring") {
        const newBonds = generateRingBonds(
          selectedTemplate.value,
          coords,
          BOND_LENGTH,
          vertex,
        );
        pushState({ ...state, bonds: [...state.bonds, ...newBonds] });
      } else {
        const anchor = vertex ?? coords;
        const { bonds: newBonds, atomLabels: newLabels } =
          generateFunctionalGroupStamp(
            selectedTemplate.value,
            anchor,
            -Math.PI / 6,
            BOND_LENGTH,
          );
        pushState({
          ...state,
          bonds: [...state.bonds, ...newBonds],
          atomLabels: [...state.atomLabels, ...newLabels],
        });
      }
      setTool("bond");
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const coords = getSvgCoordinates(e.clientX, e.clientY);
    setMousePos(coords);

    if (isPanning && panStart) {
      const dx =
        (e.clientX - panStart.x) *
        (viewBox.width / (containerRef.current?.clientWidth ?? 800));
      const dy =
        (e.clientY - panStart.y) *
        (viewBox.height / (containerRef.current?.clientHeight ?? 600));
      setViewBox((prev) => ({
        ...prev,
        x: panStart.vx - dx,
        y: panStart.vy - dy,
      }));
    }
  };

  const handlePointerCancel = () => {
    setIsPanning(false);
    setPanStart(null);
    setCurrentStart(null);
  };

  const handleRightClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setCurrentStart(null);
  };

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;
    const CTM = svg.getScreenCTM();
    if (!CTM) return;
    const cursorX = (e.clientX - CTM.e) / CTM.a;
    const cursorY = (e.clientY - CTM.f) / CTM.d;
    const factor = e.deltaY > 0 ? 1.1 : 0.9;

    setViewBox((prev) => {
      const newW = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev.width * factor));
      const newH = Math.min(
        MAX_ZOOM * 0.75,
        Math.max(MIN_ZOOM * 0.75, prev.height * factor),
      );
      const ratioW = newW / prev.width;
      const ratioH = newH / prev.height;
      return {
        x: cursorX - (cursorX - prev.x) * ratioW,
        y: cursorY - (cursorY - prev.y) * ratioH,
        width: newW,
        height: newH,
      };
    });
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  const resetView = () => setViewBox(DEFAULT_VIEWBOX);

  const zoomIn = () => {
    setViewBox((prev) => ({
      x: prev.x + prev.width * 0.1,
      y: prev.y + prev.height * 0.1,
      width: Math.max(MIN_ZOOM, prev.width * 0.8),
      height: Math.max(MIN_ZOOM * 0.75, prev.height * 0.8),
    }));
  };

  const zoomOut = () => {
    setViewBox((prev) => ({
      x: prev.x - prev.width * 0.1,
      y: prev.y - prev.height * 0.1,
      width: Math.min(MAX_ZOOM, prev.width * 1.2),
      height: Math.min(MAX_ZOOM * 0.75, prev.height * 1.2),
    }));
  };

  const buildCleanExportSvg = (): {
    svgString: string;
    width: number;
    height: number;
  } | null => {
    if (!svgRef.current) return null;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

    clone.querySelectorAll("[data-preview]").forEach((el) => el.remove());
    clone.querySelector("rect[fill='url(#dotGrid)']")?.remove();
    clone.querySelector("rect[fill='url(#lineGrid)']")?.remove();
    clone.querySelector("#dotGrid")?.remove();
    clone.querySelector("#lineGrid")?.remove();

    const padding = 28;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;

    for (const bond of state.bonds) {
      for (const pt of [bond.start, bond.end]) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }
    for (const label of state.atomLabels) {
      minX = Math.min(minX, label.position.x);
      minY = Math.min(minY, label.position.y);
      maxX = Math.max(maxX, label.position.x);
      maxY = Math.max(maxY, label.position.y);
    }
    for (const ar of state.arrows) {
      for (const pt of [ar.start, ar.end]) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }
    for (const ch of state.charges) {
      minX = Math.min(minX, ch.position.x);
      minY = Math.min(minY, ch.position.y);
      maxX = Math.max(maxX, ch.position.x);
      maxY = Math.max(maxY, ch.position.y);
    }

    if (!isFinite(minX)) {
      minX = viewBox.x;
      minY = viewBox.y;
      maxX = viewBox.x + viewBox.width;
      maxY = viewBox.y + viewBox.height;
    }

    const vbWidth = Math.max(120, maxX - minX + padding * 2);
    const vbHeight = Math.max(120, maxY - minY + padding * 2);
    clone.setAttribute(
      "viewBox",
      `${minX - padding} ${minY - padding} ${vbWidth} ${vbHeight}`,
    );

    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("x", String(minX - padding));
    bg.setAttribute("y", String(minY - padding));
    bg.setAttribute("width", String(vbWidth));
    bg.setAttribute("height", String(vbHeight));
    bg.setAttribute("fill", "white");
    clone.insertBefore(bg, clone.firstChild);

    return {
      svgString: new XMLSerializer().serializeToString(clone),
      width: Math.round(vbWidth),
      height: Math.round(vbHeight),
    };
  };

  const exportSvg = () => {
    const exported = buildCleanExportSvg();
    if (!exported) return;
    const blob = new Blob([exported.svgString], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "structure.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPng = () => {
    const exported = buildCleanExportSvg();
    if (!exported) return;
    const svgBlob = new Blob([exported.svgString], {
      type: "image/svg+xml;charset=utf-8",
    });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = exported.width * 2;
      canvas.height = exported.height * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0, exported.width, exported.height);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = "structure.png";
          a.click();
          URL.revokeObjectURL(pngUrl);
        }, "image/png");
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.src = svgUrl;
  };

  const isDarkSurface = surfaceTheme === "blueprint";
  const defaultBondStroke = isDarkSurface ? "#e2e8f0" : "#1e293b";

  const aromaticInfo = useMemo(
    () =>
      aromaticCircle
        ? detectAromaticCircles(state.bonds)
        : { circles: [], ringBondIndices: new Set<number>() },
    [aromaticCircle, state.bonds],
  );

  // Bond angle protractor when extending an existing vertex
  const protractorInfo = useMemo(() => {
    if (tool !== "bond" || !currentStart || !snappedPos) return null;
    const neighborBond = state.bonds.find(
      (b) =>
        Math.hypot(b.start.x - currentStart.x, b.start.y - currentStart.y) <=
          SNAP_THRESHOLD ||
        Math.hypot(b.end.x - currentStart.x, b.end.y - currentStart.y) <=
          SNAP_THRESHOLD,
    );
    if (!neighborBond) return null;
    const other =
      Math.hypot(
        neighborBond.start.x - currentStart.x,
        neighborBond.start.y - currentStart.y,
      ) <= SNAP_THRESHOLD
        ? neighborBond.end
        : neighborBond.start;

    const a1 = Math.atan2(other.y - currentStart.y, other.x - currentStart.x);
    const a2 = Math.atan2(
      snappedPos.y - currentStart.y,
      snappedPos.x - currentStart.x,
    );
    let diff = Math.abs(((a2 - a1) * 180) / Math.PI);
    if (diff > 180) diff = 360 - diff;
    const deg = Math.round(diff);

    const r = 24;
    return {
      cx: currentStart.x,
      cy: currentStart.y,
      p1x: currentStart.x + Math.cos(a1) * r,
      p1y: currentStart.y + Math.sin(a1) * r,
      p2x: currentStart.x + Math.cos(a2) * r,
      p2y: currentStart.y + Math.sin(a2) * r,
      labelX: currentStart.x + Math.cos((a1 + a2) / 2) * (r + 14),
      labelY: currentStart.y + Math.sin((a1 + a2) / 2) * (r + 14),
      deg,
    };
  }, [tool, currentStart, snappedPos, state.bonds]);

  // Bond Rendering
  const renderBond = (
    bond: Bond,
    id: string | number,
    idx: number,
    isPreview = false,
  ) => {
    const dx = bond.end.x - bond.start.x;
    const dy = bond.end.y - bond.start.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const effectiveType =
      aromaticCircle && aromaticInfo.ringBondIndices.has(idx) && bond.type === "double"
        ? "single"
        : bond.type;

    const isHovered = tool === "eraser" && hoveredBondIdx === idx && !isPreview;
    const strokeColor = isHovered
      ? "#ef4444"
      : isPreview
        ? "#94a3b8"
        : defaultBondStroke;
    const strokeOpacity = isPreview ? 0.5 : isHovered ? 0.8 : 1;
    const dashArray = isPreview ? "6,4" : undefined;

    const baseProps = {
      stroke: strokeColor,
      strokeOpacity,
      strokeLinecap: "round" as const,
      strokeDasharray: dashArray,
    };

    if (effectiveType === "single") {
      return (
        <line
          key={id}
          x1={bond.start.x}
          y1={bond.start.y}
          x2={bond.end.x}
          y2={bond.end.y}
          strokeWidth="2.5"
          {...baseProps}
        />
      );
    }

    if (effectiveType === "double") {
      const offset = 2.5;
      return (
        <g key={id}>
          <line
            x1={bond.start.x + nx * offset}
            y1={bond.start.y + ny * offset}
            x2={bond.end.x + nx * offset}
            y2={bond.end.y + ny * offset}
            strokeWidth="2"
            {...baseProps}
          />
          <line
            x1={bond.start.x - nx * offset}
            y1={bond.start.y - ny * offset}
            x2={bond.end.x - nx * offset}
            y2={bond.end.y - ny * offset}
            strokeWidth="2"
            {...baseProps}
          />
        </g>
      );
    }

    if (effectiveType === "triple") {
      const offset = 3.5;
      return (
        <g key={id}>
          <line
            x1={bond.start.x}
            y1={bond.start.y}
            x2={bond.end.x}
            y2={bond.end.y}
            strokeWidth="2"
            {...baseProps}
          />
          <line
            x1={bond.start.x + nx * offset}
            y1={bond.start.y + ny * offset}
            x2={bond.end.x + nx * offset}
            y2={bond.end.y + ny * offset}
            strokeWidth="2"
            {...baseProps}
          />
          <line
            x1={bond.start.x - nx * offset}
            y1={bond.start.y - ny * offset}
            x2={bond.end.x - nx * offset}
            y2={bond.end.y - ny * offset}
            strokeWidth="2"
            {...baseProps}
          />
        </g>
      );
    }

    if (effectiveType === "wedge") {
      const w = 6;
      const points = [
        `${bond.start.x},${bond.start.y}`,
        `${bond.end.x + nx * w},${bond.end.y + ny * w}`,
        `${bond.end.x - nx * w},${bond.end.y - ny * w}`,
      ].join(" ");
      return (
        <polygon
          key={id}
          points={points}
          fill={isHovered ? "#ef4444" : isPreview ? "#94a3b8" : defaultBondStroke}
          fillOpacity={isPreview ? 0.4 : isHovered ? 0.7 : 1}
          stroke="none"
        />
      );
    }

    if (effectiveType === "dash") {
      const segments = 7;
      const lines = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const cx = bond.start.x + dx * t;
        const cy = bond.start.y + dy * t;
        const halfW = t * 5 + 1;
        lines.push(
          <line
            key={`${id}-${i}`}
            x1={cx + nx * halfW}
            y1={cy + ny * halfW}
            x2={cx - nx * halfW}
            y2={cy - ny * halfW}
            strokeWidth="1.5"
            {...baseProps}
          />,
        );
      }
      return <g key={id}>{lines}</g>;
    }

    return null;
  };

  const renderMechanismArrow = (
    ar: MechanismArrow,
    id: string | number,
    idx: number,
    isPreview = false,
  ) => {
    const isHovered = tool === "eraser" && hoveredArrowIdx === idx && !isPreview;
    const color = isHovered
      ? "#ef4444"
      : ar.kind.startsWith("curved")
        ? "#7c3aed"
        : "#0f172a";
    const opacity = isPreview ? 0.5 : 1;

    const dx = ar.end.x - ar.start.x;
    const dy = ar.end.y - ar.start.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    if (ar.kind === "curved_full" || ar.kind === "curved_half") {
      const mx = (ar.start.x + ar.end.x) / 2 + nx * Math.min(48, len * 0.4);
      const my = (ar.start.y + ar.end.y) / 2 + ny * Math.min(48, len * 0.4);
      return (
        <path
          key={id}
          d={`M ${ar.start.x} ${ar.start.y} Q ${mx} ${my} ${ar.end.x} ${ar.end.y}`}
          fill="none"
          stroke={color}
          strokeOpacity={opacity}
          strokeWidth="2"
          strokeDasharray={ar.kind === "curved_half" ? "4,3" : undefined}
          markerEnd="url(#arrowHeadViolet)"
        />
      );
    }

    if (ar.kind === "equilibrium") {
      const off = 3.5;
      return (
        <g key={id} stroke={color} strokeOpacity={opacity} strokeWidth="2">
          <line
            x1={ar.start.x + nx * off}
            y1={ar.start.y + ny * off}
            x2={ar.end.x + nx * off}
            y2={ar.end.y + ny * off}
            markerEnd="url(#arrowHeadDark)"
          />
          <line
            x1={ar.end.x - nx * off}
            y1={ar.end.y - ny * off}
            x2={ar.start.x - nx * off}
            y2={ar.start.y - ny * off}
            markerEnd="url(#arrowHeadDark)"
          />
        </g>
      );
    }

    if (ar.kind === "resonance") {
      return (
        <line
          key={id}
          x1={ar.start.x}
          y1={ar.start.y}
          x2={ar.end.x}
          y2={ar.end.y}
          stroke={color}
          strokeOpacity={opacity}
          strokeWidth="2"
          markerStart="url(#arrowHeadDark)"
          markerEnd="url(#arrowHeadDark)"
        />
      );
    }

    return (
      <line
        key={id}
        x1={ar.start.x}
        y1={ar.start.y}
        x2={ar.end.x}
        y2={ar.end.y}
        stroke={color}
        strokeOpacity={opacity}
        strokeWidth="2.2"
        markerEnd="url(#arrowHeadDark)"
      />
    );
  };

  const activeChallenge = ORGANIC_CHALLENGES[challengeIdx];

  return (
    <div className="flex flex-col h-full bg-slate-50 border border-slate-200 rounded-2xl shadow-xl overflow-hidden select-none">
      {/* Toolbar */}
      <div className="bg-white border-b border-slate-200 px-3 py-2.5 flex gap-2.5 items-center flex-wrap">
        <h2 className="text-base font-bold text-slate-800 flex items-center gap-1.5 mr-1">
          <Hexagon className="w-5 h-5 text-blue-500" />
          Structure Editor
        </h2>

        {/* Primary Tool Buttons */}
        <div className="flex gap-0.5 border-r border-slate-200 pr-2.5">
          <button
            type="button"
            onClick={() => {
              setTool("bond");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "bond"
                ? "bg-blue-50 border-blue-300 text-blue-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Draw Bond (1–5 to pick type)">
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTool("chain");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "chain"
                ? "bg-sky-50 border-sky-300 text-sky-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Zig-Zag Carbon Chain Tool">
            <GitBranch className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTool("label");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "label"
                ? "bg-emerald-50 border-emerald-300 text-emerald-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Add Atom Label">
            <Type className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTool("template");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "template"
                ? "bg-indigo-50 border-indigo-300 text-indigo-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Rings & Functional Group Stamps">
            <Hexagon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTool("charge");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "charge"
                ? "bg-amber-50 border-amber-300 text-amber-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Formal Charge & Lone Pair Tool">
            <Zap className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTool("arrow");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "arrow"
                ? "bg-purple-50 border-purple-300 text-purple-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Reaction & Mechanism Arrows">
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTool("eraser");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all border-2",
              tool === "eraser"
                ? "bg-red-50 border-red-300 text-red-500 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Eraser">
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tool Selector */}
        {tool === "bond" && (
          <div className="flex gap-0.5 border-r border-slate-200 pr-2.5">
            {[
              { type: "single" as BondKind, label: "—", key: "1" },
              { type: "double" as BondKind, label: "=", key: "2" },
              { type: "triple" as BondKind, label: "≡", key: "3" },
              { type: "wedge" as BondKind, label: "▲", key: "4" },
              { type: "dash" as BondKind, label: "┄", key: "5" },
            ].map(({ type, label, key }) => (
              <button
                key={type}
                type="button"
                onClick={() => setBondType(type)}
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-semibold transition-all",
                  bondType === type
                    ? "bg-slate-800 text-white shadow-sm"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                )}
                title={`${type} bond (${key})`}>
                {label}
              </button>
            ))}
          </div>
        )}

        {tool === "label" && (
          <div className="flex gap-0.5 border-r border-slate-200 pr-2.5 overflow-x-auto">
            {ATOM_LABELS.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedLabel(label)}
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-bold transition-all",
                  selectedLabel === label
                    ? "text-white shadow-sm"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                )}
                style={
                  selectedLabel === label
                    ? { backgroundColor: ATOM_COLORS[label] ?? "#374151" }
                    : undefined
                }>
                {label}
              </button>
            ))}
          </div>
        )}

        {tool === "template" && (
          <div className="flex flex-wrap gap-1 border-r border-slate-200 pr-2.5">
            {(
              [
                { kind: "benzene", label: "Benzene" },
                { kind: "cyclohexane", label: "C6 Ring" },
                { kind: "cyclopentane", label: "C5 Ring" },
                { kind: "cyclopropane", label: "C3 Ring" },
                { kind: "chair", label: "Chair" },
                { kind: "naphthalene", label: "Naphthalene" },
              ] as const
            ).map((r) => (
              <button
                key={r.kind}
                type="button"
                onClick={() =>
                  setSelectedTemplate({ kind: "ring", value: r.kind })
                }
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-medium",
                  selectedTemplate.kind === "ring" &&
                    selectedTemplate.value === r.kind
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}>
                {r.label}
              </button>
            ))}
            {(
              [
                { kind: "OH", label: "-OH" },
                { kind: "COOH", label: "-COOH" },
                { kind: "CHO", label: "-CHO" },
                { kind: "NH2", label: "-NH₂" },
                { kind: "NO2", label: "-NO₂" },
                { kind: "CN", label: "-CN" },
                { kind: "OCH3", label: "-OCH₃" },
              ] as const
            ).map((fg) => (
              <button
                key={fg.kind}
                type="button"
                onClick={() =>
                  setSelectedTemplate({ kind: "group", value: fg.kind })
                }
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-semibold",
                  selectedTemplate.kind === "group" &&
                    selectedTemplate.value === fg.kind
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                )}>
                {fg.label}
              </button>
            ))}
          </div>
        )}

        {tool === "charge" && (
          <div className="flex gap-1 border-r border-slate-200 pr-2.5">
            {CHARGE_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setSelectedCharge(sym)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-extrabold",
                  selectedCharge === sym
                    ? "bg-amber-500 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}>
                {sym}
              </button>
            ))}
          </div>
        )}

        {tool === "arrow" && (
          <div className="flex gap-1 border-r border-slate-200 pr-2.5">
            {(
              [
                { kind: "curved_full", label: "Curved 2e⁻" },
                { kind: "curved_half", label: "Fishhook 1e⁻" },
                { kind: "reaction", label: "Reaction →" },
                { kind: "equilibrium", label: "Equil ⇌" },
                { kind: "resonance", label: "Res ↔" },
              ] as const
            ).map((ar) => (
              <button
                key={ar.kind}
                type="button"
                onClick={() => setSelectedArrowKind(ar.kind)}
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-medium",
                  selectedArrowKind === ar.kind
                    ? "bg-purple-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}>
                {ar.label}
              </button>
            ))}
          </div>
        )}

        {/* Quick Benzene button for immediate 1-click access */}
        {tool !== "template" && (
          <button
            type="button"
            onClick={() => {
              setSelectedTemplate({ kind: "ring", value: "benzene" });
              setTool("template");
              setCurrentStart(null);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 border border-indigo-200 text-indigo-600 hover:bg-indigo-50"
            title="Stamp Rings & Functional Groups">
            <Hexagon className="w-3.5 h-3.5" /> Stamps
          </button>
        )}

        {/* History */}
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            className={cn(
              "p-2 rounded-lg transition-colors",
              history.length > 0
                ? "hover:bg-slate-100 text-slate-600"
                : "text-slate-300 cursor-not-allowed",
            )}
            title="Undo (Ctrl+Z)">
            <Undo className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            className={cn(
              "p-2 rounded-lg transition-colors",
              future.length > 0
                ? "hover:bg-slate-100 text-slate-600"
                : "text-slate-300 cursor-not-allowed",
            )}
            title="Redo (Ctrl+Shift+Z)">
            <Redo className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={clear}
            className="p-2 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors"
            title="Clear All (Delete)">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Right Actions */}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setVisualStyle((s) => (s === "color" ? "skeletal" : "color"))
            }
            className={cn(
              "px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              visualStyle === "skeletal"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50",
            )}
            title="Toggle Textbook Skeletal vs. Color Badges">
            {visualStyle === "skeletal" ? "Style: Skeletal" : "Style: Color"}
          </button>

          <button
            type="button"
            onClick={() => setAromaticCircle((v) => !v)}
            className={cn(
              "px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              aromaticCircle
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50",
            )}
            title="Render Aromatic Ring Circle">
            Aromatic ○
          </button>

          <select
            aria-label="Canvas theme"
            value={surfaceTheme}
            onChange={(e) =>
              setSurfaceTheme(
                e.target.value as "dots" | "grid" | "clean" | "blueprint",
              )
            }
            className="px-2 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700">
            <option value="dots">Dots</option>
            <option value="grid">Graph Grid</option>
            <option value="clean">Clean White</option>
            <option value="blueprint">Blueprint</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setChallengeOpen((v) => !v);
              setChallengeResult(null);
            }}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              challengeOpen
                ? "bg-amber-500 text-white border-amber-500"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50",
            )}>
            <Target className="w-3.5 h-3.5" /> Practice
          </button>

          <button
            type="button"
            onClick={zoomIn}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
            title="Zoom In">
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono text-slate-400 w-9 text-center tabular-nums">
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={zoomOut}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
            title="Zoom Out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
            title="Reset View">
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={handleOpenIn3DModal}
            disabled={!hasAnyContent}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-xs font-medium shadow-sm transition-colors">
            <Box className="w-3.5 h-3.5" /> View in 3D
          </button>

          <button
            type="button"
            onClick={handleAnalyzeWithAi}
            disabled={
              (state.bonds.length === 0 && state.atomLabels.length === 0) ||
              aiAnalyzing
            }
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-50 text-xs font-medium shadow-sm transition-colors">
            {aiAnalyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {aiAnalyzing ? "Analyzing..." : "Analyze with AI"}
          </button>

          <button
            type="button"
            onClick={exportSvg}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-medium shadow-sm transition-colors">
            <Save className="w-3.5 h-3.5" /> SVG
          </button>

          <button
            type="button"
            onClick={exportPng}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-700 text-white rounded-lg hover:bg-slate-800 text-xs font-medium shadow-sm transition-colors">
            <ImageIcon className="w-3.5 h-3.5" /> PNG
          </button>
        </div>
      </div>

      {/* Live Chemistry Telemetry Status Bar */}
      <div className="bg-slate-100 border-b border-slate-200 px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            <strong className="text-slate-500">Formula:</strong>{" "}
            <span className="font-mono font-bold text-slate-900">
              {graphAnalysis.formulaDisplay}
            </span>
          </span>
          <span>
            <strong className="text-slate-500">Molar Mass:</strong>{" "}
            <span className="font-mono font-semibold text-slate-800">
              {graphAnalysis.molarMass.toFixed(2)} g/mol
            </span>
          </span>
          <span>
            <strong className="text-slate-500">IHD:</strong>{" "}
            <span className="font-mono font-semibold text-slate-800">
              {graphAnalysis.ihd}
            </span>
          </span>
          <span>
            <strong className="text-slate-500">Rings:</strong>{" "}
            <span className="font-mono font-semibold text-slate-800">
              {graphAnalysis.ringCount}
            </span>
          </span>
          {graphAnalysis.smiles && (
            <div className="flex items-center gap-1.5">
              <strong className="text-slate-500">SMILES:</strong>
              <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-indigo-700">
                {graphAnalysis.smiles}
              </code>
              <button
                type="button"
                onClick={handleCopySmiles}
                title="Copy SMILES"
                className="p-1 rounded hover:bg-slate-200 text-slate-500">
                {copiedSmiles ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          )}
        </div>

        <div>
          {graphAnalysis.valenceErrors.length === 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
              <Check className="w-3 h-3" /> Valence OK
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-semibold">
              <AlertTriangle className="w-3 h-3" />
              {graphAnalysis.valenceErrors[0].message}
              {graphAnalysis.valenceErrors.length > 1
                ? ` (+${graphAnalysis.valenceErrors.length - 1} more)`
                : ""}
            </span>
          )}
        </div>
      </div>

      {/* Draw-the-Molecule Practice Banner */}
      {challengeOpen && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-bold text-amber-900">
              Practice Target ({challengeIdx + 1}/{ORGANIC_CHALLENGES.length}): Draw{" "}
              <span className="underline">{activeChallenge.name}</span>
            </p>
            <p className="text-amber-800">{activeChallenge.hint}</p>
            {challengeResult && (
              <p
                className={cn(
                  "font-semibold pt-0.5",
                  challengeResult.passed ? "text-emerald-700" : "text-red-700",
                )}>
                {challengeResult.feedback}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCheckChallenge}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold">
              Check Drawing
            </button>
            <button
              type="button"
              onClick={() => {
                setChallengeIdx((i) => (i + 1) % ORGANIC_CHALLENGES.length);
                setChallengeResult(null);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 flex items-center gap-1">
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* AI Structure Analysis Drawer */}
      {(aiAnalysis || aiError) && (
        <div className="bg-violet-50 border-b border-violet-200 px-4 py-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-violet-700">
                  <Sparkles className="w-3.5 h-3.5" /> AI Structure Analysis
                </span>
                {aiAnalysis?.molecular_formula && (
                  <span className="px-2 py-0.5 rounded bg-white border border-violet-200 font-mono text-xs font-bold text-slate-800">
                    {aiAnalysis.molecular_formula}
                  </span>
                )}
                {aiAnalysis?.confidence && (
                  <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[11px] font-semibold capitalize">
                    {aiAnalysis.confidence} confidence
                  </span>
                )}
              </div>
              {aiError ? (
                <p className="text-xs text-red-700">{aiError}</p>
              ) : aiAnalysis ? (
                <>
                  <p className="font-bold text-slate-800">
                    {aiAnalysis.iupac_name}
                    {aiAnalysis.common_name &&
                    aiAnalysis.common_name.toLowerCase() !==
                      aiAnalysis.iupac_name.toLowerCase()
                      ? ` (${aiAnalysis.common_name})`
                      : ""}
                  </p>
                  {aiAnalysis.functional_groups &&
                    aiAnalysis.functional_groups.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {aiAnalysis.functional_groups.map((fg) => (
                          <span
                            key={fg}
                            className="px-2 py-0.5 rounded-full bg-white border border-violet-200 text-violet-800 text-xs font-medium">
                            {fg}
                          </span>
                        ))}
                      </div>
                    )}
                  {aiAnalysis.hybridization_summary && (
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold">Hybridization:</span>{" "}
                      {aiAnalysis.hybridization_summary}
                    </p>
                  )}
                  {aiAnalysis.explanation && (
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {aiAnalysis.explanation}
                    </p>
                  )}
                </>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => {
                setAiAnalysis(null);
                setAiError(null);
              }}
              aria-label="Close AI analysis"
              className="p-1 text-slate-400 hover:text-slate-600 rounded">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Canvas Area */}
      <div
        ref={containerRef}
        className={cn(
          "flex-1 relative",
          isPanning
            ? "cursor-grabbing"
            : tool === "eraser"
              ? "cursor-pointer"
              : tool === "label" || tool === "charge"
                ? "cursor-cell"
                : "cursor-crosshair",
        )}
        style={{
          background: isDarkSurface
            ? "#0f172a"
            : surfaceTheme === "clean"
              ? "#ffffff"
              : "#f8fafc",
          touchAction: "none",
        }}>
        <svg
          ref={svgRef}
          className="w-full h-full block"
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onContextMenu={handleRightClick}>
          <defs>
            <pattern
              id="dotGrid"
              x="0"
              y="0"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse">
              <circle
                cx="10"
                cy="10"
                r="0.8"
                fill={isDarkSurface ? "#38bdf8" : "#cbd5e1"}
                fillOpacity={isDarkSurface ? "0.25" : "0.55"}
              />
            </pattern>
            <pattern
              id="lineGrid"
              x="0"
              y="0"
              width="25"
              height="25"
              patternUnits="userSpaceOnUse">
              <path
                d="M 25 0 L 0 0 0 25"
                fill="none"
                stroke={isDarkSurface ? "#1e3a8a" : "#e2e8f0"}
                strokeWidth="0.8"
              />
            </pattern>
            <marker
              id="arrowHeadDark"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto">
              <path d="M0,0 L0,6 L7,3 z" fill="#0f172a" />
            </marker>
            <marker
              id="arrowHeadViolet"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto">
              <path d="M0,0 L0,6 L7,3 z" fill="#7c3aed" />
            </marker>
          </defs>
          {surfaceTheme !== "clean" && (
            <rect
              x={viewBox.x - 2000}
              y={viewBox.y - 2000}
              width={Math.max(viewBox.width + 4000, 10000)}
              height={Math.max(viewBox.height + 4000, 10000)}
              fill={
                surfaceTheme === "grid" || surfaceTheme === "blueprint"
                  ? "url(#lineGrid)"
                  : "url(#dotGrid)"
              }
            />
          )}

          {/* Bonds */}
          {state.bonds.map((bond, idx) => renderBond(bond, idx, idx))}

          {/* Aromatic Ring Circles */}
          {aromaticCircle &&
            aromaticInfo.circles.map((c, idx) => (
              <circle
                key={`arom-ring-${idx}`}
                cx={c.cx}
                cy={c.cy}
                r={c.r}
                fill="none"
                stroke={defaultBondStroke}
                strokeWidth="2"
              />
            ))}

          {/* Mechanism & Reaction Arrows */}
          {state.arrows.map((ar, idx) =>
            renderMechanismArrow(ar, `arrow-${idx}`, idx),
          )}

          {/* Bond Preview + Angle Protractor */}
          {tool === "bond" && currentStart && snappedPos && (
            <g data-preview>
              {renderBond(
                { start: currentStart, end: snappedPos, type: bondType },
                "preview",
                -1,
                true,
              )}
              {protractorInfo && (
                <>
                  <circle
                    cx={protractorInfo.cx}
                    cy={protractorInfo.cy}
                    r="24"
                    fill="none"
                    stroke="#3b82f6"
                    strokeOpacity="0.35"
                    strokeDasharray="3,3"
                  />
                  <text
                    x={protractorInfo.labelX}
                    y={protractorInfo.labelY}
                    textAnchor="middle"
                    fill="#2563eb"
                    className="text-[11px] font-mono font-bold">
                    {protractorInfo.deg}°
                  </text>
                </>
              )}
            </g>
          )}

          {/* Zig-Zag Chain Preview */}
          {tool === "chain" && chainPreview && (
            <g data-preview>
              {chainPreview.bonds.map((b, i) =>
                renderBond(b, `chain-prev-${i}`, -1, true),
              )}
              <text
                x={mousePos.x + 12}
                y={mousePos.y - 10}
                fill="#0284c7"
                className="text-xs font-bold font-mono">
                C{chainPreview.carbonCount}
              </text>
            </g>
          )}

          {/* Arrow Preview */}
          {tool === "arrow" && currentStart && (
            <g data-preview>
              {renderMechanismArrow(
                { start: currentStart, end: mousePos, kind: selectedArrowKind },
                "arrow-preview",
                -1,
                true,
              )}
            </g>
          )}

          {/* Ring & Functional Group Preview */}
          {tool === "template" && (
            <g data-preview>
              {selectedTemplate.kind === "ring"
                ? generateRingBonds(
                    selectedTemplate.value,
                    mousePos,
                    BOND_LENGTH,
                    nearestVertex,
                  ).map((b, i) => renderBond(b, `tpl-prev-${i}`, -1, true))
                : generateFunctionalGroupStamp(
                    selectedTemplate.value,
                    nearestVertex ?? mousePos,
                    -Math.PI / 6,
                    BOND_LENGTH,
                  ).bonds.map((b, i) =>
                    renderBond(b, `fg-prev-${i}`, -1, true),
                  )}
            </g>
          )}

          {/* Nearest Vertex Indicator */}
          {nearestVertex && !currentStart && (
            <circle
              data-preview
              cx={nearestVertex.x}
              cy={nearestVertex.y}
              r="6"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2"
              className="animate-pulse"
            />
          )}

          {/* Live Over-Valence Warning Rings */}
          {graphAnalysis.valenceErrors.map((err) => (
            <g key={`val-err-${err.vertexId}`} data-preview>
              <circle
                cx={err.x}
                cy={err.y}
                r="16"
                fill="none"
                stroke="#dc2626"
                strokeWidth="2"
                strokeDasharray="4,3"
              />
              <text
                x={err.x + 14}
                y={err.y - 12}
                fill="#dc2626"
                className="text-[11px] font-extrabold">
                !
              </text>
            </g>
          ))}

          {/* Atom Labels */}
          {state.atomLabels.map((atom, idx) => {
            const color = ATOM_COLORS[atom.label] ?? "#374151";
            const bgColor = ATOM_BG_COLORS[atom.label] ?? "#f3f4f6";
            const isHovered = tool === "eraser" && hoveredLabelIdx === idx;
            const displayText =
              visualStyle === "skeletal"
                ? formatSkeletalLabel(atom.position, atom.label, state.bonds)
                : atom.label;
            const haloFill = isHovered
              ? "#fee2e2"
              : visualStyle === "skeletal"
                ? isDarkSurface
                  ? "#0f172a"
                  : "#ffffff"
                : bgColor;
            return (
              <g key={`label-${idx}`}>
                <circle
                  cx={atom.position.x}
                  cy={atom.position.y}
                  r={visualStyle === "skeletal" ? "11" : "13"}
                  fill={haloFill}
                  stroke={
                    isHovered
                      ? "#ef4444"
                      : visualStyle === "skeletal"
                        ? "none"
                        : color
                  }
                  strokeWidth="1.5"
                  strokeOpacity={isHovered ? 0.8 : 0.4}
                />
                <text
                  x={atom.position.x}
                  y={atom.position.y + 4.5}
                  textAnchor="middle"
                  fill={
                    visualStyle === "skeletal" && isDarkSurface
                      ? "#f8fafc"
                      : color
                  }
                  className={cn(
                    "font-bold font-sans select-none pointer-events-none",
                    visualStyle === "skeletal" ? "text-sm" : "text-xs",
                  )}>
                  {displayText}
                </text>
              </g>
            );
          })}

          {/* Formal Charges & Lone Pairs */}
          {state.charges.map((ch, idx) => {
            const isHovered = tool === "eraser" && hoveredChargeIdx === idx;
            return (
              <g key={`charge-${idx}`}>
                <circle
                  cx={ch.position.x + 12}
                  cy={ch.position.y - 12}
                  r="9"
                  fill={isHovered ? "#fee2e2" : "#fef3c7"}
                  stroke={isHovered ? "#ef4444" : "#d97706"}
                  strokeWidth="1.2"
                />
                <text
                  x={ch.position.x + 12}
                  y={ch.position.y - 8}
                  textAnchor="middle"
                  fill="#92400e"
                  className="text-xs font-black select-none pointer-events-none">
                  {ch.symbol}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Phase 4 Canvas -> 3D Bridge Modal */}
      <MoleculePreviewModal
        molecule={preview3DMolecule}
        onClose={() => setPreview3DMolecule(null)}
        onOpenFullStudio={handleSendToFull3DStudio}
      />
    </div>
  );
}
