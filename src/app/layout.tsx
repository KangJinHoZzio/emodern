import type { Metadata, Viewport } from "next";
import { Manrope, Noto_Sans_KR } from "next/font/google";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { DEMO_NOTICE, SAMPLE_NOTICE } from "@/config/notices";
import { getDataMode } from "@/server/data-mode";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
// 한글 글꼴은 용량이 커서 미리 불러오지 않고 필요한 글자만 받습니다.
const notoSansKr = Noto_Sans_KR({ preload: false, variable: "--font-noto" });

export const metadata: Metadata = {
  title: { default: "emodern", template: "%s | emodern" },
  description: "과제·포트폴리오용 비상업 영화 데이터 데모",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#1b0e09" };

// KOBIS 결과가 빌드 결과물에 저장되지 않도록 모든 화면을 요청 시점에 만듭니다.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`${manrope.variable} ${notoSansKr.variable}`}>
      <body>
        <SiteHeader />
        <main className="shell">
          <p className="demo-notice">
            {DEMO_NOTICE}
            {getDataMode() === "sample" && (
              <strong className="badge badge-sample">{SAMPLE_NOTICE}</strong>
            )}
          </p>
          {children}
        </main>
        <footer className="site-footer">
          <p className="shell">emodern · {DEMO_NOTICE}</p>
        </footer>
      </body>
    </html>
  );
}
