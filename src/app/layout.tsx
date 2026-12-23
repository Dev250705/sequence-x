import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SequenceX — Play Sequence Online",
  description:
    "A calm, modern tabletop Sequence game. Play solo against smart bots, challenge friends in private rooms, or compete in tournaments.",
};

export const viewport: Viewport = {
  themeColor: "#123D30",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--table-felt)] text-[var(--ink-on-felt)] font-sans selection:bg-[#E5BE5C]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
