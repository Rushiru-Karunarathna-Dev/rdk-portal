import path from "path";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import {
  buildCompletionEmailHtml,
  buildCompletionEmailSubject,
  buildCompletionEmailText,
  type CompletionEmailMode,
} from "@/lib/completion-email-template";
import { COMPANY_INFO } from "@/lib/rbac";

interface SendCompletionBody {
  to?: string;
  subject?: string;
  mode?: CompletionEmailMode;
  projectCode?: string;
  projectName?: string;
  clientName?: string;
  version?: string;
  messageBody?: string;
  liveUrl?: string;
  trackerUrl?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SendCompletionBody;
    const to = (body.to ?? "").trim();
    const mode: CompletionEmailMode =
      body.mode === "update_completed" ? "update_completed" : "project_completed";
    const projectCode = (body.projectCode ?? "").trim();
    const projectName = (body.projectName ?? "").trim();
    const messageBody = (body.messageBody ?? "").trim();

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { ok: false, error: "A valid client email address is required." },
        { status: 400 }
      );
    }
    if (!projectCode || !projectName || !messageBody) {
      return NextResponse.json(
        { ok: false, error: "Project details and message body are required." },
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

    const safeLiveUrl =
      body.liveUrl && /^https?:\/\//i.test(body.liveUrl.trim())
        ? body.liveUrl.trim()
        : undefined;
    const safeTrackerUrl =
      body.trackerUrl && /^https?:\/\//i.test(body.trackerUrl.trim())
        ? body.trackerUrl.trim()
        : undefined;

    const payload = {
      mode,
      projectCode,
      projectName,
      clientName: (body.clientName ?? "").trim() || "Client",
      version: body.version?.trim() || undefined,
      messageBody,
      liveUrl: safeLiveUrl,
      trackerUrl: safeTrackerUrl,
    };

    const subject =
      body.subject?.trim() ||
      buildCompletionEmailSubject(mode, projectCode, projectName, payload.version);
    const text = buildCompletionEmailText(payload);
    const html = buildCompletionEmailHtml({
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
    console.error("Completion email send error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { ok: false, error: "Failed to send completion email via Gmail SMTP." },
      { status: 502 }
    );
  }
}
