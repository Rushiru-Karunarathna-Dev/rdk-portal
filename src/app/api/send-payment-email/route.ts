import path from "path";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { generateInvoicePdf } from "@/lib/invoice-pdf";
import {
  buildPaymentEmailHtml,
  buildPaymentEmailSubject,
  buildPaymentEmailText,
  type PaymentEmailMode,
} from "@/lib/payment-email-template";
import { COMPANY_INFO } from "@/lib/rbac";
import type { InvoiceItem } from "@/lib/types";

interface SendPaymentEmailBody {
  to?: string;
  subject?: string;
  mode?: PaymentEmailMode;
  invoiceNumber?: string;
  clientName?: string;
  projectName?: string;
  projectCode?: string;
  issueDate?: string;
  dueDate?: string;
  items?: InvoiceItem[];
  subtotal?: number;
  tax?: number;
  total?: number;
  amountPaid?: number;
  justPaidAmount?: number;
  paymentDate?: string;
  projectTotalBudget?: number;
  projectTotalPaid?: number;
  notes?: string;
  trackerUrl?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SendPaymentEmailBody;
    const to = (body.to ?? "").trim();
    const mode: PaymentEmailMode = body.mode === "receipt" ? "receipt" : "invoice";
    const invoiceNumber = (body.invoiceNumber ?? "").trim();
    const clientName = (body.clientName ?? "").trim() || "Client";
    const items = Array.isArray(body.items) ? body.items : [];
    const total = Number(body.total) || 0;
    const subtotal = Number(body.subtotal) || total;
    const tax = Number(body.tax) || 0;
    const amountPaid = Number(body.amountPaid) || 0;
    const justPaidAmount = Number(body.justPaidAmount) || undefined;
    const rawTracker = (body.trackerUrl ?? "").trim();
    const trackerUrl = /^https?:\/\//i.test(rawTracker) ? rawTracker : undefined;

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { ok: false, error: "A valid client email address is required." },
        { status: 400 }
      );
    }
    if (!invoiceNumber) {
      return NextResponse.json(
        { ok: false, error: "Invoice number is required." },
        { status: 400 }
      );
    }

    const gmailUser =
      process.env.GMAIL_USER?.trim() || COMPANY_INFO.notificationsEmail;
    const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");

    if (!gmailAppPassword) {
      return NextResponse.json(
        {
          ok: false,
          unconfigured: true,
          error:
            "GMAIL_APP_PASSWORD is not configured in .env.local / Vercel yet. Add it and restart the server, or use Email Draft / WhatsApp.",
        },
        { status: 503 }
      );
    }

    const subject =
      body.subject?.trim() ||
      buildPaymentEmailSubject(mode, invoiceNumber, total, justPaidAmount);

    const payload = {
      mode,
      invoiceNumber,
      clientName,
      projectName: body.projectName?.trim() || undefined,
      projectCode: body.projectCode?.trim() || undefined,
      issueDate: body.issueDate ?? new Date().toISOString().slice(0, 10),
      dueDate: body.dueDate ?? new Date().toISOString().slice(0, 10),
      items,
      subtotal,
      tax,
      total,
      amountPaid,
      justPaidAmount,
      paymentDate: body.paymentDate,
      projectTotalBudget:
        typeof body.projectTotalBudget === "number" ? body.projectTotalBudget : undefined,
      projectTotalPaid:
        typeof body.projectTotalPaid === "number" ? body.projectTotalPaid : undefined,
      notes: body.notes?.trim() || undefined,
      trackerUrl,
    };

    const text = buildPaymentEmailText(payload);
    const html = buildPaymentEmailHtml({
      ...payload,
      headerImageSrc: "cid:rdk-email-header",
      footerImageSrc: "cid:rdk-email-footer",
    });

    const headerPath = path.join(process.cwd(), "public", "email", "email-header.png");
    const footerPath = path.join(process.cwd(), "public", "email", "email-footer.png");

    // Generate official branded A4 PDF with header & footer banners to attach automatically
    const pdfBytes = await generateInvoicePdf({
      mode: payload.mode,
      invoiceNumber: payload.invoiceNumber,
      clientName: payload.clientName,
      projectName: payload.projectName,
      projectCode: payload.projectCode,
      issueDate: payload.issueDate,
      dueDate: payload.dueDate,
      paymentDate: payload.paymentDate,
      items: payload.items,
      subtotal: payload.subtotal,
      tax: payload.tax,
      total: payload.total,
      amountPaid: payload.amountPaid,
      justPaidAmount: payload.justPaidAmount,
      projectTotalBudget: payload.projectTotalBudget,
      projectTotalPaid: payload.projectTotalPaid,
      notes: payload.notes,
    });
    const pdfFilename = `${mode === "receipt" ? "Receipt" : "Invoice"}-${invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    const info = await transporter.sendMail({
      from: `"${COMPANY_INFO.brandName}" <${gmailUser}>`,
      replyTo: COMPANY_INFO.email,
      to,
      subject,
      text,
      html,
      attachments: [
        {
          filename: "email-header.png",
          path: headerPath,
          cid: "rdk-email-header",
        },
        {
          filename: "email-footer.png",
          path: footerPath,
          cid: "rdk-email-footer",
        },
        {
          filename: pdfFilename,
          content: Buffer.from(pdfBytes),
          contentType: "application/pdf",
        },
      ],
    });

    return NextResponse.json({ ok: true, id: info.messageId });
  } catch (err) {
    console.error("Gmail SMTP payment email error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to send payment email via Gmail SMTP. Check GMAIL_USER and GMAIL_APP_PASSWORD.",
      },
      { status: 502 }
    );
  }
}
