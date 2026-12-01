"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Droplets, RotateCcw, Crosshair, Eye, Volume2, VolumeX } from "lucide-react";
import { ErlenmeyerTitrationSVG } from "@/components/lab/LabGlassware";
import { playDropPlink } from "@/lib/chemistry/labAudio";
import {
  TITRATION_PRESETS,
  type TitrationPresetId,
  type TitrationIndicatorId,
  calculateTitrationPH,
  getIndicatorColorAtPH,
  generateTitrationCurve,
} from "@/lib/chemistry/labEngine";

const INDICATORS: Array<{ id: TitrationIndicatorId; label: string }> = [
  { id: "phenolphthalein", label: "Phenolphthalein (8.2–10.0)" },
  { id: "methyl_orange", label: "Methyl Orange (3.1–4.4)" },
  { id: "bromothymol_blue", label: "Bromothymol Blue (6.0–7.6)" },
  { id: "universal", label: "Universal Indicator" },
];

export default function TitrationLab() {
  const [presetId, setPresetId] = useState<TitrationPresetId>(
    "strong_acid_strong_base",
  );
  const [analyteVolMl, setAnalyteVolMl] = useState(25);
  const [analyteMolarity, setAnalyteMolarity] = useState(0.1);
  const [titrantMolarity, setTitrantMolarity] = useState(0.1);
  const [indicator, setIndicator] =
    useState<TitrationIndicatorId>("phenolphthalein");
  const [dispensedMl, setDispensedMl] = useState(0);
  const [showRefMarker, setShowRefMarker] = useState(false);
  const [isDripping, setIsDripping] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(false);

  const preset = TITRATION_PRESETS[presetId];
  const BURETTE_MAX_ML = 50;

  const fullCurve = useMemo(
    () =>
      generateTitrationCurve(
        presetId,
        analyteVolMl,
        analyteMolarity,
        titrantMolarity,
        BURETTE_MAX_ML,
        0.5,
      ),
    [presetId, analyteVolMl, analyteMolarity, titrantMolarity],
  );

  const recordedCurve = useMemo(
    () => fullCurve.points.filter((pt) => pt.volume <= dispensedMl + 0.001),
    [fullCurve.points, dispensedMl],
  );

  const currentPH = useMemo(
    () =>
      calculateTitrationPH(
        presetId,
        analyteVolMl,
        analyteMolarity,
        dispensedMl,
        titrantMolarity,
      ),
    [presetId, analyteVolMl, analyteMolarity, dispensedMl, titrantMolarity],
  );

  const indicatorState = useMemo(
    () => getIndicatorColorAtPH(indicator, currentPH),
    [indicator, currentPH],
  );

  const analyteMoles = (analyteVolMl / 1000) * analyteMolarity;
  const titrantMoles = (dispensedMl / 1000) * titrantMolarity;

  const handleDispense = (deltaMl: number) => {
    setIsDripping(true);
    setTimeout(() => setIsDripping(false), 350);
    if (sfxEnabled) playDropPlink();
    setDispensedMl((v) =>
      Number(Math.min(BURETTE_MAX_ML, v + deltaMl).toFixed(2)),
    );
  };

  const handlePresetChange = (nextId: TitrationPresetId) => {
    setPresetId(nextId);
    setIndicator(TITRATION_PRESETS[nextId].defaultIndicator);
    setDispensedMl(0);
  };

  const buretteFillPct = Math.max(
    0,
    ((BURETTE_MAX_ML - dispensedMl) / BURETTE_MAX_ML) * 100,
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full h-full overflow-y-auto pr-1">
      {/* Left: Controls + Burette / Flask Visual */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/15 p-4 space-y-3 text-slate-100">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Titration Setup
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSfxEnabled((v) => !v)}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1">
                {sfxEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
                SFX
              </button>
              <button
                type="button"
                onClick={() => setDispensedMl(0)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1">
                <RotateCcw className="w-3.5 h-3.5" /> Reset Burette
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <label className="block">
              <span className="text-slate-300 font-medium block mb-1">
                Reaction System
              </span>
              <select
                value={presetId}
                onChange={(e) =>
                  handlePresetChange(e.target.value as TitrationPresetId)
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-slate-100 outline-none">
                {Object.values(TITRATION_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-slate-400 block mb-1">Analyte Vol</span>
                <select
                  value={analyteVolMl}
                  onChange={(e) => {
                    setAnalyteVolMl(Number(e.target.value));
                    setDispensedMl(0);
                  }}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-slate-100">
                  {[10, 20, 25, 30].map((v) => (
                    <option key={v} value={v}>
                      {v} mL
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-400 block mb-1">Analyte M</span>
                <select
                  value={analyteMolarity}
                  onChange={(e) => {
                    setAnalyteMolarity(Number(e.target.value));
                    setDispensedMl(0);
                  }}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-slate-100">
                  {[0.05, 0.1, 0.2, 0.5].map((m) => (
                    <option key={m} value={m}>
                      {m} M
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-400 block mb-1">Titrant M</span>
                <select
                  value={titrantMolarity}
                  onChange={(e) => {
                    setTitrantMolarity(Number(e.target.value));
                    setDispensedMl(0);
                  }}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-slate-100">
                  {[0.05, 0.1, 0.2, 0.5].map((m) => (
                    <option key={m} value={m}>
                      {m} M
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-slate-300 font-medium block mb-1">
                Indicator
              </span>
              <select
                value={indicator}
                onChange={(e) =>
                  setIndicator(e.target.value as TitrationIndicatorId)
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-slate-100 outline-none">
                {INDICATORS.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Burette + Conical Flask Animation */}
        <div className="bg-slate-950/60 rounded-2xl border border-white/10 p-5 flex flex-col items-center gap-4">
          <div className="flex items-center justify-around w-full">
            <ErlenmeyerTitrationSVG
              titrantFormula={preset.titrantFormula}
              buretteFillPct={buretteFillPct}
              isDripping={isDripping}
              flaskColor={indicatorState.hex}
              flaskHeightPct={Math.min(
                92,
                30 + ((analyteVolMl + dispensedMl) / 85) * 60,
              )}
              indicatorLabel={indicatorState.label}
            />

            {/* Live Readout + Dispense Buttons */}
            <div className="space-y-3 text-slate-100">
              <div className="bg-slate-900/90 border border-slate-700 rounded-xl p-3 text-center">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  Live pH
                </p>
                <p className="text-3xl font-mono font-black text-indigo-300">
                  {currentPH.toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                  Added: {dispensedMl.toFixed(1)} mL
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {[0.5, 1, 5, 10].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleDispense(amt)}
                    disabled={dispensedMl >= BURETTE_MAX_ML}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1">
                    <Droplets className="w-3 h-3" /> +{amt} mL
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setDispensedMl(
                    Math.min(BURETTE_MAX_ML, fullCurve.equivalenceVolumeMl),
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center justify-center gap-1">
                <Crosshair className="w-3.5 h-3.5" /> Jump to Equivalence
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Live pH Curve + Stoichiometry */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xl flex-1 flex flex-col min-h-[340px]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base">
                Live Titration Curve (pH vs. Titrant Volume)
              </h3>
              <p className="text-xs text-slate-500">
                {analyteVolMl} mL of {analyteMolarity} M {preset.analyteName} +{" "}
                {titrantMolarity} M {preset.titrantName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRefMarker((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 ${
                showRefMarker
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-slate-50 border-slate-200 text-slate-600"
              }`}>
              <Eye className="w-3.5 h-3.5" />
              {showRefMarker ? "Hide Equivalence" : "Show Equivalence"}
            </button>
          </div>

          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height={280} minWidth={0}>
              <LineChart
                data={recordedCurve}
                margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="volume"
                  type="number"
                  domain={[0, BURETTE_MAX_ML]}
                  stroke="#64748b"
                  fontSize={11}
                  label={{
                    value: "Titrant Added (mL)",
                    position: "insideBottom",
                    offset: -4,
                    fontSize: 11,
                  }}
                />
                <YAxis
                  domain={[0, 14]}
                  stroke="#64748b"
                  fontSize={11}
                  label={{
                    value: "pH",
                    angle: -90,
                    position: "insideLeft",
                    fontSize: 11,
                  }}
                />
                <Tooltip />
                {showRefMarker && (
                  <ReferenceLine
                    x={fullCurve.equivalenceVolumeMl}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    label={{
                      value: `Veq=${fullCurve.equivalenceVolumeMl} mL (pH ${fullCurve.equivalencePH})`,
                      position: "top",
                      fontSize: 10,
                      fill: "#047857",
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="ph"
                  name="pH"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stoichiometry Summary */}
        <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 text-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-900/60 rounded-xl p-3 border border-white/10">
            <p className="text-slate-400 uppercase font-bold text-[10px]">
              Analyte Moles
            </p>
            <p className="text-base font-mono font-bold text-slate-100 mt-0.5">
              {(analyteMoles * 1000).toFixed(2)} mmol
            </p>
            <p className="text-slate-400">{preset.analyteFormula}</p>
          </div>
          <div className="bg-slate-900/60 rounded-xl p-3 border border-white/10">
            <p className="text-slate-400 uppercase font-bold text-[10px]">
              Titrant Dispensed
            </p>
            <p className="text-base font-mono font-bold text-sky-300 mt-0.5">
              {(titrantMoles * 1000).toFixed(2)} mmol
            </p>
            <p className="text-slate-400">{preset.titrantFormula}</p>
          </div>
          <div className="bg-slate-900/60 rounded-xl p-3 border border-white/10">
            <p className="text-slate-400 uppercase font-bold text-[10px]">
              Equivalence Status
            </p>
            <p className="text-base font-mono font-bold text-emerald-300 mt-0.5">
              {Math.abs(analyteMoles - titrantMoles) < 0.0001
                ? "At Equivalence"
                : titrantMoles < analyteMoles
                  ? "Pre-Equivalence"
                  : "Post-Equivalence"}
            </p>
            <p className="text-slate-400">
              Veq = {fullCurve.equivalenceVolumeMl} mL
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
