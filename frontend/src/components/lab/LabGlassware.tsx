"use client";

import { useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Chemical } from "@/data/reaction-database";

const PRECIPITATE_HEX: Record<string, string> = {
  white: "#f8fafc",
  yellow: "#facc15",
  brown: "#b45309",
  blue: "#38bdf8",
  green: "#4ade80",
};

export function ReagentBottleIcon({
  type,
  hexColor,
  state,
}: {
  type: Chemical["type"];
  hexColor: string;
  state: Chemical["state"];
}) {
  const badge =
    type === "acid" || type === "base"
      ? { bg: "#ef4444", label: "!" }
      : type === "metal"
        ? { bg: "#f97316", label: "⚡" }
        : type === "indicator"
          ? { bg: "#8b5cf6", label: "◐" }
          : null;

  return (
    <div className="relative w-10 h-11 shrink-0 flex items-center justify-center">
      <svg
        width="38"
        height="42"
        viewBox="0 0 38 42"
        aria-hidden="true"
        className="drop-shadow-sm">
        {/* Bottle Cap */}
        <rect
          x="13"
          y="2"
          width="12"
          height="5"
          rx="1.5"
          fill={type === "acid" ? "#dc2626" : type === "base" ? "#2563eb" : "#334155"}
        />
        {/* Neck */}
        <path
          d="M15 7 H23 V12 L30 18 V37 C30 39 28 40 26 40 H12 C10 40 8 39 8 37 V18 L15 12 Z"
          fill="rgba(255,255,255,0.12)"
          stroke="rgba(226,232,240,0.65)"
          strokeWidth="1.5"
        />
        {/* Liquid / Solid Fill */}
        {state === "solid" ? (
          <path
            d="M10 27 L15 24 L21 26 L28 24 V36 C28 37.5 27 38 25.5 38 H12.5 C11 38 10 37.5 10 36 Z"
            fill={hexColor}
            fillOpacity="0.92"
          />
        ) : (
          <path
            d="M10 22 H28 V36 C28 37.5 27 38 25.5 38 H12.5 C11 38 10 37.5 10 36 Z"
            fill={hexColor}
            fillOpacity="0.88"
          />
        )}
        {/* Glass Glare */}
        <line
          x1="12"
          y1="19"
          x2="12"
          y2="35"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      {badge && (
        <span
          className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[8px] font-black text-white flex items-center justify-center border border-slate-900"
          style={{ backgroundColor: badge.bg }}
          title={type}>
          {badge.label}
        </span>
      )}
    </div>
  );
}

export function BeakerVesselSVG({
  volume,
  capacity,
  liquidColor,
  isPouring,
  pourColor,
  precipitate,
  bubbles,
  visibleSolids,
  temperature,
  burner,
  stirrerOn,
  isExothermic,
  onDrop,
  onDragOver,
}: {
  volume: number;
  capacity: number;
  liquidColor: string;
  isPouring: boolean;
  pourColor?: string;
  precipitate?: string | null;
  bubbles: boolean;
  visibleSolids: Chemical[];
  temperature: number;
  burner: "off" | "low" | "high";
  stirrerOn: boolean;
  isExothermic: boolean;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
}) {
  const uid = useId().replace(/:/g, "");
  const clipId = `beaker-clip-${uid}`;
  const pct = Math.max(0, Math.min(100, (volume / capacity) * 100));
  const innerTop = 34;
  const innerBottom = 266;
  const innerH = innerBottom - innerTop;
  const surfaceY = innerBottom - (pct / 100) * innerH;
  const precipHex = precipitate
    ? PRECIPITATE_HEX[precipitate] ?? "#f8fafc"
    : null;

  return (
    <div
      onDrop={onDrop}
      onDragOver={onDragOver}
      className="relative flex flex-col items-center select-none">
      {/* Rising Steam / Smoke Wisps */}
      {temperature > 70 && (
        <div className="absolute -top-10 inset-x-6 h-16 pointer-events-none flex justify-around z-20">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={`steam-${i}`}
              animate={{
                y: [8, -28],
                opacity: [0, 0.55, 0],
                scale: [0.8, 1.4],
              }}
              transition={{
                repeat: Infinity,
                duration: 1.8 + i * 0.35,
                delay: i * 0.3,
              }}
              className="w-8 h-8 rounded-full bg-slate-200/40 blur-md"
            />
          ))}
        </div>
      )}

      <svg
        width="250"
        height="325"
        viewBox="0 0 250 325"
        aria-label="Virtual lab borosilicate beaker"
        className="overflow-visible drop-shadow-2xl">
        <defs>
          <clipPath id={clipId}>
            <path d="M46 34 H204 V250 C204 260 196 266 186 266 H64 C54 266 46 260 46 250 Z" />
          </clipPath>
        </defs>

        {/* Falling Pour Stream */}
        {isPouring && (
          <motion.rect
            x="120"
            y="-18"
            width="9"
            height={Math.max(40, surfaceY + 24)}
            rx="4"
            fill={pourColor || liquidColor}
            initial={{ opacity: 0, scaleY: 0.2 }}
            animate={{ opacity: 0.85, scaleY: 1 }}
            exit={{ opacity: 0 }}
            style={{ transformOrigin: "top center" }}
          />
        )}

        {/* Inner Glass Background */}
        <path
          d="M46 34 H204 V250 C204 260 196 266 186 266 H64 C54 266 46 260 46 250 Z"
          fill="rgba(15, 23, 42, 0.45)"
        />

        {/* Liquid + Precipitate + Bubbles clipped cleanly inside Beaker */}
        <g clipPath={`url(#${clipId})`}>
          {pct > 0 && (
            <>
              <rect
                x="42"
                y={surfaceY}
                width="166"
                height={innerBottom - surfaceY + 12}
                fill={liquidColor}
                fillOpacity="0.82"
              />
              {/* Animated Sloshing Meniscus Surface */}
              <motion.path
                d={`M 42 ${surfaceY} Q 85 ${surfaceY - (isPouring || stirrerOn ? 8 : 3)} 125 ${surfaceY} T 208 ${surfaceY} L 208 ${surfaceY + 18} L 42 ${surfaceY + 18} Z`}
                fill="rgba(255,255,255,0.24)"
                animate={
                  isPouring || stirrerOn
                    ? { y: [0, -3, 2, 0] }
                    : { y: [0, -1, 0] }
                }
                transition={{
                  repeat: Infinity,
                  duration: isPouring || stirrerOn ? 0.6 : 2.6,
                }}
              />
            </>
          )}

          {/* Crystalline Precipitate Snowfall & Bed */}
          {precipHex && pct > 0 && (
            <>
              <rect
                x="44"
                y="246"
                width="162"
                height="22"
                fill={precipHex}
                fillOpacity="0.88"
              />
              {[...Array(10)].map((_, i) => (
                <motion.rect
                  key={`crystal-${i}`}
                  x={56 + (i * 15) % 134}
                  y={surfaceY + 6}
                  width="4.5"
                  height="4.5"
                  rx="1"
                  fill={precipHex}
                  animate={{
                    y: [surfaceY + 8, 250],
                    opacity: [0.95, 0.25],
                    rotate: [0, 140],
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: 1.5 + (i % 4) * 0.35,
                    delay: i * 0.18,
                  }}
                />
              ))}
            </>
          )}

          {/* Floating Solids */}
          <AnimatePresence>
            {visibleSolids.map((solid, i) => (
              <motion.rect
                key={`solid-${solid.id}-${i}`}
                x={68 + ((i * 29) % 98)}
                width="16"
                height="11"
                rx="2.5"
                fill={solid.hexColor}
                stroke="rgba(0,0,0,0.28)"
                initial={{ y: 40, opacity: 0 }}
                animate={{
                  y: Math.max(surfaceY + 14, 212 - i * 8),
                  opacity: 1,
                }}
                exit={{ scale: 0, opacity: 0 }}
              />
            ))}
          </AnimatePresence>

          {/* Bubbles */}
          {bubbles &&
            pct > 0 &&
            [...Array(12)].map((_, i) => (
              <motion.circle
                key={`bub-${i}`}
                cx={58 + ((i * 27) % 134)}
                r={2.5 + (i % 3)}
                fill="rgba(255,255,255,0.65)"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="0.8"
                initial={{ cy: 256, opacity: 0 }}
                animate={{
                  cy: [256, Math.max(surfaceY + 4, 42)],
                  opacity: [0, 0.95, 0],
                }}
                transition={{
                  repeat: Infinity,
                  duration: 0.75 + (i % 4) * 0.25,
                  delay: i * 0.14,
                  ease: "linear",
                }}
              />
            ))}

          {/* Exothermic Sparks */}
          {isExothermic &&
            pct > 0 &&
            [...Array(6)].map((_, i) => (
              <motion.circle
                key={`spark-${i}`}
                cx={80 + i * 18}
                cy={surfaceY}
                r="2.5"
                fill="#fb923c"
                animate={{
                  cy: [surfaceY, surfaceY - 36],
                  cx: [80 + i * 18, 72 + i * 22],
                  opacity: [1, 0],
                }}
                transition={{
                  repeat: Infinity,
                  duration: 0.55,
                  delay: i * 0.11,
                }}
              />
            ))}

          {/* Magnetic Stir Bar */}
          {stirrerOn && (
            <motion.rect
              x="105"
              y="252"
              width="40"
              height="9"
              rx="4.5"
              fill="#f8fafc"
              stroke="#94a3b8"
              strokeWidth="1.2"
              animate={{ scaleX: [1, 0.25, 1] }}
              transition={{ repeat: Infinity, duration: 0.35 }}
              style={{ transformOrigin: "125px 256px" }}
            />
          )}
        </g>

        {/* Outer Borosilicate Beaker Rim, Spout & Specular Highlights */}
        <path
          d="M36 28 Q42 28 46 34 V250 C46 260 54 266 64 266 H186 C196 266 204 260 204 250 V34 Q208 28 214 28"
          fill="none"
          stroke="rgba(203, 213, 225, 0.85)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="56"
          y1="48"
          x2="56"
          y2="246"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Graduations */}
        {[
          { y: 74, label: "500" },
          { y: 122, label: "400" },
          { y: 168, label: "300" },
          { y: 214, label: "150" },
        ].map((t) => (
          <g key={t.label}>
            <line
              x1="176"
              y1={t.y}
              x2="198"
              y2={t.y}
              stroke="rgba(148,163,184,0.8)"
              strokeWidth="1.5"
            />
            <text
              x="170"
              y={t.y + 3.5}
              textAnchor="end"
              fill="rgba(203,213,225,0.85)"
              className="text-[10px] font-mono font-bold">
              {t.label}
            </text>
          </g>
        ))}

        {/* Wire Gauze + Lab Tripod Base */}
        <line
          x1="44"
          y1="274"
          x2="206"
          y2="274"
          stroke="#64748b"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <line x1="64" y1="276" x2="52" y2="318" stroke="#475569" strokeWidth="3.5" />
        <line x1="186" y1="276" x2="198" y2="318" stroke="#475569" strokeWidth="3.5" />

        {/* Two-Zone Bunsen Burner & Flame */}
        <rect x="116" y="302" width="18" height="20" rx="2" fill="#475569" />
        <rect x="100" y="319" width="50" height="5" rx="2" fill="#334155" />
        {burner !== "off" && (
          <g>
            {/* Outer Flame Plume */}
            <motion.path
              d={
                burner === "high"
                  ? "M125 270 Q144 288 134 303 H116 Q106 288 125 270 Z"
                  : "M125 278 Q138 291 131 303 H119 Q112 291 125 278 Z"
              }
              fill={burner === "high" ? "#fb923c" : "#38bdf8"}
              fillOpacity="0.8"
              animate={{ scaleY: [0.94, 1.07, 0.96] }}
              transition={{ repeat: Infinity, duration: 0.35 }}
              style={{ transformOrigin: "125px 303px" }}
            />
            {/* Bright Cyan Inner Cone */}
            <path
              d="M125 284 Q133 295 129 303 H121 Q117 295 125 284 Z"
              fill="#38bdf8"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

export function ErlenmeyerTitrationSVG({
  titrantFormula,
  buretteFillPct,
  isDripping,
  flaskColor,
  flaskHeightPct,
  indicatorLabel,
}: {
  titrantFormula: string;
  buretteFillPct: number;
  isDripping: boolean;
  flaskColor: string;
  flaskHeightPct: number;
  indicatorLabel: string;
}) {
  const uid = useId().replace(/:/g, "");
  const flaskClipId = `flask-clip-${uid}`;
  const burFillH = Math.max(0, Math.min(100, buretteFillPct)) * 1.15;
  const flaskBottom = 278;
  const flaskLiquidTop = flaskBottom - Math.min(82, flaskHeightPct) * 0.92;

  return (
    <div className="flex flex-col items-center">
      <span className="text-[11px] font-bold text-slate-300 mb-1">
        Burette ({titrantFormula}) &amp; Conical Flask
      </span>
      <svg
        width="175"
        height="295"
        viewBox="0 0 175 295"
        aria-label="Titration flask"
        className="overflow-visible">
        <defs>
          <clipPath id={flaskClipId}>
            <path d="M74 172 H101 V195 L138 260 C143 269 138 278 126 278 H49 C37 278 32 269 37 260 L74 195 Z" />
          </clipPath>
        </defs>

        {/* Burette Stand Pole */}
        <rect x="22" y="12" width="5" height="274" rx="2" fill="#475569" />
        <rect x="14" y="282" width="144" height="6" rx="3" fill="#334155" />
        <rect x="25" y="46" width="52" height="5" rx="2" fill="#64748b" />

        {/* Burette Glass Tube */}
        <rect
          x="77"
          y="8"
          width="21"
          height="122"
          rx="3"
          fill="rgba(15,23,42,0.55)"
          stroke="rgba(203,213,225,0.8)"
          strokeWidth="2"
        />
        <rect
          x="79"
          y={128 - burFillH}
          width="17"
          height={burFillH}
          fill="#38bdf8"
          fillOpacity="0.6"
        />
        {/* Stopcock Valve & Tip */}
        <rect x="83" y="130" width="9" height="14" fill="#94a3b8" />
        <rect x="74" y="134" width="27" height="5" rx="2" fill="#6366f1" />
        <path d="M85 144 H90 L88.5 158 H86.5 Z" fill="#cbd5e1" />

        {/* Falling Titration Drop */}
        {isDripping && (
          <motion.circle
            cx="87.5"
            r="3.2"
            fill="#38bdf8"
            initial={{ cy: 158, opacity: 1 }}
            animate={{ cy: flaskLiquidTop, opacity: 0.15 }}
            transition={{ duration: 0.35 }}
          />
        )}

        {/* Erlenmeyer Conical Flask Fill */}
        <path
          d="M74 172 H101 V195 L138 260 C143 269 138 278 126 278 H49 C37 278 32 269 37 260 L74 195 Z"
          fill="rgba(15,23,42,0.5)"
        />
        <g clipPath={`url(#${flaskClipId})`}>
          <rect
            x="30"
            y={flaskLiquidTop}
            width="115"
            height={flaskBottom - flaskLiquidTop + 6}
            fill={flaskColor}
            style={{ transition: "fill 300ms ease" }}
          />
          <motion.path
            d={`M32 ${flaskLiquidTop} Q60 ${flaskLiquidTop - 4} 87.5 ${flaskLiquidTop} T143 ${flaskLiquidTop} L143 ${flaskLiquidTop + 10} L32 ${flaskLiquidTop + 10} Z`}
            fill="rgba(255,255,255,0.28)"
            animate={isDripping ? { y: [0, -3, 0] } : undefined}
            transition={{ duration: 0.35 }}
          />
        </g>

        {/* Flask Glass Outline */}
        <path
          d="M71 170 H104 M74 172 H101 V195 L138 260 C143 269 138 278 126 278 H49 C37 278 32 269 37 260 L74 195 Z"
          fill="none"
          stroke="rgba(203,213,225,0.85)"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[11px] text-slate-300 mt-1 font-medium">
        {indicatorLabel}
      </span>
    </div>
  );
}
