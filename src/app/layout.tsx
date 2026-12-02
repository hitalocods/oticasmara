import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { NoZoomGuard } from "@/components/pwa/NoZoomGuard";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "ÓTICA MARRA — Gestão Financeira e Operacional",
  description:
    "Sistema completo de gestão financeira, vendas, receitas oftalmológicas, estoque e recibos da ÓTICA MARRA.",
  applicationName: "Ótica Marra",
  appleWebApp: {
    capable: true,
    title: "Ótica Marra",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#FAF8F8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="font-sans antialiased">
        <NoZoomGuard />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
