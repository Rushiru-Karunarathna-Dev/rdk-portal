import path from "path";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { COMPANY_INFO } from "@/lib/rbac";
import {
  buildWelcomeEmailHtml,
  buildWelcomeEmailSubject,
  buildWelcomeEmailText,
} from "@/lib/welcome-email-template";

interface SendWelcomeBody {
  to?: string;
  subject?: string;
  projectCode?: string;
  projectName?: string;
  clientName?: string;
  packageName?: string;
  hostingPlanName?: string;
  hostingCycleLabel?: string;
  hostingRecurringFee?: number;
  projectBudget?: number;
  startDate?: string;
  targetLaunchDate?: string;
  trackerUrl?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SendWelcomeBody;
    const to = (body.to ?? "").trim();
    const projectCode = (body.projectCode ?? "").trim();
    const projectName = (body.projectName ?? "").trim();
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { ok: false, error: "A valid client email address is required." },
        { status: 400 }
      );
    }
    if (!projectCode || !projectName) {
      return NextResponse.json(
        { ok: false, error: "Project ID and name are required." },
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
            "GMAIL_APP_PASSWORD is not configured in .env.local / Vercel yet. Add it and restart the server.",
        },
        { status: 503 }
      );
    }

    const payload = {
      projectCode,
      projectName,
      clientName: (body.clientName ?? "").trim() || "Client",
      packageName: (body.packageName ?? "").trim() || "Custom Software",
      hostingPlanName: (body.hostingPlanName ?? "").trim() || "No Plan Selected",
      hostingCycleLabel: (body.hostingCycleLabel ?? "").trim(),
      hostingRecurringFee: Number(body.hostingRecurringFee) || 0,
      projectBudget: Number(body.projectBudget) || 0,
      startDate: body.startDate ?? new Date().toISOString().slice(0, 10),
      targetLaunchDate: body.targetLaunchDate || undefined,
      trackerUrl:
        body.trackerUrl && /^https?:\/\//i.test(body.trackerUrl)
          ? body.trackerUrl
          : undefined,
    };

    const subject =
      body.subject?.trim() || buildWelcomeEmailSubject(projectCode, projectName);
    const text = buildWelcomeEmailText(payload);
    const html = buildWelcomeEmailHtml({
      ...payload,
      headerImageSrc: "cid:rdk-email-header",
      footerImageSrc: "cid:rdk-email-footer",
    });

    const headerPath = path.join(process.cwd(), "public", "email", "email-header.png");
    const footerPath = path.join(process.cwd(), "public", "email", "email-footer.png");

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailAppPassword },
    });

    const info = await transporter.sendMail({
      from: `"${COMPANY_INFO.brandName}" <${gmailUser}>`,
      replyTo: COMPANY_INFO.email,
      to,
      subject,
      text,
      html,
      attachments: [
        { filename: "email-header.png", path: headerPath, cid: "rdk-email-header" },
        { filename: "email-footer.png", path: footerPath, cid: "rdk-email-footer" },
      ],
    });

    return NextResponse.json({ ok: true, id: info.messageId });
  } catch (err) {
    console.error("Gmail SMTP welcome email error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { ok: false, error: "Failed to send welcome email via Gmail SMTP." },
      { status: 502 }
    );
  }
}
