"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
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
} from "lucide-react";
import { cn } from "@/lib/ui";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Point {
  x: number;
  y: number;
}

type BondKind = "single" | "double" | "triple" | "wedge" | "dash";

interface Bond {
  start: Point;
  end: Point;
  type: BondKind;
}

interface AtomLabel {
  position: Point;
  label: string;
}

interface CanvasState {
  bonds: Bond[];
  atomLabels: AtomLabel[];
}

interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const BOND_LENGTH = 50;
const SNAP_THRESHOLD = 15;
const ATOM_LABELS = ["C", "H", "O", "N", "S", "P", "Cl", "Br", "F", "I"];

const ATOM_COLORS: Record<string, string> = {
  C: "#374151", // gray-700
  H: "#9ca3af", // gray-400
  O: "#dc2626", // red-600
  N: "#2563eb", // blue-600
  S: "#ca8a04", // yellow-600
  P: "#ea580c", // orange-600
  Cl: "#16a34a", // green-600
  Br: "#92400e", // amber-800
  F: "#059669", // emerald-600
  I: "#7c3aed", // violet-600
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

// ─── Utility Functions ───────────────────────────────────────────────────────

/** Point-to-line-segment distance for accurate eraser */
function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Find the nearest existing vertex in a list of bonds */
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

// ─── Component ───────────────────────────────────────────────────────────────

export default function OrganicCanvas() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Canvas state with history
  const [state, setState] = useState<CanvasState>({
    bonds: [],
    atomLabels: [],
  });
  const [history, setHistory] = useState<CanvasState[]>([]);
  const [future, setFuture] = useState<CanvasState[]>([]);

  const [currentStart, setCurrentStart] = useState<Point | null>(null);
  const [mousePos, setMousePos] = useState<Point>({ x: 0, y: 0 });

  // Tool state
  const [tool, setTool] = useState<"bond" | "eraser" | "label" | "benzene">(
    "bond",
  );
  const [bondType, setBondType] = useState<BondKind>("single");
  const [selectedLabel, setSelectedLabel] = useState("C");

  // View transform
  const [viewBox, setViewBox] = useState<ViewBox>(DEFAULT_VIEWBOX);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{
    x: number;
    y: number;
    vx: number;
    vy: number;
  } | null>(null);

  const zoomPercent = Math.round((DEFAULT_VIEWBOX.width / viewBox.width) * 100);

  // ── Helpers ──────────────────────────────────────────────────────────────

  const pushState = useCallback(
    (newState: CanvasState) => {
      setHistory((prev) => [...prev.slice(-49), state]);
      setFuture([]);
      setState(newState);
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
    if (state.bonds.length === 0 && state.atomLabels.length === 0) return;
    pushState({ bonds: [], atomLabels: [] });
    setCurrentStart(null);
  }, [state, pushState]);

  // ── SVG Coordinate Conversion ───────────────────────────────────────────

  const getSvgCoordinates = useCallback((clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const CTM = svgRef.current.getScreenCTM();
    if (!CTM) return { x: 0, y: 0 };
    return {
      x: (clientX - CTM.e) / CTM.a,
      y: (clientY - CTM.f) / CTM.d,
    };
  }, []);

  // ── Synchronous Derived Values (no useEffect lag) ──────────────────────

  const getSnapPos = useCallback(
    (mouse: Point, start: Point): Point => {
      // 1. Prioritize connecting to existing atoms!
      // If the mouse is near an existing vertex, snap directly to it.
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

      // 2. Otherwise, fall back to drawing a new fixed-length, 30-degree snapped bond.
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

  // Derived: current snap position for bond preview
  const snappedPos = useMemo(() => {
    if (!currentStart) return null;
    return getSnapPos(mousePos, currentStart);
  }, [mousePos, currentStart, getSnapPos]);

  // Derived: hovered bond/label indices for eraser highlighting
  const { hoveredBondIdx, hoveredLabelIdx } = useMemo(() => {
    if (tool !== "eraser") return { hoveredBondIdx: -1, hoveredLabelIdx: -1 };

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

    return { hoveredBondIdx: closestBond, hoveredLabelIdx: closestLabel };
  }, [mousePos, tool, state.bonds, state.atomLabels]);

  // Derived: nearest vertex indicator (when not drawing)
  const nearestVertex = useMemo(() => {
    if (tool !== "bond" || currentStart) return null;
    return findNearestVertex(mousePos, state.bonds, SNAP_THRESHOLD);
  }, [mousePos, tool, currentStart, state.bonds]);

  // ── Keyboard Shortcuts ──────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't capture when typing in inputs, textareas, or contenteditable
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

      // Number keys for bond types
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

  // ── Event Handlers ──────────────────────────────────────────────────────

  const handlePointerDown = (e: React.PointerEvent) => {
    // Prevent default touch behaviors (like scrolling) to ensure pointer events work smoothly
    // but ONLY for touch devices so we don't break expected mouse behavior
    if (e.pointerType === "touch") {
      // e.preventDefault() here can break focus, so we rely on touch-action: none in CSS
    }

    // Middle mouse or Alt+Left for pan
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY, vx: viewBox.x, vy: viewBox.y });
      return;
    }

    if (e.button !== 0) return; // Only process left clicks for tools

    // Explicitly grab pointer capture so we keep receiving events even if the pointer leaves the SVG
    (e.target as Element).setPointerCapture(e.pointerId);

    const coords = getSvgCoordinates(e.clientX, e.clientY);

    if (tool === "eraser") {
      return; // handle eraser on pointerUp
    }

    if (tool === "label") {
      return; // handle label on pointerUp
    }

    if (tool === "bond") {
      if (!currentStart) {
        const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
        setCurrentStart(vertex ?? coords);
      }
    }

    if (tool === "benzene") {
      return; // handle benzene on pointerUp
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    (e.target as Element).releasePointerCapture(e.pointerId);

    // 1. If we were panning, just release the pan — do NOT draw
    if (e.button === 1 || isPanning) {
      setIsPanning(false);
      setPanStart(null);
      return;
    }

    // 2. Only left-click triggers drawing
    if (e.button !== 0) return;

    // 3. Original drawing logic
    const coords = getSvgCoordinates(e.clientX, e.clientY);

    if (tool === "eraser") {
      // Compute hovered targets inline for frame-perfect accuracy
      let eraseBondIdx = -1;
      let eraseBondDist = SNAP_THRESHOLD;
      state.bonds.forEach((bond, idx) => {
        const d = pointToSegmentDist(coords, bond.start, bond.end);
        if (d < eraseBondDist) {
          eraseBondDist = d;
          eraseBondIdx = idx;
        }
      });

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

      let newBonds = state.bonds;
      let newLabels = state.atomLabels;
      let changed = false;

      if (eraseLabelIdx >= 0) {
        newLabels = state.atomLabels.filter((_, i) => i !== eraseLabelIdx);
        changed = true;
      } else if (eraseBondIdx >= 0) {
        newBonds = state.bonds.filter((_, i) => i !== eraseBondIdx);
        changed = true;
      }
      if (changed) {
        pushState({ bonds: newBonds, atomLabels: newLabels });
      }
      return;
    }

    if (tool === "label") {
      const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
      const pos = vertex ?? coords;
      pushState({
        ...state,
        atomLabels: [
          ...state.atomLabels,
          { position: pos, label: selectedLabel },
        ],
      });
      return;
    }

    // Bond tool — compute snap inline for frame-perfect accuracy
    if (tool === "bond" && currentStart) {
      const snap = getSnapPos(coords, currentStart);
      pushState({
        ...state,
        bonds: [
          ...state.bonds,
          { start: currentStart, end: snap, type: bondType },
        ],
      });
      setCurrentStart(null); // Simple drawing: reset start on mouse up
      return;
    }

    if (tool === "benzene") {
      let centerPos = coords;
      const radius = 50;

      const vertex = findNearestVertex(coords, state.bonds, SNAP_THRESHOLD);
      if (vertex) {
        // Assume vertex is the top point of the hexagon (angle = -PI/2)
        // So centerPos.y = vertex.y + radius
        centerPos = { x: vertex.x, y: vertex.y + radius };
      }

      const vertices: Point[] = Array.from({ length: 6 }).map((_, i) => {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        return {
          x: centerPos.x + Math.cos(angle) * radius,
          y: centerPos.y + Math.sin(angle) * radius,
        };
      });

      const newBonds: Bond[] = vertices.map((pt, i) => ({
        start: pt,
        end: vertices[(i + 1) % 6],
        type: i % 2 === 0 ? "double" : "single",
      }));

      pushState({ ...state, bonds: [...state.bonds, ...newBonds] });
      setTool("bond"); // auto-switch back to bond tool
      return;
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const coords = getSvgCoordinates(e.clientX, e.clientY);
    setMousePos(coords);

    // Panning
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
    // Only zoom if ctrlKey or metaKey is pressed to allow page scrolling
    // if (e.ctrlKey || e.metaKey) {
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
    // }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  // ── Actions ─────────────────────────────────────────────────────────────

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

  const exportSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

    // 1. Remove preview elements AND the background grid
    clone.querySelectorAll("[data-preview]").forEach((el) => el.remove());
    clone.querySelector("rect[fill='url(#dotGrid)']")?.remove();
    clone.querySelector("defs")?.remove();

    // 2. Compute bounding box around all content so nothing gets cropped
    const padding = 20;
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

    // Fall back to current viewBox if canvas is empty
    if (!isFinite(minX)) {
      minX = viewBox.x;
      minY = viewBox.y;
      maxX = viewBox.x + viewBox.width;
      maxY = viewBox.y + viewBox.height;
    }

    const exportVB = `${minX - padding} ${minY - padding} ${maxX - minX + padding * 2} ${maxY - minY + padding * 2}`;
    clone.setAttribute("viewBox", exportVB);

    // 3. Add white background
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("x", String(minX - padding));
    bg.setAttribute("y", String(minY - padding));
    bg.setAttribute("width", String(maxX - minX + padding * 2));
    bg.setAttribute("height", String(maxY - minY + padding * 2));
    bg.setAttribute("fill", "white");
    clone.insertBefore(bg, clone.firstChild);

    const svgData = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "structure.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Bond Rendering ──────────────────────────────────────────────────────

  const renderBond = (
    bond: Bond,
    id: string | number,
    idx: number, // used for checking eraser hover logic
    isPreview = false,
  ) => {
    const dx = bond.end.x - bond.start.x;
    const dy = bond.end.y - bond.start.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const isHovered = tool === "eraser" && hoveredBondIdx === idx && !isPreview;
    const strokeColor = isHovered
      ? "#ef4444"
      : isPreview
        ? "#94a3b8"
        : "#1e293b";
    const strokeOpacity = isPreview ? 0.5 : isHovered ? 0.8 : 1;
    const dashArray = isPreview ? "6,4" : undefined;

    const baseProps = {
      stroke: strokeColor,
      strokeOpacity,
      strokeLinecap: "round" as const,
      strokeDasharray: dashArray,
    };

    if (bond.type === "single") {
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

    if (bond.type === "double") {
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

    if (bond.type === "triple") {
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

    if (bond.type === "wedge") {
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
          fill={isHovered ? "#ef4444" : isPreview ? "#94a3b8" : "#1e293b"}
          fillOpacity={isPreview ? 0.4 : isHovered ? 0.7 : 1}
          stroke="none"
        />
      );
    }

    if (bond.type === "dash") {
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

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full bg-slate-50 border border-slate-200 rounded-2xl shadow-xl overflow-hidden select-none">
      {/* ═══ Toolbar ═══ */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex gap-3 items-center flex-wrap">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mr-2">
          <Hexagon className="w-5 h-5 text-blue-500" />
          Structure Editor
        </h2>

        {/* Tool Buttons */}
        <div className="flex gap-0.5 border-r border-slate-200 pr-3">
          <button
            onClick={() => {
              setTool("bond");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all duration-150 border-2",
              tool === "bond"
                ? "bg-blue-50 border-blue-300 text-blue-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Draw Bond (1–5 to pick type)">
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setTool("label");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all duration-150 border-2",
              tool === "label"
                ? "bg-emerald-50 border-emerald-300 text-emerald-600 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Add Atom Label">
            <Type className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setTool("eraser");
              setCurrentStart(null);
            }}
            className={cn(
              "p-2 rounded-lg transition-all duration-150 border-2",
              tool === "eraser"
                ? "bg-red-50 border-red-300 text-red-500 shadow-sm"
                : "border-transparent hover:bg-slate-100 text-slate-500",
            )}
            title="Eraser">
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {/* Bond Type Selector */}
        {tool === "bond" && (
          <div className="flex gap-0.5 border-r border-slate-200 pr-3">
            {[
              { type: "single" as BondKind, label: "—", key: "1" },
              { type: "double" as BondKind, label: "=", key: "2" },
              { type: "triple" as BondKind, label: "≡", key: "3" },
              { type: "wedge" as BondKind, label: "▲", key: "4" },
              { type: "dash" as BondKind, label: "┄", key: "5" },
            ].map(({ type, label, key }) => (
              <button
                key={type}
                onClick={() => setBondType(type)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-all duration-150",
                  bondType === type
                    ? "bg-slate-800 text-white shadow-sm"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700",
                )}
                title={`${type} bond (${key})`}>
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Label Selector */}
        {tool === "label" && (
          <div className="flex gap-0.5 border-r border-slate-200 pr-3 overflow-x-auto">
            {ATOM_LABELS.map((label) => (
              <button
                key={label}
                onClick={() => setSelectedLabel(label)}
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-bold transition-all duration-150",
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

        {/* Structure Templates */}
        <div className="flex gap-1 border-r border-slate-200 pr-3">
          <button
            onClick={() => {
              setTool("benzene");
              setCurrentStart(null);
            }}
            className={cn(
              "px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-all duration-150 border-2",
              tool === "benzene"
                ? "bg-indigo-50 border-indigo-300 text-indigo-600 shadow-sm"
                : "bg-transparent border-transparent text-indigo-600 hover:bg-indigo-50",
            )}
            title="Benzene Tool">
            <Hexagon className="w-3.5 h-3.5" /> Benzene
          </button>
        </div>

        {/* History */}
        <div className="flex gap-0.5">
          <button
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
            onClick={clear}
            className="p-2 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors"
            title="Clear All (Delete)">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={zoomIn}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition-colors"
            title="Zoom In">
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono text-slate-400 w-10 text-center tabular-nums">
            {zoomPercent}%
          </span>
          <button
            onClick={zoomOut}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition-colors"
            title="Zoom Out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={resetView}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition-colors"
            title="Reset View">
            <RotateCcw className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-slate-200 mx-1" />
          <button
            onClick={exportSvg}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-medium shadow-sm transition-colors">
            <Save className="w-3.5 h-3.5" /> Export SVG
          </button>
        </div>
      </div>

      {/* ═══ Canvas Area ═══ */}
      <div
        ref={containerRef}
        className={cn(
          "flex-1 relative",
          isPanning
            ? "cursor-grabbing"
            : tool === "eraser"
              ? "cursor-pointer"
              : tool === "label"
                ? "cursor-cell"
                : "cursor-crosshair",
        )}
        style={{ background: "#f8fafc", touchAction: "none" }}>
        <svg
          ref={svgRef}
          className="w-full h-full block"
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onContextMenu={handleRightClick}>
          {/* Dot Grid Pattern */}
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
                fill="#cbd5e1"
                fillOpacity="0.5"
              />
            </pattern>
          </defs>
          <rect
            x={viewBox.x - 2000}
            y={viewBox.y - 2000}
            width={max(viewBox.width + 4000, 10000)}
            height={max(viewBox.height + 4000, 10000)}
            fill="url(#dotGrid)"
          />

          {/* Bonds */}
          {state.bonds.map((bond, idx) => renderBond(bond, idx, idx))}

          {/* Preview Bond */}
          {tool === "bond" && currentStart && snappedPos && (
            <g data-preview>
              {renderBond(
                { start: currentStart, end: snappedPos, type: bondType },
                "preview",
                -1,
                true,
              )}
            </g>
          )}

          {/* Benzene Preview */}
          {tool === "benzene" && (
            <g data-preview>
              {(() => {
                let centerPos = mousePos;
                const radius = 50;
                if (nearestVertex) {
                  centerPos = {
                    x: nearestVertex.x,
                    y: nearestVertex.y + radius,
                  };
                }
                const vertices = Array.from({ length: 6 }).map((_, i) => {
                  const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
                  return {
                    x: centerPos.x + Math.cos(angle) * radius,
                    y: centerPos.y + Math.sin(angle) * radius,
                  };
                });
                return vertices.map((pt, i) =>
                  renderBond(
                    {
                      start: pt,
                      end: vertices[(i + 1) % 6],
                      type: i % 2 === 0 ? "double" : "single",
                    },
                    `benzene-preview-${i}`,
                    -1,
                    true,
                  ),
                );
              })()}
            </g>
          )}

          {/* Nearest Vertex Indicator */}
          {nearestVertex && !currentStart && tool === "bond" && (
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

          {/* Atom Labels */}
          {state.atomLabels.map((atom, idx) => {
            const color = ATOM_COLORS[atom.label] ?? "#374151";
            const bgColor = ATOM_BG_COLORS[atom.label] ?? "#f3f4f6";
            const isHovered = tool === "eraser" && hoveredLabelIdx === idx;
            return (
              <g key={`label-${idx}`}>
                <circle
                  cx={atom.position.x}
                  cy={atom.position.y}
                  r="13"
                  fill={isHovered ? "#fee2e2" : bgColor}
                  stroke={isHovered ? "#ef4444" : color}
                  strokeWidth="1.5"
                  strokeOpacity={isHovered ? 0.8 : 0.4}
                />
                <text
                  x={atom.position.x}
                  y={atom.position.y + 4.5}
                  textAnchor="middle"
                  fill={color}
                  className="text-xs font-bold font-sans select-none pointer-events-none">
                  {atom.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function max(a: number, b: number) {
  return Math.max(a, b);
}
