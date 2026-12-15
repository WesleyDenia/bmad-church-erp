import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import { AppShell } from "@/components/operational/app-shell";
import { themeInitScript } from "@/features/theme/theme";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Church ERP Web",
  description: "Frontend BFF do Church ERP desacoplado do backend Laravel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={instrumentSans.variable}
      suppressHydrationWarning
    >
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
