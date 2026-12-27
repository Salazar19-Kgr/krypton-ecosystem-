import LookBoot from "@/components/settings/LookBoot";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./sistema.css";
import AquaticBackground from "@/components/layout/AquaticBackground";
import PerformanceGuard from "@/components/layout/PerformanceGuard";
import PwaClient from "@/components/app/PwaClient";
import UpdateNotice from "@/components/app/UpdateNotice";
import ThemeScope from "@/components/layout/ThemeScope";
import IntroAnimation from "@/components/app/IntroAnimation";

export const metadata: Metadata = {
  title: "Krypton Ecosystem",
  description:
    "Ecosistema multifuncional diseñado para adaptarse a tus límites y capacidades.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Source+Serif+4:wght@400;500;600&display=swap" rel="stylesheet" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#000000" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){var d=document.documentElement;function on(){d.setAttribute("data-krypton-intro","1");setTimeout(function(){d.removeAttribute("data-krypton-intro")},6500)}try{var q=location.search.indexOf("intro")>-1;var seen=sessionStorage.getItem("krypton-intro")==="1";var off=localStorage.getItem("krypton-intro-off")==="1";if(q||(!seen&&!off))on()}catch(e){on()}})();',
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var u=localStorage.getItem("krypton-look-uid");if(u&&document.cookie.indexOf("sb-")>-1&&localStorage.getItem("krypton-look2:"+u)==="glass")document.documentElement.setAttribute("data-look","glass")}catch(e){}})();',
          }}
        />
      </head>
      <body>
        <LookBoot />
        <IntroAnimation />
        <AquaticBackground />
        <PerformanceGuard />
        <PwaClient />
        <UpdateNotice />
        <ThemeScope />
        {children}
      </body>
    </html>
  );
}
