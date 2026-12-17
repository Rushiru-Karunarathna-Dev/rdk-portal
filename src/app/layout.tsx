import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "RDK Software | Internal Management Portal",
  description:
    "Internal operations, project, and finance portal for RDK Software (Pvt) Ltd.",
  icons: {
    icon: [
      { url: "/rdk-favicon.png?v=3", type: "image/png", sizes: "64x64" },
      { url: "/favicon.ico?v=3", sizes: "any" },
    ],
    shortcut: "/rdk-favicon.png?v=3",
    apple: "/rdk-apple-icon.png?v=3",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#060d1a] font-sans text-slate-100 antialiased"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
