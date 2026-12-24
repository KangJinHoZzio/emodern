/**
 * data/validation/targets.json의 영화 100편을 매칭 규칙으로 채점합니다.
 * ID, 점수, 판정만 data/validation/results.json에 기록하고 KOBIS 응답은 저장하지 않습니다.
 *
 * 자동 연결이 맞는지는 사람이 대조해 results.json의 correct에 true나 false로 적습니다.
 * --show를 붙이면 대조에 필요한 제목, 개봉일, 감독을 화면에만 출력합니다.
 * 통과 기준은 자동 연결 오류 1편 이하입니다.
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { getKobisMovie } from "@/server/kobis/client";
import { matchMovie } from "@/server/link-movie";
import type { MatchCandidate, MatchDecision } from "@/types/matching";

interface Result {
  kobisMovieCd: string;
  group: string;
  decision: MatchDecision | "error";
  tmdbId: number | null;
  total: number | null;
  /** 2위 후보의 점수. 후보가 하나면 null */
  secondTotal: number | null;
  breakdown: MatchCandidate["breakdown"] | null;
  reviewReasons: MatchCandidate["reviewReasons"];
  /** 자동 연결이 맞는지 대조한 결과. 아직 대조하지 않았으면 null */
  correct: boolean | null;
}

const TARGETS_FILE = "data/validation/targets.json";
const RESULTS_FILE = "data/validation/results.json";
const MAX_AUTO_ERRORS = 1;
const CONCURRENCY = 4;
const show = process.argv.includes("--show");

const targets = (
  existsSync(TARGETS_FILE) ? JSON.parse(await readFile(TARGETS_FILE, "utf8")) : {}
) as Record<string, string[]>;
const previous = existsSync(RESULTS_FILE)
  ? (JSON.parse(await readFile(RESULTS_FILE, "utf8")) as { results: Result[] }).results
  : [];

async function validate(group: string, kobisMovieCd: string): Promise<Result> {
  const failed: Result = {
    kobisMovieCd,
    group,
    decision: "error",
    tmdbId: null,
    total: null,
    secondTotal: null,
    breakdown: null,
    reviewReasons: [],
    correct: null,
  };
  try {
    const kobis = await getKobisMovie(kobisMovieCd);
    if (!kobis) return failed;
    const { decision, candidates, best } = await matchMovie(kobis.data);
    const [first, second] = candidates;
    const tmdbId = best?.data.tmdbId ?? null;
    if (show) {
      const { title, titleEn, openDate, productionYear, directors } = kobis.data;
      const names = directors.map(({ name, nameEn }) => `${name}/${nameEn ?? "-"}`).join(", ");
      const linked = best?.data;
      console.log(
        [
          `[${decision}] ${kobisMovieCd} (${first?.total ?? "-"}점, 2위 ${second?.total ?? "-"}점) ${first?.reviewReasons.join(",") ?? ""}`,
          `  KOBIS ${title} | ${titleEn ?? "-"} | 개봉 ${openDate ?? "-"} | 제작 ${productionYear ?? "-"} | ${names}`,
          linked
            ? `  TMDB  ${linked.tmdbId} ${linked.titleKo ?? "-"} | ${linked.titleOriginal} | 개봉 ${linked.koreaReleaseDates.join(",") || "-"} | ${linked.releaseYear ?? "-"} | ${linked.directors.join(", ")}`
            : "  TMDB  후보 없음",
        ].join("\n"),
      );
    }
    // 같은 TMDB 영화로 다시 자동 연결됐으면 앞서 대조한 결과를 유지합니다.
    const checked = previous.find((result) => result.kobisMovieCd === kobisMovieCd);
    return {
      ...failed,
      decision,
      tmdbId,
      total: first?.total ?? null,
      secondTotal: second?.total ?? null,
      breakdown: first?.breakdown ?? null,
      reviewReasons: first?.reviewReasons ?? [],
      correct: decision === "auto" && checked?.tmdbId === tmdbId ? checked.correct : null,
    };
  } catch (error) {
    console.error(`${kobisMovieCd}: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    return failed;
  }
}

const queue = Object.entries(targets).flatMap(([group, codes]) =>
  codes.map((code) => ({ group, code })),
);
if (queue.length === 0) {
  console.error("검증할 영화가 없습니다. npm run validate:pick을 먼저 실행하세요.");
  process.exit(1);
}
const results: Result[] = [];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async (_, worker) => {
    for (let index = worker; index < queue.length; index += CONCURRENCY) {
      const item = queue[index];
      if (item) results[index] = await validate(item.group, item.code);
    }
  }),
);

const checkedAt = new Date().toISOString();
await writeFile(RESULTS_FILE, `${JSON.stringify({ checkedAt, results }, null, 2)}\n`);

for (const group of [...Object.keys(targets), "전체"]) {
  const inGroup = results.filter((result) => group === "전체" || result.group === group);
  const count = (decision: Result["decision"]) =>
    inGroup.filter((result) => result.decision === decision).length;
  console.log(
    `${group}: 자동 연결 ${count("auto")}, 직접 확인 ${count("review")}, 미연결 ${count("unlinked")}, 오류 ${count("error")}`,
  );
}
const auto = results.filter((result) => result.decision === "auto");
const unchecked = auto.filter((result) => result.correct === null).length;
const wrong = auto.filter((result) => result.correct === false).length;
const failures = results.filter((result) => result.decision === "error").length;
if (unchecked > 0 || failures > 0) {
  console.log(`판정 보류: 대조하지 않은 자동 연결 ${unchecked}편, 조회 오류 ${failures}편`);
  process.exitCode = 1;
} else {
  const passed = wrong <= MAX_AUTO_ERRORS;
  console.log(
    `${passed ? "통과" : "미달"}: 자동 연결 오류 ${wrong}편 (기준 ${MAX_AUTO_ERRORS}편 이하)`,
  );
  process.exitCode = passed ? 0 : 1;
}
