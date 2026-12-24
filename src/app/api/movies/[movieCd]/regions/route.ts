import { streamLines } from "@/server/http/stream-lines";
import { streamRegions } from "@/server/movies";

/** 어제의 지역별 관객수 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/movies/[movieCd]/regions">,
) {
  const { movieCd } = await params;
  return streamLines("지역별 관객 조회", streamRegions(movieCd));
}
