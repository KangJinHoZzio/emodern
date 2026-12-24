/** KOBIS 상영지역 코드(공통코드 0105000000)와 지도(data/map/korea.json)의 이름 */
export const REGIONS = [
  { id: "seoul", name: "서울", areaCode: "0105001" },
  { id: "gyeonggi", name: "경기", areaCode: "0105002" },
  { id: "gangwon", name: "강원", areaCode: "0105003" },
  { id: "chungbuk", name: "충북", areaCode: "0105004" },
  { id: "chungnam", name: "충남", areaCode: "0105005" },
  { id: "gyeongbuk", name: "경북", areaCode: "0105006" },
  { id: "gyeongnam", name: "경남", areaCode: "0105007" },
  { id: "jeonbuk", name: "전북", areaCode: "0105008" },
  { id: "jeonnam", name: "전남", areaCode: "0105009" },
  { id: "jeju", name: "제주", areaCode: "0105010" },
  { id: "busan", name: "부산", areaCode: "0105011" },
  { id: "daegu", name: "대구", areaCode: "0105012" },
  { id: "daejeon", name: "대전", areaCode: "0105013" },
  { id: "ulsan", name: "울산", areaCode: "0105014" },
  { id: "incheon", name: "인천", areaCode: "0105015" },
  { id: "gwangju", name: "광주", areaCode: "0105016" },
  { id: "sejong", name: "세종", areaCode: "0105017" },
] as const;

export type RegionId = (typeof REGIONS)[number]["id"];

/** 지도 색 단계. 전국 합계에서 차지하는 비중(%)이 min 이상이면 그 색을 씁니다. */
export const REGION_STEPS = [
  { min: 20, color: "#ffa79c", label: "20% 이상" },
  { min: 10, color: "#f45b50", label: "10~20%" },
  { min: 5, color: "#bb4a40", label: "5~10%" },
  { min: 2, color: "#8a3c33", label: "2~5%" },
  { min: 0, color: "#5c2d26", label: "2% 미만" },
] as const;
