"use client";

import React, { useState } from "react";
import { Download, Landmark, Plus, Trash2, Wallet } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { computeCompanyFinance } from "@/lib/finance";
import { downloadCSV, formatDate, formatLKR, todayISO } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";
import type { InvestmentType, PaymentMethod } from "@/lib/types";

function InvestmentsContent() {
  const { user } = useAuth();
  const { investments, invoices, expenses, users, addInvestment, deleteInvestment, logActivity } = useData();
  const canEdit = hasPermission(user?.role, "manage_investments");

  const finance = computeCompanyFinance(investments, invoices, expenses);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [sourceMode, setSourceMode] = useState<"member" | "external">("member");
  const [investorUid, setInvestorUid] = useState("");
  const [externalName, setExternalName] = useState("");
  const [type, setType] = useState<InvestmentType>("capital");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  // Per-investor totals
  const investorMap = new Map<string, { name: string; total: number; count: number }>();
  for (const inv of investments) {
    const key = inv.investorUid || inv.investorName.toLowerCase();
    const cur = investorMap.get(key) ?? { name: inv.investorName, total: 0, count: 0 };
    cur.total += inv.amount;
    cur.count += 1;
    investorMap.set(key, cur);
  }
  const byInvestor = Array.from(investorMap.values()).sort((a, b) => b.total - a.total);

  const openNew = () => {
    setTitle("");
    setSourceMode("member");
    setInvestorUid(users.find((u) => u.status === "approved" && u.active)?.uid ?? "");
    setExternalName("");
    setType("capital");
    setAmount("");
    setDate(todayISO());
    setMethod("bank");
    setReference("");
    setNotes("");
    setOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = sourceMode === "member" ? users.find((u) => u.uid === investorUid) : undefined;
    const investorName = member ? member.name : externalName.trim();
    if (!investorName) return;

    await addInvestment({
      title: title.trim(),
      investorName,
      investorUid: member?.uid,
      type,
      amount: Number(amount) || 0,
      date,
      method,
      reference: reference.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    setOpen(false);
  };

  const handleExport = () => {
    downloadCSV(
      `rdk-investments-${todayISO()}.csv`,
      ["Date", "Title", "Investor / Member", "Type", "Amount (LKR)", "Method", "Reference", "Notes"],
      investments.map((i) => [
        i.date,
        i.title,
        i.investorName,
        i.type,
        i.amount,
        i.method,
        i.reference ?? "",
        i.notes ?? "",
      ])
    );
    void logActivity("CSV_EXPORTED", "report", "investments", `Exported ${investments.length} investment entries to CSV`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Capital &amp; Investments</h1>
          <p className="mt-1 text-sm text-slate-400">
            Record founder capital, external investments, or loans added to company funds.
            {!canEdit && " (Read-only for Director role)"}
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
          {canEdit && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" /> Add Investment
            </button>
          )}
        </div>
      </div>

      {/* KPI cards */}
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
            Capital + Income − Co. Spent − Reimbursed
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase text-slate-400">Total Invested</p>
            <Landmark className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-300">
            {formatLKR(finance.totalInvestments)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {investments.length} deposit{investments.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs font-medium uppercase text-slate-400">Founder Capital</p>
          <p className="mt-2 text-2xl font-bold text-white">{formatLKR(finance.totalCapital)}</p>
          <p className="mt-1 text-[11px] text-slate-400">Equity / internal capital</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs font-medium uppercase text-slate-400">External / Loans</p>
          <p className="mt-2 text-2xl font-bold text-amber-300">
            {formatLKR(finance.totalExternalInvestment + finance.totalLoans)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Inv: {formatLKR(finance.totalExternalInvestment)} · Loan: {formatLKR(finance.totalLoans)}
          </p>
        </div>
      </div>

      {/* Per-investor totals */}
      {byInvestor.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <h2 className="text-sm font-semibold text-white">Contributions by Investor / Member</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {byInvestor.map((inv) => {
              const share = finance.totalInvestments
                ? Math.round((inv.total / finance.totalInvestments) * 100)
                : 0;
              return (
                <div
                  key={inv.name}
                  className="rounded-xl border border-slate-800 bg-[#081224] p-3.5"
                >
                  <p className="text-sm font-semibold text-white">{inv.name}</p>
                  <p className="mt-1 text-lg font-bold text-cyan-300">{formatLKR(inv.total)}</p>
                  <p className="text-[11px] text-slate-400">
                    {share}% of total · {inv.count} entry{inv.count === 1 ? "" : "ies"}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b162c]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#081224] text-xs uppercase text-slate-400">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Title / Notes</th>
                <th className="px-4 py-3 font-medium">Investor</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Method / Ref</th>
                <th className="px-4 py-3 font-medium text-right">Amount</th>
                {canEdit && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {investments.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 7 : 6} className="px-4 py-10 text-center text-sm text-slate-400">
                    No investments or capital entries yet.
                  </td>
                </tr>
              ) : (
                investments.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/20">
                    <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                      {formatDate(item.date)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{item.title}</p>
                      {item.notes && <p className="text-xs text-slate-400">{item.notes}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{item.investorName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.type} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400 capitalize">
                      {item.method}
                      {item.reference ? ` · ${item.reference}` : ""}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-300 whitespace-nowrap">
                      +{formatLKR(item.amount)}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete "${item.title}"?`)) {
                              deleteInvestment(item.id);
                            }
                          }}
                          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                          aria-label="Delete investment"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Investment Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Capital / Investment"
        subtitle="Adds directly to Company Available Balance (separate from client revenue)."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Investor Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSourceMode("member")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  sourceMode === "member"
                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                    : "border-slate-700 bg-[#060d1a] text-slate-400 hover:text-white"
                }`}
              >
                Founder / Team Member
              </button>
              <button
                type="button"
                onClick={() => setSourceMode("external")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  sourceMode === "external"
                    ? "border-emerald-400 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 bg-[#060d1a] text-slate-400 hover:text-white"
                }`}
              >
                External Investor
              </button>
            </div>
          </div>

          {sourceMode === "member" ? (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Team Member *</label>
              <select
                required
                value={investorUid}
                onChange={(e) => setInvestorUid(e.target.value)}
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
          ) : (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Investor Name *</label>
              <input
                required
                value={externalName}
                onChange={(e) => setExternalName(e.target.value)}
                placeholder="Name of investor or organization"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">Description / Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Initial Startup Capital / Office Deposit Fund"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Entry Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as InvestmentType)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="capital">Founder Capital</option>
                <option value="investment">Investment</option>
                <option value="loan">Loan</option>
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Payment Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="bank">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Bank Slip / Ref #</label>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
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
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Save Entry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function InvestmentsPage() {
  return (
    <PortalShell requiredPermission="view_investments">
      <InvestmentsContent />
    </PortalShell>
  );
}
