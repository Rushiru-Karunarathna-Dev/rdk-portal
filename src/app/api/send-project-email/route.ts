import path from "path";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import {
  buildProjectEmailHtml,
  buildProjectEmailSubject,
  buildProjectEmailText,
} from "@/lib/project-email-template";
import { COMPANY_INFO } from "@/lib/rbac";

interface SendEmailBody {
  to?: string;
  subject?: string;
  projectCode?: string;
  projectName?: string;
  clientName?: string;
  stageLabel?: string;
  progressPercent?: number;
  latestNote?: string;
  trackerUrl?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SendEmailBody;
    const to = (body.to ?? "").trim();
    const projectCode = (body.projectCode ?? "").trim();
    const projectName = (body.projectName ?? "").trim();
    const clientName = (body.clientName ?? "").trim() || "Client";
    const stageLabel = (body.stageLabel ?? "").trim() || "In Progress";
    const pct = Math.min(100, Math.max(0, Math.round(Number(body.progressPercent) || 0)));
    const latestNote = (body.latestNote ?? "").trim();
    const trackerUrl = (body.trackerUrl ?? "").trim();

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { ok: false, error: "A valid client email address is required." },
        { status: 400 }
      );
    }
    if (!projectName || !projectCode) {
      return NextResponse.json(
        { ok: false, error: "Project ID and name are required." },
        { status: 400 }
      );
    }
    if (!/^https?:\/\//i.test(trackerUrl)) {
      return NextResponse.json(
        { ok: false, error: "Valid tracking link URL is required." },
        { status: 400 }
      );
    }

    const gmailUser =
      process.env.GMAIL_USER?.trim() || COMPANY_INFO.notificationsEmail;
    // Strip spaces in case the 16-char Google App Password is pasted in 4-char groups.
    const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");

    if (!gmailAppPassword) {
      return NextResponse.json(
        {
          ok: false,
          unconfigured: true,
          error:
            "GMAIL_APP_PASSWORD is not configured in .env.local / Vercel yet. Add it and restart the server, or use Email Draft / WhatsApp below.",
        },
        { status: 503 }
      );
    }

    const subject =
      body.subject?.trim() || buildProjectEmailSubject(projectCode, projectName, pct);

    const text = buildProjectEmailText({
      projectCode,
      projectName,
      clientName,
      stageLabel,
      progressPercent: pct,
      latestNote,
      trackerUrl,
    });

    const html = buildProjectEmailHtml({
      projectCode,
      projectName,
      clientName,
      stageLabel,
      progressPercent: pct,
      latestNote,
      trackerUrl,
      headerImageSrc: "cid:rdk-email-header",
      footerImageSrc: "cid:rdk-email-footer",
    });

    const headerPath = path.join(process.cwd(), "public", "email", "email-header.png");
    const footerPath = path.join(process.cwd(), "public", "email", "email-footer.png");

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
      ],
    });

    return NextResponse.json({ ok: true, id: info.messageId });
  } catch (err) {
    console.error("Gmail SMTP send error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to send email via Gmail SMTP. Check GMAIL_USER and GMAIL_APP_PASSWORD.",
      },
      { status: 502 }
    );
  }
}
