import { streamLines } from "@/server/http/stream-lines";
import { streamInterest } from "@/server/movies";

/** 최근 7일의 성별·나이대별 검색 관심도 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/movies/[movieCd]/interest">,
) {
  const { movieCd } = await params;
  return streamLines("검색 관심도 조회", streamInterest(movieCd));
}
