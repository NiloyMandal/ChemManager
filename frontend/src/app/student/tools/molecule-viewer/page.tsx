"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AlertTriangle } from "lucide-react";
import {
  consumeStudio3DMolecule,
  type APIMolecule,
} from "@/lib/chemistry/molecule3dEngine";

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
  const [selectedMoleculeName, setSelectedMoleculeName] = useState<
    string | undefined
  >(undefined);
  const [customMolecule, setCustomMolecule] = useState<APIMolecule | null>(
    null,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const mol = params.get("molecule");
    if (mol) setSelectedMoleculeName(mol);
    const pendingCustom = consumeStudio3DMolecule();
    if (pendingCustom) {
      setCustomMolecule(pendingCustom);
    }
  }, []);

  return (
    <ErrorBoundary fallback={<ViewerErrorFallback />}>
      <MoleculeViewer
        selectedMoleculeName={selectedMoleculeName}
        initialCustomMolecule={customMolecule}
      />
    </ErrorBoundary>
  );
}
