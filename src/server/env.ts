import "server-only";

/** 뉴스는 선택 기능이라 키가 없으면 영역을 숨깁니다. */
export function hasNaverKeys(): boolean {
  return Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);
}

export function requireEnv(
  name: "KOBIS_API_KEY" | "TMDB_READ_ACCESS_TOKEN" | "NAVER_CLIENT_ID" | "NAVER_CLIENT_SECRET",
): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} 환경변수가 없습니다. .env.example을 확인하세요.`);
  return value;
}
