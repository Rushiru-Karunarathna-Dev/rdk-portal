import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      webhookUrl?: string;
      payload?: unknown;
    };

    const url = body.webhookUrl?.trim() || process.env.NEXT_PUBLIC_GSHEETS_WEBHOOK_URL?.trim();
    if (!url) {
      return NextResponse.json(
        { ok: false, error: "Google Sheets Apps Script webhook URL is required." },
        { status: 400 }
      );
    }

    // Restrict target strictly to Google Apps Script web app URLs
    if (!url.startsWith("https://script.google.com/macros/s/")) {
      return NextResponse.json(
        {
          ok: false,
          error: "Webhook URL must start with https://script.google.com/macros/s/",
        },
        { status: 400 }
      );
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body.payload ?? {}),
      redirect: "follow",
    });

    const text = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Google Sheets responded with ${res.status}: ${text.slice(0, 200)}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, response: text.slice(0, 200) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Sync failed." },
      { status: 500 }
    );
  }
}
