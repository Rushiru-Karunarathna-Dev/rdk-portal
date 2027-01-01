"use client";

import React from "react";
import { Package, Sparkles } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";

export default function OurProductsPage() {
  return (
    <PortalShell requiredPermission="view_dashboard">
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-[#0b162c] p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <Package className="h-8 w-8" />
          </div>

          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            <Sparkles className="h-3 w-3" /> Coming Soon
          </span>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white">
            Our Products
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            RDK Software&apos;s own suite of digital products and SaaS platforms is on the way.
            Stay tuned — this hub will be available soon.
          </p>
        </div>
      </div>
    </PortalShell>
  );
}
