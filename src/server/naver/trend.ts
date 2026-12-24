import "server-only";
import { requireEnv } from "@/server/env";
import { fetchJson } from "@/server/http/fetch-json";

const TREND_URL = "https://naverapihub.apigw.ntruss.com/search-trend/v1/search";

interface TrendResponse {
  results: { title: string; data: { period: string; ratio: number }[] }[];
}

/**
 * 한 성별·나이대에서 묶음별 검색량을 기간 동안 더한 상대값. keywordGroups와 순서가 같습니다.
 * 네이버는 요청마다 가장 큰 값을 100으로 맞추므로 다른 요청의 값과 비교하면 안 됩니다.
 * 약관 7.3에 따라 결과를 저장하지 않습니다.
 */
export async function getSearchRatios(
  keywordGroups: string[][],
  { from, to, gender, ages }: { from: string; to: string; gender: string; ages: readonly string[] },
): Promise<number[]> {
  const { results } = await fetchJson<TrendResponse>("네이버", new URL(TREND_URL), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-NCP-APIGW-API-KEY-ID": requireEnv("NAVER_CLIENT_ID"),
      "X-NCP-APIGW-API-KEY": requireEnv("NAVER_CLIENT_SECRET"),
    },
    body: JSON.stringify({
      startDate: from,
      endDate: to,
      timeUnit: "date",
      keywordGroups: keywordGroups.map((keywords, index) => ({
        groupName: String(index),
        keywords,
      })),
      gender,
      ages,
    }),
  });
  return keywordGroups.map((_, index) => {
    const data = results.find((result) => result.title === String(index))?.data ?? [];
    return data.reduce((sum, { ratio }) => sum + ratio, 0);
  });
}
