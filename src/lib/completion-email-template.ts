import { COMPANY_INFO } from "./rbac";

export type CompletionEmailMode = "project_completed" | "update_completed";

export interface CompletionEmailInput {
  mode: CompletionEmailMode;
  projectCode: string;
  projectName: string;
  clientName: string;
  version?: string;
  messageBody: string;
  liveUrl?: string;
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

export function buildCompletionEmailSubject(
  mode: CompletionEmailMode,
  projectCode: string,
  projectName: string,
  version?: string
): string {
  if (mode === "update_completed") {
    return `${projectCode} — ${projectName} Update ${version ? `${version} ` : ""}Completed!`;
  }
  return `${projectCode} — ${projectName} Project Completed!`;
}

export function buildCompletionEmailText(
  input: Omit<CompletionEmailInput, "headerImageSrc" | "footerImageSrc">
): string {
  const isUpdate = input.mode === "update_completed";
  return [
    `Dear ${input.clientName},`,
    "",
    input.messageBody.trim(),
    input.liveUrl ? `\nProject / Live Link:\n${input.liveUrl}` : null,
    input.trackerUrl ? `\nLive Progress Tracker:\n${input.trackerUrl}` : null,
    "",
    isUpdate
      ? `Thank you for continuing to work with ${COMPANY_INFO.brandName}!`
      : `Thank you for trusting ${COMPANY_INFO.brandName} with your project!`,
    `${COMPANY_INFO.phone} | ${COMPANY_INFO.email}`,
    "",
    "This is an automated application update notification from RDK Software. Please do not reply directly to this email.",
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

export function buildCompletionEmailHtml(input: CompletionEmailInput): string {
  const isUpdate = input.mode === "update_completed";
  const badgeBg = isUpdate ? "#fae8ff" : "#dcfce7";
  const badgeBorder = isUpdate ? "#e879f9" : "#86efac";
  const badgeColor = isUpdate ? "#86198f" : "#166534";
  const accentBtn = isUpdate ? "#a21caf" : "#059669";
  const badgeLabel = isUpdate
    ? `UPDATE COMPLETED${input.version ? ` · ${escapeHtml(input.version)}` : ""}`
    : `PROJECT COMPLETED · ${escapeHtml(input.projectCode)}`;
  const heading = isUpdate
    ? `${escapeHtml(input.projectName)}${input.version ? ` (${escapeHtml(input.version)})` : ""} — Update Live!`
    : `${escapeHtml(input.projectName)} — Completed!`;

  const paragraphs = input.messageBody
    .trim()
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#334155;white-space:pre-line;">${escapeHtml(p.trim())}</p>`
    )
    .join("");

  const primaryUrl = input.liveUrl?.trim() || input.trackerUrl?.trim() || "";
  const primaryLabel = input.liveUrl?.trim()
    ? isUpdate
      ? "Open Updated Project →"
      : "Open Your Project →"
    : "View Project Summary →";

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(input.projectCode)} — ${escapeHtml(input.projectName)}</title>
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
          <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:${badgeBg};border:1px solid ${badgeBorder};font-family:ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:0.04em;color:${badgeColor};">
            ${badgeLabel}
          </div>
          <h1 style="margin:12px 0 0;font-size:22px;line-height:1.25;font-weight:800;color:#0f172a;">${heading}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 28px 26px;background:#ffffff;">
          <p style="margin:0 0 12px;font-size:15px;color:#0f172a;">Dear <strong>${escapeHtml(input.clientName)}</strong>,</p>
          ${paragraphs}

          ${
            primaryUrl
              ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 10px;">
                   <tr>
                     <td align="center">
                       <a href="${escapeHtml(primaryUrl)}" style="display:inline-block;padding:13px 28px;border-radius:10px;background:${accentBtn};color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
                         ${escapeHtml(primaryLabel)}
                       </a>
                     </td>
                   </tr>
                 </table>
                 <p style="margin:12px 0 0;font-size:12px;color:#64748b;text-align:center;word-break:break-all;">
                   Link: <a href="${escapeHtml(primaryUrl)}" style="color:#0284c7;text-decoration:none;">${escapeHtml(primaryUrl)}</a>
                 </p>`
              : ""
          }

          ${
            input.liveUrl && input.trackerUrl
              ? `<p style="margin:10px 0 0;font-size:12px;color:#64748b;text-align:center;word-break:break-all;">
                   Tracker: <a href="${escapeHtml(input.trackerUrl)}" style="color:#0284c7;text-decoration:none;">${escapeHtml(input.trackerUrl)}</a>
                 </p>`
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
