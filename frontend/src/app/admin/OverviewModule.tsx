import React from "react";
import { Users, TrendingUp, Wallet, AlertCircle } from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import { Student, FeeRecord } from "./types";

export function OverviewModule({
  students,
  fees,
}: {
  students: Student[];
  fees: FeeRecord[];
}) {
  const totalCollected = fees.reduce((a, f) => a + f.paid, 0);
  const totalDue = fees.reduce((a, f) => a + f.due, 0);
  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total Students"
          value={String(students.length)}
          trend="+5 this month"
          icon={<Users className="w-5 h-5 text-blue-600" />}
          bg="bg-blue-50"
        />
        <StatCard
          label="Avg. Attendance"
          value="88%"
          trend="-2% vs last week"
          trendColor="text-red-500"
          icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
          bg="bg-emerald-50"
        />
        <StatCard
          label="Fees Collected"
          value={`₹ ${(totalCollected / 1000).toFixed(0)}K`}
          trend="85% of total"
          icon={<Wallet className="w-5 h-5 text-purple-600" />}
          bg="bg-purple-50"
        />
        <StatCard
          label="Pending Dues"
          value={`₹ ${(totalDue / 1000).toFixed(0)}K`}
          trend="Urgent"
          trendColor="text-red-600"
          icon={<AlertCircle className="w-5 h-5 text-red-600" />}
          bg="bg-red-50"
        />
      </div>
    </div>
  );
}
