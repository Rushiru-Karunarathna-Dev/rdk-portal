import { COMPANY_INFO } from "./rbac";

export interface ProjectEmailTemplateInput {
  projectCode: string;
  projectName: string;
  clientName: string;
  stageLabel: string;
  progressPercent: number;
  latestNote?: string;
  trackerUrl: string;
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

export function buildProjectEmailSubject(
  projectCode: string,
  projectName: string,
  progressPercent: number
): string {
  const pct = Math.min(100, Math.max(0, Math.round(progressPercent || 0)));
  return `${projectCode} — ${projectName} Progress Update (${pct}%)`;
}

export function buildProjectEmailText(
  input: Omit<ProjectEmailTemplateInput, "headerImageSrc" | "footerImageSrc">
): string {
  const pct = Math.min(100, Math.max(0, Math.round(input.progressPercent || 0)));
  const latestNote = (input.latestNote ?? "").trim();
  return [
    `Hi ${input.clientName},`,
    "",
    `Here is your latest project update from RDK Software for ${input.projectName} (${input.projectCode}).`,
    `Overall Progress: ${pct}% Complete · ${input.stageLabel}`,
    latestNote ? `\nLatest Update:\n${latestNote}` : "",
    `\nTrack live progress anytime (no login required):\n${input.trackerUrl}`,
    "",
    "Best regards,",
    `RDK Software · ${COMPANY_INFO.location}`,
    `Phone: ${COMPANY_INFO.phone} | Email: ${COMPANY_INFO.email}`,
    "",
    "This is an automated application update notification from RDK Software. Please do not reply directly to this email.",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

export function buildProjectEmailHtml(input: ProjectEmailTemplateInput): string {
  const pct = Math.min(100, Math.max(0, Math.round(input.progressPercent || 0)));
  const safeCode = escapeHtml(input.projectCode);
  const safeName = escapeHtml(input.projectName);
  const safeClient = escapeHtml(input.clientName || "Client");
  const safeStage = escapeHtml(input.stageLabel || "In Progress");
  const safeNote = (input.latestNote ?? "").trim()
    ? escapeHtml((input.latestNote ?? "").trim())
    : "";
  const safeUrl = escapeHtml(input.trackerUrl);
  const safeHeader = escapeHtml(input.headerImageSrc);
  const safeFooter = escapeHtml(input.footerImageSrc);

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeCode} — ${safeName}</title>
  </head>
  <body style="margin:0;padding:20px 10px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
      <!-- Official Header Banner Image -->
      <tr>
        <td style="padding:0;background:#010612;line-height:0;">
          <img src="${safeHeader}" alt="RDK Software — Automated Notifications" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
        </td>
      </tr>

      <!-- Project Identity -->
      <tr>
        <td style="padding:26px 28px 8px;background:#ffffff;">
          <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#e0f2fe;border:1px solid #7dd3fc;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;letter-spacing:0.04em;color:#0369a1;">
            PROJECT ID: ${safeCode}
          </div>
          <h1 style="margin:12px 0 0;font-size:23px;line-height:1.25;font-weight:800;color:#0f172a;">${safeName}</h1>
        </td>
      </tr>

      <!-- Greeting & Body -->
      <tr>
        <td style="padding:10px 28px 26px;background:#ffffff;">
          <p style="margin:0 0 12px;font-size:15px;color:#0f172a;">Dear <strong>${safeClient}</strong>,</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#334155;">
            Here is your latest progress update from <strong style="color:#0f172a;">RDK Software</strong>. Track your project live anytime using your private link below — no login required.
          </p>

          <!-- Progress Card -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;margin-bottom:18px;">
            <tr>
              <td style="padding:18px 20px;">
                <div style="font-size:11px;font-weight:700;letter-spacing:0.07em;color:#0284c7;text-transform:uppercase;">Overall Progress</div>
                <div style="margin-top:6px;font-size:26px;font-weight:800;color:#0f172a;">
                  ${pct}% Complete <span style="font-size:14px;font-weight:600;color:#0369a1;">&middot; ${safeStage}</span>
                </div>
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;background:#e2e8f0;border-radius:999px;overflow:hidden;">
                  <tr>
                    <td style="width:${pct}%;height:9px;background:#0284c7;border-radius:999px;font-size:0;line-height:0;">&nbsp;</td>
                    <td style="height:9px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          ${
            safeNote
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;margin-bottom:22px;">
                   <tr>
                     <td style="padding:14px 18px;">
                       <div style="font-size:11px;font-weight:700;letter-spacing:0.07em;color:#0369a1;text-transform:uppercase;margin-bottom:5px;">Latest Update</div>
                       <div style="font-size:14px;line-height:1.65;color:#1e293b;white-space:pre-line;">${safeNote}</div>
                     </td>
                   </tr>
                 </table>`
              : ""
          }

          <!-- Primary CTA Button -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 10px;">
            <tr>
              <td align="center">
                <a href="${safeUrl}" style="display:inline-block;padding:13px 30px;border-radius:10px;background:#0284c7;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;letter-spacing:0.01em;">
                  Track Live Progress &rarr;
                </a>
              </td>
            </tr>
          </table>

          <p style="margin:14px 0 0;font-size:12px;color:#64748b;text-align:center;word-break:break-all;">
            Private link: <a href="${safeUrl}" style="color:#0284c7;text-decoration:none;">${safeUrl}</a>
          </p>

          <!-- Red Automated Notification Disclaimer -->
          <p style="margin:22px 0 6px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;font-weight:600;line-height:1.5;color:#dc2626;text-align:center;">
            This is an automated application update notification from RDK Software. Please do not reply directly to this email.
          </p>
          <p style="margin:0;font-size:11px;line-height:1.5;color:#64748b;text-align:center;">
            For questions or support, please contact <a href="mailto:${escapeHtml(COMPANY_INFO.email)}" style="color:#0284c7;text-decoration:none;">${escapeHtml(COMPANY_INFO.email)}</a>.
          </p>
        </td>
      </tr>

      <!-- Official Footer Banner Image -->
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
