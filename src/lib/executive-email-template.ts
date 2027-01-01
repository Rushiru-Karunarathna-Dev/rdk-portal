import { formatDate } from "./format";

export interface ShareHighlight {
  holderName: string;
  percentage: number;
  shareCount?: number;
  certificateNo?: string;
  effectiveDate: string;
}

export interface ExecutiveEmailInput {
  greeting?: string;
  subject: string;
  body: string;
  senderName?: string;
  senderRole?: string;
  senderEmail?: string;
  shareHighlight?: ShareHighlight;
  logoSrc?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function buildExecutiveEmailText(input: ExecutiveEmailInput): string {
  const share = input.shareHighlight;
  const senderLine = [
    input.senderName?.trim() || "RDK Software",
    input.senderRole?.trim() || null,
  ]
    .filter(Boolean)
    .join(" — ");
  const hasSenderEmail = Boolean(input.senderEmail && input.senderEmail.trim());

  const lines = [
    "RDK SOFTWARE (PVT) LTD",
    "Software Development & IT Solutions",
    "No 121/5, Karewa, Karandeniya, Sri Lanka",
    "Tel: +94 914 923 812 | +94 74 382 1072 | Email: info.rdksoftware@gmail.com",
    "--------------------------------------------------",
    "",
    input.greeting || "Dear Valued Partner,",
    "",
    input.body.trim(),
    share
      ? [
          "",
          "Official Share Allocation Summary:",
          `- Shareholder: ${share.holderName}`,
          `- Equity Ownership: ${share.percentage}%`,
          share.shareCount ? `- Ordinary Shares: ${share.shareCount.toLocaleString()}` : null,
          share.certificateNo ? `- Certificate #: ${share.certificateNo}` : null,
          `- Effective Date: ${formatDate(share.effectiveDate)}`,
        ]
          .filter((l): l is string => l !== null)
          .join("\n")
      : null,
    "",
    "--------------------------------------------------",
    `Sent by: ${senderLine}`,
    hasSenderEmail ? `Email: ${input.senderEmail!.trim()}` : null,
    "--------------------------------------------------",
    "RDK SOFTWARE (PVT) LTD | www.rdksoftware.com | info.rdksoftware@gmail.com | +94 914 923 812",
  ];
  return lines.filter((l): l is string => l !== null).join("\n");
}

/**
 * Official RDK Software corporate letterhead email template for:
 * - Company Shares Congratulations
 * - Bulk Client Broadcasts (CEO & Directors)
 * - CEO-Only Internal Team Emails
 *
 * Shows ONLY the individual sender (name, role, and email if available) — never lists all leaders.
 * Uses the real RDK Software logo, blue/silver letterhead header & footer bars, and NO signature.
 */
export function buildExecutiveEmailHtml(input: ExecutiveEmailInput): string {
  const share = input.shareHighlight;
  const logoSrc = input.logoSrc || "cid:rdk-letterhead-logo";
  const senderName = input.senderName?.trim() || "RDK Software";
  const senderRole = input.senderRole?.trim() || "";
  const senderEmail = input.senderEmail?.trim() || "";

  const paragraphs = input.body
    .trim()
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#1e293b;white-space:pre-line;">${escapeHtml(p.trim())}</p>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(input.subject)}</title>
  </head>
  <body style="margin:0;padding:20px 10px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;overflow:hidden;">
      <!-- Official Corporate Letterhead Header -->
      <tr>
        <td style="padding:22px 26px 18px;background:#ffffff;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="vertical-align:middle;width:44%;">
                <img src="${escapeHtml(logoSrc)}" alt="RDK Software" width="160" style="display:block;width:160px;max-width:100%;height:auto;border:0;" />
              </td>
              <td style="vertical-align:middle;text-align:right;width:56%;padding-left:12px;">
                <div style="font-size:16px;font-weight:800;letter-spacing:0.01em;color:#0e2744;line-height:1.2;">RDK SOFTWARE (PVT) LTD</div>
                <div style="font-size:11px;color:#334155;margin-top:2px;">Software Development &amp; IT Solutions</div>
                <div style="font-size:10px;color:#475569;margin-top:6px;line-height:1.45;">
                  No 121/5, Karewa, Karandeniya, Sri Lanka<br />
                  Tel: +94 914 923 812 &nbsp;|&nbsp; +94 74 382 1072<br />
                  Email: info.rdksoftware@gmail.com &nbsp;|&nbsp; Web: www.rdksoftware.com
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Corporate Blue / Navy / Silver Ribbon Bar -->
      <tr>
        <td style="padding:0;line-height:0;font-size:0;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="width:55%;height:3px;background:#0e2744;">&nbsp;</td>
              <td style="width:45%;height:3px;background:#adb8c2;">&nbsp;</td>
            </tr>
            <tr>
              <td style="width:55%;height:6px;background:#16699b;">&nbsp;</td>
              <td style="width:45%;height:6px;background:#0e2744;">&nbsp;</td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Message Body (NO signature block) -->
      <tr>
        <td style="padding:28px 30px 24px;background:#ffffff;">
          ${input.greeting ? `<p style="margin:0 0 14px;font-size:15px;font-weight:700;color:#0e2744;">${escapeHtml(input.greeting)}</p>` : ""}
          ${paragraphs}

          ${
            share
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 8px;background:#f8fafc;border:1px solid #cbd5e1;overflow:hidden;">
                   <tr>
                     <td style="padding:9px 16px;background:#16699b;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                       Official Share Allocation Summary
                     </td>
                   </tr>
                   <tr>
                     <td style="padding:14px 18px;">
                       <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;">
                         <tr>
                           <td style="padding:4px 0;color:#475569;">Shareholder</td>
                           <td style="padding:4px 0;font-weight:700;color:#0e2744;text-align:right;">${escapeHtml(share.holderName)}</td>
                         </tr>
                         <tr>
                           <td style="padding:4px 0;color:#475569;">Equity Ownership</td>
                           <td style="padding:4px 0;font-size:15px;font-weight:800;color:#16699b;text-align:right;">${share.percentage}%</td>
                         </tr>
                         ${share.shareCount ? `<tr><td style="padding:4px 0;color:#475569;">Ordinary Shares</td><td style="padding:4px 0;font-weight:600;color:#0e2744;text-align:right;">${share.shareCount.toLocaleString()}</td></tr>` : ""}
                         ${share.certificateNo ? `<tr><td style="padding:4px 0;color:#475569;">Certificate #</td><td style="padding:4px 0;font-family:ui-monospace,monospace;font-weight:600;color:#0e2744;text-align:right;">${escapeHtml(share.certificateNo)}</td></tr>` : ""}
                         <tr>
                           <td style="padding:4px 0;color:#475569;">Effective Date</td>
                           <td style="padding:4px 0;color:#0e2744;text-align:right;">${escapeHtml(formatDate(share.effectiveDate))}</td>
                         </tr>
                       </table>
                     </td>
                   </tr>
                 </table>`
              : ""
          }
        </td>
      </tr>

      <!-- Sender-Only Info (never lists all directors/CEO) -->
      <tr>
        <td style="padding:14px 30px 18px;border-top:1px solid #e2e8f0;background:#f8fafc;">
          <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:0.08em;color:#64748b;text-transform:uppercase;">
            Sent By
          </p>
          <p style="margin:4px 0 0;font-size:13px;color:#0e2744;font-weight:700;">
            ${escapeHtml(senderName)}${
              senderRole
                ? ` <span style="font-weight:500;color:#475569;">&middot; ${escapeHtml(senderRole)}</span>`
                : ""
            }
          </p>
          ${
            senderEmail
              ? `<p style="margin:2px 0 0;font-size:12px;">
                   <a href="mailto:${escapeHtml(senderEmail)}" style="color:#16699b;text-decoration:none;">${escapeHtml(senderEmail)}</a>
                 </p>`
              : ""
          }
        </td>
      </tr>

      <!-- Official Corporate Letterhead Footer Bar -->
      <tr>
        <td style="padding:0;line-height:0;font-size:0;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="width:55%;height:3px;background:#adb8c2;">&nbsp;</td>
              <td style="width:45%;height:3px;background:#0e2744;">&nbsp;</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:11px 20px;background:#16699b;text-align:center;font-size:10.5px;color:#ffffff;letter-spacing:0.02em;">
          RDK SOFTWARE (PVT) LTD &nbsp;&middot;&nbsp;
          <a href="https://rdksoftware.com" style="color:#ffffff;text-decoration:none;">www.rdksoftware.com</a>
          &nbsp;&middot;&nbsp; info.rdksoftware@gmail.com &nbsp;&middot;&nbsp; +94 914 923 812
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
