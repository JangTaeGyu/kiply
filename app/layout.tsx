import type { Metadata, Viewport } from "next";
import { Black_Han_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { PWARegister } from "./components/PWARegister";
import { AccessibilityProvider } from "./components/AccessibilityProvider";
import { AppShell } from "./components/AppShell";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "../lib/siteMeta";

// Display face for titles, game names, scores and button labels (spec §3).
// Body text uses Pretendard Variable (self-hosted via the pretendard package
// above). Hangul glyphs come from Google's unicode-range slices, loaded on
// demand; only the latin slice is preloaded.
const blackHanSans = Black_Han_Sans({
  weight: "400",
  variable: "--font-black-han-sans",
  subsets: ["latin"],
});

const siteUrl = SITE_URL;

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "키플리",
    "Kiply",
    "어린이 게임",
    "교육용 게임",
    "미니게임",
    "수학 게임",
    "기억력 게임",
    "집중력 게임",
    "아동 교육",
    "학습 게임",
    "키즈 게임",
  ],
  authors: [{ name: "Kiply Team" }],
  creator: "Kiply",
  publisher: "Kiply",
  manifest: "/manifest.json",
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  // Icons come from the app/ file convention (favicon.ico, icon.png, icon.svg,
  // apple-icon.png). Declaring `icons` here instead would suppress the
  // auto-generated <link> tags for icon.png and icon.svg.
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: siteUrl,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: "6~12세 어린이를 위한 교육용 미니게임 플랫폼",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kiply",
  },
  category: "education",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Matches --paper so the browser chrome blends with the nav bar
  themeColor: "#FDF9F0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variable must live on <html>: --font-display-stack is resolved
    // at :root, so defining --font-black-han-sans any lower would leave it
    // invalid.
    <html lang="ko" className={blackHanSans.variable}>
      <body className="antialiased">
        <Analytics />
        <PWARegister />
        <AccessibilityProvider>
          <a href="#main-content" className="skip-link">
            메인 콘텐츠로 이동
          </a>
          <AppShell>{children}</AppShell>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
