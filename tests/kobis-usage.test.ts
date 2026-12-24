import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KOBIS_DAILY_CALL_LIMIT, KOBIS_SCRIPT_CALL_LIMIT } from "@/config/api";
import { KOBIS_LIMIT_DIGEST, KOBIS_LIMIT_NOTICE } from "@/config/notices";
import { countKobisCall, readKobisUsage } from "@/server/kobis/call-limit";
import { KobisLimitError } from "@/server/kobis/limit-error";
import { getDailyBoxOffice } from "@/server/kobis/client";

const TODAY = new Date("2026-12-24T14:59:00Z");
const TOMORROW = new Date("2026-12-24T15:00:00Z");
let dir = "";
const file = () => join(dir, "2026-12-24.txt");
/** 서버를 다시 켠 것처럼 메모리의 횟수를 지웁니다. */
const restart = () => delete (globalThis as { kobisCalls?: unknown }).kobisCalls;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kobis-usage-"));
  vi.useFakeTimers({ now: TODAY, toFake: ["Date"] });
  vi.stubEnv("KOBIS_USAGE_DIR", dir);
  vi.stubEnv("KOBIS_API_KEY", "test-secret-key");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  restart();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  rmSync(dir, { recursive: true, force: true });
});

describe("KOBIS 호출 횟수", () => {
  it("다시 켜도 이어서 세고, 화면과 스크립트가 같은 횟수를 쓴다", () => {
    countKobisCall();
    countKobisCall();
    restart();
    vi.stubEnv("NEXT_RUNTIME", undefined);
    countKobisCall();
    expect(readKobisUsage()).toEqual({ app: 2, script: 1, isExhausted: false });
    expect(readdirSync(dir)).toEqual(["2026-12-24.txt"]);
    expect(readFileSync(file(), "utf8")).toBe("aas");
  });
  it("스크립트는 정한 몫까지만 부르고 화면은 계속 부를 수 있다", () => {
    writeFileSync(file(), "s".repeat(KOBIS_SCRIPT_CALL_LIMIT));
    vi.stubEnv("NEXT_RUNTIME", undefined);
    expect(() => countKobisCall()).toThrow(KobisLimitError);
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    expect(() => countKobisCall()).not.toThrow();
  });
  it("합쳐서 하루 한도에 이르면 막고, 한국 날짜가 바뀌면 다시 센다", () => {
    writeFileSync(file(), "s".repeat(400) + "a".repeat(KOBIS_DAILY_CALL_LIMIT - 400));
    expect(() => countKobisCall()).toThrow(KobisLimitError);
    expect(() => countKobisCall(TOMORROW)).not.toThrow();
  });
  it("KOBIS가 하루 이용량 초과로 답하면 다시 켜도 그날은 부르지 않는다", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({ faultInfo: { errorCode: "320011", message: "초과" } }),
    );
    const load = () => getDailyBoxOffice("2026-12-23");
    await expect(load()).rejects.toMatchObject({
      digest: KOBIS_LIMIT_DIGEST,
      message: KOBIS_LIMIT_NOTICE,
    });
    restart();
    await expect(load()).rejects.toThrow(KobisLimitError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readFileSync(file(), "utf8")).toBe("ax");
    vi.setSystemTime(TOMORROW);
    await expect(load()).rejects.toThrow(KobisLimitError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("동시에 여러 번 불러도 모두 센다", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({ boxOfficeResult: { dailyBoxOfficeList: [] } }),
    );
    await Promise.all(Array.from({ length: 30 }, () => getDailyBoxOffice("2026-12-23")));
    expect(readFileSync(file(), "utf8")).toBe("a".repeat(30));
  });
  it("파일이 깨졌거나 쓸 수 없어도 멈추지 않고 센다", () => {
    writeFileSync(file(), Buffer.from([0xff, 0x00, 0x61, 0x0a, 0x61]));
    countKobisCall();
    expect(readKobisUsage().app).toBe(3);
    // 폴더 자리에 파일이 있으면 읽지도 쓰지도 못합니다.
    vi.stubEnv("KOBIS_USAGE_DIR", file());
    restart();
    countKobisCall();
    countKobisCall();
    expect(readKobisUsage().app).toBe(2);
  });
});
