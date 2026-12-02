import type { Metadata, Viewport } from "next";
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

// Zet het thema vóór de eerste weergave, zodat er geen witte flits ontstaat in dark mode.
const themeScript = `(function(){try{var t=localStorage.getItem('dlm-theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);var c=localStorage.getItem('dlm-scheme');if(c&&c!=='prussian')document.documentElement.dataset.scheme=c;}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${lufga.variable} ${geistMono.variable} antialiased`}>{children}</body>
    </html>
  );
}
