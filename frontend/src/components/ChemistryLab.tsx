"use client";

import { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  RotateCcw,
  FlaskConical,
  AlertTriangle,
  Beaker,
  Glasses,
  ShieldAlert,
  Droplets,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/ui";
import Thermometer from "./lab/Thermometer";
import PHMeter from "./lab/PHMeter";
import {
  Chemical,
  ReactionResult,
  getReactionKey,
  mixColors,
  calculatePH,
  getIndicatorReaction,
} from "@/data/reaction-database";

export default function ChemistryLab() {
  const { status: sessionStatus } = useSession();

  const [chemicals, setChemicals] = useState<Chemical[]>([]);
  const [reactionDatabase, setReactionDatabase] = useState<Record<string, ReactionResult>>({});
  const [loading, setLoading] = useState(true);

  const [beakerContents, setBeakerContents] = useState<Chemical[]>([]);
  const [reactionResult, setReactionResult] = useState<ReactionResult | null>(
    null,
  );
  const [temperature, setTemperature] = useState(25); // Room temperature
  const [phValue, setPHValue] = useState(7); // Neutral
  const [safetyWarning, setSafetyWarning] = useState<string | null>(null);
  const [consumedSolids, setConsumedSolids] = useState<string[]>([]);

  // Fetch chemicals and reactions from backend
  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (sessionStatus !== "authenticated") {
      setLoading(false);
      return;
    }

    Promise.all([
      fetch("/api/backend/simulation/chemicals/all").then((r) => r.json()),
      fetch("/api/backend/simulation/reactions/all").then((r) => r.json()),
    ])
      .then(([chemData, rxnData]) => {
        const mappedChemicals: Chemical[] = (chemData.chemicals || []).map(
          (c: Record<string, unknown>) => ({
            id: c.slug as string,
            name: c.name as string,
            type: c.chemical_type as Chemical["type"],
            color: (c.color as string) || "bg-slate-200",
            hexColor: (c.hex_color as string) || "#e2e8f0",
            formula: c.formula as string,
            state: (c.state as Chemical["state"]) || "liquid",
            phValue: (c.ph_value as number) ?? 7,
          }),
        );
        setChemicals(mappedChemicals);

        const db: Record<string, ReactionResult> = {};
        for (const r of rxnData.reactions || []) {
          db[r.reactant_slugs] = {
            equation: r.equation || undefined,
            description: r.description,
            resultColor: r.result_color || undefined,
            resultHex: r.result_hex || undefined,
            bubbles: r.bubbles || undefined,
            precipitate: r.precipitate || undefined,
            heat: r.heat || undefined,
            phChange: r.ph_change ?? undefined,
            consumesSolids: r.consumes_solids || undefined,
            safetyWarning: r.safety_warning || undefined,
          };
        }
        setReactionDatabase(db);
      })
      .finally(() => setLoading(false));
  }, [sessionStatus]);

  // 🌟 NEW: Volume & Animation State
  const [volume, setVolume] = useState(0);
  const [isPouring, setIsPouring] = useState(false);

  // 🌟 NEW: PPE State
  const [ppe, setPpe] = useState({
    goggles: false,
    gloves: false,
    apron: false,
  });

  const BEAKER_CAPACITY = 500; // ml

  const renderFormulaWithSubscripts = (formula: string) =>
    formula.split(/(\d+)/).map((chunk, index) =>
      /^\d+$/.test(chunk)
        ? <sub key={`${chunk}-${index}`}>{chunk}</sub>
        : <span key={`${chunk}-${index}`}>{chunk}</span>,
    );

  // Calculate current mixed color from beaker contents
  const currentColor = useMemo(() => {
    if (reactionResult?.resultHex) return reactionResult.resultHex;
    const hexColors = beakerContents.map((c) => c.hexColor);
    return mixColors(hexColors);
  }, [beakerContents, reactionResult]);

  // Cooling down effect
  useEffect(() => {
    if (temperature > 25) {
      const timer = setInterval(() => {
        setTemperature((prev) => {
          const next = Math.max(prev - 1, 25);
          if (next <= 25) clearInterval(timer);
          return next;
        });
      }, 500);
      return () => clearInterval(timer);
    }
  }, [temperature]);

  // Clear safety warning after 5 seconds
  useEffect(() => {
    if (safetyWarning) {
      const timer = setTimeout(() => setSafetyWarning(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [safetyWarning]);

  const handleDrop = (e: React.DragEvent, chemical: Chemical) => {
    e.preventDefault();

    // 🛑 Volume Check
    if (volume >= BEAKER_CAPACITY) {
      setSafetyWarning("Beaker is full! Empty it first.");
      return;
    }

    // Add 50ml or custom amount
    const addAmount = 50;
    setVolume((prev) => Math.min(prev + addAmount, BEAKER_CAPACITY));

    // 🌟 Trigger Pouring Animation
    setIsPouring(true);
    setTimeout(() => setIsPouring(false), 800);

    // 🛑 Safety Checks
    let warning = null;

    // Alkali Metal + Water (Needs Goggles)
    if (
      (chemical.id === "k" || chemical.id === "na") &&
      beakerContents.some((c) => c.id === "water")
    ) {
      if (!ppe.goggles) {
        warning =
          "🔥 EYES INJURED! Alkali metals explode in water. Always wear goggles!";
      }
    }

    // Acid + No Gloves/Apron (General warning, though technically depends on concentration)
    if (chemical.type === "acid" && (!ppe.gloves || !ppe.apron)) {
      // Optional: stricter check
    }

    if (warning) {
      setSafetyWarning(warning);
      // If severe injury, maybe reset or penalize? keeping it simple for now
    }

    const newContents = [...beakerContents, chemical];
    setBeakerContents(newContents);
    checkReaction(newContents);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const checkReaction = (contents: Chemical[]) => {
    // Create lookup key from chemical IDs
    const ids = contents.map((c) => c.id);
    const reactionKey = getReactionKey(ids, reactionDatabase, chemicals);

    // Check database for reaction
    const reaction = reactionDatabase[reactionKey];

    if (reaction) {
      setReactionResult(reaction);

      // Update temperature
      if (reaction.heat) {
        setTemperature((prev) => Math.min(prev + reaction.heat!, 100));
      }

      // Update pH
      if (reaction.phChange !== undefined) {
        setPHValue(reaction.phChange);
      }

      // Handle consumed solids
      if (reaction.consumesSolids) {
        const solidIds = contents
          .filter((c) => c.state === "solid")
          .map((c) => c.id);
        setTimeout(() => setConsumedSolids(solidIds), 2000);
      }

      // Handle safety warning from reaction definition
      if (reaction.safetyWarning) {
        // Check if PPE protects against this specific warning?
        // For now, just show it if it's a dangerous reaction not caught by handleDrop
        if (!ppe.goggles) setSafetyWarning(reaction.safetyWarning);
      }
    } else {
      // No specific reaction found — try dynamic indicator detection
      const indicatorResult = getIndicatorReaction(contents);
      if (indicatorResult) {
        setReactionResult(indicatorResult);
        if (indicatorResult.phChange !== undefined) {
          setPHValue(indicatorResult.phChange);
        }
      } else {
        // No reaction at all - just mix colors and calculate average pH
        setReactionResult({
          description: "No reaction observed. Chemicals are mixed.",
        });
        setPHValue(calculatePH(contents));
      }
    }
  };

  const clearBeaker = () => {
    setBeakerContents([]);
    setReactionResult(null);
    setTemperature(25);
    setPHValue(7);
    setSafetyWarning(null);
    setConsumedSolids([]);
    setVolume(0);
  };

  // Get solids that are still visible (not consumed)
  const visibleSolids = beakerContents.filter(
    (c) => c.state === "solid" && !consumedSolids.includes(c.id),
  );

  return (
    <div className="flex flex-col lg:flex-row h-screen p-4 lg:p-6 gap-4 lg:gap-6 font-sans text-slate-900 relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900">
      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-indigo-400 animate-spin" />
            <p className="text-slate-300 text-lg font-medium">Loading Lab...</p>
          </div>
        </div>
      )}
      {!loading && sessionStatus !== "authenticated" && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <p className="text-slate-300 text-lg font-medium">Please sign in to access the lab.</p>
        </div>
      )}
      {/* === Decorative Background Layer === */}
      <div className="absolute inset-0 pointer-events-none z-0">
        {/* Hex grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='49' viewBox='0 0 28 49'%3E%3Cg fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.6'%3E%3Cpath d='M13.99 9.25l13 7.5v15l-13 7.5L1 31.75v-15l12.99-7.5zM3 17.9v12.7l10.99 6.34 11-6.35V17.9l-11-6.34L3 17.9zM0 15l12.98-7.5V0h-2v6.35L0 12.69v2.3zm0 18.5L12.98 41v8h-2v-6.85L0 35.81v-2.3zM15 0v7.5L27.99 15H28v-2.31h-.01L17 6.35V0h-2zm0 49v-8l12.99-7.5H28v2.31h-.01L17 42.15V49h-2z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
        {/* Radial glow spots */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/3 w-80 h-80 bg-purple-500/10 rounded-full blur-[100px]" />
        <div className="absolute top-1/2 right-1/4 w-64 h-64 bg-cyan-500/8 rounded-full blur-[80px]" />
      </div>
      {/* Safety Warning Overlay with "Cracked Screen" Effect */}
      <AnimatePresence>
        {safetyWarning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-red-900/40 backdrop-blur-[2px]"
            onClick={() => setSafetyWarning(null)}>
            {/* Cracked screen SVG overlay could go here */}
            <div className="absolute inset-0 pointer-events-none opacity-50 bg-[url('https://www.transparenttextures.com/patterns/cracked-glass.png')]" />

            <motion.div
              className="bg-white p-8 rounded-3xl shadow-2xl max-w-md text-center border-4 border-red-500 relative z-10"
              initial={{ scale: 0.8, rotate: -5 }}
              animate={{
                scale: 1,
                rotate: 0,
                transition: { type: "spring", bounce: 0.5 },
              }}>
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                <AlertTriangle className="w-10 h-10 text-red-600" />
              </div>
              <h2 className="text-3xl font-black text-red-700 mb-2 uppercase tracking-wide">
                Accident!
              </h2>
              <p className="text-slate-800 text-lg font-medium">
                {safetyWarning}
              </p>
              <button
                onClick={() => setSafetyWarning(null)}
                className="mt-8 px-8 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 shadow-lg hover:shadow-red-500/30 transition-all">
                CALL NURSE
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar: Chemical Shelf */}
      <div className="lg:w-1/4 flex flex-col gap-4 relative z-10">
        {/* 🛡️ PPE Toolbar */}
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl shadow-sm border border-white/10 p-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
            <span className="text-slate-300">Safety Gear (PPE)</span>
          </h3>
          <div className="flex justify-between gap-2">
            {[
              { id: "goggles", icon: Glasses, label: "Goggles" },
              { id: "gloves", icon: Droplets, label: "Gloves" }, // Using Droplets as simplified icon for now
              { id: "apron", icon: ShieldAlert, label: "Apron" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() =>
                  setPpe((prev) => ({
                    ...prev,
                    [item.id]: !prev[item.id as keyof typeof ppe],
                  }))
                }
                aria-label={`Toggle ${item.label} ${ppe[item.id as keyof typeof ppe] ? "off" : "on"}`}
                className={cn(
                  "flex-1 flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all duration-200",
                  ppe[item.id as keyof typeof ppe]
                    ? "border-green-500 bg-green-500/20 text-green-400"
                    : "border-white/10 bg-white/5 text-slate-400 hover:border-white/20",
                )}>
                <item.icon className="w-5 h-5" />
                <span className="text-[0.6rem] font-bold uppercase">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-2xl shadow-xl p-4 lg:p-6 border border-white/10 overflow-y-auto flex-1">
          <h2 className="text-lg lg:text-xl font-bold mb-4 flex items-center gap-2 text-slate-800">
            <FlaskConical className="w-5 h-5 lg:w-6 lg:h-6 text-indigo-400" />
            <span className="text-slate-100">Chemical Shelf</span>
          </h2>

          {/* Category Tabs */}
          <div className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-2">
            <span className="text-slate-400">Drag to beaker →</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:gap-3">
            {chemicals.map((chem) => (
              <div
                key={chem.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("chemical", JSON.stringify(chem));
                  // Could add a "ghost" drag image here
                }}
                className={cn(
                  "p-2 lg:p-3 rounded-xl cursor-grab active:cursor-grabbing hover:shadow-md transition-all border border-white/10 flex items-center gap-2 lg:gap-3 group",
                  "bg-white/5 hover:bg-white/10",
                  chem.id === "k" &&
                    "border-red-500/30 bg-red-500/10 hover:bg-red-500/20", // Dangerous
                )}>
                <div
                  className={cn(
                    "min-w-[2.5rem] lg:min-w-[3rem] w-auto h-10 lg:h-12 rounded-lg shadow-sm flex items-center justify-center px-2 text-xs lg:text-sm font-bold text-slate-900/90 shrink-0",
                    chem.state === "solid" ? "rounded-sm" : "",
                  )}
                  style={{ backgroundColor: chem.hexColor }}>
                  {renderFormulaWithSubscripts(chem.formula)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm lg:text-base text-slate-200 leading-tight">
                    {chem.name}
                  </p>
                  <p className="text-[0.7rem] lg:text-sm text-slate-400 capitalize font-medium">
                    {chem.type}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Lab Area */}
      <div className="flex-1 bg-slate-900/60 rounded-2xl shadow-2xl p-4 lg:p-8 border border-white/10 relative overflow-hidden flex flex-col items-center justify-center z-10">
        {/* Inner radial glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-indigo-500/10 rounded-full blur-[100px]" />
          <div className="absolute bottom-0 left-1/3 w-[400px] h-[200px] bg-cyan-500/5 rounded-full blur-[80px]" />
        </div>
        <div className="flex justify-between items-start mb-4 lg:mb-0 z-20">
          <div>
            <h1 className="text-xl lg:text-3xl font-bold text-white mb-1 flex items-center gap-2">
              <Beaker className="w-6 h-6 lg:w-8 lg:h-8 text-indigo-400" />
              Virtual Chemistry Lab
            </h1>
            <p className="text-slate-400 text-sm">
              Drag chemicals to experiment. Watch your volume!
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Indicator */}
            <div className="flex flex-col items-end mr-4">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                Volume
              </span>
              <span
                className={cn(
                  "text-2xl font-mono font-bold",
                  volume > 400 ? "text-orange-400" : "text-slate-200",
                )}>
                {volume}
                <span className="text-sm text-slate-400 ml-1">ml</span>
              </span>
            </div>

            <button
              onClick={clearBeaker}
              className="flex items-center gap-2 px-3 lg:px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors font-medium text-sm">
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>
        </div>

        {/* Reaction Display */}
        <AnimatePresence mode="wait">
          {reactionResult && reactionResult.equation && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="absolute top-20 lg:top-24 left-4 right-4 lg:right-auto lg:left-1/2 lg:-translate-x-1/2 z-10 bg-white/95 backdrop-blur-md p-4 lg:p-6 rounded-2xl shadow-2xl max-w-lg w-auto text-center border border-slate-200">
              <p className="text-base lg:text-xl font-bold text-indigo-700 mb-2 font-mono">
                {reactionResult.equation}
              </p>
              <p className="text-slate-700 text-sm lg:text-base">
                {reactionResult.description}
              </p>
              {reactionResult.heat && reactionResult.heat > 20 && (
                <p className="text-orange-500 text-xs mt-2 font-bold flex items-center justify-center gap-1">
                  🔥 Heat Released (+{reactionResult.heat}°C)
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Lab Bench */}
        <div className="flex-1 flex items-end justify-center gap-4 lg:gap-8 pb-4 lg:pb-12">
          {/* pH Meter */}
          <PHMeter phValue={phValue} className="hidden md:block mb-4" />

          {/* The Beaker */}
          <div
            onDrop={(e) => {
              try {
                const chem = JSON.parse(e.dataTransfer.getData("chemical"));
                if (chem && chem.id && chem.name) {
                  handleDrop(e, chem);
                }
              } catch {
                // Invalid chemical data – ignore drag
              }
            }}
            onDragOver={handleDragOver}
            className="relative w-48 h-72 lg:w-72 lg:h-96 border-4 border-slate-600/50 border-t-0 rounded-b-[2rem] lg:rounded-b-[3rem] bg-slate-800/30 flex items-end justify-center overflow-hidden z-0">
            {/* Glass Reflections */}
            <div className="absolute inset-0 bg-gradient-to-r from-white/40 via-transparent to-black/5 pointer-events-none z-20 rounded-b-[3rem]" />
            <div className="absolute left-3 lg:left-4 top-10 bottom-10 w-1.5 lg:w-2 bg-white/50 blur-sm rounded-full z-20" />

            {/* 💨 Smoke / Steam Effect (if hot) */}
            {temperature > 80 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.6 }}
                className="absolute bottom-1/2 left-0 right-0 h-48 bg-gradient-to-t from-gray-200/50 to-transparent blur-xl z-20"
              />
            )}

            {/* Liquid Fill */}
            <motion.div
              className={cn(
                "w-full relative z-10 transition-colors duration-500",
                isPouring && "animate-pulse",
              )}
              style={{ backgroundColor: currentColor }}
              initial={{ height: "0%" }}
              animate={{
                height: `${(volume / BEAKER_CAPACITY) * 100}%`,
                transition: { type: "spring", bounce: 0.2, duration: 0.4 },
              }}>
              {/* Ripple Effect Surface */}
              <div
                className={cn(
                  "absolute top-0 left-0 right-0 h-2 bg-white/30 skew-x-12 origin-left",
                  isPouring
                    ? "opacity-100 scale-y-150 transition-transform"
                    : "opacity-0",
                )}
              />

              {/* Precipitate */}
              {reactionResult?.precipitate && (
                <motion.div
                  className={cn(
                    "absolute bottom-0 w-full h-12 blur-sm opacity-80",
                    reactionResult.precipitate === "white" && "bg-white",
                    reactionResult.precipitate === "yellow" && "bg-yellow-400",
                    reactionResult.precipitate === "brown" && "bg-amber-600",
                    reactionResult.precipitate === "blue" && "bg-cyan-300",
                    reactionResult.precipitate === "green" && "bg-green-400",
                  )}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.8 }}
                />
              )}

              {/* Floating Solids */}
              <AnimatePresence>
                {visibleSolids.map((solid, i) => {
                  const rotate = ((i * 47) % 45) - 22;
                  return (
                    <motion.div
                      key={`solid-${solid.id}-${i}`}
                      initial={{ y: -100, opacity: 0, rotate: 0 }}
                      animate={{
                        y: 120 + i * 10,
                        opacity: 1,
                        rotate: rotate,
                      }}
                      exit={{ scale: 0, opacity: 0 }}
                      transition={{ type: "spring", damping: 15 }}
                      className="absolute w-4 h-3 lg:w-6 lg:h-4 rounded-sm border border-black/20 shadow-sm z-30"
                      style={{
                        left: `${15 + ((i * 20) % 60)}%`,
                        backgroundColor: solid.hexColor,
                      }}
                    />
                  );
                })}
              </AnimatePresence>

              {/* Bubbles Animation */}
              {(reactionResult?.bubbles || isPouring) && (
                <>
                  {[...Array(15)].map((_, i) => {
                    const randomX1 = ((i * 23) % 150) - 75;
                    const randomX2 = ((i * 37) % 80) - 40;
                    const duration = 0.5 + ((i * 11) % 50) / 100;
                    const delay = ((i * 19) % 80) / 100;
                    const left = (i * 43) % 100;

                    return (
                      <motion.div
                        key={`bubble-${i}`}
                        className="absolute bottom-0 w-2 h-2 lg:w-3 lg:h-3 bg-white/60 rounded-full border border-white"
                        initial={{
                          opacity: 0,
                          y: 0,
                          x: randomX1,
                        }}
                        animate={{
                          opacity: [0, 1, 0],
                          y: [-10, -500], // Float up higher
                          x: randomX2,
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: duration,
                          delay: delay,
                          ease: "linear",
                        }}
                        style={{ left: `${left}%` }}
                      />
                    );
                  })}
                </>
              )}
            </motion.div>

            {/* Beaker Markings */}
            <div className="absolute right-0 top-8 lg:top-12 bottom-8 lg:bottom-12 w-10 lg:w-12 flex flex-col justify-between items-end pr-2 lg:pr-3 pointer-events-none text-slate-500 text-[0.5rem] lg:text-xs font-bold font-mono z-20">
              <span className="border-b border-slate-500 w-full text-right pr-1">
                500
              </span>
              <span className="border-b border-slate-500 w-1/2" />
              <span className="border-b border-slate-500 w-full text-right pr-1">
                300
              </span>
              <span className="border-b border-slate-500 w-1/2" />
              <span className="border-b border-slate-500 w-full text-right pr-1">
                100
              </span>
            </div>
          </div>

          {/* Thermometer */}
          <Thermometer temperature={temperature} className="mb-4" />
        </div>

        {/* Dropped Items List */}
        <div className="flex gap-2 flex-wrap justify-center max-w-2xl mx-auto">
          <AnimatePresence>
            {beakerContents.map((chem, idx) => (
              <motion.div
                key={`${chem.id}-${idx}`}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="px-2 lg:px-3 py-1 bg-white/10 backdrop-blur-sm rounded-full text-[0.65rem] lg:text-xs text-slate-300 border border-white/10 shadow-sm flex items-center gap-1 lg:gap-2">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: chem.hexColor }}
                />
                {chem.name}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
