import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 개발 서버가 KOBIS 응답을 새로고침 사이에 보관하지 않게 합니다.
  experimental: { serverComponentsHmrCache: false },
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

export default nextConfig;
