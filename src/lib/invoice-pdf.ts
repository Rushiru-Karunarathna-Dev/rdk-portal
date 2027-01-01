import fs from "fs/promises";
import path from "path";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { formatDate, formatLKR } from "./format";
import type { InvoiceItem } from "./types";

export interface InvoicePdfInput {
  mode: "invoice" | "receipt";
  invoiceNumber: string;
  clientName: string;
  projectName?: string;
  projectCode?: string;
  issueDate: string;
  dueDate: string;
  paymentDate?: string;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  justPaidAmount?: number;
  projectTotalBudget?: number;
  projectTotalPaid?: number;
  notes?: string;
}

const LETTERHEAD = {
  company: "RDK SOFTWARE (PVT) LTD",
  tagline: "Software Development & IT Solutions",
  address: "No 121/5, Karewa, Karandeniya, Sri Lanka",
  phones: "+94 914 923 812  |  +94 74 382 1072",
  email: "info.rdksoftware@gmail.com",
  web: "www.rdksoftware.com",
  primaryPhone: "+94 914 923 812",
} as const;

function safeText(input: string | undefined | null): string {
  return String(input ?? "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2212/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00D7/g, "x")
    .replace(/[\u2022\u00B7]/g, "|")
    .replace(/\u2192/g, "->")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const words = safeText(text).split(" ").filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Generates an official A4 corporate letterhead invoice / receipt PDF matching
 * the RDK Software letterhead (logo left, company details right, angled blue/silver
 * ribbon, blue-header table, Total Due blue bar, NO signature, blue bottom bar).
 */
export async function generateInvoicePdf(input: InvoicePdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const pageWidth = 595.28; // A4 pt
  const pageHeight = 841.89; // A4 pt
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Embed real RDK logo (converted from src/rdk-logo.webp -> public/email/rdk-letterhead-logo.png)
  const logoPath = path.join(process.cwd(), "public", "email", "rdk-letterhead-logo.png");
  const logoBytes = await fs.readFile(logoPath).catch(() => null);
  const logoImg = logoBytes ? await pdfDoc.embedPng(logoBytes).catch(() => null) : null;

  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  // Corporate letterhead palette
  const deepNavy = rgb(0.06, 0.15, 0.27); // #0e2744
  const brandBlue = rgb(0.09, 0.41, 0.61); // #16699b
  const silver = rgb(0.68, 0.72, 0.76); // #adb8c2
  const darkText = rgb(0.11, 0.16, 0.23);
  const slate = rgb(0.28, 0.34, 0.41);
  const border = rgb(0.8, 0.84, 0.88);
  const stripeBg = rgb(0.95, 0.96, 0.98);
  const green = rgb(0.08, 0.5, 0.24);
  const amber = rgb(0.71, 0.33, 0.04);
  const amberBg = rgb(1.0, 0.98, 0.92);
  const amberBorder = rgb(0.98, 0.8, 0.27);
  const white = rgb(1, 1, 1);

  // Full white page background
  page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: white });

  // ── 1. Corporate Letterhead Header ─────────────────────────────────────────
  const headerTopY = pageHeight - 28;
  if (logoImg) {
    const logoW = 165;
    const logoH = (logoImg.height / logoImg.width) * logoW;
    page.drawImage(logoImg, {
      x: marginX,
      y: headerTopY - logoH + 2,
      width: logoW,
      height: logoH,
    });
  } else {
    page.drawText("RDK SOFTWARE", {
      x: marginX,
      y: headerTopY - 30,
      size: 20,
      font: fontBold,
      color: brandBlue,
    });
  }

  // Company details right-aligned
  const rightX = pageWidth - marginX;
  const drawRight = (txt: string, yPos: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>) => {
    const s = safeText(txt);
    page.drawText(s, { x: rightX - font.widthOfTextAtSize(s, size), y: yPos, size, font, color });
  };
  drawRight(LETTERHEAD.company, headerTopY - 14, 15.5, fontBold, deepNavy);
  drawRight(LETTERHEAD.tagline, headerTopY - 29, 10, fontRegular, slate);
  drawRight(LETTERHEAD.address, headerTopY - 46, 8.5, fontRegular, slate);
  drawRight(`Tel: ${LETTERHEAD.phones}`, headerTopY - 58, 8.5, fontRegular, slate);
  drawRight(`Email: ${LETTERHEAD.email}  |  Web: ${LETTERHEAD.web}`, headerTopY - 70, 8.5, fontRegular, slate);

  // Angled blue + navy + silver ribbon bar across entire width (matches letterhead reference)
  const barY = pageHeight - 122;
  // Left solid blue band
  page.drawRectangle({ x: 0, y: barY, width: pageWidth * 0.56, height: 8, color: brandBlue });
  // Thin navy top accent on left
  page.drawRectangle({ x: 0, y: barY + 8, width: pageWidth * 0.54, height: 2.5, color: deepNavy });
  // Angled connector notch (silver + blue)
  page.drawRectangle({ x: pageWidth * 0.56, y: barY + 2, width: pageWidth * 0.44, height: 4.5, color: silver });
  page.drawRectangle({ x: pageWidth * 0.55, y: barY + 6.5, width: pageWidth * 0.45, height: 4, color: deepNavy });

  // ── 2. Big Title & Meta Section ────────────────────────────────────────────
  const isReceipt = input.mode === "receipt";
  const balance = Math.max(0, input.total - input.amountPaid);
  const isPaidFull = balance <= 0;
  const hasProjectBalance =
    typeof input.projectTotalBudget === "number" &&
    input.projectTotalBudget > 0 &&
    input.projectTotalBudget > input.total;
  const projRemaining = hasProjectBalance
    ? Math.max(0, (input.projectTotalBudget ?? 0) - (input.projectTotalPaid ?? input.amountPaid))
    : 0;

  let y = barY - 38;
  const titleText = isReceipt ? "PAYMENT RECEIPT" : "INVOICE";
  drawRight(titleText, y, 23, fontBold, deepNavy);

  y -= 28;
  // Left: BILL TO
  page.drawText("BILL TO:", { x: marginX, y, size: 9, font: fontBold, color: deepNavy });
  // Right: Invoice No
  const drawMetaPair = (label: string, val: string, yPos: number, valColor = slate) => {
    const full = `${label} ${safeText(val)}`;
    const lW = fontBold.widthOfTextAtSize(`${label} `, 9);
    const vW = fontRegular.widthOfTextAtSize(safeText(val), 9);
    const startX = rightX - (lW + vW);
    page.drawText(`${label} `, { x: startX, y: yPos, size: 9, font: fontBold, color: darkText });
    page.drawText(safeText(val), { x: startX + lW, y: yPos, size: 9, font: fontRegular, color: valColor });
    void full;
  };
  drawMetaPair("Invoice No:", input.invoiceNumber, y, brandBlue);

  y -= 16;
  page.drawText(safeText(input.clientName || "Client"), {
    x: marginX,
    y,
    size: 11.5,
    font: fontBold,
    color: darkText,
  });
  drawMetaPair(
    isReceipt ? "Payment Date:" : "Date:",
    formatDate(isReceipt && input.paymentDate ? input.paymentDate : input.issueDate),
    y
  );

  y -= 14;
  if (input.projectName) {
    page.drawText(
      safeText(`Project: ${input.projectName}${input.projectCode ? ` (${input.projectCode})` : ""}`),
      { x: marginX, y, size: 9, font: fontRegular, color: slate }
    );
  }
  if (!isReceipt) {
    drawMetaPair("Due Date:", formatDate(input.dueDate), y, amber);
  } else if (input.justPaidAmount && input.justPaidAmount > 0) {
    drawMetaPair("Paid Now:", formatLKR(input.justPaidAmount), y, green);
  }

  y -= 14;
  const statusStr = isReceipt
    ? isPaidFull && !hasProjectBalance
      ? "PAID IN FULL"
      : "PARTIAL PAYMENT"
    : isPaidFull
      ? "PAID IN FULL"
      : input.amountPaid > 0
        ? "PARTIAL"
        : "DUE";
  drawMetaPair("Status:", statusStr, y, isPaidFull && !hasProjectBalance ? green : amber);

  y -= 24;

  // ── 3. Corporate Blue-Header Line Items Table ──────────────────────────────
  const colNoX = marginX;
  const colNoW = 34;
  const colDescX = colNoX + colNoW;
  const colDescW = contentWidth - colNoW - 48 - 98 - 98;
  const colQtyX = colDescX + colDescW;
  const colQtyW = 48;
  const colUnitX = colQtyX + colQtyW;
  const colUnitW = 98;
  const colTotalX = colUnitX + colUnitW;
  const colTotalW = 98;

  const headerH = 24;
  page.drawRectangle({
    x: marginX,
    y: y - headerH,
    width: contentWidth,
    height: headerH,
    color: brandBlue,
  });

  const drawCellCenter = (txt: string, x: number, w: number, yPos: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>) => {
    const s = safeText(txt);
    page.drawText(s, { x: x + (w - font.widthOfTextAtSize(s, size)) / 2, y: yPos, size, font, color });
  };
  const drawCellRight = (txt: string, x: number, w: number, yPos: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>) => {
    const s = safeText(txt);
    page.drawText(s, { x: x + w - 8 - font.widthOfTextAtSize(s, size), y: yPos, size, font, color });
  };

  drawCellCenter("No.", colNoX, colNoW, y - 15, 9, fontBold, white);
  page.drawText("Description", { x: colDescX + 8, y: y - 15, size: 9, font: fontBold, color: white });
  drawCellCenter("Qty", colQtyX, colQtyW, y - 15, 9, fontBold, white);
  drawCellRight("Unit Price (LKR)", colUnitX, colUnitW, y - 15, 9, fontBold, white);
  drawCellRight("Total (LKR)", colTotalX, colTotalW, y - 15, 9, fontBold, white);

  y -= headerH;

  const footerBarH = 30;
  const minContentY = footerBarH + 120;
  for (let i = 0; i < input.items.length; i++) {
    const it = input.items[i];
    const wrapped = wrapLines(it.description || "Item", fontRegular, 9, colDescW - 16);
    const rowH = Math.max(24, wrapped.length * 12 + 12);
    if (y - rowH < minContentY) break;

    page.drawRectangle({
      x: marginX,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      color: i % 2 === 1 ? stripeBg : white,
      borderColor: border,
      borderWidth: 0.5,
    });

    // Subtle vertical column dividers
    [colDescX, colQtyX, colUnitX, colTotalX].forEach((vx) => {
      page.drawLine({
        start: { x: vx, y },
        end: { x: vx, y: y - rowH },
        thickness: 0.4,
        color: border,
      });
    });

    drawCellCenter(String(i + 1), colNoX, colNoW, y - 15, 9, fontRegular, slate);
    wrapped.forEach((line, li) => {
      page.drawText(line, {
        x: colDescX + 8,
        y: y - 15 - li * 12,
        size: 9,
        font: fontRegular,
        color: darkText,
      });
    });
    drawCellCenter(String(it.quantity ?? 1), colQtyX, colQtyW, y - 15, 9, fontRegular, slate);
    drawCellRight(formatLKR(it.unitPrice).replace(/^LKR\s*/, ""), colUnitX, colUnitW, y - 15, 9, fontRegular, slate);
    drawCellRight(
      formatLKR((it.quantity ?? 1) * (it.unitPrice ?? 0)).replace(/^LKR\s*/, ""),
      colTotalX,
      colTotalW,
      y - 15,
      9,
      fontBold,
      darkText
    );
    y -= rowH;
  }

  // ── 4. Right-aligned Totals Stacked Directly Under Table (matches reference) ──
  const totLabelX = colUnitX;
  const totLabelW = colUnitW;
  const totValX = colTotalX;
  const totValW = colTotalW;

  const drawTotalRow = (
    label: string,
    val: string,
    opts?: { fill?: ReturnType<typeof rgb>; textColor?: ReturnType<typeof rgb>; bold?: boolean; h?: number }
  ) => {
    const h = opts?.h ?? 22;
    page.drawRectangle({
      x: totLabelX,
      y: y - h,
      width: totLabelW + totValW,
      height: h,
      color: opts?.fill ?? white,
      borderColor: opts?.fill === brandBlue ? brandBlue : border,
      borderWidth: 0.5,
    });
    const f = opts?.bold ? fontBold : fontRegular;
    const c = opts?.textColor ?? darkText;
    drawCellRight(label, totLabelX, totLabelW, y - h + 7, opts?.bold ? 9.5 : 9, f, c);
    drawCellRight(val, totValX, totValW, y - h + 7, opts?.bold ? 9.5 : 9, f, c);
    y -= h;
  };

  drawTotalRow("Subtotal", formatLKR(input.subtotal));
  if (input.tax > 0) drawTotalRow("Tax", formatLKR(input.tax));
  if (input.amountPaid > 0) {
    drawTotalRow("Total Invoice", formatLKR(input.total), { fill: stripeBg, bold: true });
    drawTotalRow("Amount Paid", formatLKR(input.amountPaid), { textColor: green, bold: true });
  }
  drawTotalRow(
    isPaidFull ? "Paid in Full" : "Total Due",
    isPaidFull ? "LKR 0" : formatLKR(balance),
    { fill: brandBlue, textColor: white, bold: true, h: 26 }
  );

  y -= 20;

  // ── 5. Full Project Payment Summary (when partial invoice of larger project) ──
  if (hasProjectBalance && y - 62 > footerBarH + 75) {
    const boxH = 56;
    page.drawRectangle({
      x: marginX,
      y: y - boxH,
      width: contentWidth,
      height: boxH,
      color: amberBg,
      borderColor: amberBorder,
      borderWidth: 0.8,
    });
    page.drawText("FULL PROJECT PAYMENT SUMMARY", {
      x: marginX + 12,
      y: y - 15,
      size: 8,
      font: fontBold,
      color: amber,
    });
    page.drawText(`Total Project Value: ${safeText(formatLKR(input.projectTotalBudget ?? 0))}`, {
      x: marginX + 12,
      y: y - 30,
      size: 8.5,
      font: fontBold,
      color: darkText,
    });
    page.drawText(`Total Paid So Far: ${safeText(formatLKR(input.projectTotalPaid ?? input.amountPaid))}`, {
      x: marginX + 210,
      y: y - 30,
      size: 8.5,
      font: fontBold,
      color: green,
    });
    const remStr = `Remaining Due: ${projRemaining <= 0 ? "LKR 0 (PAID)" : safeText(formatLKR(projRemaining))}`;
    drawRight(remStr, y - 46, 9.5, fontBold, projRemaining <= 0 ? green : amber);
    y -= boxH + 18;
  }

  // Divider above Payment Information (NO signature block per user instruction!)
  page.drawLine({
    start: { x: marginX, y },
    end: { x: pageWidth - marginX, y },
    thickness: 0.6,
    color: border,
  });
  y -= 18;

  // ── 6. Payment Information / Notes (full width; NO signature!) ────────────
  if (input.notes && input.notes.trim() && y - 40 > footerBarH + 45) {
    page.drawText("PAYMENT INFORMATION / NOTES", {
      x: marginX,
      y,
      size: 9,
      font: fontBold,
      color: deepNavy,
    });
    y -= 15;
    const noteLines = wrapLines(input.notes, fontRegular, 9, contentWidth).slice(0, 5);
    noteLines.forEach((line) => {
      page.drawText(line, { x: marginX, y, size: 9, font: fontRegular, color: slate });
      y -= 13;
    });
  }

  // Centered closing thank-you line (matches letterhead reference)
  const thanks = "THANK YOU FOR YOUR BUSINESS!";
  const tw = fontBold.widthOfTextAtSize(thanks, 10.5);
  page.drawText(thanks, {
    x: (pageWidth - tw) / 2,
    y: footerBarH + 26,
    size: 10.5,
    font: fontBold,
    color: deepNavy,
  });

  // ── 7. Corporate Letterhead Footer Bar (matches reference edge-to-edge) ────
  page.drawRectangle({ x: 0, y: footerBarH, width: pageWidth * 0.56, height: 3, color: silver });
  page.drawRectangle({ x: pageWidth * 0.56, y: footerBarH, width: pageWidth * 0.44, height: 3, color: deepNavy });
  page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: footerBarH, color: brandBlue });

  const footerText = `${LETTERHEAD.company}  |  ${LETTERHEAD.web}  |  ${LETTERHEAD.email}  |  ${LETTERHEAD.primaryPhone}  |  Page 1 of 1`;
  const fw = fontRegular.widthOfTextAtSize(footerText, 8);
  page.drawText(footerText, {
    x: (pageWidth - fw) / 2,
    y: 11.5,
    size: 8,
    font: fontRegular,
    color: white,
  });

  return pdfDoc.save();
}
