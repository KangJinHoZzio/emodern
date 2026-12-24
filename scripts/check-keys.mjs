/**
 * API 키가 작동하는지 확인합니다. 실행: npm run check:keys
 * 키 값, 요청 주소, 응답 내용은 출력하지 않습니다. KOBIS는 주소에 키가 들어가므로
 * 오류가 나도 원문 대신 상태와 오류 코드만 보여줍니다.
 * 네이버 약관은 검색 결과를 AI에 입력하는 것을 금지하므로 응답 본문은 출력하지 않습니다.
 */
import { KOBIS_DAILY_CALL_LIMIT, KOBIS_SCRIPT_CALL_LIMIT } from "../src/config/api.ts";
import { countKobisCall, readKobisUsage, toKobisError } from "../src/server/kobis/call-limit.ts";

const TIMEOUT_MS = 10_000;

function readKey(name) {
  const value = process.env[name]?.trim();
  if (!value) console.log(`${name}: 실패 - .env.local에 값이 없습니다`);
  return value;
}

async function request(url, init) {
  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  } catch (error) {
    return { failure: error?.cause?.code ?? error?.name ?? "알 수 없는 오류" };
  }
}

function report(name, ok, detail) {
  console.log(`${name}: ${ok ? "정상" : "실패"} - ${detail}`);
  return ok;
}

async function checkKobis() {
  const key = readKey("KOBIS_API_KEY");
  if (!key) return false;
  try {
    countKobisCall();
  } catch (error) {
    return report("KOBIS_API_KEY", false, `확인하지 않음. ${error.message}`);
  }
  const koreaYesterday = new Date(Date.now() + 9 * 3_600_000 - 24 * 3_600_000);
  const url = new URL(
    "https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json",
  );
  url.searchParams.set("key", key);
  url.searchParams.set("targetDt", koreaYesterday.toISOString().slice(0, 10).replaceAll("-", ""));

  const { status, body, failure } = await request(url);
  if (failure) return report("KOBIS_API_KEY", false, `연결 오류 ${failure}`);
  const entries = body?.boxOfficeResult?.dailyBoxOfficeList;
  if (Array.isArray(entries)) {
    return report("KOBIS_API_KEY", true, `HTTP ${status}, 전일 순위 ${entries.length}편 수신`);
  }
  const code = body?.faultInfo?.errorCode;
  toKobisError(code);
  return report("KOBIS_API_KEY", false, `HTTP ${status}, KOBIS 오류 코드 ${code ?? "없음"}`);
}

async function checkTmdb() {
  const token = readKey("TMDB_READ_ACCESS_TOKEN");
  if (!token) return false;
  const { status, body, failure } = await request("https://api.themoviedb.org/3/authentication", {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (failure) return report("TMDB_READ_ACCESS_TOKEN", false, `연결 오류 ${failure}`);
  if (status === 200 && body?.success === true) {
    return report("TMDB_READ_ACCESS_TOKEN", true, `HTTP ${status}`);
  }
  const hint = token.startsWith("eyJ")
    ? ""
    : ". 짧은 API Key가 아니라 긴 API Read Access Token을 넣었는지 확인하세요";
  return report(
    "TMDB_READ_ACCESS_TOKEN",
    false,
    `HTTP ${status}, TMDB 오류 코드 ${body?.status_code ?? "없음"}${hint}`,
  );
}

async function checkNaver() {
  const id = readKey("NAVER_CLIENT_ID");
  const secret = readKey("NAVER_CLIENT_SECRET");
  if (!id || !secret) return false;
  const url = new URL("https://naverapihub.apigw.ntruss.com/search/v1/news");
  url.searchParams.set("query", "영화");
  url.searchParams.set("display", "1");

  const name = "NAVER_CLIENT_ID, NAVER_CLIENT_SECRET";
  const { status, body, failure } = await request(url, {
    headers: { "X-NCP-APIGW-API-KEY-ID": id, "X-NCP-APIGW-API-KEY": secret },
  });
  if (failure) return report(name, false, `연결 오류 ${failure}`);
  if (status === 200 && Array.isArray(body?.items)) {
    return report(name, true, `HTTP ${status}, 뉴스 ${body.items.length}건 수신`);
  }
  const code = body?.errorCode ?? body?.error?.errorCode;
  return report(name, false, `HTTP ${status}, 네이버 오류 코드 ${code ?? "없음"}`);
}

/** 선택 항목이라 값이 없어도 실패로 치지 않습니다. */
async function checkYoutube() {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) {
    console.log("YOUTUBE_API_KEY: 없음 - 선택 항목입니다");
    return true;
  }
  const { status, body, failure } = await request(
    "https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ",
    { headers: { "X-goog-api-key": key } },
  );
  if (failure) return report("YOUTUBE_API_KEY", false, `연결 오류 ${failure}`);
  if (status === 200 && Array.isArray(body?.items)) {
    return report("YOUTUBE_API_KEY", true, `HTTP ${status}`);
  }
  const reason = body?.error?.errors?.[0]?.reason;
  return report("YOUTUBE_API_KEY", false, `HTTP ${status}, YouTube 오류 ${reason ?? "없음"}`);
}

const results = await Promise.all([checkKobis(), checkTmdb(), checkNaver(), checkYoutube()]);
const { app, script, isExhausted } = readKobisUsage();
console.log(
  `오늘 기록된 KOBIS 호출: ${app + script}/${KOBIS_DAILY_CALL_LIMIT}회 (화면 ${app}, 스크립트 ${script}/${KOBIS_SCRIPT_CALL_LIMIT})` +
    (isExhausted ? ", KOBIS가 하루 이용량 초과로 답함" : ""),
);
process.exitCode = results.every(Boolean) ? 0 : 1;
