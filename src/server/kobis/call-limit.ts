import "server-only";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { KOBIS_DAILY_CALL_LIMIT, KOBIS_SCRIPT_CALL_LIMIT } from "@/config/api";
import { KOBIS_LIMIT_DIGEST, KOBIS_LIMIT_NOTICE } from "@/config/notices";
import { todayInKorea } from "@/lib/dates";
import { ApiError } from "@/server/http/fetch-json";

/** KOBIS가 하루 이용량을 넘었을 때 돌려주는 오류 코드 */
const QUOTA_EXCEEDED = "320011";

/** digest는 Next.js가 오류 화면까지 전달하는 값이라 안내 문구를 고르는 데 씁니다. */
export class KobisLimitError extends Error {
  readonly digest = KOBIS_LIMIT_DIGEST;
  constructor(message = KOBIS_LIMIT_NOTICE) {
    super(message);
    this.name = "KobisLimitError";
  }
}

interface Usage {
  /** 화면에서 부른 횟수 */
  app: number;
  /** 확인용 스크립트에서 부른 횟수 */
  script: number;
  /** KOBIS가 하루 이용량 초과로 답했는지 */
  isExhausted: boolean;
}

/** 파일에 덧붙이는 글자. 응답, 검색어, 키는 적지 않습니다. */
const MARKS = { app: "a", script: "s", exhausted: "x" } as const;

/** 파일을 쓸 수 없을 때도 셀 수 있도록 이 프로세스가 남긴 글자를 전역에 둡니다. */
const store = globalThis as typeof globalThis & {
  kobisCalls?: { date: string; marks: string };
};

/**
 * 날짜마다 파일 하나에 한 번 부를 때마다 한 글자씩 덧붙입니다. 숫자를 읽어 고쳐 쓰지 않으므로
 * 서버와 스크립트가 동시에 불러도 횟수를 잃지 않고, 모르는 글자가 섞여도 나머지를 셀 수 있습니다.
 * KOBIS_USAGE_DIR이 빈 값이면 파일을 쓰지 않습니다(테스트용).
 */
function usageDir(): string | null {
  const dir = process.env.KOBIS_USAGE_DIR;
  if (dir === "") return null;
  return dir ?? join(/* turbopackIgnore: true */ process.cwd(), ".kobis-usage");
}

function readMarks(date: string): string {
  const dir = usageDir();
  if (!dir) return "";
  try {
    return readFileSync(join(/* turbopackIgnore: true */ dir, `${date}.txt`), "utf8");
  } catch {
    return "";
  }
}

function addMark(date: string, mark: string): void {
  if (store.kobisCalls?.date !== date) store.kobisCalls = { date, marks: "" };
  store.kobisCalls.marks += mark;
  const dir = usageDir();
  if (!dir) return;
  try {
    mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true });
    appendFileSync(join(/* turbopackIgnore: true */ dir, `${date}.txt`), mark);
  } catch {
    // 파일에 적지 못해도 화면은 계속 보여주고, 이 프로세스가 부른 횟수로 셉니다.
  }
}

export function readKobisUsage(now = new Date()): Usage {
  const date = todayInKorea(now);
  const saved = readMarks(date);
  const own = store.kobisCalls?.date === date ? store.kobisCalls.marks : "";
  const count = (mark: string) =>
    Math.max(saved.split(mark).length, own.split(mark).length) - 1;
  return {
    app: count(MARKS.app),
    script: count(MARKS.script),
    isExhausted: count(MARKS.exhausted) > 0,
  };
}

/** KOBIS를 부르기 직전마다 호출합니다. 하루 한도를 넘으면 오류를 던져 요청을 막습니다. */
export function countKobisCall(now = new Date()): void {
  const { app, script, isExhausted } = readKobisUsage(now);
  // Next.js 서버가 아니면 확인용 스크립트로 봅니다.
  const isScript = process.env.NEXT_RUNTIME !== "nodejs";
  if (isExhausted || app + script >= KOBIS_DAILY_CALL_LIMIT) throw new KobisLimitError();
  if (isScript && script >= KOBIS_SCRIPT_CALL_LIMIT) {
    throw new KobisLimitError("오늘 스크립트가 쓸 수 있는 KOBIS 조회 횟수를 모두 썼습니다.");
  }
  addMark(todayInKorea(now), isScript ? MARKS.script : MARKS.app);
}

/** KOBIS가 돌려준 오류 코드를 오류로 바꿉니다. 하루 이용량 초과면 그날은 더 부르지 않게 적어 둡니다. */
export function toKobisError(errorCode: string | undefined, now = new Date()): Error {
  if (errorCode !== QUOTA_EXCEEDED) {
    return new ApiError("KOBIS", `오류 코드 ${errorCode ?? "없음"}`, false);
  }
  if (!readKobisUsage(now).isExhausted) addMark(todayInKorea(now), MARKS.exhausted);
  return new KobisLimitError();
}
