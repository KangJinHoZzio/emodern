import type { NextConfig } from "next";

const shared: NextConfig = {
  // 개발 서버가 KOBIS 응답을 새로고침 사이에 보관하지 않게 합니다.
  experimental: { serverComponentsHmrCache: false },
};

const serverConfig: NextConfig = {
  ...shared,
  // TMDB 사진과 YouTube 예고편 섬네일만 외부 이미지로 허용합니다.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" },
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
    ],
  },
  // 링크로만 공유하는 데모이므로 검색엔진 노출을 막습니다.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

/** GitHub Pages용 정적 사이트. 화면 입구는 *.static.tsx를 쓰고 실제 API 코드를 빼고 묶습니다. */
const pagesConfig: NextConfig = {
  ...shared,
  output: "export",
  basePath: "/emodern",
  trailingSlash: true,
  pageExtensions: ["static.tsx"],
  images: { unoptimized: true },
  // 주소 형식을 만드는 파일이 달라 여기서는 건너뜁니다. 타입 검사는 npm run typecheck가 합니다.
  typescript: { ignoreBuildErrors: true },
  env: {
    NEXT_PUBLIC_BASE_PATH: "/emodern",
    // 실제 박스오피스를 조회하는 서버 주소. 비어 있으면 버튼이 나오지 않습니다.
    NEXT_PUBLIC_BOX_OFFICE_API: process.env.BOX_OFFICE_API ?? "",
  },
  turbopack: {
    resolveAlias: {
      "@/server/live": "./src/static/live.ts",
      "@/components/movie-api": "./src/static/movie-api.ts",
    },
  },
};

export default process.env.PAGES_BUILD === "1" ? pagesConfig : serverConfig;
