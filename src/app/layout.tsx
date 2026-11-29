import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Interactions } from "@/components/interactions";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "RiadPass", template: "%s · RiadPass" },
  description: "Online guest check-in and STDN declarations for riads and guest houses in Morocco.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#244B3A",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Poppins:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        {children}
        <Suspense fallback={null}>
          <Interactions />
        </Suspense>
      </body>
    </html>
  );
}
