import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "RDK Software | Internal Management Portal",
  description:
    "Internal operations, project, and finance portal for RDK Software (Pvt) Ltd.",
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
