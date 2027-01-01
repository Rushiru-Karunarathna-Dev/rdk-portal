"use client";

import React from "react";
import Image from "next/image";

interface LoadingScreenProps {
  message?: string;
  fullScreen?: boolean;
  theme?: "dark" | "light";
}

export function LoadingScreen({
  message = "Loading RDK Software…",
  fullScreen = true,
  theme = "dark",
}: LoadingScreenProps) {
  const isLight = theme === "light";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center ${
        fullScreen ? "min-h-screen px-4" : "min-h-[45vh] py-16 px-4"
      } ${isLight ? "bg-[#f4f7fb] text-slate-600" : "bg-[#060d1a] text-slate-300"}`}
    >
      <div className="flex flex-col items-center">
        {/* Soft ambient halo + breathing logo badge */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className={`rdk-loader-halo absolute -inset-4 rounded-3xl blur-2xl ${
              isLight ? "bg-sky-300/45" : "bg-sky-500/25"
            }`}
          />
          <div
            className={`rdk-loader-logo relative rounded-2xl border px-5 py-3 shadow-lg ${
              isLight
                ? "border-slate-200 bg-white shadow-sky-200/50"
                : "border-white/10 bg-white shadow-cyan-500/15"
            }`}
          >
            <Image
              src="/rdk-logo.png"
              alt="RDK Software"
              width={136}
              height={32}
              priority
              className="h-7 w-auto object-contain"
            />
          </div>
        </div>

        {/* Smooth gliding progress bar */}
        <div
          className={`mt-7 h-1 w-44 overflow-hidden rounded-full ${
            isLight ? "bg-slate-200" : "bg-slate-800"
          }`}
        >
          <div
            className="rdk-loader-bar h-full w-2/5 rounded-full bg-gradient-to-r from-sky-500 via-cyan-300 to-sky-500"
          />
        </div>

        <p
          className={`mt-3.5 text-xs font-medium tracking-wide ${
            isLight ? "text-slate-500" : "text-slate-400"
          }`}
        >
          {message}
        </p>
      </div>
    </div>
  );
}
