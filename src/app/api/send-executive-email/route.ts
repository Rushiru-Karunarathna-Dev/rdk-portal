import path from "path";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import {
  buildExecutiveEmailHtml,
  buildExecutiveEmailText,
  type ShareHighlight,
} from "@/lib/executive-email-template";
import { COMPANY_INFO } from "@/lib/rbac";

interface SendExecutiveEmailBody {
  to?: string;
  bcc?: string[];
  subject?: string;
  greeting?: string;
  body?: string;
  senderName?: string;
  senderRole?: string;
  senderEmail?: string;
  shareHighlight?: ShareHighlight;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const reqBody = (await req.json()) as SendExecutiveEmailBody;
    const singleTo = (reqBody.to ?? "").trim();
    const bccList = Array.isArray(reqBody.bcc)
      ? Array.from(
          new Set(
            reqBody.bcc
              .map((e) => String(e ?? "").trim())
              .filter((e) => EMAIL_RE.test(e))
          )
        )
      : [];
    const subject = (reqBody.subject ?? "").trim();
    const bodyText = (reqBody.body ?? "").trim();

    if (!subject || !bodyText) {
      return NextResponse.json(
        { ok: false, error: "Subject and message body are required." },
        { status: 400 }
      );
    }

    if ((!singleTo || !EMAIL_RE.test(singleTo)) && bccList.length === 0) {
      return NextResponse.json(
        { ok: false, error: "At least one valid recipient email address is required." },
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

    const senderName = (reqBody.senderName ?? "").trim() || COMPANY_INFO.brandName;
    const senderRole = (reqBody.senderRole ?? "").trim();
    const senderEmail = (reqBody.senderEmail ?? "").trim();
    const replyTo = EMAIL_RE.test(senderEmail) ? senderEmail : COMPANY_INFO.email;

    const payload = {
      greeting: reqBody.greeting,
      subject,
      body: bodyText,
      senderName,
      senderRole,
      senderEmail,
      shareHighlight: reqBody.shareHighlight,
    };

    const text = buildExecutiveEmailText(payload);
    const html = buildExecutiveEmailHtml({
      ...payload,
      logoSrc: "cid:rdk-letterhead-logo",
    });

    const logoPath = path.join(process.cwd(), "public", "email", "rdk-letterhead-logo.png");

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailAppPassword },
    });

    // For bulk BCC broadcasts, set `to` to the sender/company address so recipients stay private.
    const info = await transporter.sendMail({
      from: `"${senderName} · ${COMPANY_INFO.brandName}" <${gmailUser}>`,
      replyTo,
      to: singleTo && EMAIL_RE.test(singleTo) ? singleTo : replyTo,
      ...(bccList.length > 0 ? { bcc: bccList } : {}),
      subject,
      text,
      html,
      attachments: [
        {
          filename: "rdk-logo.png",
          path: logoPath,
          cid: "rdk-letterhead-logo",
        },
      ],
    });

    return NextResponse.json({
      ok: true,
      id: info.messageId,
      sentCount: (singleTo && EMAIL_RE.test(singleTo) ? 1 : 0) + bccList.length,
    });
  } catch (err) {
    console.error("Executive email send error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { ok: false, error: "Failed to send email via Gmail SMTP." },
      { status: 502 }
    );
  }
}
