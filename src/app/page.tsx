import { getDataMode } from "@/server/data-mode";
import { loadBoxOffice, loadBoxOfficePosters } from "@/server/movies";
import { BoxOfficeView } from "@/views/BoxOfficeView";

export default function BoxOfficePage() {
  // 포스터 줄과 순위표가 KOBIS 조회 한 번을 함께 씁니다.
  const boxOffice = loadBoxOffice();
  return (
    <BoxOfficeView
      boxOffice={boxOffice}
      list={boxOffice.then(({ data }) => loadBoxOfficePosters(data))}
      isSample={getDataMode() === "sample"}
    />
  );
}
