"use client";

import dynamic from "next/dynamic";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AlertTriangle } from "lucide-react";

const MoleculeViewer = dynamic(() => import("@/components/MoleculeViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-screen text-slate-500">
      Loading 3D Viewer…
    </div>
  ),
});

function ViewerErrorFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-screen gap-3 text-slate-500 bg-slate-50">
      <AlertTriangle className="w-8 h-8 text-orange-400" />
      <p className="font-medium">Failed to load the 3D Molecule Viewer.</p>
      <p className="text-sm">
        Your browser may not support WebGL. Try refreshing.
      </p>
    </div>
  );
}

export default function MoleculeViewerPage() {
  return (
    <ErrorBoundary fallback={<ViewerErrorFallback />}>
      <MoleculeViewer />
    </ErrorBoundary>
  );
}
