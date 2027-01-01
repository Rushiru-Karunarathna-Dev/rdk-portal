import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientTrackerView } from "./ClientTrackerView";

export const metadata: Metadata = {
  title: "Project Status | RDK Software",
  description: "Live project progress tracker by RDK Software.",
  robots: { index: false, follow: false },
};

export default function TrackProjectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a141d] text-slate-300">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-400" />
            <p className="text-sm">Loading project status…</p>
          </div>
        </div>
      }
    >
      <ClientTrackerView />
    </Suspense>
  );
}
