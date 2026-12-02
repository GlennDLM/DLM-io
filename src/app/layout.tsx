import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

// Merklettertype Lufga (brandbook), zelf gehost als woff2.
const lufga = localFont({
  variable: "--font-lufga",
  display: "swap",
  src: [
    { path: "../fonts/lufga/Lufga-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/lufga/Lufga-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/lufga/Lufga-SemiBold.woff2", weight: "600", style: "normal" },
  ],
});
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "De Leo Media Workspace", template: "%s · De Leo Media Workspace" },
  description: "Centrale werkomgeving van De Leo Media",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F9F7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#090D1A" },
  ],
};

// Thema "systeem" hangt af van het apparaat: bepaal dat vóór de eerste weergave (geen witte flits).
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )dlm-theme=([^;]+)/);var t=m?m[1]:'system';if(t==='system'){document.documentElement.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches);}}catch(e){}})();`;
const SCHEMES = ["raspberry", "dusk", "peach", "linen"];

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Thema en kleurindeling uit de voorkeurscookie: de server stuurt de juiste kleuren direct mee
  const jar = await cookies();
  const theme = jar.get("dlm-theme")?.value;
  const scheme = jar.get("dlm-scheme")?.value;
  return (
    <html lang="nl" suppressHydrationWarning className={theme === "dark" ? "dark" : undefined} data-scheme={scheme && SCHEMES.includes(scheme) ? scheme : undefined}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${lufga.variable} ${geistMono.variable} antialiased`}>{children}</body>
    </html>
  );
}
