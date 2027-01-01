"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  Edit3,
  ExternalLink,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { useData } from "@/context/DataContext";
import { formatDate, formatLKR, todayISO } from "@/lib/format";
import {
  formatRenewalCountdown,
  getRenewalUrgency,
  isRenewalAlertActive,
  sortRenewalsByUrgency,
} from "@/lib/renewals";
import type { CompanyProduct, ProductStatus } from "@/lib/types";

const STATUS_BADGE: Record<ProductStatus, { label: string; cls: string }> = {
  live: {
    label: "Live",
    cls: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  },
  building: {
    label: "Building",
    cls: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  },
  paused: {
    label: "Paused",
    cls: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  },
};

/**
 * Resizes uploaded product logo client-side to a crisp <= 256px PNG data URL
 * so it persists directly in Firestore & Testing Mode with zero extra Storage setup.
 */
function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not available."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function getTotals(p: CompanyProduct) {
  const revenue = (p.revenueEntries ?? []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const expense = (p.expenseEntries ?? []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  return { revenue, expense, net: revenue - expense };
}

function ProductsFullScreenLoader({
  fading,
  waitingForData,
}: {
  fading: boolean;
  waitingForData: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#060d1a] px-6 transition-all duration-400 ease-out ${
        fading ? "pointer-events-none scale-[1.015] opacity-0" : "scale-100 opacity-100"
      }`}
    >
      {/* Subtle ambient background glows */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="rdk-loader-halo absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/18 blur-3xl" />
        <div className="rdk-loader-halo absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/3 -translate-y-2/3 rounded-full bg-emerald-500/12 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        {/* Orbital ring + floating Products emblem */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          <div
            aria-hidden="true"
            className="rdk-prod-orbit absolute inset-0 rounded-full border border-cyan-500/20 border-t-cyan-400 border-r-emerald-400/70"
          />
          <div
            aria-hidden="true"
            className="absolute inset-2.5 rounded-full border border-slate-800/90 bg-[#0b162c]/90 shadow-inner"
          />
          <div className="rdk-prod-float relative flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-sky-500/20 via-cyan-500/15 to-emerald-500/15 text-cyan-300 shadow-lg shadow-cyan-500/20">
            <Package className="h-6 w-6" />
          </div>
        </div>

        {/* Brand + Page Identity */}
        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="text-[10px] font-bold tracking-[0.2em] text-cyan-200 uppercase">
            RDK Software · Product Hub
          </span>
        </div>

        <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white">
          Our Products
        </h2>
        <p className="mt-1.5 text-xs text-slate-400">
          Preparing products, income, expenses &amp; profit insights
        </p>

        {/* Smooth full progress bar */}
        <div className="mt-7 h-1.5 w-56 overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-slate-700/50">
          {waitingForData ? (
            <div className="rdk-loader-bar h-full w-2/5 rounded-full bg-gradient-to-r from-sky-500 via-cyan-300 to-emerald-400" />
          ) : (
            <div className="rdk-prod-fill h-full w-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-300 to-emerald-400 shadow-[0_0_12px_rgba(34,211,238,0.5)]" />
          )}
        </div>

        {/* Subtle animated dots */}
        <div className="mt-4 flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="rdk-prod-dot h-1.5 w-1.5 rounded-full bg-cyan-300"
              style={{ animationDelay: `${i * 180}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ProductsContent() {
  const {
    products = [],
    renewals = [],
    loadingData,
    addCompanyProduct,
    updateCompanyProduct,
    deleteCompanyProduct,
    addProductEntry,
    deleteProductEntry,
    can,
  } = useData();
  const canManage = can("manage_projects");

  // Full-screen Products-only loading animation on entering /products
  const [introDone, setIntroDone] = useState(false);
  const [loaderPhase, setLoaderPhase] = useState<"visible" | "fading" | "done">("visible");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setIntroDone(true), reduced ? 0 : 1050);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!introDone || loadingData || loaderPhase !== "visible") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fadeTimer = window.setTimeout(() => {
      setLoaderPhase(reduced ? "done" : "fading");
    }, 0);
    return () => window.clearTimeout(fadeTimer);
  }, [introDone, loadingData, loaderPhase]);

  useEffect(() => {
    if (loaderPhase !== "fading") return;
    const doneTimer = window.setTimeout(() => setLoaderPhase("done"), 420);
    return () => window.clearTimeout(doneTimer);
  }, [loaderPhase]);

  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<CompanyProduct | null>(null);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [status, setStatus] = useState<ProductStatus>("building");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoDataUrl, setLogoDataUrl] = useState<string>("");
  const [logoError, setLogoError] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Quick Income / Expense / History modal
  const [ledgerProductId, setLedgerProductId] = useState<string | null>(null);
  const [entryKind, setEntryKind] = useState<"revenue" | "expense">("revenue");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryNote, setEntryNote] = useState("");
  const [entryDate, setEntryDate] = useState(todayISO());
  const [savingEntry, setSavingEntry] = useState(false);

  const ledgerProduct: CompanyProduct | null =
    products.find((p) => p.id === ledgerProductId) ?? null;

  const summary = useMemo(() => {
    let totalRevenue = 0;
    let totalExpense = 0;
    for (const p of products) {
      const t = getTotals(p);
      totalRevenue += t.revenue;
      totalExpense += t.expense;
    }
    return {
      count: products.length,
      totalRevenue,
      totalExpense,
      net: totalRevenue - totalExpense,
    };
  }, [products]);

  const openNew = () => {
    setEditing(null);
    setName("");
    setTagline("");
    setStatus("building");
    setWebsiteUrl("");
    setLogoDataUrl("");
    setLogoError(null);
    setOpenForm(true);
  };

  const openEdit = (p: CompanyProduct) => {
    setEditing(p);
    setName(p.name);
    setTagline(p.tagline ?? "");
    setStatus(p.status);
    setWebsiteUrl(p.websiteUrl ?? "");
    setLogoDataUrl(p.logoDataUrl ?? "");
    setLogoError(null);
    setOpenForm(true);
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    if (!file.type.startsWith("image/")) {
      setLogoError("Please select a PNG, JPG, or WebP image.");
      return;
    }
    try {
      const resized = await resizeImageToDataUrl(file);
      setLogoDataUrl(resized);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : "Failed to load image.");
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || savingProduct) return;
    const safeUrl =
      websiteUrl.trim() && /^https?:\/\//i.test(websiteUrl.trim())
        ? websiteUrl.trim()
        : undefined;
    setSavingProduct(true);
    try {
      if (editing) {
        await updateCompanyProduct(editing.id, {
          name: name.trim(),
          tagline: tagline.trim(),
          status,
          websiteUrl: safeUrl ?? "",
          logoDataUrl: logoDataUrl || "",
        });
      } else {
        await addCompanyProduct({
          name: name.trim(),
          tagline: tagline.trim() || undefined,
          status,
          websiteUrl: safeUrl,
          logoDataUrl: logoDataUrl || undefined,
        });
      }
      setOpenForm(false);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerProduct || savingEntry) return;
    const amt = Number(entryAmount);
    if (!amt || amt <= 0) return;
    setSavingEntry(true);
    try {
      await addProductEntry(ledgerProduct.id, entryKind, {
        amount: amt,
        note: entryNote.trim() || undefined,
        date: entryDate,
      });
      setEntryAmount("");
      setEntryNote("");
      setEntryDate(todayISO());
    } finally {
      setSavingEntry(false);
    }
  };

  const showOverlay = loaderPhase !== "done";
  const revealReady = loaderPhase !== "visible";

  return (
    <>
      {showOverlay && (
        <ProductsFullScreenLoader
          fading={loaderPhase === "fading"}
          waitingForData={introDone && loadingData}
        />
      )}
      {revealReady && (
      <div className="space-y-6">
      <div className="rdk-prod-card-in flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Our Products</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track RDK Software&apos;s own products — logo, income, expenses, and live profit or loss.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        )}
      </div>

      {/* Overall KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          className="rdk-prod-card-in rounded-2xl border border-slate-800 bg-[#0b162c] p-4"
          style={{ animationDelay: "40ms" }}
        >
          <p className="text-xs text-slate-400">Total Products</p>
          <p className="mt-1 text-2xl font-bold text-white tabular-nums">{summary.count}</p>
        </div>
        <div
          className="rdk-prod-card-in rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4"
          style={{ animationDelay: "90ms" }}
        >
          <p className="text-xs text-emerald-300">Total Income</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums">
            {formatLKR(summary.totalRevenue)}
          </p>
        </div>
        <div
          className="rdk-prod-card-in rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4"
          style={{ animationDelay: "140ms" }}
        >
          <p className="text-xs text-rose-300">Total Expenses</p>
          <p className="mt-1 text-2xl font-bold text-rose-300 tabular-nums">
            {formatLKR(summary.totalExpense)}
          </p>
        </div>
        <div
          className={`rdk-prod-card-in rounded-2xl border p-4 ${
            summary.net >= 0
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-rose-500/40 bg-rose-500/10"
          }`}
          style={{ animationDelay: "190ms" }}
        >
          <p className={`text-xs font-semibold ${summary.net >= 0 ? "text-emerald-200" : "text-rose-200"}`}>
            {summary.net > 0 ? "Net Profit" : summary.net < 0 ? "Net Loss" : "Break-Even"}
          </p>
          <p
            className={`mt-1 text-2xl font-extrabold tabular-nums ${
              summary.net >= 0 ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {summary.net > 0 ? "+" : ""}
            {formatLKR(summary.net)}
          </p>
        </div>
      </div>

      {/* Product Cards Grid */}
      {products.length === 0 ? (
        <div className="rdk-prod-card-in rounded-2xl border border-dashed border-slate-800 bg-[#0b162c] p-14 text-center">
          <div className="rdk-prod-float mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <Package className="h-7 w-7" />
          </div>
          <p className="mt-4 text-base font-semibold text-white">No products added yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Add your first RDK Software product with a logo to track income, expenses, and profit/loss.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={openNew}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" /> Add First Product
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((p, idx) => {
            const { revenue, expense, net } = getTotals(p);
            const isProfit = net > 0;
            const isLoss = net < 0;
            const maxBar = Math.max(1, revenue, expense);
            const badge = STATUS_BADGE[p.status] ?? STATUS_BADGE.building;
            const linkedAlerts = sortRenewalsByUrgency(
              renewals.filter((r) => r.productId === p.id && isRenewalAlertActive(r))
            );
            const topAlert = linkedAlerts[0];

            return (
              <div
                key={p.id}
                style={{ animationDelay: `${Math.min(idx * 65, 390) + 120}ms` }}
                className={`rdk-prod-card-in flex flex-col rounded-2xl border p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
                  isLoss
                    ? "border-rose-500/40 bg-[#0b162c] hover:shadow-rose-500/10"
                    : isProfit
                      ? "border-emerald-500/35 bg-[#0b162c] hover:shadow-emerald-500/10"
                      : "border-slate-800 bg-[#0b162c] hover:border-cyan-500/35 hover:shadow-cyan-500/10"
                }`}
              >
                {/* Header: Logo + Name + Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    {p.logoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.logoDataUrl}
                        alt={p.name}
                        className="h-14 w-14 shrink-0 rounded-2xl border border-slate-700 bg-white object-contain p-1.5"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-lg font-extrabold text-cyan-300">
                        {p.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-bold text-white">{p.name}</h2>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      {p.tagline && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">{p.tagline}</p>
                      )}
                      {p.websiteUrl && /^https?:\/\//i.test(p.websiteUrl) && (
                        <a
                          href={p.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:underline"
                        >
                          Visit link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit Product"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete product "${p.name}" and all its records?`)) {
                            void deleteCompanyProduct(p.id);
                          }
                        }}
                        title="Delete Product"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Profit / Loss Callout */}
                <div
                  className={`mt-4 flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                    isProfit
                      ? "border-emerald-500/35 bg-emerald-500/10"
                      : isLoss
                        ? "border-rose-500/35 bg-rose-500/10"
                        : "border-slate-700/80 bg-[#081224]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isProfit ? (
                      <TrendingUp className="h-4 w-4 text-emerald-300" />
                    ) : isLoss ? (
                      <TrendingDown className="h-4 w-4 text-rose-300" />
                    ) : (
                      <Package className="h-4 w-4 text-slate-400" />
                    )}
                    <span
                      className={`text-xs font-bold uppercase ${
                        isProfit ? "text-emerald-300" : isLoss ? "text-rose-300" : "text-slate-300"
                      }`}
                    >
                      {isProfit ? "Profit" : isLoss ? "Loss" : "Break-Even"}
                    </span>
                  </div>
                  <span
                    className={`text-base font-extrabold tabular-nums ${
                      isProfit ? "text-emerald-300" : isLoss ? "text-rose-300" : "text-white"
                    }`}
                  >
                    {isProfit ? "+" : ""}
                    {formatLKR(net)}
                  </span>
                </div>

                {/* Linked 3-Month Renewal Alert Pill */}
                {topAlert && (() => {
                  const u = getRenewalUrgency(topAlert);
                  const isBad = u.status === "overdue" || u.status === "urgent";
                  return (
                    <Link
                      href="/renewals"
                      className={`mt-2.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition ${
                        isBad
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                        <BellRing className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {topAlert.title}
                          {linkedAlerts.length > 1 ? ` (+${linkedAlerts.length - 1})` : ""}
                        </span>
                      </span>
                      <span className="shrink-0">{formatRenewalCountdown(u.daysLeft)}</span>
                    </Link>
                  );
                })()}

                {/* Income vs Expense Bars */}
                <div className="mt-4 space-y-2 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-400">Income</span>
                      <span className="font-bold text-emerald-300 tabular-nums">
                        {formatLKR(revenue)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="rdk-prod-bar h-full rounded-full bg-emerald-400 transition-[width] duration-300"
                        style={{
                          width: `${(revenue / maxBar) * 100}%`,
                          animationDelay: `${Math.min(idx * 65, 390) + 260}ms`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-400">Expenses</span>
                      <span className="font-bold text-rose-300 tabular-nums">
                        {formatLKR(expense)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="rdk-prod-bar h-full rounded-full bg-rose-400 transition-[width] duration-300"
                        style={{
                          width: `${(expense / maxBar) * 100}%`,
                          animationDelay: `${Math.min(idx * 65, 390) + 330}ms`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex gap-2 border-t border-slate-800 pt-3">
                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerProductId(p.id);
                          setEntryKind("revenue");
                          setEntryAmount("");
                          setEntryNote("");
                          setEntryDate(todayISO());
                        }}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" /> Income
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerProductId(p.id);
                          setEntryKind("expense");
                          setEntryAmount("");
                          setEntryNote("");
                          setEntryDate(todayISO());
                        }}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20"
                      >
                        <ArrowDownRight className="h-3.5 w-3.5" /> Expense
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLedgerProductId(p.id);
                      setEntryKind("revenue");
                    }}
                    className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    History ({(p.revenueEntries?.length ?? 0) + (p.expenseEntries?.length ?? 0)})
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal (with Logo Upload) */}
      <Modal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title={editing ? `Edit Product — ${editing.name}` : "Add New Product"}
      >
        <form onSubmit={(e) => void handleSaveProduct(e)} className="space-y-4 text-xs">
          {/* Logo Upload */}
          <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-[#081224] p-3.5">
            {logoDataUrl ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoDataUrl}
                  alt="Product logo preview"
                  className="h-16 w-16 rounded-2xl border border-slate-700 bg-white object-contain p-1.5"
                />
                <button
                  type="button"
                  onClick={() => setLogoDataUrl("")}
                  aria-label="Remove logo"
                  className="absolute -top-1.5 -right-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-rose-500 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-dashed border-slate-600 bg-[#060d1a] text-slate-500">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}
            <div className="space-y-1">
              <p className="font-semibold text-slate-200">Product Logo</p>
              <p className="text-[11px] text-slate-400">PNG, JPG, or WebP (auto-resized cleanly).</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleLogoFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <ImagePlus className="h-3.5 w-3.5" /> {logoDataUrl ? "Change Logo" : "Upload Logo"}
              </button>
              {logoError && <p className="text-[11px] text-rose-300">{logoError}</p>}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Product Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., RDK POS, ClassClore"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="building">Building</option>
                <option value="live">Live</option>
                <option value="paused">Paused</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-slate-300">Short Description / Tagline</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g., Cloud POS system for retail shops"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-slate-300">Product URL (optional)</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://product.rdksoftware.com"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenForm(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProduct}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
            >
              {savingProduct && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {savingProduct ? "Saving…" : editing ? "Save Changes" : "Add Product"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Income / Expense / History Modal */}
      <Modal
        open={Boolean(ledgerProduct)}
        onClose={() => setLedgerProductId(null)}
        title={ledgerProduct ? `${ledgerProduct.name} — Income & Expenses` : "Product Ledger"}
        maxWidthClass="max-w-2xl"
      >
        {ledgerProduct && (() => {
          const { revenue, expense, net } = getTotals(ledgerProduct);
          const allEntries = [
            ...(ledgerProduct.revenueEntries ?? []).map((e) => ({ ...e, kind: "revenue" as const })),
            ...(ledgerProduct.expenseEntries ?? []).map((e) => ({ ...e, kind: "expense" as const })),
          ].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <p className="text-[10px] text-emerald-300 uppercase">Income</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-300 tabular-nums">
                    {formatLKR(revenue)}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
                  <p className="text-[10px] text-rose-300 uppercase">Expenses</p>
                  <p className="mt-0.5 text-sm font-bold text-rose-300 tabular-nums">
                    {formatLKR(expense)}
                  </p>
                </div>
                <div
                  className={`rounded-xl border p-3 ${
                    net >= 0
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-rose-500/40 bg-rose-500/10"
                  }`}
                >
                  <p className={`text-[10px] uppercase ${net >= 0 ? "text-emerald-200" : "text-rose-200"}`}>
                    {net > 0 ? "Profit" : net < 0 ? "Loss" : "Net"}
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-extrabold tabular-nums ${
                      net >= 0 ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {net > 0 ? "+" : ""}
                    {formatLKR(net)}
                  </p>
                </div>
              </div>

              {canManage && (
                <form
                  onSubmit={(e) => void handleAddEntry(e)}
                  className="rounded-xl border border-slate-800 bg-[#081224] p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEntryKind("revenue")}
                      className={`cursor-pointer rounded-lg border py-1.5 font-bold transition ${
                        entryKind === "revenue"
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-700 bg-[#060d1a] text-slate-400"
                      }`}
                    >
                      + Income (ආදායම)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryKind("expense")}
                      className={`cursor-pointer rounded-lg border py-1.5 font-bold transition ${
                        entryKind === "expense"
                          ? "border-rose-400 bg-rose-500/20 text-rose-200"
                          : "border-slate-700 bg-[#060d1a] text-slate-400"
                      }`}
                    >
                      − Expense (වියදම)
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder="Amount (LKR)"
                      value={entryAmount}
                      onChange={(e) => setEntryAmount(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="date"
                      required
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Note (e.g., AWS, Ads, Sales)"
                      value={entryNote}
                      onChange={(e) => setEntryNote(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingEntry}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition disabled:opacity-60 ${
                        entryKind === "revenue"
                          ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                          : "bg-rose-500 text-white hover:bg-rose-400"
                      }`}
                    >
                      {savingEntry && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {savingEntry ? "Saving…" : `Save ${entryKind === "revenue" ? "Income" : "Expense"}`}
                    </button>
                  </div>
                </form>
              )}

              {/* Entries History */}
              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                {allEntries.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                    No income or expense entries recorded yet.
                  </p>
                ) : (
                  allEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#060d1a] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              entry.kind === "revenue"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {entry.kind === "revenue" ? "Income" : "Expense"}
                          </span>
                          <span className="truncate font-medium text-slate-200">
                            {entry.note || (entry.kind === "revenue" ? "Product income" : "Product expense")}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-500">{formatDate(entry.date)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`font-bold tabular-nums ${
                            entry.kind === "revenue" ? "text-emerald-300" : "text-rose-300"
                          }`}
                        >
                          {entry.kind === "revenue" ? "+" : "−"} {formatLKR(entry.amount)}
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteProductEntry(ledgerProduct.id, entry.kind, entry.id)
                            }
                            aria-label="Delete entry"
                            className="cursor-pointer rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
      </div>
      )}
    </>
  );
}

export default function OurProductsPage() {
  return (
    <PortalShell requiredPermission="view_dashboard">
      <ProductsContent />
    </PortalShell>
  );
}
