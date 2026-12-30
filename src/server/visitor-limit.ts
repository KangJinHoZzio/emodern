import "server-only";
import { ALLOWED_ORIGINS, VISITOR_LIMIT, VISITOR_WINDOW_MS } from "@/config/api";

/**
 * 이 사이트의 화면에서 온 요청인지 확인합니다. KOBIS 약관상 결과를 다른 서비스에 넘기면 안 됩니다.
 * 브라우저가 붙이는 값이라 일부러 꾸민 요청까지 막지는 못합니다.
 */
export function isOwnSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin && ALLOWED_ORIGINS.includes(origin)) return true;
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/** 방문자별 최근 조회 시각. 메모리에만 두고 기록으로 남기지 않습니다. */
const visits = new Map<string, number[]>();

/** 연달아 누르면 false. 서버가 여러 대로 나뉘어 돌면 서버마다 따로 셉니다. */
export function takeVisit(request: Request, now = Date.now()): boolean {
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  for (const [key, times] of visits) {
    if (now - (times.at(-1) ?? 0) >= VISITOR_WINDOW_MS) visits.delete(key);
  }
  const recent = (visits.get(visitor) ?? []).filter((time) => now - time < VISITOR_WINDOW_MS);
  if (recent.length >= VISITOR_LIMIT) return false;
  visits.set(visitor, [...recent, now]);
  return true;
}
