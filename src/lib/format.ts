import { COMPANY_INFO } from "./rbac";
import type { Invoice } from "./types";

export function formatLKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `LKR ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d.getDate()).padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTime(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${formatDate(value)}, ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateId(prefix = "id"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function formatPhoneForWhatsApp(raw?: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) return null;
  if (digits.startsWith("0") && digits.length === 10) return `94${digits.slice(1)}`;
  return digits;
}

export function buildInvoiceMessage(inv: Invoice): string {
  const balance = Math.max(0, inv.total - inv.amountPaid);
  const lines = [
    `Hello ${inv.clientName},`,
    "",
    `Invoice ${inv.invoiceNumber} from ${COMPANY_INFO.legalName}:`,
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
    "Thank you,",
    COMPANY_INFO.legalName,
    `${COMPANY_INFO.phoneIntl} | ${COMPANY_INFO.email}`,
  ];
  return lines.filter((l) => l !== null).join("\n");
}
