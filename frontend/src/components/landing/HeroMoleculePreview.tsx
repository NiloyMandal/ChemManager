"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Box, Sparkles } from "lucide-react";

type ShowcaseId = "benzene" | "water" | "methane";

const SHOWCASE: Record<
  ShowcaseId,
  {
    key: string;
    name: string;
    formula: string;
    geometry: string;
    polarity: string;
    molarMass: string;
    accent: string;
  }
> = {
  benzene: {
    key: "benzene",
    name: "Benzene",
    formula: "C₆H₆",
    geometry: "Planar Aromatic (120°)",
    polarity: "Nonpolar",
    molarMass: "78.11 g/mol",
    accent: "from-teal-400 to-cyan-400",
  },
  water: {
    key: "water",
    name: "Water",
    formula: "H₂O",
    geometry: "Bent VSEPR (104.5°)",
    polarity: "Polar (2 Lone Pairs)",
    molarMass: "18.02 g/mol",
    accent: "from-sky-400 to-blue-500",
  },
  methane: {
    key: "methane",
    name: "Methane",
    formula: "CH₄",
    geometry: "Tetrahedral (109.5°)",
    polarity: "Nonpolar",
    molarMass: "16.04 g/mol",
    accent: "from-purple-400 to-indigo-400",
  },
};

export default function HeroMoleculePreview() {
  const [active, setActive] = useState<ShowcaseId>("benzene");
  const info = SHOWCASE[active];

  return (
    <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl p-5 shadow-2xl text-left">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-200">
          <Sparkles className="w-3.5 h-3.5" /> Interactive 3D Preview
        </span>
        <div className="flex gap-1 bg-slate-950/50 p-1 rounded-xl border border-white/10">
          {(["benzene", "water", "methane"] as ShowcaseId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setActive(id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                active === id
                  ? "bg-teal-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}>
              {SHOWCASE[id].name}
            </button>
          ))}
        </div>
      </div>

      {/* Crisp Zero-WebGL Animated Vector Model */}
      <div className="h-52 rounded-2xl bg-slate-950/65 border border-white/10 flex items-center justify-center relative overflow-hidden">
        <motion.svg
          key={active}
          width="220"
          height="190"
          viewBox="0 0 220 190"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
          aria-label={`${info.name} molecular preview`}>
          <motion.g
            animate={{ rotate: [0, 360] }}
            transition={{ repeat: Infinity, duration: 28, ease: "linear" }}
            style={{ transformOrigin: "110px 95px" }}>
            {active === "benzene" && (
              <>
                <polygon
                  points="110,45 153,70 153,120 110,145 67,120 67,70"
                  fill="none"
                  stroke="#5eead4"
                  strokeWidth="3.5"
                />
                <circle
                  cx="110"
                  cy="95"
                  r="31"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeDasharray="6,4"
                />
                {[
                  [110, 45],
                  [153, 70],
                  [153, 120],
                  [110, 145],
                  [67, 120],
                  [67, 70],
                ].map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r="8"
                    fill="#1e293b"
                    stroke="#99f6e4"
                    strokeWidth="2"
                  />
                ))}
              </>
            )}

            {active === "water" && (
              <>
                <line
                  x1="110"
                  y1="80"
                  x2="62"
                  y2="122"
                  stroke="#cbd5e1"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <line
                  x1="110"
                  y1="80"
                  x2="158"
                  y2="122"
                  stroke="#cbd5e1"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx="110" cy="80" r="22" fill="#ef4444" />
                <text
                  x="110"
                  y="85"
                  textAnchor="middle"
                  fill="#ffffff"
                  className="text-xs font-bold">
                  O
                </text>
                <circle cx="62" cy="122" r="13" fill="#f8fafc" />
                <circle cx="158" cy="122" r="13" fill="#f8fafc" />
              </>
            )}

            {active === "methane" && (
              <>
                {[
                  [110, 35],
                  [56, 125],
                  [164, 125],
                  [145, 70],
                ].map(([x, y], i) => (
                  <line
                    key={i}
                    x1="110"
                    y1="95"
                    x2={x}
                    y2={y}
                    stroke="#94a3b8"
                    strokeWidth="4"
                  />
                ))}
                <circle cx="110" cy="95" r="21" fill="#334155" stroke="#a5b4fc" strokeWidth="2" />
                <circle cx="110" cy="35" r="12" fill="#f8fafc" />
                <circle cx="56" cy="125" r="12" fill="#f8fafc" />
                <circle cx="164" cy="125" r="12" fill="#f8fafc" />
                <circle cx="145" cy="70" r="10" fill="#cbd5e1" />
              </>
            )}
          </motion.g>
        </motion.svg>

        <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-900/80 border border-white/10 text-xs font-mono font-bold text-teal-200">
          {info.formula}
        </div>
      </div>

      {/* Live Telemetry Footer */}
      <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
        <div className="bg-white/5 rounded-xl p-2 border border-white/10">
          <p className="text-[10px] uppercase text-slate-300">Geometry</p>
          <p className="font-semibold text-white truncate">{info.geometry}</p>
        </div>
        <div className="bg-white/5 rounded-xl p-2 border border-white/10">
          <p className="text-[10px] uppercase text-slate-300">Polarity</p>
          <p className="font-semibold text-white truncate">{info.polarity}</p>
        </div>
        <div className="bg-white/5 rounded-xl p-2 border border-white/10">
          <p className="text-[10px] uppercase text-slate-300">Molar Mass</p>
          <p className="font-mono font-semibold text-teal-200">{info.molarMass}</p>
        </div>
      </div>

      <Link
        href={`/student/tools/molecule-viewer?molecule=${info.key}`}
        className="mt-3 w-full py-2 rounded-xl bg-teal-500/90 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors">
        <Box className="w-3.5 h-3.5" /> Open {info.name} in 3D Studio{" "}
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
