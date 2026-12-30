"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  CreditCard,
  Download,
  Eye,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { downloadCSV, formatDate, formatLKR, todayISO } from "@/lib/format";
import { COMPANY_INFO, hasPermission } from "@/lib/rbac";
import type { Invoice, InvoiceItem, InvoiceStatus } from "@/lib/types";

function formatPhoneForWhatsApp(raw?: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits || digits.length < 7) return null;
  if (digits.startsWith("0") && digits.length === 10) return `94${digits.slice(1)}`;
  return digits;
}

function buildInvoiceMessage(inv: Invoice): string {
  const balance = Math.max(0, inv.total - inv.amountPaid);
  const lines = [
    `Hello ${inv.clientName},`,
    "",
    `Here are the details for Invoice ${inv.invoiceNumber} from ${COMPANY_INFO.legalName}:`,
    inv.projectName ? `• Project: ${inv.projectName}` : null,
    `• Issue Date: ${formatDate(inv.issueDate)}`,
    `• Due Date: ${formatDate(inv.dueDate)}`,
    `• Total: ${formatLKR(inv.total)}`,
    inv.amountPaid > 0 ? `• Paid: ${formatLKR(inv.amountPaid)}` : null,
    `• Balance Due: ${formatLKR(balance)}`,
    "",
    "Items:",
    ...inv.items.map(
      (it) =>
        `  - ${it.description} (${it.quantity} × ${formatLKR(it.unitPrice)}) = ${formatLKR(
          it.quantity * it.unitPrice
        )}`
    ),
    inv.notes ? `\nNotes: ${inv.notes}` : null,
    "",
    "(Please find the PDF invoice attached.)",
    "",
    `Thank you,`,
    `${COMPANY_INFO.legalName}`,
    `${COMPANY_INFO.phoneIntl} | ${COMPANY_INFO.email}`,
  ];
  return lines.filter((l) => l !== null).join("\n");
}

function InvoicesContent() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    invoices,
    clients,
    projects,
    addInvoice,
    updateInvoice,
    recordInvoicePayment,
    deleteInvoice,
    logActivity,
  } = useData();
  const canEdit = hasPermission(user?.role, "manage_invoices");

  const [openCreate, setOpenCreate] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const handledPrefillRef = useRef<string | null>(null);

  // Create form
  const nextNum = `RDK-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`;
  const [invoiceNumber, setInvoiceNumber] = useState(nextNum);
  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(todayISO());
  const [tax, setTax] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([
    { description: "", quantity: 1, unitPrice: 0 },
  ]);

  const subtotal = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  const total = subtotal + (Number(tax) || 0);

  // Auto-open Create Invoice modal when navigated from a Project or Milestone
  const paramProjectId = searchParams.get("projectId");
  const paramMilestoneId = searchParams.get("milestoneId");
  useEffect(() => {
    if (!canEdit || !paramProjectId || projects.length === 0) return;
    const key = `${paramProjectId}:${paramMilestoneId ?? ""}`;
    if (handledPrefillRef.current === key) return;
    const project = projects.find((p) => p.id === paramProjectId);
    if (!project) return;
    handledPrefillRef.current = key;
    const milestone = paramMilestoneId
      ? project.milestones.find((m) => m.id === paramMilestoneId)
      : undefined;

    queueMicrotask(() => {
      setInvoiceNumber(
        `RDK-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`
      );
      setClientId(project.clientId);
      setProjectId(project.id);
      setIssueDate(todayISO());
      setDueDate(milestone?.dueDate || todayISO());
      setTax("0");
      setNotes("");
      setItems(
        milestone
          ? [{ description: milestone.title, quantity: 1, unitPrice: milestone.amount }]
          : [{ description: `${project.name} — Project Fee`, quantity: 1, unitPrice: project.totalBudget }]
      );
      setOpenCreate(true);
      router.replace("/invoices", { scroll: false });
    });
  }, [canEdit, invoices.length, paramMilestoneId, paramProjectId, projects, router]);

  const openNewModal = () => {
    setInvoiceNumber(
      `RDK-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`
    );
    setClientId("");
    setProjectId("");
    setIssueDate(todayISO());
    setDueDate(todayISO());
    setTax("0");
    setNotes("");
    setItems([{ description: "", quantity: 1, unitPrice: 0 }]);
    setOpenCreate(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    const project = projects.find((p) => p.id === projectId);
    const cleanItems = items.filter((it) => it.description.trim());
    if (!cleanItems.length) return;
    await addInvoice({
      invoiceNumber: invoiceNumber.trim(),
      clientId: client.id,
      clientName: client.companyName || client.name,
      projectId: project?.id,
      projectName: project?.name,
      items: cleanItems,
      subtotal,
      tax: Number(tax) || 0,
      total,
      amountPaid: 0,
      issueDate,
      dueDate,
      status: "sent",
      notes: notes.trim() || undefined,
    });
    setOpenCreate(false);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    await recordInvoicePayment(payInvoice, amt);
    setPayInvoice(null);
    setPayAmount("");
  };

  const handleExport = () => {
    downloadCSV(
      `rdk-invoices-${todayISO()}.csv`,
      ["Invoice #", "Client", "Project", "Issue Date", "Due Date", "Total (LKR)", "Paid (LKR)", "Balance (LKR)", "Status"],
      invoices.map((i) => [
        i.invoiceNumber,
        i.clientName,
        i.projectName ?? "",
        i.issueDate,
        i.dueDate,
        i.total,
        i.amountPaid,
        i.total - i.amountPaid,
        i.status,
      ])
    );
    void logActivity("CSV_EXPORTED", "report", "invoices", `Exported ${invoices.length} invoices to CSV`);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Invoices & Payments</h1>
          <p className="mt-1 text-sm text-slate-400">
            Issue milestone invoices, record payments, and print PDF copies.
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
              onClick={openNewModal}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" /> New Invoice
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="no-print overflow-hidden rounded-2xl border border-slate-800 bg-[#0b162c]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#081224] text-xs text-slate-400 uppercase">
                <th className="px-4 py-3 font-medium">Invoice #</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Due Date</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Balance</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    No invoices yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const balance = Math.max(0, inv.total - inv.amountPaid);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-800/20">
                      <td className="px-4 py-3 font-semibold text-white">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3 text-slate-200">
                        <div>{inv.clientName}</div>
                        {inv.projectName && (
                          <div className="text-xs text-slate-400">{inv.projectName}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-200">
                        {formatLKR(inv.total)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-white">
                        {formatLKR(balance)}
                      </td>
                      <td className="px-4 py-3">
                        {canEdit ? (
                          <select
                            value={inv.status}
                            onChange={(e) =>
                              updateInvoice(inv.id, { status: e.target.value as InvoiceStatus })
                            }
                            className="rounded-lg border border-slate-700 bg-[#060d1a] px-2 py-1 text-xs capitalize text-slate-200 focus:border-cyan-500 focus:outline-none"
                          >
                            {(["draft", "sent", "partial", "paid", "overdue"] as InvoiceStatus[]).map(
                              (s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              )
                            )}
                          </select>
                        ) : (
                          <StatusBadge status={inv.status} />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(inv)}
                            title="Preview / Print PDF"
                            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canEdit && balance > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayInvoice(inv);
                                setPayAmount(String(balance));
                              }}
                              title="Record Payment"
                              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-1.5 text-emerald-300 hover:bg-emerald-500/20"
                            >
                              <CreditCard className="h-4 w-4" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Delete invoice ${inv.invoiceNumber}?`)) {
                                  deleteInvoice(inv.id);
                                }
                              }}
                              title="Delete"
                              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Invoice View Overlay */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-sm print:static print:bg-white print:p-0">
          <div className="no-print mx-auto mb-3 flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-300">
              Tip: Save PDF first, then attach it when sending via Email or WhatsApp.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const client = clients.find((c) => c.id === previewInvoice.clientId);
                const msg = buildInvoiceMessage(previewInvoice);
                const mailHref = `mailto:${encodeURIComponent(client?.email ?? "")}?subject=${encodeURIComponent(
                  `Invoice ${previewInvoice.invoiceNumber} — ${COMPANY_INFO.legalName}`
                )}&body=${encodeURIComponent(msg)}`;
                const waPhone = formatPhoneForWhatsApp(client?.phone);
                const waHref = waPhone
                  ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
                  : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void logActivity("INVOICE_PRINTED", "invoice", previewInvoice.id, `Printed / exported PDF for ${previewInvoice.invoiceNumber}`);
                        window.print();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                    >
                      <Printer className="h-4 w-4" /> Print / PDF
                    </button>
                    <a
                      href={mailHref}
                      onClick={() =>
                        void logActivity("INVOICE_SENT_EMAIL", "invoice", previewInvoice.id, `Opened email draft for ${previewInvoice.invoiceNumber} (${previewInvoice.clientName})`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/25"
                    >
                      <Mail className="h-4 w-4" /> Send Email
                    </a>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        void logActivity("INVOICE_SENT_WHATSAPP", "invoice", previewInvoice.id, `Opened WhatsApp share for ${previewInvoice.invoiceNumber} (${previewInvoice.clientName})`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(msg);
                        setCopiedMsg(true);
                        setTimeout(() => setCopiedMsg(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      {copiedMsg ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Text
                        </>
                      )}
                    </button>
                  </>
                );
              })()}
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
              >
                <X className="h-4 w-4" /> Close
              </button>
            </div>
          </div>

          <div className="print-invoice mx-auto max-w-3xl rounded-2xl bg-white p-8 text-slate-900 shadow-2xl sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
              <div>
                <Image
                  src="/rdk-logo.png"
                  alt={COMPANY_INFO.brandName}
                  width={180}
                  height={40}
                  className="h-9 w-auto object-contain"
                />
                <p className="mt-3 text-sm font-bold text-slate-900">{COMPANY_INFO.legalName}</p>
                <p className="text-xs text-slate-600">{COMPANY_INFO.location}</p>
                <p className="text-xs text-slate-600">
                  {COMPANY_INFO.phoneIntl} · {COMPANY_INFO.email}
                </p>
              </div>
              <div className="text-right">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">INVOICE</h2>
                <p className="mt-1 text-sm font-semibold text-cyan-700">
                  {previewInvoice.invoiceNumber}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  Issued: {formatDate(previewInvoice.issueDate)}
                </p>
                <p className="text-xs text-slate-600">
                  Due: {formatDate(previewInvoice.dueDate)}
                </p>
                <p className="mt-1 inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                  {previewInvoice.status}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Bill To
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {previewInvoice.clientName}
              </p>
              {previewInvoice.projectName && (
                <p className="text-xs text-slate-600">Project: {previewInvoice.projectName}</p>
              )}
            </div>

            <table className="mt-6 w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Description</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Unit Price</th>
                  <th className="py-2 pl-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewInvoice.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-4 text-slate-800">{it.description}</td>
                    <td className="py-3 px-2 text-right text-slate-600">{it.quantity}</td>
                    <td className="py-3 px-2 text-right text-slate-600">
                      {formatLKR(it.unitPrice)}
                    </td>
                    <td className="py-3 pl-2 text-right font-medium text-slate-900">
                      {formatLKR(it.quantity * it.unitPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-6 flex justify-end">
              <div className="w-full max-w-xs space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatLKR(previewInvoice.subtotal)}</span>
                </div>
                {previewInvoice.tax > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax</span>
                    <span>{formatLKR(previewInvoice.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatLKR(previewInvoice.total)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Amount Paid</span>
                  <span>{formatLKR(previewInvoice.amountPaid)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-1.5 font-bold text-slate-900">
                  <span>Balance Due</span>
                  <span>{formatLKR(Math.max(0, previewInvoice.total - previewInvoice.amountPaid))}</span>
                </div>
              </div>
            </div>

            {previewInvoice.notes && (
              <div className="mt-8 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                <strong className="text-slate-800">Notes:</strong> {previewInvoice.notes}
              </div>
            )}

            <p className="mt-10 border-t border-slate-200 pt-4 text-center text-[11px] text-slate-500">
              Thank you for working with {COMPANY_INFO.legalName}.
            </p>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      <Modal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Create Invoice"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Invoice # *</label>
              <input
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Issue Date *</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Due Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Client *</label>
              <select
                required
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setProjectId("");
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Select client…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName || c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Project (optional)</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="">None</option>
                {projects
                  .filter((p) => !clientId || p.clientId === clientId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">Line Items *</label>
              <button
                type="button"
                onClick={() =>
                  setItems([...items, { description: "", quantity: 1, unitPrice: 0 }])
                }
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                + Add item
              </button>
            </div>
            <div className="space-y-2">
              {items.map((it, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12">
                  <input
                    required
                    placeholder="Description (e.g., Milestone 1)"
                    value={it.description}
                    onChange={(e) =>
                      setItems(
                        items.map((row, i) =>
                          i === idx ? { ...row, description: e.target.value } : row
                        )
                      )
                    }
                    className="sm:col-span-6 rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    required
                    value={it.quantity}
                    onChange={(e) =>
                      setItems(
                        items.map((row, i) =>
                          i === idx ? { ...row, quantity: Number(e.target.value) } : row
                        )
                      )
                    }
                    className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="Price (LKR)"
                    value={it.unitPrice || ""}
                    onChange={(e) =>
                      setItems(
                        items.map((row, i) =>
                          i === idx ? { ...row, unitPrice: Number(e.target.value) } : row
                        )
                      )
                    }
                    className="sm:col-span-3 rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={items.length === 1}
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 flex items-center justify-center rounded-xl border border-slate-800 text-slate-400 hover:text-rose-300 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Tax (LKR)</label>
              <input
                type="number"
                min="0"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="flex flex-col justify-end rounded-xl border border-slate-800 bg-[#081224] px-4 py-2 text-right">
              <span className="text-xs text-slate-400">Invoice Total</span>
              <span className="text-lg font-bold text-cyan-300">{formatLKR(total)}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Notes / Bank Transfer Instructions
            </label>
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
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Create Invoice
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={`Record Payment · ${payInvoice?.invoiceNumber ?? ""}`}
        subtitle={
          payInvoice
            ? `Balance due: ${formatLKR(Math.max(0, payInvoice.total - payInvoice.amountPaid))}`
            : undefined
        }
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Payment Amount (LKR) *</label>
            <input
              type="number"
              required
              min="1"
              max={payInvoice ? Math.max(1, payInvoice.total - payInvoice.amountPaid) : undefined}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayInvoice(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Save Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <PortalShell requiredPermission="view_invoices">
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-slate-400">Loading invoices…</div>
        }
      >
        <InvoicesContent />
      </Suspense>
    </PortalShell>
  );
}
