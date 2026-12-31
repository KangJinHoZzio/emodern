/**
 * GitHub Pages 사이트의 "실시간 업데이트" 버튼이 부르는 중간 서버(구글 앱스 스크립트).
 * KOBIS에서 어제 일별 박스오피스를 그때그때 한 번 조회해 그대로 전달합니다.
 * 약관상 저장 금지이므로 결과는 어디에도 남기지 않고 부른 횟수만 셉니다.
 *
 * KOBIS 키는 이 파일에 적지 마세요.
 * 프로젝트 설정 > 스크립트 속성에 KOBIS_API_KEY라는 이름으로 넣습니다.
 */

/** PC 서버의 하루 2,500회와 합쳐도 알려진 한도 3,000회(비공식)를 넘지 않게 잡았습니다. */
var DAILY_LIMIT = 400;
/** 방문자를 구분할 수 없어 모든 방문자를 합쳐 셉니다. */
var MINUTE_LIMIT = 20;

var KOBIS_URL =
  "https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json";
/** KOBIS가 하루 이용량을 넘었을 때 돌려주는 오류 코드 */
var QUOTA_EXCEEDED = "320011";

var LOAD_FAILED = "지금 불러올 수 없습니다";
var TOO_MANY_VISITS = "조회가 몰렸습니다. 1분 뒤에 다시 눌러 주세요.";
var LIMIT_NOTICE = "오늘 KOBIS 조회 한도를 모두 썼습니다. 내일 다시 열어 주세요.";

/** 웹 앱 주소를 열면 실행됩니다. 앱스 스크립트는 오류도 HTTP 200으로 보내므로 본문의 error로 구분합니다. */
function doGet() {
  return ContentService.createTextOutput(JSON.stringify(loadBoxOffice_(new Date()))).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/** 배포하기 전에 편집기에서 한 번 실행해 권한을 허용하고 KOBIS에 연결되는지 확인합니다. */
function testKobis() {
  if (!readKey_()) {
    console.log("실패: 스크립트 속성에 KOBIS_API_KEY가 없습니다.");
    return;
  }
  var result = loadBoxOffice_(new Date());
  console.log(
    result.error
      ? "실패: " + result.error
      : "성공: " + result.baseDate + " 순위 " + result.data.length + "편을 받았습니다.",
  );
}

function loadBoxOffice_(now) {
  var key = readKey_();
  if (!key) {
    console.error("스크립트 속성에 KOBIS_API_KEY가 없습니다.");
    return { error: LOAD_FAILED };
  }
  var today = koreaDate_(now);
  var blocked = takeCall_(now, today);
  if (blocked) return { error: blocked };

  var baseDate = koreaDate_(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  var body;
  try {
    var response = UrlFetchApp.fetch(
      KOBIS_URL + "?targetDt=" + baseDate.replace(/-/g, "") + "&key=" + encodeURIComponent(key),
      { muteHttpExceptions: true },
    );
    body = JSON.parse(response.getContentText());
  } catch (error) {
    // 오류 문구에 키가 든 주소가 섞일 수 있어 내용은 기록하지 않습니다.
    console.error("KOBIS에 연결하지 못했거나 응답을 읽지 못했습니다.");
    return { error: LOAD_FAILED };
  }

  if (body.faultInfo) {
    console.error("KOBIS 오류 코드 " + body.faultInfo.errorCode);
    if (body.faultInfo.errorCode !== QUOTA_EXCEEDED) return { error: LOAD_FAILED };
    stopToday_(today);
    return { error: LIMIT_NOTICE };
  }
  var list = body.boxOfficeResult && body.boxOfficeResult.dailyBoxOfficeList;
  if (!list) {
    console.error("KOBIS 응답이 예상과 다릅니다.");
    return { error: LOAD_FAILED };
  }
  return {
    data: list.map(toEntry_),
    baseDate: baseDate,
    fetchedAt: now.toISOString(),
    source: "kobis",
  };
}

/** src/server/kobis/client.ts의 getDailyBoxOffice와 같은 모양으로 바꿉니다. */
function toEntry_(entry) {
  var total = Number(entry.audiAcc);
  return {
    rank: Number(entry.rank),
    kobisMovieCd: entry.movieCd,
    title: entry.movieNm,
    openDate: toDate_(entry.openDt),
    audience: Number(entry.audiCnt),
    totalAudience: total > 0 ? total : null,
    screens: Number(entry.scrnCnt),
    showings: Number(entry.showCnt),
  };
}

function toDate_(value) {
  var digits = String(value || "").replace(/\D/g, "");
  if (digits.length !== 8) return null;
  return digits.slice(0, 4) + "-" + digits.slice(4, 6) + "-" + digits.slice(6);
}

/** 한국 시간 날짜 YYYY-MM-DD */
function koreaDate_(date) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function readKey_() {
  return (PropertiesService.getScriptProperties().getProperty("KOBIS_API_KEY") || "").trim();
}

function readUsage_(today) {
  var saved = PropertiesService.getScriptProperties().getProperty("USAGE");
  var usage = saved ? JSON.parse(saved) : null;
  return usage && usage.date === today
    ? usage
    : { date: today, count: 0, minute: 0, minuteCount: 0, stopped: false };
}

function saveUsage_(usage) {
  PropertiesService.getScriptProperties().setProperty("USAGE", JSON.stringify(usage));
}

/** KOBIS를 불러도 되면 횟수를 하나 올리고 null, 안 되면 안내 문구를 돌려줍니다. */
function takeCall_(now, today) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return TOO_MANY_VISITS;
  try {
    var usage = readUsage_(today);
    if (usage.stopped || usage.count >= DAILY_LIMIT) return LIMIT_NOTICE;
    var minute = Math.floor(now.getTime() / 60000);
    if (usage.minute !== minute) {
      usage.minute = minute;
      usage.minuteCount = 0;
    }
    if (usage.minuteCount >= MINUTE_LIMIT) return TOO_MANY_VISITS;
    usage.count += 1;
    usage.minuteCount += 1;
    saveUsage_(usage);
    return null;
  } finally {
    lock.releaseLock();
  }
}

/** KOBIS가 하루 이용량 초과로 답하면 한국 시간으로 날짜가 바뀔 때까지 부르지 않습니다. */
function stopToday_(today) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var usage = readUsage_(today);
    usage.stopped = true;
    saveUsage_(usage);
  } finally {
    lock.releaseLock();
  }
}
