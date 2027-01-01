import { formatDate, formatLKR } from "./format";
import { COMPANY_INFO } from "./rbac";
import type { InvoiceItem } from "./types";

export type PaymentEmailMode = "invoice" | "receipt";

export interface PaymentEmailTemplateInput {
  mode: PaymentEmailMode;
  invoiceNumber: string;
  clientName: string;
  projectName?: string;
  projectCode?: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  /** Only for mode="receipt": the payment amount just recorded */
  justPaidAmount?: number;
  /** Optional payment date for receipts */
  paymentDate?: string;
  /** Full project budget & total paid across project (so client always sees remaining project balance) */
  projectTotalBudget?: number;
  projectTotalPaid?: number;
  notes?: string;
  trackerUrl?: string;
  headerImageSrc: string;
  footerImageSrc: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function buildPaymentEmailSubject(
  mode: PaymentEmailMode,
  invoiceNumber: string,
  total: number,
  justPaidAmount?: number
): string {
  if (mode === "receipt") {
    const paid = typeof justPaidAmount === "number" && justPaidAmount > 0 ? justPaidAmount : total;
    return `Payment Receipt — ${invoiceNumber} (${formatLKR(paid)} Received)`;
  }
  return `Invoice ${invoiceNumber} — Payment Details from RDK Software (${formatLKR(total)})`;
}

export function buildPaymentEmailText(
  input: Omit<PaymentEmailTemplateInput, "headerImageSrc" | "footerImageSrc">
): string {
  const balance = Math.max(0, input.total - input.amountPaid);
  const isPaidFull = balance <= 0;
  const hasProjectBalance =
    typeof input.projectTotalBudget === "number" &&
    input.projectTotalBudget > 0 &&
    input.projectTotalBudget > input.total;
  const projRemaining = hasProjectBalance
    ? Math.max(0, (input.projectTotalBudget ?? 0) - (input.projectTotalPaid ?? input.amountPaid))
    : 0;

  const lines = [
    `Dear ${input.clientName},`,
    "",
    input.mode === "receipt"
      ? `Thank you! We have received your payment of ${formatLKR(input.justPaidAmount || input.amountPaid)} for Invoice ${input.invoiceNumber}${input.projectName ? ` (${input.projectName})` : ""}.`
      : `Please find the details for Invoice ${input.invoiceNumber}${input.projectName ? ` (${input.projectName})` : ""} from ${COMPANY_INFO.brandName}.`,
    "",
    `Invoice #: ${input.invoiceNumber}`,
    input.projectCode ? `Project ID: ${input.projectCode}` : null,
    input.mode === "receipt" && input.paymentDate
      ? `Payment Date: ${formatDate(input.paymentDate)}`
      : `Issue Date: ${formatDate(input.issueDate)}`,
    input.mode === "invoice" ? `Due Date: ${formatDate(input.dueDate)}` : null,
    `Invoice Total: ${formatLKR(input.total)}`,
    `Amount Paid: ${formatLKR(input.amountPaid)}`,
    `Invoice Balance Due: ${formatLKR(balance)} (${isPaidFull ? "PAID IN FULL" : "BALANCE REMAINING"})`,
    hasProjectBalance
      ? `\nFull Project Summary:\n- Total Project Budget: ${formatLKR(input.projectTotalBudget ?? 0)}\n- Total Paid on Project: ${formatLKR(input.projectTotalPaid ?? input.amountPaid)}\n- Remaining Project Balance Due: ${formatLKR(projRemaining)}`
      : null,
    "",
    "Items:",
    ...input.items.map(
      (it) =>
        `- ${it.description} (${it.quantity} x ${formatLKR(it.unitPrice)}) = ${formatLKR(it.quantity * it.unitPrice)}`
    ),
    input.notes ? `\nNotes:\n${input.notes}` : null,
    input.trackerUrl ? `\nTrack live project progress anytime:\n${input.trackerUrl}` : null,
    "",
    "Best regards,",
    `${COMPANY_INFO.brandName} · ${COMPANY_INFO.location}`,
    `Phone: ${COMPANY_INFO.phone} | Email: ${COMPANY_INFO.email}`,
    "",
    "This is an automated application update notification from RDK Software. Please do not reply directly to this email.",
  ];
  return lines.filter((l): l is string => l !== null).join("\n");
}

export function buildPaymentEmailHtml(input: PaymentEmailTemplateInput): string {
  const balance = Math.max(0, input.total - input.amountPaid);
  const isReceipt = input.mode === "receipt";
  const isPaidFull = balance <= 0;

  const hasProjectBalance =
    typeof input.projectTotalBudget === "number" &&
    input.projectTotalBudget > 0 &&
    input.projectTotalBudget > input.total;
  const projectBudget = input.projectTotalBudget ?? 0;
  const projectPaid = input.projectTotalPaid ?? input.amountPaid;
  const projectRemaining = Math.max(0, projectBudget - projectPaid);

  const badgeText = isReceipt
    ? isPaidFull && !hasProjectBalance
      ? "PAYMENT RECEIVED · PAID IN FULL"
      : "PAYMENT RECEIPT · PARTIAL PAYMENT"
    : `INVOICE · ${escapeHtml(input.invoiceNumber)}`;
  const badgeBg = isReceipt ? "#dcfce7" : "#e0f2fe";
  const badgeBorder = isReceipt ? "#86efac" : "#7dd3fc";
  const badgeTextColor = isReceipt ? "#166534" : "#0369a1";

  const headline = isReceipt
    ? "Payment Received — Thank You!"
    : `Invoice ${escapeHtml(input.invoiceNumber)}`;
  const intro = isReceipt
    ? `We have recorded your payment of <strong style="color:#15803d;">${escapeHtml(formatLKR(input.justPaidAmount || input.amountPaid))}</strong> for invoice <strong style="color:#0f172a;">${escapeHtml(input.invoiceNumber)}</strong>${input.projectName ? ` (${escapeHtml(input.projectName)})` : ""}.`
    : `Here are the invoice details for <strong style="color:#0f172a;">${escapeHtml(input.projectName || input.invoiceNumber)}</strong> from <strong style="color:#0f172a;">${escapeHtml(COMPANY_INFO.brandName)}</strong>.`;

  const rowsHtml = input.items
    .map(
      (it) => `<tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#1e293b;">${escapeHtml(it.description)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;text-align:right;">${it.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#0f172a;text-align:right;white-space:nowrap;">${escapeHtml(formatLKR(it.quantity * it.unitPrice))}</td>
      </tr>`
    )
    .join("");

  const safeHeader = escapeHtml(input.headerImageSrc);
  const safeFooter = escapeHtml(input.footerImageSrc);
  const safeTracker = input.trackerUrl ? escapeHtml(input.trackerUrl) : "";

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(input.invoiceNumber)} — ${escapeHtml(COMPANY_INFO.brandName)}</title>
  </head>
  <body style="margin:0;padding:20px 10px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
      <!-- Official Header Banner -->
      <tr>
        <td style="padding:0;background:#010612;line-height:0;">
          <img src="${safeHeader}" alt="RDK Software — Automated Notifications" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
        </td>
      </tr>

      <!-- Badge & Headline -->
      <tr>
        <td style="padding:26px 28px 8px;background:#ffffff;">
          <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:${badgeBg};border:1px solid ${badgeBorder};font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;letter-spacing:0.04em;color:${badgeTextColor};">
            ${badgeText}
          </div>
          <h1 style="margin:12px 0 0;font-size:23px;line-height:1.25;font-weight:800;color:#0f172a;">${headline}</h1>
        </td>
      </tr>

      <tr>
        <td style="padding:10px 28px 26px;background:#ffffff;">
          <p style="margin:0 0 12px;font-size:15px;color:#0f172a;">Dear <strong>${escapeHtml(input.clientName || "Client")}</strong>,</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#334155;">${intro}</p>

          <!-- Summary Card -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;margin-bottom:18px;">
            <tr>
              <td style="padding:16px 20px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:3px 0;font-size:12px;color:#64748b;">Invoice Number</td>
                    <td style="padding:3px 0;font-size:13px;font-weight:700;color:#0f172a;text-align:right;font-family:ui-monospace,monospace;">${escapeHtml(input.invoiceNumber)}</td>
                  </tr>
                  ${
                    input.projectCode
                      ? `<tr><td style="padding:3px 0;font-size:12px;color:#64748b;">Project ID</td><td style="padding:3px 0;font-size:13px;font-weight:600;color:#0369a1;text-align:right;font-family:ui-monospace,monospace;">${escapeHtml(input.projectCode)}</td></tr>`
                      : ""
                  }
                  <tr>
                    <td style="padding:3px 0;font-size:12px;color:#64748b;">${isReceipt && input.paymentDate ? "Payment Date" : "Issue Date"}</td>
                    <td style="padding:3px 0;font-size:13px;color:#1e293b;text-align:right;">${escapeHtml(formatDate(isReceipt && input.paymentDate ? input.paymentDate : input.issueDate))}</td>
                  </tr>
                  ${
                    !isReceipt
                      ? `<tr><td style="padding:3px 0;font-size:12px;color:#64748b;">Due Date</td><td style="padding:3px 0;font-size:13px;font-weight:700;color:#b45309;text-align:right;">${escapeHtml(formatDate(input.dueDate))}</td></tr>`
                      : ""
                  }
                  ${
                    isReceipt && input.justPaidAmount && input.justPaidAmount > 0
                      ? `<tr><td style="padding:8px 0 3px;font-size:13px;color:#15803d;font-weight:700;border-top:1px solid #cbd5e1;">Amount Paid Now</td><td style="padding:8px 0 3px;font-size:18px;font-weight:800;color:#15803d;text-align:right;border-top:1px solid #cbd5e1;">${escapeHtml(formatLKR(input.justPaidAmount))}</td></tr>`
                      : ""
                  }
                </table>
              </td>
            </tr>
          </table>

          <!-- Line Items -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;margin-bottom:18px;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:9px 12px;font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;text-align:left;">Description</th>
                <th style="padding:9px 8px;font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;text-align:right;">Qty</th>
                <th style="padding:9px 12px;font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
            <tfoot>
              ${
                input.tax > 0
                  ? `<tr><td colspan="2" style="padding:7px 12px 2px;font-size:12px;color:#64748b;text-align:right;">Tax</td><td style="padding:7px 12px 2px;font-size:12px;color:#334155;text-align:right;">${escapeHtml(formatLKR(input.tax))}</td></tr>`
                  : ""
              }
              <tr style="background:#f8fafc;">
                <td colspan="2" style="padding:9px 12px 3px;font-size:13px;font-weight:700;color:#0f172a;text-align:right;">Invoice Total</td>
                <td style="padding:9px 12px 3px;font-size:14px;font-weight:800;color:#0f172a;text-align:right;">${escapeHtml(formatLKR(input.total))}</td>
              </tr>
              <tr style="background:#f8fafc;">
                <td colspan="2" style="padding:3px 12px;font-size:12px;color:#15803d;text-align:right;">Amount Paid</td>
                <td style="padding:3px 12px;font-size:12px;font-weight:700;color:#15803d;text-align:right;">${escapeHtml(formatLKR(input.amountPaid))}</td>
              </tr>
              <tr style="background:#f8fafc;">
                <td colspan="2" style="padding:6px 12px 11px;font-size:13px;font-weight:700;color:${isPaidFull ? "#15803d" : "#b45309"};text-align:right;">Balance Due (This Invoice)</td>
                <td style="padding:6px 12px 11px;font-size:15px;font-weight:800;color:${isPaidFull ? "#15803d" : "#b45309"};text-align:right;">${escapeHtml(isPaidFull ? "LKR 0 (PAID)" : formatLKR(balance))}</td>
              </tr>
            </tfoot>
          </table>

          ${
            hasProjectBalance
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;margin-bottom:18px;">
                   <tr>
                     <td style="padding:14px 18px;">
                       <div style="font-size:10px;font-weight:700;letter-spacing:0.07em;color:#b45309;text-transform:uppercase;margin-bottom:8px;">Full Project Payment Summary</div>
                       <table width="100%" cellpadding="0" cellspacing="0" border="0">
                         <tr>
                           <td style="padding:2px 0;font-size:12px;color:#475569;">Total Project Value</td>
                           <td style="padding:2px 0;font-size:13px;font-weight:700;color:#0f172a;text-align:right;">${escapeHtml(formatLKR(projectBudget))}</td>
                         </tr>
                         <tr>
                           <td style="padding:2px 0;font-size:12px;color:#15803d;">Total Paid So Far</td>
                           <td style="padding:2px 0;font-size:13px;font-weight:700;color:#15803d;text-align:right;">${escapeHtml(formatLKR(projectPaid))}</td>
                         </tr>
                         <tr>
                           <td style="padding:6px 0 2px;font-size:13px;font-weight:800;color:#b45309;border-top:1px solid #fde68a;">Remaining Project Balance Due</td>
                           <td style="padding:6px 0 2px;font-size:15px;font-weight:800;color:#b45309;text-align:right;border-top:1px solid #fde68a;">${escapeHtml(projectRemaining <= 0 ? "LKR 0 (PAID IN FULL)" : formatLKR(projectRemaining))}</td>
                         </tr>
                       </table>
                     </td>
                   </tr>
                 </table>`
              : ""
          }

          ${
            input.notes
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;margin-bottom:18px;">
                   <tr>
                     <td style="padding:13px 16px;">
                       <div style="font-size:10px;font-weight:700;letter-spacing:0.07em;color:#0369a1;text-transform:uppercase;margin-bottom:5px;">Notes / Payment Instructions</div>
                       <div style="font-size:13px;line-height:1.6;color:#1e293b;white-space:pre-line;">${escapeHtml(input.notes)}</div>
                     </td>
                   </tr>
                 </table>`
              : ""
          }

          ${
            safeTracker
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 8px;">
                   <tr>
                     <td align="center">
                       <a href="${safeTracker}" style="display:inline-block;padding:13px 28px;border-radius:10px;background:#0284c7;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
                         Track Live Project Progress &rarr;
                       </a>
                     </td>
                   </tr>
                 </table>`
              : ""
          }

          <!-- Red Automated Notification Disclaimer -->
          <p style="margin:22px 0 6px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;font-weight:600;line-height:1.5;color:#dc2626;text-align:center;">
            This is an automated application update notification from RDK Software. Please do not reply directly to this email.
          </p>
          <p style="margin:0;font-size:11px;line-height:1.5;color:#64748b;text-align:center;">
            For questions or bank slip confirmation, please contact <a href="mailto:${escapeHtml(COMPANY_INFO.email)}" style="color:#0284c7;text-decoration:none;">${escapeHtml(COMPANY_INFO.email)}</a>.
          </p>
        </td>
      </tr>

      <!-- Official Footer Banner -->
      <tr>
        <td style="padding:0;background:#010612;line-height:0;">
          <a href="https://rdksoftware.com" style="display:block;text-decoration:none;">
            <img src="${safeFooter}" alt="RDK Software — Your Trusted Technology Partner" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
          </a>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
