"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { X, TrendingUp, Pause, Play } from "lucide-react";
import type { Element } from "@/data/periodic-table-data";
import {
  type ParsedElectronConfig,
  getSeriesTrend,
} from "@/lib/chemistry/periodicEngine";

export function BohrShellDiagram({
  element,
  parsed,
}: {
  element: Element;
  parsed: ParsedElectronConfig;
}) {
  const [orbiting, setOrbiting] = useState(true);
  const size = 148;
  const cx = size / 2;
  const cy = size / 2;
  const maxShells = Math.max(1, parsed.shells.length);
  const maxR = 64;
  const minR = 22;

  return (
    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex flex-col items-center">
      <div className="w-full flex items-center justify-between gap-2 mb-1">
        <span className="text-[0.65rem] uppercase tracking-wider text-slate-500 font-bold">
          Bohr Shell Model
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono font-semibold text-indigo-700">
            [{parsed.shells.join(", ")}]
          </span>
          <button
            type="button"
            onClick={() => setOrbiting((v) => !v)}
            aria-label={orbiting ? "Pause electron orbits" : "Play electron orbits"}
            className="p-1 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-600"
            title={orbiting ? "Pause Orbits" : "Play Orbits"}>
            {orbiting ? (
              <Pause className="w-2.5 h-2.5" />
            ) : (
              <Play className="w-2.5 h-2.5" />
            )}
          </button>
        </div>
      </div>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-label={`Bohr shell diagram for ${element.name}`}
        className="overflow-visible">
        {/* Nucleus */}
        <circle cx={cx} cy={cy} r={13} fill="#4f46e5" />
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fill="#ffffff"
          className="text-[10px] font-extrabold font-mono">
          {element.symbol}
        </text>

        {/* Orbit rings & orbiting electrons */}
        {parsed.shells.map((electronCount, shellIdx) => {
          const r =
            maxShells === 1
              ? 40
              : minR + ((maxR - minR) * shellIdx) / (maxShells - 1);
          const isOuter = shellIdx === maxShells - 1;
          const electrons = Array.from({ length: electronCount }, (_, eIdx) => {
            const angle =
              (eIdx / Math.max(1, electronCount)) * Math.PI * 2 - Math.PI / 2;
            return {
              x: cx + Math.cos(angle) * r,
              y: cy + Math.sin(angle) * r,
            };
          });
          return (
            <g
              key={`shell-${shellIdx}`}
              style={{
                transformOrigin: `${cx}px ${cy}px`,
                animation: orbiting
                  ? `spin ${9 + shellIdx * 5}s linear infinite`
                  : "none",
              }}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={isOuter ? "#818cf8" : "#cbd5e1"}
                strokeWidth={isOuter ? "1.3" : "1"}
                strokeDasharray={isOuter ? undefined : "2,2"}
              />
              {electrons.map((pt, eIdx) => (
                <circle
                  key={`e-${shellIdx}-${eIdx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={isOuter ? 3 : 2.2}
                  fill={isOuter ? "#0284c7" : "#64748b"}
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function OrbitalBoxDiagram({
  parsed,
}: {
  parsed: ParsedElectronConfig;
}) {
  return (
    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[0.65rem] uppercase tracking-wider text-slate-500 font-bold">
          Aufbau / Hund Orbital Diagram
        </span>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase">
            {parsed.block}-block
          </span>
          {parsed.isAufbauException && (
            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
              Aufbau Exception
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-end">
        {parsed.valenceSubshells.map((sub) => (
          <div key={sub.label} className="flex flex-col items-center gap-1">
            <div className="flex">
              {sub.orbitals.map((orb, idx) => (
                <div
                  key={`${sub.label}-${idx}`}
                  className="w-7 h-7 border border-slate-300 bg-white first:rounded-l-md last:rounded-r-md flex items-center justify-center text-xs font-bold -ml-px first:ml-0">
                  <span className={orb.spinUp ? "text-blue-600" : "text-transparent"}>
                    ↑
                  </span>
                  <span className={orb.spinDown ? "text-rose-600" : "text-transparent"}>
                    ↓
                  </span>
                </div>
              ))}
            </div>
            <span className="text-[11px] font-mono font-semibold text-slate-600">
              {sub.label}
              <sup className="ml-0.5">{sub.electrons}</sup>
            </span>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-slate-500 mt-2">
        Valence electrons: <span className="font-bold text-slate-700">{parsed.valenceElectrons}</span>
      </p>
    </div>
  );
}

export function PeriodicTrendChart({
  elements,
  mode,
  index,
  onClose,
}: {
  elements: Element[];
  mode: "period" | "group";
  index: number;
  onClose: () => void;
}) {
  const rawSeries = getSeriesTrend(elements, mode, index);
  const chartData = rawSeries.map((pt) => ({
    symbol: pt.symbol,
    name: pt.name,
    atomicRadius: pt.atomicRadius,
    electronegativityX100:
      pt.electronegativity !== null ? Math.round(pt.electronegativity * 100) : null,
    ionizationEnergy: pt.ionizationEnergy,
  }));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-md">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-800">
            Periodic Trends — {mode === "period" ? `Period ${index}` : `Group ${index}`}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close trend chart"
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
          <X className="w-4 h-4" />
        </button>
      </div>

      {chartData.length === 0 ? (
        <p className="text-xs text-slate-400 py-4 text-center">
          No trend data available for this selection.
        </p>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height={220} minWidth={0}>
            <LineChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="symbol" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Line
                type="monotone"
                dataKey="atomicRadius"
                name="Radius (pm)"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="electronegativityX100"
                name="EN × 100"
                stroke="#6366f1"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="ionizationEnergy"
                name="1st IE (kJ/mol)"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
