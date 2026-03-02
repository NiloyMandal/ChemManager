"use client";

import dynamic from "next/dynamic";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AlertTriangle } from "lucide-react";

const OrganicCanvas = dynamic(() => import("@/components/OrganicCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-64 text-slate-500">
      Loading Canvas…
    </div>
  ),
});

function CanvasErrorFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-500 bg-slate-100 rounded-2xl border border-slate-200">
      <AlertTriangle className="w-8 h-8 text-orange-400" />
      <p className="font-medium">Failed to load the Organic Canvas.</p>
      <p className="text-sm">Try refreshing the page.</p>
    </div>
  );
}

export default function OrganicCanvasPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-slate-800">Organic Canvas</h1>
        <p className="text-slate-500">
          Draw and visualize chemical structures.
        </p>
      </header>
      <div className="h-[calc(100vh-200px)]">
        <ErrorBoundary fallback={<CanvasErrorFallback />}>
          <OrganicCanvas />
        </ErrorBoundary>
      </div>
    </div>
  );
}
