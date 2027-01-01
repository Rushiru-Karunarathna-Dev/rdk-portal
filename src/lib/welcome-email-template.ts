import { formatDate, formatLKR } from "./format";
import { computePaymentSplit, PAYMENT_SPLIT_STEPS } from "./pricing";
import { COMPANY_INFO } from "./rbac";

export interface WelcomeEmailTemplateInput {
  projectCode: string;
  projectName: string;
  clientName: string;
  packageName: string;
  hostingPlanName: string;
  hostingCycleLabel: string;
  hostingRecurringFee: number;
  projectBudget: number;
  startDate: string;
  targetLaunchDate?: string;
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

export function buildWelcomeEmailSubject(projectCode: string, projectName: string): string {
  return `Welcome to RDK Software — ${projectCode} (${projectName})`;
}

export function buildWelcomeEmailText(
  input: Omit<WelcomeEmailTemplateInput, "headerImageSrc" | "footerImageSrc">
): string {
  const splits = computePaymentSplit(input.projectBudget);
  const lines = [
    `Dear ${input.clientName},`,
    "",
    `Welcome to ${COMPANY_INFO.brandName}! Your project "${input.projectName}" (${input.projectCode}) has been created and confirmed.`,
    "",
    `Package: ${input.packageName}`,
    `Hosting Plan: ${input.hostingPlanName}${input.hostingRecurringFee > 0 ? ` (${formatLKR(input.hostingRecurringFee)} ${input.hostingCycleLabel})` : ""}`,
    `Start Date: ${formatDate(input.startDate)}`,
    input.targetLaunchDate ? `Target Launch: ${formatDate(input.targetLaunchDate)}` : null,
    "",
    `Development Fee: ${formatLKR(input.projectBudget)}`,
    `- 40% Project confirmation: ${formatLKR(splits[0])}`,
    `- 30% Working demo: ${formatLKR(splits[1])}`,
    `- 30% Final approval: ${formatLKR(splits[2])}`,
    input.hostingRecurringFee > 0
      ? `\nHosting / Maintenance Plan: ${formatLKR(input.hostingRecurringFee)} ${input.hostingCycleLabel}`
      : null,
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

export function buildWelcomeEmailHtml(input: WelcomeEmailTemplateInput): string {
  const splits = computePaymentSplit(input.projectBudget);
  const combinedUpfront =
    input.hostingCycleLabel === "per year"
      ? input.projectBudget + input.hostingRecurringFee
      : input.projectBudget;

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Welcome — ${escapeHtml(input.projectCode)}</title>
  </head>
  <body style="margin:0;padding:20px 10px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
      <tr>
        <td style="padding:0;background:#010612;line-height:0;">
          <img src="${escapeHtml(input.headerImageSrc)}" alt="RDK Software — Automated Notifications" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
        </td>
      </tr>
      <tr>
        <td style="padding:26px 28px 8px;background:#ffffff;">
          <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#e0f2fe;border:1px solid #7dd3fc;font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:#0369a1;">
            PROJECT CONFIRMED · ${escapeHtml(input.projectCode)}
          </div>
          <h1 style="margin:12px 0 0;font-size:23px;font-weight:800;color:#0f172a;">${escapeHtml(input.projectName)}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 28px 26px;background:#ffffff;">
          <p style="margin:0 0 12px;font-size:15px;color:#0f172a;">Dear <strong>${escapeHtml(input.clientName)}</strong>,</p>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#334155;">
            Welcome to <strong style="color:#0f172a;">RDK Software</strong>! We are excited to start building your project. Here is a summary of your package, payment schedule, and hosting plan.
          </p>

          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;margin-bottom:18px;">
            <tr>
              <td style="padding:16px 20px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;">
                  <tr><td style="padding:3px 0;color:#64748b;">Package</td><td style="padding:3px 0;font-weight:700;color:#0f172a;text-align:right;">${escapeHtml(input.packageName)}</td></tr>
                  <tr><td style="padding:3px 0;color:#64748b;">Hosting / Maintenance</td><td style="padding:3px 0;font-weight:600;color:#0369a1;text-align:right;">${escapeHtml(input.hostingPlanName)}</td></tr>
                  <tr><td style="padding:3px 0;color:#64748b;">Start Date</td><td style="padding:3px 0;color:#1e293b;text-align:right;">${escapeHtml(formatDate(input.startDate))}</td></tr>
                  ${input.targetLaunchDate ? `<tr><td style="padding:3px 0;color:#64748b;">Target Launch</td><td style="padding:3px 0;font-weight:600;color:#0f172a;text-align:right;">${escapeHtml(formatDate(input.targetLaunchDate))}</td></tr>` : ""}
                </table>
              </td>
            </tr>
          </table>

          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;margin-bottom:18px;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:9px 12px;font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;text-align:left;">Payment Schedule (40% / 30% / 30%)</th>
                <th style="padding:9px 12px;font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${PAYMENT_SPLIT_STEPS.map(
                (st, i) => `<tr>
                  <td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#1e293b;"><strong>${st.percent}%</strong> — ${escapeHtml(st.title.replace(/\s*\(\d+%\)$/, ""))} <span style="color:#64748b;">(${escapeHtml(st.desc)})</span></td>
                  <td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;text-align:right;white-space:nowrap;">${escapeHtml(formatLKR(splits[i]))}</td>
                </tr>`
              ).join("")}
            </tbody>
            <tfoot>
              <tr style="background:#f8fafc;">
                <td style="padding:9px 12px;font-size:13px;font-weight:700;color:#0f172a;">Total Development Fee</td>
                <td style="padding:9px 12px;font-size:14px;font-weight:800;color:#0f172a;text-align:right;">${escapeHtml(formatLKR(input.projectBudget))}</td>
              </tr>
              ${
                input.hostingRecurringFee > 0
                  ? `<tr style="background:#f0f9ff;">
                       <td style="padding:9px 12px;font-size:12px;font-weight:600;color:#0369a1;">Hosting / Maintenance Plan (${escapeHtml(input.hostingCycleLabel)})</td>
                       <td style="padding:9px 12px;font-size:13px;font-weight:700;color:#0369a1;text-align:right;">${escapeHtml(formatLKR(input.hostingRecurringFee))}</td>
                     </tr>`
                  : ""
              }
              ${
                input.hostingCycleLabel === "per year" && input.hostingRecurringFee > 0
                  ? `<tr style="background:#fffbeb;">
                       <td style="padding:9px 12px;font-size:13px;font-weight:800;color:#b45309;">Combined Total (Project + 1 Year Plan)</td>
                       <td style="padding:9px 12px;font-size:15px;font-weight:800;color:#b45309;text-align:right;">${escapeHtml(formatLKR(combinedUpfront))}</td>
                     </tr>`
                  : ""
              }
            </tfoot>
          </table>

          ${
            input.trackerUrl
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 10px;">
                   <tr>
                     <td align="center">
                       <a href="${escapeHtml(input.trackerUrl)}" style="display:inline-block;padding:13px 28px;border-radius:10px;background:#0284c7;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
                         Track Live Project Progress &rarr;
                       </a>
                     </td>
                   </tr>
                 </table>`
              : ""
          }

          <p style="margin:22px 0 6px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;font-weight:600;line-height:1.5;color:#dc2626;text-align:center;">
            This is an automated application update notification from RDK Software. Please do not reply directly to this email.
          </p>
          <p style="margin:0;font-size:11px;line-height:1.5;color:#64748b;text-align:center;">
            For questions or support, please contact <a href="mailto:${escapeHtml(COMPANY_INFO.email)}" style="color:#0284c7;text-decoration:none;">${escapeHtml(COMPANY_INFO.email)}</a>.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:0;background:#010612;line-height:0;">
          <a href="https://rdksoftware.com" style="display:block;text-decoration:none;">
            <img src="${escapeHtml(input.footerImageSrc)}" alt="RDK Software — Your Trusted Technology Partner" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
          </a>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
