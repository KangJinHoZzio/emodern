import { KOBIS_LIMIT_NOTICE, LOAD_FAILED } from "@/config/notices";
import { KobisLimitError } from "@/server/kobis/limit-error";
import { loadRetention } from "@/server/movies";

/** 결과를 저장하지 않으므로 캐시 금지 헤더를 붙입니다. */
const headers = { "Cache-Control": "no-store" };

/** 2주차 관객 유지율 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/movies/[movieCd]/retention">,
) {
  const { movieCd } = await params;
  try {
    const retention = await loadRetention(movieCd);
    if (!retention) return Response.json({ error: "없는 영화입니다" }, { status: 404, headers });
    return Response.json(retention, { headers });
  } catch (error) {
    console.error("유지율 계산 실패:", error instanceof Error ? error.message : "알 수 없는 오류");
    const message = error instanceof KobisLimitError ? KOBIS_LIMIT_NOTICE : LOAD_FAILED;
    return Response.json({ error: message }, { status: 503, headers });
  }
}
