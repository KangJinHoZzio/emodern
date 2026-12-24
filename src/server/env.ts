import "server-only";

export type DataMode = "sample" | "live";

/** 값이 없거나 잘못되면 실제 API를 호출하지 않도록 sample로 둡니다. */
export function getDataMode(): DataMode {
  return process.env.DATA_MODE === "live" ? "live" : "sample";
}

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
