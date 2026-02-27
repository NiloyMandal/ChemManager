import React, { ReactNode } from "react";

/** Derives a Tailwind bg color from the trendColor class so the badge
 *  background matches its text colour (e.g. text-red-500 → bg-red-50). */
function trendBg(trendColor: string): string {
  if (trendColor.includes("red")) return "bg-red-50";
  if (trendColor.includes("green")) return "bg-green-50";
  if (trendColor.includes("amber") || trendColor.includes("yellow"))
    return "bg-amber-50";
  if (trendColor.includes("blue")) return "bg-blue-50";
  if (trendColor.includes("emerald")) return "bg-emerald-50";
  return "bg-slate-50";
}

export default function StatCard({
  label,
  value,
  trend,
  trendColor = "text-green-600",
  icon,
  bg,
}: {
  label: string;
  value: string;
  trend: string;
  trendColor?: string;
  icon: ReactNode;
  bg: string;
}) {
  return (
    <div className="bg-white p-6 rounded-2xl border shadow-sm hover:shadow-lg transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className={`p-3 rounded-xl ${bg}`}>{icon}</div>
        <span
          className={`text-xs font-bold ${trendColor} ${trendBg(trendColor)} px-2 py-1 rounded-full`}>
          {trend}
        </span>
      </div>
      <p className="text-slate-500 text-sm">{label}</p>
      <h3 className="text-3xl font-extrabold text-slate-800 mt-1">{value}</h3>
    </div>
  );
}
