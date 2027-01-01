import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ClientTrackerView } from "./ClientTrackerView";

export const metadata: Metadata = {
  title: "Project Status | RDK Software",
  description: "Live project progress tracker by RDK Software.",
  robots: { index: false, follow: false },
};

export default function TrackProjectPage() {
  return (
    <Suspense fallback={<LoadingScreen message="Loading project status…" />}>
      <ClientTrackerView />
    </Suspense>
  );
}
