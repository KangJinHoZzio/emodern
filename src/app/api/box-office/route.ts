import { KOBIS_LIMIT_NOTICE, LOAD_FAILED, TOO_MANY_VISITS } from "@/config/notices";
import { previousDayInKorea } from "@/lib/dates";
import { KobisLimitError } from "@/server/kobis/limit-error";
import { getDailyBoxOffice } from "@/server/live";
import { isOwnSite, takeVisit } from "@/server/visitor-limit";

export const dynamic = "force-dynamic";

/** 어제 실제 박스오피스. 샘플 화면에서 버튼을 누를 때만 부르므로 DATA_MODE와 관계없이 KOBIS를 조회합니다. */
export async function GET(request: Request) {
  // 결과를 저장하지 않으므로 캐시 금지 헤더를 붙입니다.
  const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" });
  if (!isOwnSite(request)) {
    return Response.json({ error: "이 사이트의 화면에서만 조회할 수 있습니다" }, { status: 403, headers });
  }
  const origin = request.headers.get("origin");
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  if (!takeVisit(request)) {
    return Response.json({ error: TOO_MANY_VISITS }, { status: 429, headers });
  }
  try {
    return Response.json(await getDailyBoxOffice(previousDayInKorea(new Date())), { headers });
  } catch (error) {
    console.error("박스오피스 조회 실패:", error instanceof Error ? error.message : "알 수 없는 오류");
    const message = error instanceof KobisLimitError ? KOBIS_LIMIT_NOTICE : LOAD_FAILED;
    return Response.json({ error: message }, { status: 503, headers });
  }
}
