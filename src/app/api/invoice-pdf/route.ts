import { NextResponse } from "next/server";
import { generateInvoicePdf, type InvoicePdfInput } from "@/lib/invoice-pdf";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<InvoicePdfInput>;
    const invoiceNumber = (body.invoiceNumber ?? "").trim();
    if (!invoiceNumber) {
      return NextResponse.json({ ok: false, error: "Invoice number is required." }, { status: 400 });
    }
    const mode = body.mode === "receipt" ? "receipt" : "invoice";
    const pdfBytes = await generateInvoicePdf({
      mode,
      invoiceNumber,
      clientName: (body.clientName ?? "").trim() || "Client",
      projectName: body.projectName?.trim() || undefined,
      projectCode: body.projectCode?.trim() || undefined,
      issueDate: body.issueDate ?? new Date().toISOString().slice(0, 10),
      dueDate: body.dueDate ?? new Date().toISOString().slice(0, 10),
      paymentDate: body.paymentDate,
      items: Array.isArray(body.items) ? body.items : [],
      subtotal: Number(body.subtotal) || Number(body.total) || 0,
      tax: Number(body.tax) || 0,
      total: Number(body.total) || 0,
      amountPaid: Number(body.amountPaid) || 0,
      justPaidAmount: Number(body.justPaidAmount) || undefined,
      projectTotalBudget:
        typeof body.projectTotalBudget === "number" ? body.projectTotalBudget : undefined,
      projectTotalPaid:
        typeof body.projectTotalPaid === "number" ? body.projectTotalPaid : undefined,
      notes: body.notes?.trim() || undefined,
    });

    const safeFile = `${mode === "receipt" ? "Receipt" : "Invoice"}-${invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFile}"`,
      },
    });
  } catch (err) {
    console.error("Invoice PDF generation error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { ok: false, error: "Failed to generate PDF invoice." },
      { status: 500 }
    );
  }
}
