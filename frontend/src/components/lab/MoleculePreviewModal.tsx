"use client";

import dynamic from "next/dynamic";
import { AlertTriangle, Box, ExternalLink, Loader2, X } from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { APIMolecule } from "@/lib/chemistry/molecule3dEngine";

const MoleculeViewer = dynamic(() => import("@/components/MoleculeViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-[520px] bg-slate-950 text-slate-300 gap-2 rounded-xl">
      <Loader2 className="w-5 h-5 animate-spin" /> Loading 3D Studio…
    </div>
  ),
});

function ModalViewerFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-[520px] gap-3 text-slate-500 bg-slate-100 rounded-xl">
      <AlertTriangle className="w-8 h-8 text-orange-400" />
      <p className="font-medium">Unable to render WebGL 3D molecule preview.</p>
    </div>
  );
}

export default function MoleculePreviewModal({
  molecule,
  onClose,
  onOpenFullStudio,
}: {
  molecule: APIMolecule | null;
  onClose: () => void;
  onOpenFullStudio?: () => void;
}) {
  if (!molecule) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`3D preview for ${molecule.name}`}>
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 text-slate-100">
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                {molecule.name}
                {molecule.formula ? ` (${molecule.formula})` : ""}
              </h3>
              {molecule.description && (
                <p className="text-xs text-slate-400">{molecule.description}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenFullStudio && (
              <button
                type="button"
                onClick={onOpenFullStudio}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" /> Open in Full 3D Studio
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close 3D preview"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-3 bg-slate-950">
          <ErrorBoundary fallback={<ModalViewerFallback />}>
            <MoleculeViewer
              compact
              initialCustomMolecule={molecule}
            />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}
