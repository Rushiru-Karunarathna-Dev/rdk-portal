"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  RefreshCw,
  Repeat,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { addDaysISO, downloadCSV, formatDate, formatLKR, todayISO } from "@/lib/format";
import {
  buildPaymentEmailHtml,
  buildPaymentEmailSubject,
  type PaymentEmailMode,
} from "@/lib/payment-email-template";
import {
  addPlanCycleISO,
  computePaymentSplit,
  getHostingOption,
  getPackageOption,
  getProjectDevDueStatus,
  getProjectDevPaid,
  getProjectPlanPaid,
  getProjectPlanStatus,
  HOSTING_PLANS,
  PAYMENT_SPLIT_STEPS,
} from "@/lib/pricing";
import { COMPANY_INFO, hasPermission } from "@/lib/rbac";
import { getProjectDisplayCode, getTrackerUrl } from "@/lib/tracker";
import type { HostingPlanId, Invoice, InvoiceItem, InvoiceStatus, Project } from "@/lib/types";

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
    updateProject,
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
  const [sendReceiptAfterPay, setSendReceiptAfterPay] = useState(true);
  const [emailStatus, setEmailStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailPreview, setEmailPreview] = useState<{
    mode: PaymentEmailMode;
    invoice: Invoice;
    justPaidAmount?: number;
    to: string;
    subject: string;
    isResend: boolean;
  } | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ url: string; filename: string } | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);

  // Project Card Payment Control Popup state
  const [activeCardProjectId, setActiveCardProjectId] = useState<string | null>(null);
  const [busyCardAction, setBusyCardAction] = useState(false);
  const [showPlanChanger, setShowPlanChanger] = useState(false);
  const [selectedNewPlan, setSelectedNewPlan] = useState<HostingPlanId>("managed_yearly");
  const [handledOpenCardRef, setHandledOpenCardRef] = useState<string | null>(null);
  const handledPrefillRef = useRef<string | null>(null);

  const activeCardProject: Project | null =
    projects.find((p) => p.id === activeCardProjectId) ?? null;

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

  // Auto-open Project Card Popup or Create Invoice modal when navigated from Projects / One Plan
  const paramProjectId = searchParams.get("projectId");
  const paramMilestoneId = searchParams.get("milestoneId");
  const paramOpenCard = searchParams.get("openCard");
  useEffect(() => {
    if (!paramProjectId || projects.length === 0) return;
    if (paramOpenCard === "1") {
      if (handledOpenCardRef === paramProjectId) return;
      const project = projects.find((p) => p.id === paramProjectId);
      if (!project) return;
      queueMicrotask(() => {
        setHandledOpenCardRef(paramProjectId);
        setActiveCardProjectId(project.id);
        setSelectedNewPlan(project.hostingPlan ?? "none");
        setShowPlanChanger(false);
        router.replace("/invoices", { scroll: false });
      });
      return;
    }
    if (!canEdit) return;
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
  }, [canEdit, handledOpenCardRef, invoices.length, paramMilestoneId, paramOpenCard, paramProjectId, projects, router]);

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

  const openInvoiceEmailPreview = (
    inv: Invoice,
    mode: PaymentEmailMode,
    options?: { justPaidAmount?: number; isResend?: boolean }
  ) => {
    const client = clients.find((c) => c.id === inv.clientId);
    const to = client?.email ?? inv.lastEmailTo ?? "";
    const justPaidAmount = options?.justPaidAmount;
    setEmailStatus(null);
    setEmailPreview({
      mode,
      invoice: inv,
      justPaidAmount,
      to,
      subject: buildPaymentEmailSubject(mode, inv.invoiceNumber, inv.total, justPaidAmount),
      isResend: Boolean(options?.isResend),
    });
  };

  const getProjectTotals = (inv: Invoice) => {
    if (inv.invoiceType === "plan") {
      return {
        linkedProject: inv.projectId ? projects.find((p) => p.id === inv.projectId) : undefined,
        projectTotalBudget: undefined,
        projectTotalPaid: undefined,
      };
    }
    const linkedProject = inv.projectId
      ? projects.find((p) => p.id === inv.projectId)
      : undefined;
    if (!linkedProject) {
      return {
        linkedProject: undefined,
        projectTotalBudget: undefined,
        projectTotalPaid: undefined,
      };
    }
    const projectTotalPaid = invoices.reduce(
      (sum, row) =>
        sum +
        (row.invoiceType === "plan"
          ? 0
          : row.id === inv.id
            ? inv.amountPaid
            : row.projectId === linkedProject.id
              ? row.amountPaid
              : 0),
      0
    );
    return {
      linkedProject,
      projectTotalBudget: linkedProject.totalBudget,
      projectTotalPaid,
    };
  };

  /** Records a dev installment payment (40%, 30%, 30%, or Full Balance) from the Project Card Popup. */
  const handleCardDevPayment = async (
    proj: Project,
    rawAmount: number,
    stepLabel: string
  ) => {
    if (!user || rawAmount <= 0) return;
    setBusyCardAction(true);
    try {
      const currentDevPaid = getProjectDevPaid(proj.id, invoices);
      const devRemaining = Math.max(0, proj.totalBudget - currentDevPaid);
      const amountToPay = Math.min(rawAmount, devRemaining);
      if (amountToPay <= 0) return;

      const splits = computePaymentSplit(proj.totalBudget);
      let targetInv = invoices.find(
        (inv) =>
          inv.projectId === proj.id &&
          inv.invoiceType !== "plan" &&
          inv.total - inv.amountPaid > 0
      );

      if (!targetInv) {
        const invNum = `RDK-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`;
        const items: InvoiceItem[] = PAYMENT_SPLIT_STEPS.map((st, idx) => ({
          description: `${st.title} — ${st.desc} (${proj.name})`,
          quantity: 1,
          unitPrice: splits[idx],
        }));
        const due = proj.targetLaunchDate || addDaysISO(proj.startDate, 14) || todayISO();
        const invNotes = `Full project payment plan: 40% (${formatLKR(splits[0])}) confirmation, 30% (${formatLKR(splits[1])}) working demo, 30% (${formatLKR(splits[2])}) final approval.`;
        const newId = await addInvoice({
          invoiceNumber: invNum,
          clientId: proj.clientId,
          clientName: proj.clientName,
          projectId: proj.id,
          projectName: proj.name,
          invoiceType: "project",
          items,
          subtotal: proj.totalBudget,
          tax: 0,
          total: proj.totalBudget,
          amountPaid: 0,
          issueDate: todayISO(),
          dueDate: due,
          status: "sent",
          notes: invNotes,
        });
        targetInv = {
          id: newId || `tmp_${Date.now()}`,
          invoiceNumber: invNum,
          clientId: proj.clientId,
          clientName: proj.clientName,
          projectId: proj.id,
          projectName: proj.name,
          invoiceType: "project",
          items,
          subtotal: proj.totalBudget,
          tax: 0,
          total: proj.totalBudget,
          amountPaid: 0,
          issueDate: todayISO(),
          dueDate: due,
          status: "sent",
          notes: invNotes,
          createdAt: new Date().toISOString(),
          createdBy: user.name,
        };
      }

      const appliedAmt = Math.min(amountToPay, Math.max(0, targetInv.total - targetInv.amountPaid));
      const newPaid = Math.min(targetInv.total, targetInv.amountPaid + appliedAmt);
      const nextStatus: InvoiceStatus = newPaid >= targetInv.total ? "paid" : "partial";
      await recordInvoicePayment(targetInv, appliedAmt);

      const updatedInv: Invoice = { ...targetInv, amountPaid: newPaid, status: nextStatus };
      const nextRemaining = Math.max(0, devRemaining - appliedAmt);
      setEmailStatus({
        ok: true,
        text: `${stepLabel} recorded (${formatLKR(appliedAmt)}) — Project dev remaining: ${
          nextRemaining <= 0 ? "LKR 0 (FULL PROJECT PAID)" : formatLKR(nextRemaining)
        }!`,
      });
      setActiveCardProjectId(null);
      openInvoiceEmailPreview(updatedInv, "receipt", { justPaidAmount: appliedAmt });
    } finally {
      setBusyCardAction(false);
    }
  };

  /** Records a recurring Monthly / Yearly Hosting Plan payment (strictly separate from dev fee). */
  const handleCardPlanPayment = async (proj: Project) => {
    if (!user) return;
    const planInfo = getProjectPlanStatus(proj);
    if (!planInfo.hasPlan || !planInfo.option || planInfo.billingCycle === "none") return;
    setBusyCardAction(true);
    try {
      const cycle = planInfo.billingCycle;
      const fee = planInfo.recurringFee;
      const today = todayISO();
      const currentDue = planInfo.nextDueDate || today;
      const nextDue = addPlanCycleISO(currentDue, cycle);
      const invNum = `RDK-PLN-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`;
      const cycleLabel = cycle === "yearly" ? "Yearly Plan Payment" : "Monthly Plan Payment";
      const items: InvoiceItem[] = [
        {
          description: `${planInfo.option.name} — ${cycleLabel} (${proj.name})`,
          quantity: 1,
          unitPrice: fee,
        },
      ];
      const invNotes = `${cycle === "yearly" ? "Annual" : "Monthly"} hosting & maintenance renewal. Next due date: ${formatDate(nextDue)}.`;
      const newId = await addInvoice({
        invoiceNumber: invNum,
        clientId: proj.clientId,
        clientName: proj.clientName,
        projectId: proj.id,
        projectName: proj.name,
        invoiceType: "plan",
        items,
        subtotal: fee,
        tax: 0,
        total: fee,
        amountPaid: fee,
        issueDate: today,
        dueDate: today,
        status: "paid",
        notes: invNotes,
      });

      const prevCount = proj.planPaymentsCount ?? 0;
      const prevPlanPaid = getProjectPlanPaid(proj, invoices);
      await updateProject(proj.id, {
        planLastPaidDate: today,
        planNextDueDate: nextDue,
        planPaymentsCount: prevCount + 1,
        planTotalPaid: prevPlanPaid + fee,
      });

      const receiptInv: Invoice = {
        id: newId || `tmp_${Date.now()}`,
        invoiceNumber: invNum,
        clientId: proj.clientId,
        clientName: proj.clientName,
        projectId: proj.id,
        projectName: proj.name,
        invoiceType: "plan",
        items,
        subtotal: fee,
        tax: 0,
        total: fee,
        amountPaid: fee,
        issueDate: today,
        dueDate: today,
        status: "paid",
        notes: invNotes,
        createdAt: new Date().toISOString(),
        createdBy: user.name,
      };
      setEmailStatus({
        ok: true,
        text: `Plan payment recorded (${formatLKR(fee)}) — Next due date updated to ${formatDate(nextDue)}!`,
      });
      setActiveCardProjectId(null);
      openInvoiceEmailPreview(receiptInv, "receipt", { justPaidAmount: fee });
    } finally {
      setBusyCardAction(false);
    }
  };

  /** Changes the client's hosting/maintenance plan directly from the popup. */
  const handleSaveChangedPlan = async (proj: Project) => {
    setBusyCardAction(true);
    try {
      const opt = getHostingOption(selectedNewPlan);
      const hasRecurring = Boolean(opt && opt.billingCycle !== "none" && opt.recurringFee > 0);
      await updateProject(proj.id, {
        hostingPlan: selectedNewPlan,
        selfHostingFee: opt && opt.oneTimeFee > 0 ? opt.oneTimeFee : undefined,
        maintenanceFee: hasRecurring ? opt?.recurringFee : 0,
        planStartDate: hasRecurring ? proj.planStartDate || proj.targetLaunchDate || todayISO() : proj.planStartDate,
        planNextDueDate: hasRecurring
          ? proj.planNextDueDate || proj.targetLaunchDate || todayISO()
          : proj.planNextDueDate,
      });
      setShowPlanChanger(false);
      setEmailStatus({
        ok: true,
        text: `Plan updated to ${opt?.name ?? selectedNewPlan}!`,
      });
    } finally {
      setBusyCardAction(false);
    }
  };

  const closePdfPreview = () => {
    setPdfPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const fetchOfficialPdf = async (
    inv: Invoice,
    mode: PaymentEmailMode,
    justPaidAmount?: number
  ): Promise<{ blob: Blob; filename: string } | null> => {
    const { linkedProject, projectTotalBudget, projectTotalPaid } = getProjectTotals(inv);
    try {
      const res = await fetch("/api/invoice-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          invoiceNumber: inv.invoiceNumber,
          clientName: inv.clientName,
          projectName: inv.projectName,
          projectCode: linkedProject ? getProjectDisplayCode(linkedProject) : undefined,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          paymentDate: todayISO(),
          items: inv.items,
          subtotal: inv.subtotal,
          tax: inv.tax,
          total: inv.total,
          amountPaid: inv.amountPaid,
          justPaidAmount,
          projectTotalBudget,
          projectTotalPaid,
          notes: inv.notes,
        }),
      });
      if (!res.ok) {
        setEmailStatus({ ok: false, text: "Failed to generate official PDF." });
        return null;
      }
      const blob = await res.blob();
      const filename = `${mode === "receipt" ? "Receipt" : "Invoice"}-${inv.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      return { blob, filename };
    } catch {
      setEmailStatus({ ok: false, text: "Network error generating PDF." });
      return null;
    }
  };

  const handleDownloadOfficialPdf = async (
    inv: Invoice,
    mode: PaymentEmailMode,
    justPaidAmount?: number
  ) => {
    setLoadingPdf(true);
    try {
      const result = await fetchOfficialPdf(inv, mode, justPaidAmount);
      if (!result) return;
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setLoadingPdf(false);
    }
  };

  const handlePreviewOfficialPdf = async (
    inv: Invoice,
    mode: PaymentEmailMode,
    justPaidAmount?: number
  ) => {
    setLoadingPdf(true);
    try {
      const result = await fetchOfficialPdf(inv, mode, justPaidAmount);
      if (!result) return;
      const url = URL.createObjectURL(result.blob);
      setPdfPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url, filename: result.filename };
      });
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleConfirmSendPaymentEmail = async () => {
    if (!emailPreview) return;
    const recipient = emailPreview.to.trim();
    if (!recipient) {
      setEmailStatus({ ok: false, text: "Please enter a valid client email address." });
      return;
    }
    const inv = emailPreview.invoice;
    const { linkedProject, projectTotalBudget, projectTotalPaid } = getProjectTotals(inv);
    const trackerUrl =
      linkedProject?.trackerToken && linkedProject.trackerEnabled
        ? getTrackerUrl(linkedProject.trackerToken)
        : undefined;

    setSendingEmail(true);
    setEmailStatus(null);
    try {
      const res = await fetch("/api/send-payment-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: recipient,
          subject: emailPreview.subject.trim(),
          mode: emailPreview.mode,
          invoiceNumber: inv.invoiceNumber,
          clientName: inv.clientName,
          projectName: inv.projectName,
          projectCode: linkedProject ? getProjectDisplayCode(linkedProject) : undefined,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          items: inv.items,
          subtotal: inv.subtotal,
          tax: inv.tax,
          total: inv.total,
          amountPaid: inv.amountPaid,
          justPaidAmount: emailPreview.justPaidAmount,
          paymentDate: todayISO(),
          projectTotalBudget,
          projectTotalPaid,
          notes: inv.notes,
          trackerUrl,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) {
        setEmailStatus({ ok: false, text: json.error ?? "Failed to send email." });
      } else {
        await updateInvoice(inv.id, {
          lastEmailSentAt: new Date().toISOString(),
          lastEmailTo: recipient,
        });
        setEmailPreview(null);
        setEmailStatus({
          ok: true,
          text:
            emailPreview.mode === "receipt"
              ? `Payment receipt emailed to ${recipient}!`
              : emailPreview.isResend
                ? `Invoice email resent to ${recipient}!`
                : `Invoice emailed to ${recipient}!`,
        });
        void logActivity(
          emailPreview.mode === "receipt"
            ? "PAYMENT_RECEIPT_EMAIL_SENT"
            : emailPreview.isResend
              ? "INVOICE_EMAIL_RESENT"
              : "INVOICE_EMAIL_SENT",
          "invoice",
          inv.id,
          `${emailPreview.mode === "receipt" ? "Sent payment receipt" : emailPreview.isResend ? "Resent invoice" : "Sent invoice"} email for ${inv.invoiceNumber} to ${recipient}`
        );
      }
    } catch (err) {
      setEmailStatus({ ok: false, text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    const newPaid = Math.min(payInvoice.total, Math.max(0, payInvoice.amountPaid + amt));
    const nextStatus: InvoiceStatus =
      newPaid >= payInvoice.total ? "paid" : newPaid > 0 ? "partial" : payInvoice.status;
    const updatedInv: Invoice = { ...payInvoice, amountPaid: newPaid, status: nextStatus };
    await recordInvoicePayment(payInvoice, amt);
    setPayInvoice(null);
    setPayAmount("");
    if (sendReceiptAfterPay) {
      openInvoiceEmailPreview(updatedInv, "receipt", { justPaidAmount: amt });
    }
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

      {emailStatus && (
        <div
          className={`no-print rounded-xl border px-4 py-2.5 text-xs font-medium ${
            emailStatus.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {emailStatus.text}
        </div>
      )}

      {/* Clickable Project Payment Cards Grid */}
      <section className="no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Projects — Quick Payment Control</h2>
            <p className="text-xs text-slate-400">
              Click any project card to pay 40% / 30% / 30%, Full Balance (Dev), Hosting Plan, or Change Plan.
            </p>
          </div>
          <span className="text-[11px] text-slate-400">{projects.length} project(s)</span>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0b162c] py-8 text-center text-xs text-slate-400">
            No projects yet. Create a project on the Projects page first.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => {
              const code = getProjectDisplayCode(p);
              const devPaid = getProjectDevPaid(p.id, invoices);
              const devRem = Math.max(0, p.totalBudget - devPaid);
              const devDue = getProjectDevDueStatus(p, devPaid);
              const planInfo = getProjectPlanStatus(p);
              const pct =
                p.totalBudget > 0 ? Math.min(100, Math.round((devPaid / p.totalBudget) * 100)) : 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveCardProjectId(p.id);
                    setSelectedNewPlan(p.hostingPlan ?? "none");
                    setShowPlanChanger(false);
                    setEmailStatus(null);
                  }}
                  className={`cursor-pointer rounded-2xl border p-4 text-left transition hover:border-cyan-400/60 hover:bg-[#0e1c38] ${
                    devDue.status === "free"
                      ? "border-teal-500/40 bg-teal-500/5"
                      : devDue.status === "overdue" || planInfo.status === "overdue"
                        ? "border-rose-500/45 bg-rose-500/5"
                        : devRem <= 0
                          ? "border-emerald-500/35 bg-[#0b162c]"
                          : "border-slate-800 bg-[#0b162c]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                        {code}
                      </span>
                      <p className="mt-1.5 truncate text-sm font-bold text-white">{p.name}</p>
                      <p className="truncate text-xs text-slate-400">{p.clientName}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.isFree
                          ? "bg-teal-500/20 text-teal-200"
                          : devRem <= 0
                            ? "bg-emerald-500/20 text-emerald-300"
                            : devDue.status === "overdue"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {p.isFree ? "FREE" : devRem <= 0 ? "DEV PAID" : `${pct}% PAID`}
                    </span>
                  </div>

                  {/* Proportional 40/30/30 bar */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        p.isFree ? "bg-teal-400" : "bg-emerald-400"
                      }`}
                      style={{ width: `${p.isFree ? 100 : pct}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    {p.isFree ? (
                      <span className="font-semibold text-teal-300">
                        {p.freeReason || "Complimentary / Family"}
                      </span>
                    ) : (
                      <>
                        <span className="text-slate-400">
                          Paid <strong className="text-emerald-300">{formatLKR(devPaid)}</strong> /{" "}
                          {formatLKR(p.totalBudget)}
                        </span>
                        <span className="font-bold text-amber-300 tabular-nums">
                          {devRem <= 0 ? "Due: 0" : `Due: ${formatLKR(devRem)}`}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-semibold ${
                        planInfo.hasPlan
                          ? planInfo.status === "overdue"
                            ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                            : planInfo.billingCycle === "yearly"
                              ? "border-violet-500/40 bg-violet-500/15 text-violet-200"
                              : "border-sky-500/40 bg-sky-500/15 text-sky-200"
                          : "border-slate-700 bg-slate-800/80 text-slate-400"
                      }`}
                    >
                      {planInfo.hasPlan
                        ? `${planInfo.billingCycle === "yearly" ? "Yearly" : "Monthly"} · ${formatLKR(planInfo.recurringFee)}`
                        : "No Plan"}
                    </span>
                    {planInfo.hasPlan && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          planInfo.status === "overdue"
                            ? "bg-rose-500/20 text-rose-300"
                            : planInfo.status === "due_soon"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {planInfo.label}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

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
                  const { projectTotalBudget, projectTotalPaid } = getProjectTotals(inv);
                  const showProjDue =
                    typeof projectTotalBudget === "number" &&
                    projectTotalBudget > inv.total &&
                    typeof projectTotalPaid === "number";
                  const projRemaining = showProjDue
                    ? Math.max(0, (projectTotalBudget ?? 0) - (projectTotalPaid ?? 0))
                    : 0;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-800/20">
                      <td className="px-4 py-3 font-semibold text-white">
                        <div className="flex items-center gap-1.5">
                          <span>{inv.invoiceNumber}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              inv.invoiceType === "plan"
                                ? "bg-violet-500/20 text-violet-300"
                                : "bg-sky-500/15 text-sky-300"
                            }`}
                          >
                            {inv.invoiceType === "plan" ? "PLAN" : "DEV"}
                          </span>
                        </div>
                      </td>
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
                        {showProjDue && (
                          <div className="text-[10px] text-slate-400">
                            of {formatLKR(projectTotalBudget ?? 0)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-white">
                        {formatLKR(balance)}
                        {showProjDue && (
                          <div className="text-[10px] font-medium text-amber-300">
                            Proj due: {formatLKR(projRemaining)}
                          </div>
                        )}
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
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                openInvoiceEmailPreview(inv, "invoice", {
                                  isResend: Boolean(inv.lastEmailSentAt),
                                })
                              }
                              title={inv.lastEmailSentAt ? "Resend Invoice Email" : "Send Branded Invoice Email"}
                              className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-1.5 text-sky-300 hover:bg-sky-500/20"
                            >
                              <Send className="h-4 w-4" />
                            </button>
                          )}
                          {canEdit && balance > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayInvoice(inv);
                                setPayAmount(String(balance));
                                setSendReceiptAfterPay(true);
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
                      disabled={loadingPdf}
                      onClick={() => void handlePreviewOfficialPdf(previewInvoice, "invoice")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
                    >
                      <Eye className="h-4 w-4" /> {loadingPdf ? "Loading…" : "Preview Official PDF"}
                    </button>
                    <button
                      type="button"
                      disabled={loadingPdf}
                      onClick={() => {
                        void logActivity("INVOICE_PRINTED", "invoice", previewInvoice.id, `Downloaded official PDF for ${previewInvoice.invoiceNumber}`);
                        void handleDownloadOfficialPdf(previewInvoice, "invoice");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                    >
                      <Download className="h-4 w-4" /> Download Official PDF
                    </button>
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
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          openInvoiceEmailPreview(previewInvoice, "invoice", {
                            isResend: Boolean(previewInvoice.lastEmailSentAt),
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-bold text-[#04121c] hover:bg-sky-300"
                      >
                        <Send className="h-4 w-4" />
                        {previewInvoice.lastEmailSentAt ? "Resend Email" : "Send Branded Email"}
                      </button>
                    )}
                    {canEdit && previewInvoice.amountPaid > 0 && (
                      <button
                        type="button"
                        onClick={() => openInvoiceEmailPreview(previewInvoice, "receipt")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <Mail className="h-4 w-4" /> Send Receipt
                      </button>
                    )}
                    <a
                      href={mailHref}
                      onClick={() =>
                        void logActivity("INVOICE_SENT_EMAIL", "invoice", previewInvoice.id, `Opened email draft for ${previewInvoice.invoiceNumber} (${previewInvoice.clientName})`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/25"
                    >
                      <Mail className="h-4 w-4" /> Email Draft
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

            {(() => {
              const { projectTotalBudget, projectTotalPaid } = getProjectTotals(previewInvoice);
              if (
                typeof projectTotalBudget !== "number" ||
                projectTotalBudget <= previewInvoice.total ||
                typeof projectTotalPaid !== "number"
              ) {
                return null;
              }
              const projectRemaining = Math.max(0, projectTotalBudget - projectTotalPaid);
              return (
                <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
                  <p className="font-bold tracking-wider text-amber-800 uppercase">
                    Full Project Payment Summary
                  </p>
                  <div className="mt-2 space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span>Total Project Value</span>
                      <span className="font-bold text-slate-900">{formatLKR(projectTotalBudget)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>Total Paid So Far</span>
                      <span className="font-bold">{formatLKR(projectTotalPaid)}</span>
                    </div>
                    <div className="flex justify-between border-t border-amber-200 pt-1.5 font-bold text-amber-900">
                      <span>Remaining Project Balance Due</span>
                      <span>
                        {projectRemaining <= 0 ? "LKR 0 (PAID IN FULL)" : formatLKR(projectRemaining)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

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
                onChange={(e) => {
                  const nextProjId = e.target.value;
                  setProjectId(nextProjId);
                  const proj = projects.find((p) => p.id === nextProjId);
                  if (proj && proj.totalBudget > 0) {
                    const splits = computePaymentSplit(proj.totalBudget);
                    const baseDate = proj.startDate || issueDate || todayISO();
                    setItems(
                      PAYMENT_SPLIT_STEPS.map((step, i) => ({
                        description: `${step.title} — ${step.desc} (${proj.name})`,
                        quantity: 1,
                        unitPrice: splits[i],
                      }))
                    );
                    setDueDate(proj.targetLaunchDate || addDaysISO(baseDate, 14) || baseDate);
                    setNotes(
                      `Full project payment plan: 40% (${formatLKR(splits[0])}) confirmation, 30% (${formatLKR(splits[1])}) working demo, 30% (${formatLKR(splits[2])}) final approval.`
                    );
                  }
                }}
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

          {/* 40 / 30 / 30 Quick Split Selector */}
          {(() => {
            const selectedProject = projects.find((p) => p.id === projectId);
            const splitBase =
              selectedProject && selectedProject.totalBudget > 0
                ? selectedProject.totalBudget
                : 49900;
            const splitAmounts = computePaymentSplit(splitBase);
            return (
              <div className="rounded-xl border border-slate-800 bg-[#081224] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-amber-300">
                    Flexible Payment Options — 40% / 30% / 30%
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] text-slate-400">
                      {selectedProject
                        ? `From project budget (${formatLKR(splitBase)})`
                        : `Web default (${formatLKR(splitBase)})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const baseDate = selectedProject?.startDate || issueDate || todayISO();
                        setItems(
                          PAYMENT_SPLIT_STEPS.map((step, i) => ({
                            description: `${step.title} — ${step.desc}${
                              selectedProject ? ` (${selectedProject.name})` : ""
                            }`,
                            quantity: 1,
                            unitPrice: splitAmounts[i],
                          }))
                        );
                        setDueDate(
                          selectedProject?.targetLaunchDate ||
                            addDaysISO(baseDate, 14) ||
                            baseDate
                        );
                        setNotes(
                          `Full project payment plan: 40% (${formatLKR(splitAmounts[0])}) on confirmation, 30% (${formatLKR(splitAmounts[1])}) at working demo, and 30% (${formatLKR(splitAmounts[2])}) at final approval.`
                        );
                      }}
                      className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      Full Project (Shows Remaining Due)
                    </button>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {PAYMENT_SPLIT_STEPS.map((step, i) => (
                    <button
                      key={step.title}
                      type="button"
                      onClick={() => {
                        const baseDate = selectedProject?.startDate || issueDate || todayISO();
                        const nextDue =
                          i === 0
                            ? baseDate
                            : i === 1
                              ? addDaysISO(baseDate, 7) || baseDate
                              : selectedProject?.targetLaunchDate ||
                                addDaysISO(baseDate, 14) ||
                                baseDate;
                        setItems([
                          {
                            description: `${step.title} — ${step.desc}${
                              selectedProject ? ` (${selectedProject.name})` : ""
                            }`,
                            quantity: 1,
                            unitPrice: splitAmounts[i],
                          },
                        ]);
                        setDueDate(nextDue);
                        setNotes(
                          `Payment installment ${i + 1} of 3 (${step.percent}%). Remaining schedule follows RDK 40% / 30% / 30% plan.`
                        );
                      }}
                      className="cursor-pointer rounded-xl border border-slate-700 bg-[#060d1a] p-2.5 text-left transition hover:border-amber-400/60 hover:bg-amber-500/10"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-amber-300">
                          {step.percent}%
                        </span>
                        <span className="text-[11px] font-bold text-white tabular-nums">
                          {formatLKR(splitAmounts[i])}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-slate-200">
                        {step.title.replace(/\s*\(\d+%\)$/, "")}
                      </p>
                      <p className="text-[10px] text-slate-400">{step.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-300">Line Items *</label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setItems([
                      ...items.filter((r) => r.description.trim() || r.unitPrice > 0),
                      { description: "RDK Managed Hosting (Monthly)", quantity: 1, unitPrice: 4990 },
                    ])
                  }
                  className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[10px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
                >
                  + Hosting 4,990/mo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setItems([
                      ...items.filter((r) => r.description.trim() || r.unitPrice > 0),
                      {
                        description: "RDK Managed Hosting (Yearly — 1 mo free)",
                        quantity: 1,
                        unitPrice: 54900,
                      },
                    ])
                  }
                  className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[10px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
                >
                  + Hosting 54,900/yr
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setItems([
                      ...items.filter((r) => r.description.trim() || r.unitPrice > 0),
                      { description: "Self-Hosting Handover Fee", quantity: 1, unitPrice: 20000 },
                    ])
                  }
                  className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[10px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
                >
                  + Self-Host 20,000
                </button>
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
          {payInvoice && (() => {
            const balance = Math.max(0, payInvoice.total - payInvoice.amountPaid);
            const splits = computePaymentSplit(payInvoice.total);
            const paidPct =
              payInvoice.total > 0
                ? Math.min(100, Math.round((payInvoice.amountPaid / payInvoice.total) * 100))
                : 0;
            return (
              <div className="rounded-xl border border-slate-800 bg-[#081224] p-3.5 space-y-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-amber-300">
                    40% / 30% / 30% Quick Fill
                  </span>
                  <span className="text-slate-400">
                    Paid so far: <strong className="text-emerald-300">{paidPct}%</strong>
                  </span>
                </div>
                <div className="grid grid-cols-10 gap-1 overflow-hidden rounded-full bg-slate-900 p-0.5">
                  <div
                    className={`col-span-4 h-1.5 rounded-full ${
                      paidPct >= 40 ? "bg-emerald-400" : "bg-amber-400/50"
                    }`}
                  />
                  <div
                    className={`col-span-3 h-1.5 rounded-full ${
                      paidPct >= 70 ? "bg-emerald-400" : "bg-amber-400/25"
                    }`}
                  />
                  <div
                    className={`col-span-3 h-1.5 rounded-full ${
                      paidPct >= 100 ? "bg-emerald-400" : "bg-amber-400/25"
                    }`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PAYMENT_SPLIT_STEPS.map((step, i) => {
                    const capped = Math.min(splits[i], balance);
                    return (
                      <button
                        key={step.title}
                        type="button"
                        disabled={capped <= 0}
                        onClick={() => setPayAmount(String(capped))}
                        className="cursor-pointer rounded-lg border border-slate-700 bg-[#060d1a] px-2 py-1.5 text-left transition hover:border-amber-400/60 hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <p className="text-[10px] font-bold text-amber-300">
                          {step.percent}%{" "}
                          <span className="font-normal text-slate-400">
                            {i === 0 ? "Confirm" : i === 1 ? "Demo" : "Final"}
                          </span>
                        </p>
                        <p className="text-[11px] font-bold text-white tabular-nums">
                          {formatLKR(splits[i])}
                        </p>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={balance <= 0}
                    onClick={() => setPayAmount(String(balance))}
                    className="cursor-pointer rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1.5 text-left transition hover:bg-emerald-500/20 disabled:opacity-40"
                  >
                    <p className="text-[10px] font-bold text-emerald-300">Full Balance</p>
                    <p className="text-[11px] font-bold text-white tabular-nums">
                      {formatLKR(balance)}
                    </p>
                  </button>
                </div>
              </div>
            );
          })()}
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
          {payInvoice && (() => {
            const paying = Math.max(0, Number(payAmount) || 0);
            const afterPaid = Math.min(payInvoice.total, payInvoice.amountPaid + paying);
            const afterBalance = Math.max(0, payInvoice.total - afterPaid);
            return (
              <div className="rounded-xl border border-slate-800 bg-[#060d1a] p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-400">
                  <span>Total Amount</span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatLKR(payInvoice.total)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Already Paid</span>
                  <span className="font-medium text-emerald-300 tabular-nums">
                    − {formatLKR(payInvoice.amountPaid)}
                  </span>
                </div>
                <div className="flex justify-between text-sky-300">
                  <span>Paying Now</span>
                  <span className="font-bold tabular-nums">− {formatLKR(paying)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-700 pt-2 text-sm font-bold">
                  <span className="text-amber-300">Remaining After Payment</span>
                  <span
                    className={
                      afterBalance <= 0
                        ? "text-emerald-300 tabular-nums"
                        : "text-amber-300 tabular-nums"
                    }
                  >
                    {afterBalance <= 0 ? "LKR 0 (PAID IN FULL)" : formatLKR(afterBalance)}
                  </span>
                </div>
              </div>
            );
          })()}
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-800 bg-[#081224] px-3 py-2.5 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={sendReceiptAfterPay}
              onChange={(e) => setSendReceiptAfterPay(e.target.checked)}
              className="accent-emerald-400"
            />
            Preview &amp; send payment receipt email to client after saving
          </label>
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

      {/* Branded Invoice / Payment Receipt Email Preview Popup */}
      <Modal
        open={Boolean(emailPreview)}
        onClose={() => {
          if (!sendingEmail) setEmailPreview(null);
        }}
        title={
          emailPreview?.mode === "receipt"
            ? "Preview & Send Payment Receipt Email"
            : emailPreview?.isResend
              ? "Preview & Resend Invoice Email"
              : "Preview & Send Invoice Email"
        }
        maxWidthClass="max-w-3xl"
      >
        {emailPreview && (() => {
          const inv = emailPreview.invoice;
          const { linkedProject, projectTotalBudget, projectTotalPaid } = getProjectTotals(inv);
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const trackerUrl =
            linkedProject?.trackerToken && linkedProject.trackerEnabled
              ? getTrackerUrl(linkedProject.trackerToken)
              : undefined;
          const previewHtml = buildPaymentEmailHtml({
            mode: emailPreview.mode,
            invoiceNumber: inv.invoiceNumber,
            clientName: inv.clientName,
            projectName: inv.projectName,
            projectCode: linkedProject ? getProjectDisplayCode(linkedProject) : undefined,
            issueDate: inv.issueDate,
            dueDate: inv.dueDate,
            items: inv.items,
            subtotal: inv.subtotal,
            tax: inv.tax,
            total: inv.total,
            amountPaid: inv.amountPaid,
            justPaidAmount: emailPreview.justPaidAmount,
            paymentDate: todayISO(),
            projectTotalBudget,
            projectTotalPaid,
            notes: inv.notes,
            trackerUrl,
            headerImageSrc: `${origin}/email/email-header.png`,
            footerImageSrc: `${origin}/email/email-footer.png`,
          });
          return (
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    From (Reply-To: {COMPANY_INFO.email})
                  </label>
                  <input
                    readOnly
                    value={`RDK Software <${COMPANY_INFO.notificationsEmail}>`}
                    className="w-full rounded-lg border border-slate-700 bg-[#081224] px-3 py-2 text-xs text-slate-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">To (Client Email)</label>
                  <input
                    type="email"
                    required
                    value={emailPreview.to}
                    onChange={(e) =>
                      setEmailPreview((prev) => (prev ? { ...prev, to: e.target.value } : null))
                    }
                    placeholder="client@company.com"
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Subject</label>
                <input
                  type="text"
                  value={emailPreview.subject}
                  onChange={(e) =>
                    setEmailPreview((prev) =>
                      prev ? { ...prev, subject: e.target.value } : null
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              {emailStatus && !emailStatus.ok && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {emailStatus.text}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-[11px] text-emerald-200">
                <span>
                  PDF attachment auto-included with official header &amp; footer:{" "}
                  <strong className="font-mono">
                    {emailPreview.mode === "receipt" ? "Receipt" : "Invoice"}-
                    {inv.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf
                  </strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={loadingPdf}
                    onClick={() =>
                      void handlePreviewOfficialPdf(
                        inv,
                        emailPreview.mode,
                        emailPreview.justPaidAmount
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/25 px-2.5 py-1 text-[10px] font-bold text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-50"
                  >
                    <Eye className="h-3 w-3" /> {loadingPdf ? "Opening…" : "Preview PDF"}
                  </button>
                  <button
                    type="button"
                    disabled={loadingPdf}
                    onClick={() =>
                      void handleDownloadOfficialPdf(
                        inv,
                        emailPreview.mode,
                        emailPreview.justPaidAmount
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-600 bg-slate-800/80 px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                  >
                    <Download className="h-3 w-3" /> Download
                  </button>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
                <iframe
                  title="Payment Email Template Preview"
                  srcDoc={previewHtml}
                  sandbox=""
                  className="h-[520px] w-full border-0 bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => setEmailPreview(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => void handleConfirmSendPaymentEmail()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-50 ${
                    emailPreview.mode === "receipt"
                      ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                      : emailPreview.isResend
                        ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                        : "bg-sky-400 text-[#04121c] hover:bg-sky-300"
                  }`}
                >
                  {emailPreview.isResend ? (
                    <RefreshCw className="h-3.5 w-3.5" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {sendingEmail
                    ? "Sending…"
                    : emailPreview.mode === "receipt"
                      ? "Confirm & Send Receipt"
                      : emailPreview.isResend
                        ? "Confirm & Resend Invoice"
                        : "Confirm & Send Invoice"}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>
      {/* Project Payment Control Popup (4 main buttons + Full Balance + Change Plan) */}
      <Modal
        open={Boolean(activeCardProject)}
        onClose={() => {
          if (!busyCardAction) {
            setActiveCardProjectId(null);
            setShowPlanChanger(false);
          }
        }}
        title={
          activeCardProject
            ? `${getProjectDisplayCode(activeCardProject)} — ${activeCardProject.name}`
            : "Project Payments"
        }
        subtitle={
          activeCardProject
            ? `Client: ${activeCardProject.clientName} · Package: ${
                getPackageOption(activeCardProject.packageType)?.name ?? "Custom"
              }`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {activeCardProject && (() => {
          const p = activeCardProject;
          const splits = computePaymentSplit(p.totalBudget);
          const thresholds = [splits[0], splits[0] + splits[1], p.totalBudget];
          const devPaid = getProjectDevPaid(p.id, invoices);
          const devRem = Math.max(0, p.totalBudget - devPaid);
          const planInfo = getProjectPlanStatus(p);
          const planPaidTotal = getProjectPlanPaid(p, invoices);
          const allDevPaid = devRem <= 0;
          return (
            <div className="space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-[#060d1a] p-3">
                  <p className="text-[10px] text-slate-400 uppercase">Dev Budget</p>
                  <p className="mt-0.5 text-sm font-bold text-white tabular-nums">
                    {formatLKR(p.totalBudget)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <p className="text-[10px] text-emerald-300 uppercase">Dev Paid</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-300 tabular-nums">
                    {formatLKR(devPaid)}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                  <p className="text-[10px] text-amber-300 uppercase">Dev Remaining</p>
                  <p className="mt-0.5 text-sm font-bold text-amber-300 tabular-nums">
                    {p.isFree ? "FREE" : allDevPaid ? "PAID IN FULL" : formatLKR(devRem)}
                  </p>
                </div>
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
                  <p className="text-[10px] text-violet-300 uppercase">Plan Paid</p>
                  <p className="mt-0.5 text-sm font-bold text-violet-200 tabular-nums">
                    {formatLKR(planPaidTotal)}
                  </p>
                </div>
              </div>

              {/* 4 Main Action Buttons */}
              <div className="grid gap-3 sm:grid-cols-2">
                {PAYMENT_SPLIT_STEPS.map((st, idx) => {
                  const isPaid = !p.isFree && p.totalBudget > 0 && devPaid >= thresholds[idx];
                  const prevThresh = idx === 0 ? 0 : thresholds[idx - 1];
                  const paidOnStep = Math.max(0, Math.min(splits[idx], devPaid - prevThresh));
                  const stepDue = Math.max(0, splits[idx] - paidOnStep);
                  const isFinal = idx === 2;
                  return (
                    <button
                      key={st.title}
                      type="button"
                      disabled={!canEdit || busyCardAction || Boolean(p.isFree) || isPaid || allDevPaid}
                      onClick={() => void handleCardDevPayment(p, stepDue, st.title)}
                      className={`flex flex-col rounded-xl border p-4 text-left transition disabled:cursor-not-allowed ${
                        isPaid
                          ? "border-emerald-500/40 bg-emerald-500/15 opacity-90"
                          : isFinal
                            ? "cursor-pointer border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-45"
                            : "cursor-pointer border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-45"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-extrabold uppercase ${
                            isPaid
                              ? "text-emerald-300"
                              : isFinal
                                ? "text-amber-300"
                                : "text-sky-300"
                          }`}
                        >
                          {st.percent}% · {isFinal ? "Completes Project" : `Step ${idx + 1}`}
                        </span>
                        {isPaid && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                            <CheckCircle2 className="h-3 w-3" /> PAID
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-lg font-extrabold text-white tabular-nums">
                        {formatLKR(isPaid ? splits[idx] : stepDue)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-300">
                        {st.title.replace(/\s*\(\d+%\)$/, "")} — {st.desc}
                      </p>
                    </button>
                  );
                })}

                {/* 4th Main Button: Pay Hosting / Maintenance Plan (Disabled when No Plan!) */}
                <button
                  type="button"
                  disabled={!canEdit || busyCardAction || !planInfo.hasPlan}
                  onClick={() => void handleCardPlanPayment(p)}
                  className={`flex flex-col rounded-xl border p-4 text-left transition ${
                    planInfo.hasPlan
                      ? planInfo.status === "overdue"
                        ? "cursor-pointer border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25"
                        : "cursor-pointer border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25"
                      : "cursor-not-allowed border-slate-700 bg-slate-800/40 opacity-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-extrabold uppercase ${
                        planInfo.hasPlan
                          ? planInfo.status === "overdue"
                            ? "text-rose-300"
                            : "text-emerald-300"
                          : "text-slate-400"
                      }`}
                    >
                      {planInfo.hasPlan
                        ? planInfo.billingCycle === "yearly"
                          ? "Pay Yearly Plan"
                          : "Pay Monthly Plan"
                        : "Plan Payment Locked"}
                    </span>
                    {planInfo.hasPlan && (
                      <span className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                        {planInfo.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-lg font-extrabold text-white tabular-nums">
                    {planInfo.hasPlan
                      ? `${formatLKR(planInfo.recurringFee)} / ${
                          planInfo.billingCycle === "yearly" ? "yr" : "mo"
                        }`
                      : "No Plan Selected"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    {planInfo.hasPlan
                      ? `Next due: ${formatDate(planInfo.nextDueDate ?? undefined)} · ${planInfo.option?.name ?? ""}`
                      : "Click Change Plan below to assign a monthly or yearly plan."}
                  </p>
                </button>
              </div>

              {/* 2 Extra Buttons in Distinct Colors: Full Balance (Dev Only) + Change Plan */}
              <div className="grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!canEdit || busyCardAction || allDevPaid}
                  onClick={() =>
                    void handleCardDevPayment(p, devRem, "Full Project Balance (Dev Only)")
                  }
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-400 px-4 py-3 text-xs font-extrabold text-slate-950 transition hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CreditCard className="h-4 w-4" />
                  {p.isFree
                    ? "Free Project (No Dev Fee)"
                    : allDevPaid
                      ? "Full Balance Paid ✓"
                      : `Full Balance (Dev Only) · ${formatLKR(devRem)}`}
                </button>
                <button
                  type="button"
                  disabled={!canEdit || busyCardAction}
                  onClick={() => setShowPlanChanger((v) => !v)}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-violet-400 disabled:opacity-40"
                >
                  <Repeat className="h-4 w-4" />
                  Change Plan
                </button>
              </div>

              {/* Inline Change Plan Selector */}
              {showPlanChanger && (
                <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 p-4 space-y-3">
                  <label className="block text-xs font-semibold text-violet-200">
                    Select New Hosting / Maintenance Plan
                  </label>
                  <select
                    value={selectedNewPlan}
                    onChange={(e) => setSelectedNewPlan(e.target.value as HostingPlanId)}
                    className="w-full rounded-xl border border-violet-500/40 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-violet-400 focus:outline-none"
                  >
                    {HOSTING_PLANS.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.shortLabel}
                      </option>
                    ))}
                  </select>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPlanChanger(false)}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyCardAction}
                      onClick={() => void handleSaveChangedPlan(p)}
                      className="cursor-pointer rounded-lg bg-violet-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-violet-400 disabled:opacity-50"
                    >
                      Save Plan
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
      {/* In-App Official Invoice / Receipt PDF Preview Modal */}
      <Modal
        open={Boolean(pdfPreview)}
        onClose={closePdfPreview}
        title={pdfPreview ? `Official PDF Preview · ${pdfPreview.filename}` : "PDF Preview"}
        maxWidthClass="max-w-4xl"
      >
        {pdfPreview && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
              <iframe
                title={pdfPreview.filename}
                src={pdfPreview.url}
                className="h-[70vh] w-full border-0 bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={closePdfPreview}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Close
              </button>
              <a
                href={pdfPreview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <Eye className="h-3.5 w-3.5" /> Open in New Tab
              </a>
              <a
                href={pdfPreview.url}
                download={pdfPreview.filename}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </a>
            </div>
          </div>
        )}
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
