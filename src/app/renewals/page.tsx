"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { useData } from "@/context/DataContext";
import { addDaysISO, formatDate, formatLKR, todayISO } from "@/lib/format";
import {
  DEFAULT_REMINDER_DAYS,
  formatRenewalCountdown,
  getAnnualizedRenewalCost,
  getRenewalUrgency,
  isRenewalAlertActive,
  RENEWAL_CATEGORY_LABELS,
  RENEWAL_CYCLE_LABELS,
  sortRenewalsByUrgency,
} from "@/lib/renewals";
import type { RenewalBillingCycle, RenewalCategory, RenewalItem } from "@/lib/types";

type RenewalFilter = "all" | "alerts" | "overdue" | "ok" | "completed";

const CATEGORY_BADGE: Record<RenewalCategory, string> = {
  domain: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  hosting: "border-indigo-500/35 bg-indigo-500/15 text-indigo-300",
  software: "border-violet-500/35 bg-violet-500/15 text-violet-300",
  api: "border-cyan-500/35 bg-cyan-500/15 text-cyan-300",
  store: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  other: "border-slate-600/50 bg-slate-800/70 text-slate-300",
};

function RenewalsContent() {
  const {
    renewals = [],
    products = [],
    addRenewal,
    updateRenewal,
    markRenewalPaid,
    deleteRenewal,
    can,
  } = useData();
  const canManage = can("manage_projects") || can("manage_invoices");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RenewalFilter>("all");
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<RenewalItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [renewingId, setRenewingId] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<RenewalCategory>("domain");
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [billingCycle, setBillingCycle] = useState<RenewalBillingCycle>("yearly");
  const [nextDueDate, setNextDueDate] = useState(addDaysISO(todayISO(), 90));
  const [reminderDays, setReminderDays] = useState(String(DEFAULT_REMINDER_DAYS));
  const [productId, setProductId] = useState("");
  const [notes, setNotes] = useState("");

  const sorted = useMemo(() => sortRenewalsByUrgency(renewals), [renewals]);

  const stats = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    let annualEstimate = 0;
    for (const item of renewals) {
      const u = getRenewalUrgency(item);
      if (u.status === "overdue") overdue++;
      else if (u.status === "urgent" || u.status === "soon") dueSoon++;
      annualEstimate += getAnnualizedRenewalCost(item);
    }
    return {
      total: renewals.length,
      overdue,
      dueSoon,
      alertsTotal: overdue + dueSoon,
      annualEstimate,
    };
  }, [renewals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((item) => {
      const u = getRenewalUrgency(item);
      if (filter === "alerts" && !isRenewalAlertActive(item)) return false;
      if (filter === "overdue" && u.status !== "overdue") return false;
      if (filter === "ok" && u.status !== "ok") return false;
      if (filter === "completed" && u.status !== "completed") return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.vendor ?? "").toLowerCase().includes(q) ||
        (item.productName ?? "").toLowerCase().includes(q) ||
        RENEWAL_CATEGORY_LABELS[item.category].toLowerCase().includes(q)
      );
    });
  }, [filter, query, sorted]);

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setCategory("domain");
    setVendor("");
    setAmount("");
    setBillingCycle("yearly");
    setNextDueDate(addDaysISO(todayISO(), 90));
    setReminderDays(String(DEFAULT_REMINDER_DAYS));
    setProductId("");
    setNotes("");
    setOpenForm(true);
  };

  const openEdit = (item: RenewalItem) => {
    setEditing(item);
    setTitle(item.title);
    setCategory(item.category);
    setVendor(item.vendor ?? "");
    setAmount(String(item.amount ?? ""));
    setBillingCycle(item.billingCycle);
    setNextDueDate(item.nextDueDate);
    setReminderDays(String(item.reminderDays || DEFAULT_REMINDER_DAYS));
    setProductId(item.productId ?? "");
    setNotes(item.notes ?? "");
    setOpenForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !nextDueDate || saving) return;
    const linkedProduct = products.find((p) => p.id === productId);
    const parsedReminder = Math.max(1, Math.round(Number(reminderDays) || DEFAULT_REMINDER_DAYS));
    const parsedAmount = Math.max(0, Number(amount) || 0);

    setSaving(true);
    try {
      if (editing) {
        await updateRenewal(editing.id, {
          title: title.trim(),
          category,
          vendor: vendor.trim() || "",
          amount: parsedAmount,
          billingCycle,
          nextDueDate,
          reminderDays: parsedReminder,
          productId: linkedProduct?.id ?? "",
          productName: linkedProduct?.name ?? "",
          notes: notes.trim() || "",
        });
      } else {
        await addRenewal({
          title: title.trim(),
          category,
          vendor: vendor.trim() || undefined,
          amount: parsedAmount,
          billingCycle,
          nextDueDate,
          reminderDays: parsedReminder,
          productId: linkedProduct?.id,
          productName: linkedProduct?.name,
          notes: notes.trim() || undefined,
        });
      }
      setOpenForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRenewed = async (item: RenewalItem) => {
    if (renewingId) return;
    const msg =
      item.billingCycle === "one_time"
        ? `Mark "${item.title}" as paid / completed?`
        : `Mark "${item.title}" as renewed? This will automatically move the due date forward by 1 ${
            item.billingCycle === "yearly"
              ? "year"
              : item.billingCycle === "quarterly"
                ? "quarter (3 months)"
                : "month"
          }.`;
    if (!window.confirm(msg)) return;
    setRenewingId(item.id);
    try {
      await markRenewalPaid(item.id);
    } finally {
      setRenewingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Renewals &amp; Reminders</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track domains, hosting, servers, SaaS &amp; store fees — alerts automatically activate{" "}
            <strong className="text-amber-300">3 months (90 days)</strong> before due date.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> Add Renewal
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-xs text-slate-400">Total Tracked</p>
          <p className="mt-1 text-2xl font-bold text-white tabular-nums">{stats.total}</p>
        </div>
        <div
          className={`rounded-2xl border p-4 ${
            stats.overdue > 0
              ? "border-rose-500/45 bg-rose-500/10"
              : "border-slate-800 bg-[#0b162c]"
          }`}
        >
          <p className={`text-xs ${stats.overdue > 0 ? "text-rose-200" : "text-slate-400"}`}>
            Overdue
          </p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              stats.overdue > 0 ? "text-rose-300" : "text-white"
            }`}
          >
            {stats.overdue}
          </p>
        </div>
        <div
          className={`rounded-2xl border p-4 ${
            stats.dueSoon > 0
              ? "border-amber-500/45 bg-amber-500/10"
              : "border-slate-800 bg-[#0b162c]"
          }`}
        >
          <p className={`text-xs ${stats.dueSoon > 0 ? "text-amber-200" : "text-slate-400"}`}>
            Due Within 3 Months
          </p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              stats.dueSoon > 0 ? "text-amber-300" : "text-white"
            }`}
          >
            {stats.dueSoon}
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4">
          <p className="text-xs text-cyan-200">Est. Yearly Spend</p>
          <p className="mt-1 text-2xl font-bold text-cyan-300 tabular-nums">
            {formatLKR(stats.annualEstimate)}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search renewal, vendor, or product…"
            className="w-full rounded-xl border border-slate-700 bg-[#0b162c] py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All (${stats.total})` },
              { id: "alerts", label: `3-Month Alert (${stats.alertsTotal})` },
              { id: "overdue", label: `Overdue (${stats.overdue})` },
              { id: "ok", label: "Safe" },
              { id: "completed", label: "Completed" },
            ] as { id: RenewalFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                filter === tab.id
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-700 bg-[#0b162c] text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Renewal List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0b162c] p-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
            <BellRing className="h-7 w-7" />
          </div>
          <p className="mt-4 text-base font-semibold text-white">
            {renewals.length === 0 ? "No renewals added yet" : "No matching renewals"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {renewals.length === 0
              ? "Add your domain, hosting, API, or app store renewals — we'll alert you 3 months before payment is due."
              : "Try clearing your search or switching filter tabs."}
          </p>
          {canManage && renewals.length === 0 && (
            <button
              type="button"
              onClick={openNew}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" /> Add First Renewal
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const { status, daysLeft, reminderDays: windowDays } = getRenewalUrgency(item);
            const isOverdue = status === "overdue";
            const isUrgent = status === "urgent";
            const isSoon = status === "soon";
            const isCompleted = status === "completed";

            // Visual progress bar across the reminder window (fills as due date gets closer)
            const urgencyPct = isCompleted
              ? 100
              : isOverdue
                ? 100
                : daysLeft >= windowDays
                  ? 8
                  : Math.max(8, Math.min(100, Math.round(((windowDays - daysLeft) / windowDays) * 100)));

            const cardBorder = isOverdue
              ? "border-rose-500/50 bg-[#0b162c]"
              : isUrgent
                ? "border-orange-500/45 bg-[#0b162c]"
                : isSoon
                  ? "border-amber-500/40 bg-[#0b162c]"
                  : "border-slate-800 bg-[#0b162c]";

            const pillCls = isOverdue
              ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
              : isUrgent
                ? "border-orange-500/40 bg-orange-500/15 text-orange-200"
                : isSoon
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                  : isCompleted
                    ? "border-slate-600/50 bg-slate-800/70 text-slate-300"
                    : "border-emerald-500/35 bg-emerald-500/15 text-emerald-200";

            const barCls = isOverdue
              ? "bg-rose-500"
              : isUrgent
                ? "bg-orange-400"
                : isSoon
                  ? "bg-amber-400"
                  : isCompleted
                    ? "bg-slate-600"
                    : "bg-emerald-400";

            return (
              <div
                key={item.id}
                className={`flex flex-col rounded-2xl border p-5 transition ${cardBorder}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          CATEGORY_BADGE[item.category]
                        }`}
                      >
                        {RENEWAL_CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="rounded-full border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                        {RENEWAL_CYCLE_LABELS[item.billingCycle]}
                      </span>
                    </div>
                    <h2 className="mt-2 truncate text-base font-bold text-white">{item.title}</h2>
                    {item.vendor && (
                      <p className="text-xs text-slate-400">Vendor: {item.vendor}</p>
                    )}
                    {item.productName && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300">
                        <Package className="h-3 w-3" /> {item.productName}
                      </p>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        title="Edit Renewal"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete renewal "${item.title}"?`)) {
                            void deleteRenewal(item.id);
                          }
                        }}
                        title="Delete Renewal"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Amount + Countdown */}
                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#081224] px-3.5 py-2.5">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Cost</p>
                    <p className="text-sm font-extrabold text-white tabular-nums">
                      {formatLKR(item.amount)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${pillCls}`}
                  >
                    {isOverdue || isUrgent ? (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    ) : isSoon ? (
                      <BellRing className="h-3.5 w-3.5" />
                    ) : isCompleted ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <CalendarClock className="h-3.5 w-3.5" />
                    )}
                    {isCompleted ? "Paid / Done" : formatRenewalCountdown(daysLeft)}
                  </span>
                </div>

                {/* Due Date & Reminder Bar */}
                <div className="mt-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Due: {formatDate(item.nextDueDate)}</span>
                    <span className="text-[11px] text-slate-500">Alert {windowDays}d prior</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${barCls}`}
                      style={{ width: `${urgencyPct}%` }}
                    />
                  </div>
                </div>

                {item.notes && (
                  <p className="mt-3 line-clamp-2 text-[11px] text-slate-400">{item.notes}</p>
                )}

                {item.lastRenewedAt && (
                  <p className="mt-2 text-[10px] text-slate-500">
                    Last renewed: {formatDate(item.lastRenewedAt)}
                    {item.lastRenewedBy ? ` by ${item.lastRenewedBy}` : ""}
                  </p>
                )}

                {canManage && !isCompleted && (
                  <button
                    type="button"
                    disabled={renewingId === item.id}
                    onClick={() => void handleMarkRenewed(item)}
                    className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition disabled:opacity-60 ${
                      isOverdue || isUrgent
                        ? "border-rose-400/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                        : isSoon
                          ? "border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                          : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                    }`}
                  >
                    {renewingId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {item.billingCycle === "one_time" ? "Mark Paid / Done" : "Mark Renewed"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Renewal Modal */}
      <Modal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title={editing ? `Edit Renewal — ${editing.title}` : "Add Renewal Reminder"}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Renewal Name *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., rdksoftware.com Domain, Vercel Pro, AWS Lightsail"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RenewalCategory)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                {Object.entries(RENEWAL_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Vendor / Provider</label>
              <input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g., Namecheap, Cloudflare, Google"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Renewal Cost (LKR) *</label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g., 4500"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Billing Cycle</label>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as RenewalBillingCycle)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                {Object.entries(RENEWAL_CYCLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Next Due Date *</label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Remind Me Before (Days)</label>
              <input
                type="number"
                min="1"
                max="365"
                required
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[
                  { d: 90, label: "3 Months (90d)" },
                  { d: 60, label: "2 mo" },
                  { d: 30, label: "1 mo" },
                  { d: 14, label: "14d" },
                ].map((opt) => (
                  <button
                    key={opt.d}
                    type="button"
                    onClick={() => setReminderDays(String(opt.d))}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                      Number(reminderDays) === opt.d
                        ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                        : "border-slate-700 bg-[#060d1a] text-slate-400 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {products.length > 0 && (
            <div>
              <label className="mb-1 block text-slate-300">Link to Product (optional)</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="">General Company Renewal</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-slate-300">Notes (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Auto-renew OFF, registered under info.rdksoftware@gmail.com"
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
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Saving…" : editing ? "Save Changes" : "Add Renewal"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function RenewalsPage() {
  return (
    <PortalShell requiredPermission="view_dashboard">
      <RenewalsContent />
    </PortalShell>
  );
}
