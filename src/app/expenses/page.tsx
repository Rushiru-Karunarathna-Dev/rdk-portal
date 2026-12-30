"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  HandCoins,
  Plus,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { computeCompanyFinance } from "@/lib/finance";
import { downloadCSV, formatDate, formatLKR, todayISO } from "@/lib/format";
import { canReviewExpense, COMPANY_INFO } from "@/lib/rbac";
import type { Expense, ExpenseCategory, ExpensePaymentSource } from "@/lib/types";

const CATEGORIES: ExpenseCategory[] = [
  "infrastructure",
  "software",
  "office",
  "marketing",
  "legal",
  "salaries",
  "travel",
  "other",
];

function ExpensesContent() {
  const { user } = useAuth();
  const {
    expenses,
    investments,
    invoices,
    users,
    projects,
    addExpense,
    reviewExpense,
    markExpenseReimbursed,
    deleteExpense,
    logActivity,
  } = useData();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [openCreate, setOpenCreate] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    expense: Expense;
    decision: "approved" | "rejected";
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  // Create form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("software");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [paymentSource, setPaymentSource] = useState<ExpensePaymentSource>("company");
  const [paidByUid, setPaidByUid] = useState("");
  const [projectId, setProjectId] = useState("");
  const [vendor, setVendor] = useState("");
  const [receiptRef, setReceiptRef] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const canReimburse = user?.role === "ceo" || user?.role === "accountant";

  // Totals (approved expenses) + live company balance
  const finance = computeCompanyFinance(investments, invoices, expenses);
  const approved = expenses.filter((e) => e.status === "approved");
  const personalApproved = approved.filter((e) => e.paymentSource === "personal");

  // Per-member reimbursement summary
  const memberMap = new Map<
    string,
    { name: string; total: number; reimbursed: number; owed: number }
  >();
  for (const exp of personalApproved) {
    const key = exp.paidByUid || exp.submittedByUid;
    const name = exp.paidByName || exp.submittedByName;
    const cur = memberMap.get(key) ?? { name, total: 0, reimbursed: 0, owed: 0 };
    cur.total += exp.amount;
    if (exp.reimbursed) cur.reimbursed += exp.amount;
    else cur.owed += exp.amount;
    memberMap.set(key, cur);
  }
  const memberBalances = Array.from(memberMap.values()).sort((a, b) => b.owed - a.owed);

  const visible = expenses.filter((e) => {
    if (statusFilter !== "all" && e.status !== statusFilter) return false;
    const src = e.paymentSource ?? "company";
    if (sourceFilter === "company" && src !== "company") return false;
    if (sourceFilter === "personal" && src !== "personal") return false;
    if (sourceFilter === "unreimbursed" && !(src === "personal" && e.status === "approved" && !e.reimbursed)) {
      return false;
    }
    return true;
  });

  const openNewModal = () => {
    setTitle("");
    setCategory("software");
    setAmount("");
    setDate(todayISO());
    setPaymentSource("company");
    setPaidByUid(user?.uid ?? "");
    setProjectId("");
    setVendor("");
    setReceiptRef("");
    setReceiptUrl("");
    setNotes("");
    setOpenCreate(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payer =
        paymentSource === "personal"
          ? users.find((u) => u.uid === paidByUid) ?? user
          : null;
      const project = projects.find((p) => p.id === projectId);
      await addExpense({
        title: title.trim(),
        category,
        amount: Number(amount) || 0,
        date,
        paymentSource,
        paidByUid: payer?.uid,
        paidByName: payer?.name,
        projectId: project?.id,
        projectName: project?.name,
        vendor: vendor.trim() || undefined,
        receiptRef: receiptRef.trim() || undefined,
        receiptUrl: receiptUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setOpenCreate(false);
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    await reviewExpense(reviewTarget.expense, reviewTarget.decision, reviewNote);
    setReviewTarget(null);
    setReviewNote("");
  };

  const handleExport = () => {
    downloadCSV(
      `rdk-expenses-${todayISO()}.csv`,
      [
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
        "Submitted By",
        "Reviewed By",
        "Receipt Ref",
        "Receipt Link",
      ],
      expenses.map((e) => [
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
        e.submittedByName,
        e.reviewedByName ?? "",
        e.receiptRef ?? "",
        e.receiptUrl ?? "",
      ])
    );
    void logActivity("CSV_EXPORTED", "report", "expenses", `Exported ${expenses.length} expenses to CSV`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Expenses & Reimbursements</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track <strong>Company Paid</strong> vs <strong>Out-of-Pocket (Personal)</strong>{" "}
            spending. {formatLKR(COMPANY_INFO.ceoApprovalThreshold)}+ requires CEO approval.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b162c] px-3.5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> Submit Expense
          </button>
        </div>
      </div>

      {/* Company Balance + Company vs Out-of-Pocket KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase text-slate-400">Company Balance</p>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              finance.companyBalance >= 0 ? "text-cyan-300" : "text-rose-400"
            }`}
          >
            {formatLKR(finance.companyBalance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Auto-deducts Co. paid &amp; reimbursed
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase text-slate-400">Company Paid (Spent)</p>
            <Wallet className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-300">
            {formatLKR(finance.companyPaidExpenses)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            + Reimbursed: {formatLKR(finance.reimbursedPersonalExpenses)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase text-slate-400">
              Out-of-Pocket (Personal)
            </p>
            <HandCoins className="h-4 w-4 text-fuchsia-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-fuchsia-300">
            {formatLKR(finance.personalApprovedExpenses)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Approved, paid personally by team</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase text-slate-400">Still Owed to Team</p>
            <CheckCircle2 className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-300">
            {formatLKR(finance.unreimbursedPersonalExpenses)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Free cash after paying: {formatLKR(finance.freeCashAfterReimbursements)}
          </p>
        </div>
      </div>

      {/* Per-member reimbursement balances */}
      {memberBalances.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <h2 className="text-sm font-semibold text-white">
            Team Out-of-Pocket Balances (Reimbursements)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {memberBalances.map((m) => (
              <div
                key={m.name}
                className="rounded-xl border border-slate-800 bg-[#081224] p-3.5"
              >
                <p className="text-sm font-semibold text-white">{m.name}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Paid: {formatLKR(m.total)} · Back: {formatLKR(m.reimbursed)}
                </p>
                <p
                  className={`mt-1.5 text-sm font-bold ${
                    m.owed > 0 ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {m.owed > 0 ? `Owed: ${formatLKR(m.owed)}` : "Settled"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {["all", "pending", "approved", "rejected"].map((st) => {
            const count =
              st === "all" ? expenses.length : expenses.filter((e) => e.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition ${
                  statusFilter === st
                    ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                    : "border-slate-800 bg-[#0b162c] text-slate-400 hover:text-white"
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "All Sources" },
            { id: "company", label: "Company Paid" },
            { id: "personal", label: "Out-of-Pocket" },
            { id: "unreimbursed", label: "Needs Reimbursement" },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSourceFilter(s.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                sourceFilter === s.id
                  ? "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200"
                  : "border-slate-800 bg-[#0b162c] text-slate-400 hover:text-white"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards */}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-10 text-center text-sm text-slate-400">
            No expenses match this filter.
          </div>
        ) : (
          visible.map((exp) => {
            const check = canReviewExpense(user, exp);
            const isPersonal = exp.paymentSource === "personal";
            return (
              <div
                key={exp.id}
                className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">{exp.title}</h2>
                      <StatusBadge status={exp.status} />
                      <StatusBadge status={isPersonal ? "personal" : "company"} />
                      {isPersonal && exp.reimbursed && <StatusBadge status="reimbursed" />}
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] capitalize text-slate-300">
                        {exp.category}
                      </span>
                      {exp.amount >= COMPANY_INFO.ceoApprovalThreshold && (
                        <span className="rounded-md bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                          CEO Approval Required
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(exp.date)} ·{" "}
                      {isPersonal ? (
                        <>
                          Paid personally by{" "}
                          <strong className="text-fuchsia-200">
                            {exp.paidByName || exp.submittedByName}
                          </strong>
                        </>
                      ) : (
                        <>Paid from Company Funds</>
                      )}
                      {exp.projectName ? ` · Project: ${exp.projectName}` : " · General Overhead"}
                      {exp.vendor ? ` · Vendor: ${exp.vendor}` : ""}
                      {exp.receiptRef ? ` · Ref: ${exp.receiptRef}` : ""}
                    </p>
                    {exp.notes && <p className="mt-2 text-xs text-slate-300">{exp.notes}</p>}
                    {exp.receiptUrl && /^https?:\/\//i.test(exp.receiptUrl) && (
                      <a
                        href={exp.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                      >
                        Open receipt (Google Drive / Link) <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {exp.reviewedByName && (
                      <p className="mt-2 text-[11px] text-slate-400">
                        {exp.status === "approved" ? "Approved" : "Rejected"} by{" "}
                        <strong>{exp.reviewedByName}</strong>
                        {exp.reviewNote ? ` — "${exp.reviewNote}"` : ""}
                        {exp.reimbursed && exp.reimbursedByName
                          ? ` · Reimbursed by ${exp.reimbursedByName}`
                          : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <p className="text-lg font-bold text-white">{formatLKR(exp.amount)}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {exp.status === "pending" && check.allowed && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget({ expense: exp, decision: "approved" });
                              setReviewNote("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget({ expense: exp, decision: "rejected" });
                              setReviewNote("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {exp.status === "pending" && !check.allowed && (
                        <span className="text-[11px] text-slate-400">{check.reason}</span>
                      )}
                      {exp.status === "approved" && isPersonal && canReimburse && (
                        <button
                          type="button"
                          onClick={() => markExpenseReimbursed(exp, !exp.reimbursed)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ring-1 transition ${
                            exp.reimbursed
                              ? "bg-slate-800 text-slate-300 ring-slate-700 hover:bg-slate-700"
                              : "bg-teal-500/15 text-teal-200 ring-teal-500/30 hover:bg-teal-500/25"
                          }`}
                        >
                          <HandCoins className="h-3.5 w-3.5" />
                          {exp.reimbursed ? "Undo Reimbursed" : "Mark Reimbursed"}
                        </button>
                      )}
                      {user?.role === "ceo" && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete expense "${exp.title}"?`)) {
                              deleteExpense(exp.id);
                            }
                          }}
                          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                          aria-label="Delete expense"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Submit Expense Modal */}
      <Modal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Submit Expense"
        subtitle="Record whether this was paid from Company Funds or Out-of-Pocket."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {/* Payment source toggle */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Paid From *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentSource("company")}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  paymentSource === "company"
                    ? "border-blue-400 bg-blue-500/15 text-blue-200"
                    : "border-slate-700 bg-[#060d1a] text-slate-400 hover:text-white"
                }`}
              >
                Company Funds
              </button>
              <button
                type="button"
                onClick={() => setPaymentSource("personal")}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  paymentSource === "personal"
                    ? "border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-200"
                    : "border-slate-700 bg-[#060d1a] text-slate-400 hover:text-white"
                }`}
              >
                Out-of-Pocket (Personal)
              </button>
            </div>
          </div>

          {paymentSource === "personal" && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Who Paid Personally? *</label>
              <select
                required
                value={paidByUid}
                onChange={(e) => setPaidByUid(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                {users
                  .filter((u) => u.status === "approved" && u.active)
                  .map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.name} ({u.title})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">Expense Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Domain Renewal / Client Travel / Hosting"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm capitalize text-white focus:border-cyan-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Amount (LKR) *</label>
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Linked Project (leave blank for general company expense)
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="">General Company Overhead</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.clientName})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Vendor</label>
              <input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Receipt / Bill Ref #</label>
              <input
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Receipt Link (Google Drive / URL)
            </label>
            <input
              type="url"
              value={receiptUrl}
              onChange={(e) => setReceiptUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Upload the receipt photo/PDF to your shared Google Drive folder and paste the link here (100% free).
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenCreate(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
            >
              {saving ? "Submitting…" : "Submit Expense"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget?.decision === "approved" ? "Approve Expense" : "Reject Expense"
        }
        subtitle={
          reviewTarget
            ? `${reviewTarget.expense.title} — ${formatLKR(reviewTarget.expense.amount)}`
            : undefined
        }
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Review Note {reviewTarget?.decision === "rejected" ? "(recommended)" : "(optional)"}
            </label>
            <textarea
              rows={3}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                reviewTarget?.decision === "approved"
                  ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  : "bg-rose-500 text-white hover:bg-rose-400"
              }`}
            >
              Confirm {reviewTarget?.decision === "approved" ? "Approval" : "Rejection"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function ExpensesPage() {
  return (
    <PortalShell requiredPermission="view_expenses">
      <ExpensesContent />
    </PortalShell>
  );
}
