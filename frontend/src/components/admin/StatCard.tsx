import React, { ReactNode } from "react";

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
          className={`text-xs font-bold ${trendColor} bg-slate-50 px-2 py-1 rounded-full`}>
          {trend}
        </span>
      </div>
      <p className="text-slate-500 text-sm">{label}</p>
      <h3 className="text-3xl font-extrabold text-slate-800 mt-1">{value}</h3>
    </div>
  );
}
