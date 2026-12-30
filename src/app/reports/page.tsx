"use client";

import React, { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  RefreshCw,
  Save,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { computeCompanyFinance } from "@/lib/finance";
import { db } from "@/lib/firebase";
import { downloadCSV, formatDateTime, formatLKR, todayISO } from "@/lib/format";
import { COMPANY_INFO } from "@/lib/rbac";

const LOCAL_WEBHOOK_KEY = "rdk_portal_gsheets_webhook";
const LOCAL_SHEET_URL_KEY = "rdk_portal_gsheets_sheet_url";
const LOCAL_APK_URL_KEY = "rdk_portal_android_apk_url";

function getGoogleSheetEmbedUrl(rawUrl: string, mode: "view" | "edit"): string | null {
  const match = rawUrl.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const id = match[1];
  return mode === "edit"
    ? `https://docs.google.com/spreadsheets/d/${id}/edit?rm=minimal`
    : `https://docs.google.com/spreadsheets/d/${id}/preview`;
}

function ReportsContent() {
  const { user, isDemo } = useAuth();
  const { invoices, expenses, investments, projects, logActivity } = useData();
  const isCEO = user?.role === "ceo";
  const canConfigureSheets = isCEO;
  const canSyncSheets = isCEO || user?.role === "accountant";

  const [webhookUrl, setWebhookUrl] = useState(
    process.env.NEXT_PUBLIC_GSHEETS_WEBHOOK_URL ?? ""
  );
  const [sheetUrl, setSheetUrl] = useState<string>(COMPANY_INFO.googleSheetUrl);
  const [apkUrl, setApkUrl] = useState<string>(
    process.env.NEXT_PUBLIC_ANDROID_APK_URL || COMPANY_INFO.androidApkUrl
  );
  const [sheetMode, setSheetMode] = useState<"view" | "edit">("view");
  const [showEmbed, setShowEmbed] = useState(true);
  const [tallEmbed, setTallEmbed] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadSetting = async () => {
      if (isDemo || !db) {
        const storedWebhook =
          typeof window !== "undefined" ? window.localStorage.getItem(LOCAL_WEBHOOK_KEY) : null;
        const storedSheet =
          typeof window !== "undefined" ? window.localStorage.getItem(LOCAL_SHEET_URL_KEY) : null;
        const storedApk =
          typeof window !== "undefined" ? window.localStorage.getItem(LOCAL_APK_URL_KEY) : null;
        if (!cancelled && storedWebhook) setWebhookUrl(storedWebhook);
        if (!cancelled && storedSheet) setSheetUrl(storedSheet);
        if (!cancelled && storedApk) setApkUrl(storedApk);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "settings", "integrations"));
        if (!cancelled && snap.exists()) {
          const d = snap.data() as {
            gsheetsWebhookUrl?: string;
            gsheetsSheetUrl?: string;
            androidApkUrl?: string;
            lastSyncedAt?: string;
          };
          if (d.gsheetsWebhookUrl) setWebhookUrl(d.gsheetsWebhookUrl);
          if (d.gsheetsSheetUrl) setSheetUrl(d.gsheetsSheetUrl);
          if (d.androidApkUrl) setApkUrl(d.androidApkUrl);
          if (d.lastSyncedAt) setLastSyncedAt(d.lastSyncedAt);
        }
      } catch {
        // Ignore if not set yet
      }
    };
    loadSetting();
    return () => {
      cancelled = true;
    };
  }, [isDemo]);

  const finance = computeCompanyFinance(investments, invoices, expenses);
  const {
    totalInvestments,
    totalInvoiced,
    totalCollected,
    totalReceivable,
    companyPaidExpenses: companyExpenses,
    personalApprovedExpenses: personalExpenses,
    reimbursedPersonalExpenses: reimbursedTotal,
    unreimbursedPersonalExpenses: unreimbursedTotal,
    approvedExpenses: totalExpenses,
    pendingExpenses,
    companyBalance,
    freeCashAfterReimbursements,
    operatingProfit,
  } = finance;

  const approvedExpenses = expenses.filter((e) => e.status === "approved");
  const personalExpensesList = approvedExpenses.filter((e) => e.paymentSource === "personal");

  // Per-member reimbursement summary
  const memberMap = new Map<
    string,
    { name: string; total: number; reimbursed: number; owed: number }
  >();
  for (const exp of personalExpensesList) {
    const key = exp.paidByUid || exp.submittedByUid;
    const name = exp.paidByName || exp.submittedByName;
    const cur = memberMap.get(key) ?? { name, total: 0, reimbursed: 0, owed: 0 };
    cur.total += exp.amount;
    if (exp.reimbursed) cur.reimbursed += exp.amount;
    else cur.owed += exp.amount;
    memberMap.set(key, cur);
  }
  const reimbursements = Array.from(memberMap.values()).sort((a, b) => b.owed - a.owed);

  // Per-project P&L
  const projectRows = projects.map((p) => {
    const pInvoices = invoices.filter((i) => i.projectId === p.id && i.status !== "draft");
    const invoiced = pInvoices.reduce((s, i) => s + i.total, 0);
    const received = invoices
      .filter((i) => i.projectId === p.id)
      .reduce((s, i) => s + i.amountPaid, 0);
    const costs = approvedExpenses
      .filter((e) => e.projectId === p.id)
      .reduce((s, e) => s + e.amount, 0);
    return {
      project: p,
      invoiced,
      received,
      remaining: Math.max(0, p.totalBudget - received),
      costs,
      net: received - costs,
    };
  });

  // Expense breakdown by category
  const byCategoryMap = new Map<string, number>();
  for (const exp of approvedExpenses) {
    byCategoryMap.set(exp.category, (byCategoryMap.get(exp.category) ?? 0) + exp.amount);
  }
  const byCategory = Array.from(byCategoryMap.entries()).sort((a, b) => b[1] - a[1]);

  // Monthly summary
  const monthMap = new Map<string, { income: number; expense: number }>();
  for (const inv of invoices) {
    if (inv.amountPaid <= 0) continue;
    const key = inv.issueDate.slice(0, 7);
    const cur = monthMap.get(key) ?? { income: 0, expense: 0 };
    cur.income += inv.amountPaid;
    monthMap.set(key, cur);
  }
  for (const exp of approvedExpenses) {
    const key = exp.date.slice(0, 7);
    const cur = monthMap.get(key) ?? { income: 0, expense: 0 };
    cur.expense += exp.amount;
    monthMap.set(key, cur);
  }
  const months = Array.from(monthMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));

  const buildSheetsPayload = () => ({
    summary: {
      headers: ["Metric", "Value (LKR)"],
      rows: [
        ["Company", COMPANY_INFO.legalName],
        ["Synced At", new Date().toISOString()],
        ["Total Investments / Capital", totalInvestments],
        ["Total Invoiced", totalInvoiced],
        ["Total Collected Income", totalCollected],
        ["Outstanding Receivable", totalReceivable],
        ["Approved Expenses — Company Paid", companyExpenses],
        ["Approved Expenses — Out-of-Pocket (Personal)", personalExpenses],
        ["Reimbursed to Team", reimbursedTotal],
        ["Total Approved Expenses", totalExpenses],
        ["Unreimbursed Owed to Team", unreimbursedTotal],
        ["Pending Expenses (Not Yet Approved)", pendingExpenses],
        ["Company Available Balance (Cash)", companyBalance],
        ["Free Cash After Reimbursements", freeCashAfterReimbursements],
        ["Operating Profit (Income - Approved Expenses)", operatingProfit],
      ],
    },
    projects: {
      headers: [
        "Project",
        "Client",
        "Stage",
        "Price / Budget (LKR)",
        "Invoiced (LKR)",
        "Received (LKR)",
        "Remaining (LKR)",
        "Project Expenses (LKR)",
        "Net (LKR)",
      ],
      rows: projectRows.map((r) => [
        r.project.name,
        r.project.clientName,
        r.project.stage,
        r.project.totalBudget,
        r.invoiced,
        r.received,
        r.remaining,
        r.costs,
        r.net,
      ]),
    },
    invoices: {
      headers: [
        "Invoice #",
        "Client",
        "Project",
        "Issue Date",
        "Due Date",
        "Total (LKR)",
        "Paid (LKR)",
        "Balance (LKR)",
        "Status",
      ],
      rows: invoices.map((i) => [
        i.invoiceNumber,
        i.clientName,
        i.projectName ?? "",
        i.issueDate,
        i.dueDate,
        i.total,
        i.amountPaid,
        Math.max(0, i.total - i.amountPaid),
        i.status,
      ]),
    },
    expenses: {
      headers: [
        "Date",
        "Title",
        "Category",
        "Payment Source",
        "Paid By",
        "Reimbursed",
        "Project",
        "Vendor",
        "Amount (LKR)",
        "Status",
        "Receipt Link",
      ],
      rows: expenses.map((e) => [
        e.date,
        e.title,
        e.category,
        (e.paymentSource ?? "company") === "personal" ? "Out-of-Pocket" : "Company Paid",
        e.paidByName ?? "Company",
        e.paymentSource === "personal" ? (e.reimbursed ? "Yes" : "No") : "N/A",
        e.projectName ?? "General Overhead",
        e.vendor ?? "",
        e.amount,
        e.status,
        e.receiptUrl ?? "",
      ]),
    },
    investments: {
      headers: [
        "Date",
        "Title",
        "Investor / Member",
        "Type",
        "Amount (LKR)",
        "Method",
        "Reference",
        "Notes",
      ],
      rows: investments.map((i) => [
        i.date,
        i.title,
        i.investorName,
        i.type,
        i.amount,
        i.method,
        i.reference ?? "",
        i.notes ?? "",
      ]),
    },
    reimbursements: {
      headers: ["Member", "Total Paid Out-of-Pocket (LKR)", "Reimbursed (LKR)", "Still Owed (LKR)"],
      rows: reimbursements.map((m) => [m.name, m.total, m.reimbursed, m.owed]),
    },
  });

  const handleSaveWebhook = async () => {
    const cleanWebhook = webhookUrl.trim();
    const cleanSheet = sheetUrl.trim() || COMPANY_INFO.googleSheetUrl;
    const cleanApk = apkUrl.trim();
    if (isDemo || !db) {
      window.localStorage.setItem(LOCAL_WEBHOOK_KEY, cleanWebhook);
      window.localStorage.setItem(LOCAL_SHEET_URL_KEY, cleanSheet);
      window.localStorage.setItem(LOCAL_APK_URL_KEY, cleanApk);
    } else {
      await setDoc(
        doc(db, "settings", "integrations"),
        { gsheetsWebhookUrl: cleanWebhook, gsheetsSheetUrl: cleanSheet, androidApkUrl: cleanApk },
        { merge: true }
      );
    }
    await logActivity("SETTINGS_UPDATED", "settings", "integrations", "Updated integration links (Sheet / Webhook / Android APK)");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleSyncSheets = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/sync-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: webhookUrl.trim(), payload: buildSheetsPayload() }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) {
        setSyncMsg({ ok: false, text: json.error ?? "Sync failed." });
        void logActivity("SHEETS_SYNC_FAILED", "report", "google-sheets", `Google Sheets sync failed: ${json.error ?? "unknown error"}`);
      } else {
        const now = new Date().toISOString();
        setLastSyncedAt(now);
        if (!isDemo && db && canSyncSheets) {
          await setDoc(
            doc(db, "settings", "integrations"),
            isCEO
              ? { lastSyncedAt: now, gsheetsWebhookUrl: webhookUrl.trim() }
              : { lastSyncedAt: now },
            { merge: true }
          );
        }
        void logActivity("SHEETS_SYNCED", "report", "google-sheets", "Synced 6 financial tabs to Google Sheets");
        setSyncMsg({
          ok: true,
          text: "Synced 6 tabs (Summary, Projects, Invoices, Expenses, Investments, Reimbursements) to Google Sheets!",
        });
      }
    } catch (err) {
      setSyncMsg({ ok: false, text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setSyncing(false);
    }
  };

  const effectiveSheetMode: "view" | "edit" = isCEO ? sheetMode : "view";
  const embedUrl = getGoogleSheetEmbedUrl(sheetUrl, effectiveSheetMode);

  const handleExportSummary = () => {
    downloadCSV(
      `rdk-financial-summary-${todayISO()}.csv`,
      ["Month", "Collected Income (LKR)", "Approved Expenses (LKR)", "Net (LKR)"],
      months.map(([m, v]) => [m, v.income, v.expense, v.income - v.expense])
    );
    void logActivity("CSV_EXPORTED", "report", "financial-summary", "Exported financial summary CSV");
  };

  const handleExportProjects = () => {
    const p = buildSheetsPayload().projects;
    downloadCSV(`rdk-projects-pnl-${todayISO()}.csv`, p.headers, p.rows);
    void logActivity("CSV_EXPORTED", "report", "projects-pnl", "Exported projects P&L CSV");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Financial Reports & Google Sheets</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live income, company vs out-of-pocket expenses, per-project P&amp;L, and Google Sheets sync.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportProjects}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b162c] px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Projects CSV
          </button>
          <button
            type="button"
            onClick={handleExportSummary}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b162c] px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Monthly CSV
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0b162c] p-5">
          <p className="text-xs uppercase text-slate-400">Company Available Balance</p>
          <p
            className={`mt-2 text-2xl font-bold ${
              companyBalance >= 0 ? "text-cyan-300" : "text-rose-400"
            }`}
          >
            {formatLKR(companyBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            After paying team owed: {formatLKR(freeCashAfterReimbursements)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs uppercase text-slate-400">Total Investments / Capital</p>
          <p className="mt-2 text-2xl font-bold text-white">{formatLKR(totalInvestments)}</p>
          <p className="mt-1 text-xs text-slate-400">{investments.length} deposit(s)</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs uppercase text-slate-400">Collected Income</p>
          <p className="mt-2 text-2xl font-bold text-emerald-300">{formatLKR(totalCollected)}</p>
          <p className="mt-1 text-xs text-slate-400">
            Invoiced: {formatLKR(totalInvoiced)} · Due: {formatLKR(totalReceivable)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs uppercase text-slate-400">Company Paid (Spent)</p>
          <p className="mt-2 text-2xl font-bold text-blue-300">{formatLKR(companyExpenses)}</p>
          <p className="mt-1 text-xs text-slate-400">
            + Reimbursed to team: {formatLKR(reimbursedTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs uppercase text-slate-400">Out-of-Pocket (Personal)</p>
          <p className="mt-2 text-2xl font-bold text-fuchsia-300">{formatLKR(personalExpenses)}</p>
          <p className="mt-1 text-xs text-amber-300">Still owed: {formatLKR(unreimbursedTotal)}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs uppercase text-slate-400">Operating Profit / Loss</p>
          <p
            className={`mt-2 text-2xl font-bold ${
              operatingProfit >= 0 ? "text-emerald-300" : "text-rose-400"
            }`}
          >
            {formatLKR(operatingProfit)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Income − Approved exp (excl. capital) · Pending: {formatLKR(pendingExpenses)}
          </p>
        </div>
      </div>

      {/* Google Sheets Sync card */}
      <section className="rounded-2xl border border-emerald-500/25 bg-[#0b162c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Google Sheets Sync</h2>
              {lastSyncedAt && (
                <p className="mt-0.5 text-[11px] text-emerald-300">
                  Last synced: {formatDateTime(lastSyncedAt)}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isCEO ? (
              <div className="inline-flex rounded-xl border border-slate-700 bg-[#060d1a] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSheetMode("view");
                    setShowEmbed(true);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
                    effectiveSheetMode === "view"
                      ? "bg-cyan-500/20 text-cyan-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" /> View
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSheetMode("edit");
                    setShowEmbed(true);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
                    effectiveSheetMode === "edit"
                      ? "bg-amber-500/20 text-amber-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-1.5 text-[11px] font-medium text-slate-300">
                <Eye className="h-3.5 w-3.5 text-slate-400" />
                {canSyncSheets ? "View & Update" : "View Only"}
              </span>
            )}

            {sheetUrl.trim().startsWith("https://") && (
              <a
                href={sheetUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
              >
                Open Sheet <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {canSyncSheets && (
              <button
                type="button"
                disabled={syncing || !webhookUrl.trim()}
                onClick={handleSyncSheets}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Updating…" : "Update / Sync Sheet"}
              </button>
            )}
          </div>
        </div>

        {canConfigureSheets && (
          <div className="mt-4 space-y-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Apps Script Web App URL (for syncing)
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Google Sheet Link (for &ldquo;Open Google Sheet&rdquo; button)
              </label>
              <input
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[260px] flex-1">
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Android App APK Link (for &ldquo;Download Android App&rdquo; button)
                </label>
                <input
                  type="url"
                  value={apkUrl}
                  onChange={(e) => setApkUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/... or GitHub Release .apk URL"
                  className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveWebhook}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#081224] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                {savedNotice ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Saved
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" /> Save URLs
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {syncMsg && (
          <p
            className={`mt-3 rounded-xl border px-3 py-2 text-xs ${
              syncMsg.ok
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            {syncMsg.text}
          </p>
        )}

        {/* Embedded Google Sheet preview / editor */}
        {embedUrl && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#060d1a]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <span className="font-semibold">Live Sheet Preview</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    effectiveSheetMode === "edit"
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {effectiveSheetMode === "edit" ? "Edit Mode (CEO)" : "View Mode"}
                </span>
                {effectiveSheetMode === "edit" && (
                  <span className="hidden text-[11px] text-amber-200/80 sm:inline">
                    Note: Manual edits on the 6 synced tabs are overwritten on next Sync.
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {showEmbed && (
                  <button
                    type="button"
                    onClick={() => setTallEmbed((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                  >
                    {tallEmbed ? (
                      <>
                        <Minimize2 className="h-3 w-3" /> Compact
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3 w-3" /> Expand
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowEmbed((v) => !v)}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                >
                  {showEmbed ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {showEmbed && (
              <>
                <iframe
                  key={`${embedUrl}:${lastSyncedAt ?? ""}`}
                  src={embedUrl}
                  title="RDK Software Google Sheet"
                  className={`w-full border-0 bg-white transition-all ${
                    tallEmbed ? "h-[780px]" : "h-[480px]"
                  }`}
                />
                <p className="border-t border-slate-800 px-4 py-2 text-[11px] text-slate-400">
                  If the sheet asks to sign in or stays blank, make sure you are signed into Chrome
                  with your shared Gmail and click <strong>Open Sheet ↗</strong> above.
                </p>
              </>
            )}
          </div>
        )}
      </section>

      {/* Per-Project P&L */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
        <h2 className="text-base font-semibold text-white">Per-Project Profit &amp; Loss</h2>
        {projectRows.length === 0 ? (
          <p className="mt-6 text-center text-sm text-slate-400">No projects yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-4 font-medium">Project</th>
                  <th className="py-2 pr-4 font-medium">Stage</th>
                  <th className="py-2 pr-4 font-medium text-right">Price</th>
                  <th className="py-2 pr-4 font-medium text-right">Received</th>
                  <th className="py-2 pr-4 font-medium text-right">Remaining</th>
                  <th className="py-2 pr-4 font-medium text-right">Expenses</th>
                  <th className="py-2 font-medium text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {projectRows.map((r) => (
                  <tr key={r.project.id}>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-white">{r.project.name}</p>
                      <p className="text-[11px] text-slate-400">{r.project.clientName}</p>
                    </td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge status={r.project.stage} />
                    </td>
                    <td className="py-2.5 pr-4 text-right font-medium text-white">
                      {formatLKR(r.project.totalBudget)}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-emerald-300">
                      {formatLKR(r.received)}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-amber-300">
                      {formatLKR(r.remaining)}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-rose-300">{formatLKR(r.costs)}</td>
                    <td
                      className={`py-2.5 text-right font-bold ${
                        r.net >= 0 ? "text-cyan-300" : "text-rose-400"
                      }`}
                    >
                      {formatLKR(r.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom grid: Monthly + Categories + Reimbursements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <h2 className="text-base font-semibold text-white">Monthly Cash Flow</h2>
          {months.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-400">No financial data yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-4 font-medium">Month</th>
                    <th className="py-2 pr-4 font-medium text-right">Income</th>
                    <th className="py-2 pr-4 font-medium text-right">Expenses</th>
                    <th className="py-2 font-medium text-right">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {months.map(([m, v]) => {
                    const net = v.income - v.expense;
                    return (
                      <tr key={m}>
                        <td className="py-2.5 pr-4 font-semibold text-white">{m}</td>
                        <td className="py-2.5 pr-4 text-right text-emerald-300">
                          {formatLKR(v.income)}
                        </td>
                        <td className="py-2.5 pr-4 text-right text-rose-300">
                          {formatLKR(v.expense)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold ${
                            net >= 0 ? "text-cyan-300" : "text-rose-400"
                          }`}
                        >
                          {formatLKR(net)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <h2 className="text-base font-semibold text-white">Approved Expenses by Category</h2>
          {byCategory.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-400">
              No approved expenses recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {byCategory.map(([cat, amt]) => {
                const pct = totalExpenses ? Math.round((amt / totalExpenses) * 100) : 0;
                return (
                  <div key={cat}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium capitalize text-slate-200">{cat}</span>
                      <span className="text-slate-300">
                        {formatLKR(amt)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-cyan-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <PortalShell requiredPermission="view_reports">
      <ReportsContent />
    </PortalShell>
  );
}
